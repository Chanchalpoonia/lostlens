const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const {
  CATEGORIES,
  CAMPUS_LOCATIONS,
  BADGES,
  MATCH_WEIGHTS,
  MATCH_THRESHOLD,
} = require('./config');
const {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  isCollegeEmail,
} = require('./utils/auth');
const {
  buildImageEmbedding,
  findMatchesForReport,
  scorePair,
} = require('./matching/matchingEngine');

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function sanitizeReport(report, viewerId, isAdmin = false) {
  const { imageEmbedding, privateDetails, ...publicFields } = report;
  if (report.userId === viewerId || isAdmin) {
    return { ...publicFields, privateDetails };
  }
  return {
    ...publicFields,
    hasPrivateVerificationDetails: Boolean(privateDetails),
  };
}

function awardBadges(user) {
  const earned = new Set(user.badges || []);
  for (const badge of BADGES) {
    if (user.points >= badge.minPoints) {
      earned.add(badge.id);
    }
  }
  user.badges = Array.from(earned);
}

function createApp(store) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  const addNotification = (userId, type, title, body, relatedId = null) => {
    const notif = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      type,
      title,
      body,
      relatedId,
      read: false,
      createdAt: new Date().toISOString(),
    };
    store.data.notifications.unshift(notif);
    return notif;
  };

  const requireAuth = (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const payload = verifyToken(token);
    if (!payload) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const user = store.data.users.find((u) => u.id === payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    req.user = user;
    next();
  };

  const requireAdmin = (req, res, next) => {
    if (!req.user?.isAdmin && req.user?.role !== 'staff') {
      return res.status(403).json({ error: 'Admin or campus staff access required' });
    }
    next();
  };

  // Health & Metadata
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, service: 'LostLens API', version: '1.0.0' });
  });

  app.get('/api/meta', (req, res) => {
    res.json({
      categories: CATEGORIES,
      campusLocations: CAMPUS_LOCATIONS,
      badges: BADGES,
      matchingConfig: {
        weights: MATCH_WEIGHTS,
        threshold: MATCH_THRESHOLD,
      },
    });
  });

  // A. User Authentication
  app.post('/api/auth/register', (req, res) => {
    const { name, email, password, role = 'student', department = '', studentId = '' } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, college email, and password are required' });
    }
    if (!isCollegeEmail(email)) {
      return res.status(400).json({
        error: 'Please use a valid college/university email (e.g. @college.edu, @university.edu, @ac.in)',
      });
    }
    const normalizedEmail = email.toLowerCase().trim();
    if (store.data.users.some((u) => u.email === normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const verificationCode = String(Math.floor(100000 + Math.random() * 900000));
    const newUser = {
      id: `u-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      email: normalizedEmail,
      role: role === 'staff' ? 'staff' : 'student',
      department: department.trim(),
      studentId: studentId.trim(),
      emailVerified: false,
      passwordHash: hashPassword(password),
      isAdmin: false,
      points: 0,
      itemsReturned: 0,
      badges: [],
      createdAt: new Date().toISOString(),
    };

    store.data.users.push(newUser);
    store.data.pendingVerifications[normalizedEmail] = verificationCode;
    store.save();

    res.status(201).json({
      message: 'Registration successful. Please verify your college email.',
      user: sanitizeUser(newUser),
      demoVerificationCode: verificationCode,
    });
  });

  app.post('/api/auth/verify-email', (req, res) => {
    const { email, code } = req.body || {};
    if (!email || !code) {
      return res.status(400).json({ error: 'Email and verification code are required' });
    }
    const normalizedEmail = email.toLowerCase().trim();
    const expected = store.data.pendingVerifications[normalizedEmail];
    if (!expected || expected !== String(code).trim()) {
      return res.status(400).json({ error: 'Invalid or expired verification code' });
    }
    const user = store.data.users.find((u) => u.email === normalizedEmail);
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.emailVerified = true;
    delete store.data.pendingVerifications[normalizedEmail];
    store.save();

    const token = signToken({ sub: user.id, role: user.role, isAdmin: Boolean(user.isAdmin) });
    res.json({ message: 'College email verified', token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const user = store.data.users.find((u) => u.email === email.toLowerCase().trim());
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (!user.emailVerified) {
      return res.status(403).json({ error: 'Please verify your college email before logging in' });
    }
    const token = signToken({ sub: user.id, role: user.role, isAdmin: Boolean(user.isAdmin) });
    res.json({ token, user: sanitizeUser(user) });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: sanitizeUser(req.user) });
  });

  // B & C. Lost and Found Item Reporting
  app.get('/api/reports', requireAuth, (req, res) => {
    const { type, category, status, mine, q } = req.query;
    let items = store.data.reports.slice();
    if (type) items = items.filter((r) => r.type === type);
    if (category) items = items.filter((r) => r.category === category);
    if (status) items = items.filter((r) => r.status === status);
    if (mine === 'true') items = items.filter((r) => r.userId === req.user.id);
    if (q) {
      const needle = String(q).toLowerCase();
      items = items.filter(
        (r) =>
          r.title.toLowerCase().includes(needle) ||
          r.description.toLowerCase().includes(needle) ||
          (r.location?.name || '').toLowerCase().includes(needle)
      );
    }

    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({
      reports: items.map((r) => sanitizeReport(r, req.user.id, req.user.isAdmin)),
    });
  });

  app.get('/api/reports/:id', requireAuth, (req, res) => {
    const report = store.data.reports.find((r) => r.id === req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    res.json({ report: sanitizeReport(report, req.user.id, req.user.isAdmin) });
  });

  app.post('/api/reports', requireAuth, (req, res) => {
    const {
      type,
      title,
      description,
      category,
      color = '',
      brand = '',
      distinguishingFeatures = '',
      privateDetails = '',
      location,
      timestamp,
      imageUrl = '',
      imageData = '',
    } = req.body || {};

    if (!['lost', 'found'].includes(type)) {
      return res.status(400).json({ error: 'Report type must be "lost" or "found"' });
    }
    if (!title || !description || !category || !location?.name) {
      return res.status(400).json({
        error: 'Title, description, category, and location are required',
      });
    }

    const newReport = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      type,
      userId: req.user.id,
      title: title.trim(),
      description: description.trim(),
      category,
      color: color.trim(),
      brand: brand.trim(),
      distinguishingFeatures: distinguishingFeatures.trim(),
      privateDetails: type === 'found' ? privateDetails.trim() : '',
      location: {
        id: location.id || 'custom',
        name: location.name,
        lat: typeof location.lat === 'number' ? location.lat : 28.6139,
        lng: typeof location.lng === 'number' ? location.lng : 77.2090,
      },
      timestamp: timestamp || new Date().toISOString(),
      createdAt: new Date().toISOString(),
      status: 'open',
      imageUrl,
      imageData,
    };
    newReport.imageEmbedding = buildImageEmbedding(newReport);

    store.data.reports.unshift(newReport);

    // D & E. AI-Powered Intelligent Matching + Reverse Matching
    const discoveredMatches = findMatchesForReport(newReport, store.data.reports);
    const createdMatches = [];

    for (const m of discoveredMatches) {
      const lostRep = store.data.reports.find((r) => r.id === m.lostReportId);
      const foundRep = store.data.reports.find((r) => r.id === m.foundReportId);
      if (!lostRep || !foundRep) continue;

      const matchRecord = {
        id: `match-${crypto.randomUUID().slice(0, 8)}`,
        lostReportId: m.lostReportId,
        foundReportId: m.foundReportId,
        lostUserId: lostRep.userId,
        foundUserId: foundRep.userId,
        isReverseMatch: m.isReverseMatch,
        status: 'potential',
        verificationQuestion: foundRep.privateDetails
          ? 'Please describe a private identifying detail of this item.'
          : null,
        verificationAnswer: null,
        handoverCode: String(Math.floor(100000 + Math.random() * 900000)),
        createdAt: new Date().toISOString(),
        overallScore: m.overallScore,
        confidencePercent: m.confidencePercent,
        breakdown: m.breakdown,
        disclaimer: m.disclaimer,
      };

      store.data.matches.unshift(matchRecord);
      createdMatches.push(matchRecord);

      if (lostRep.status === 'open') lostRep.status = 'matched';
      if (foundRep.status === 'open') foundRep.status = 'matched';

      const reverseTag = m.isReverseMatch ? ' (Reverse Match)' : '';
      addNotification(
        lostRep.userId,
        'match_found',
        `Potential AI Match Found${reverseTag}`,
        `Your lost "${lostRep.title}" matched (${m.confidencePercent}% similarity) with a found "${foundRep.title}" near ${foundRep.location.name}.`,
        matchRecord.id
      );
      addNotification(
        foundRep.userId,
        'match_found',
        `Potential Owner Match Found${reverseTag}`,
        `Your found "${foundRep.title}" matched (${m.confidencePercent}% similarity) with a lost report by a campus member.`,
        matchRecord.id
      );
    }

    store.save();

    res.status(201).json({
      report: sanitizeReport(newReport, req.user.id, req.user.isAdmin),
      matchesFound: createdMatches.length,
      matches: createdMatches,
    });
  });

  app.patch('/api/reports/:id/status', requireAuth, (req, res) => {
    const report = store.data.reports.find((r) => r.id === req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    if (report.userId !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ error: 'Not authorized to update this report' });
    }
    const { status } = req.body || {};
    if (!['open', 'matched', 'verifying', 'recovered', 'closed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    report.status = status;
    addNotification(
      report.userId,
      'status_change',
      'Report Status Updated',
      `Your report "${report.title}" status changed to ${status}.`,
      report.id
    );
    store.save();
    res.json({ report: sanitizeReport(report, req.user.id, req.user.isAdmin) });
  });

  // D & E. AI Matches
  app.get('/api/matches', requireAuth, (req, res) => {
    const userMatches = store.data.matches.filter(
      (m) => req.user.isAdmin || m.lostUserId === req.user.id || m.foundUserId === req.user.id
    );

    const enriched = userMatches.map((m) => {
      const lostReport = store.data.reports.find((r) => r.id === m.lostReportId);
      const foundReport = store.data.reports.find((r) => r.id === m.foundReportId);
      return {
        ...m,
        handoverCode: m.lostUserId === req.user.id || req.user.isAdmin ? m.handoverCode : undefined,
        lostReport: lostReport ? sanitizeReport(lostReport, req.user.id, req.user.isAdmin) : null,
        foundReport: foundReport ? sanitizeReport(foundReport, req.user.id, req.user.isAdmin) : null,
      };
    });

    res.json({ matches: enriched });
  });

  app.post('/api/matches/evaluate', requireAuth, (req, res) => {
    const { lostReport, foundReport } = req.body || {};
    if (!lostReport || !foundReport) {
      return res.status(400).json({ error: 'Both lostReport and foundReport are required' });
    }
    res.json(scorePair(lostReport, foundReport));
  });

  // F. Smart Notifications
  app.get('/api/notifications', requireAuth, (req, res) => {
    const list = store.data.notifications.filter((n) => n.userId === req.user.id);
    res.json({
      notifications: list,
      unreadCount: list.filter((n) => !n.read).length,
    });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
    const notif = store.data.notifications.find(
      (n) => n.id === req.params.id && n.userId === req.user.id
    );
    if (!notif) return res.status(404).json({ error: 'Notification not found' });
    notif.read = true;
    store.save();
    res.json({ notification: notif });
  });

  // G. Interactive Campus Map
  app.get('/api/map/reports', requireAuth, (req, res) => {
    const { type, category } = req.query;
    let items = store.data.reports.filter((r) => r.status !== 'flagged');
    if (type) items = items.filter((r) => r.type === type);
    if (category) items = items.filter((r) => r.category === category);

    const pins = items.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      category: r.category,
      color: r.color,
      status: r.status,
      timestamp: r.timestamp,
      location: {
        id: r.location.id,
        name: r.location.name,
        lat: r.location.lat,
        lng: r.location.lng,
        areaOnly: r.type === 'lost',
      },
    }));

    res.json({ pins, landmarks: CAMPUS_LOCATIONS });
  });

  // H. In-App Communication (privacy-preserving)
  app.get('/api/chats/:matchId/messages', requireAuth, (req, res) => {
    const match = store.data.matches.find((m) => m.id === req.params.matchId);
    if (!match) return res.status(404).json({ error: 'Match not found' });
    if (match.lostUserId !== req.user.id && match.foundUserId !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ error: 'Not a participant in this match' });
    }
    const msgs = store.data.messages
      .filter((msg) => msg.matchId === match.id)
      .map((msg) => ({
        id: msg.id,
        matchId: msg.matchId,
        senderRole: msg.senderId === match.foundUserId ? 'Finder' : 'Owner',
        isMine: msg.senderId === req.user.id,
        text: msg.text,
        createdAt: msg.createdAt,
      }));
    res.json({ messages: msgs });
  });

  app.post('/api/chats/:matchId/messages', requireAuth, (req, res) => {
    const match = store.data.matches.find((m) => m.id === req.params.matchId);
    if (!match) return res.status(404).json({ error: 'Match not found' });
    if (match.lostUserId !== req.user.id && match.foundUserId !== req.user.id) {
      return res.status(403).json({ error: 'Not a participant in this match' });
    }
    const { text } = req.body || {};
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Message text is required' });
    }
    const msg = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      matchId: match.id,
      senderId: req.user.id,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    store.data.messages.push(msg);

    const recipientId = req.user.id === match.lostUserId ? match.foundUserId : match.lostUserId;
    addNotification(
      recipientId,
      'new_message',
      'New Masked Chat Message',
      `You received a new message regarding match ${match.id}.`,
      match.id
    );
    store.save();

    res.status(201).json({
      message: {
        id: msg.id,
        matchId: msg.matchId,
        senderRole: req.user.id === match.foundUserId ? 'Finder' : 'Owner',
        isMine: true,
        text: msg.text,
        createdAt: msg.createdAt,
      },
    });
  });

  // I. Ownership Verification & Handover
  app.post('/api/matches/:id/verify-question', requireAuth, (req, res) => {
    const match = store.data.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found' });
    if (match.foundUserId !== req.user.id) {
      return res.status(403).json({ error: 'Only the finder can set a verification question' });
    }
    const { question } = req.body || {};
    if (!question || !question.trim()) {
      return res.status(400).json({ error: 'Verification question is required' });
    }
    match.verificationQuestion = question.trim();
    match.status = 'pending_verification';
    addNotification(
      match.lostUserId,
      'verification_requested',
      'Ownership Verification Requested',
      `Finder asked: "${match.verificationQuestion}"`,
      match.id
    );
    store.save();
    res.json({ match });
  });

  app.post('/api/matches/:id/verify-answer', requireAuth, (req, res) => {
    const match = store.data.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found' });
    if (match.lostUserId !== req.user.id) {
      return res.status(403).json({ error: 'Only the owner can submit a verification answer' });
    }
    const { answer } = req.body || {};
    if (!answer || !answer.trim()) {
      return res.status(400).json({ error: 'Verification answer is required' });
    }
    match.verificationAnswer = answer.trim();
    match.status = 'answer_submitted';
    addNotification(
      match.foundUserId,
      'verification_submitted',
      'Owner Submitted Verification Answer',
      `Review the owner's answer and confirm handover when ready.`,
      match.id
    );
    store.save();
    res.json({ match });
  });

  app.post('/api/matches/:id/confirm-handover', requireAuth, (req, res) => {
    const match = store.data.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found' });
    if (match.foundUserId !== req.user.id) {
      return res.status(403).json({ error: 'Only the finder can confirm the handover code' });
    }
    const { handoverCode } = req.body || {};
    if (String(handoverCode || '').trim() !== match.handoverCode) {
      return res.status(400).json({ error: 'Invalid 6-digit handover confirmation code' });
    }

    match.status = 'recovered';
    match.recoveredAt = new Date().toISOString();

    const lostRep = store.data.reports.find((r) => r.id === match.lostReportId);
    const foundRep = store.data.reports.find((r) => r.id === match.foundReportId);
    if (lostRep) lostRep.status = 'recovered';
    if (foundRep) foundRep.status = 'recovered';

    // J. Reward Good Samaritan points & badges
    const finder = store.data.users.find((u) => u.id === match.foundUserId);
    if (finder) {
      finder.points = (finder.points || 0) + 50;
      finder.itemsReturned = (finder.itemsReturned || 0) + 1;
      awardBadges(finder);
    }

    addNotification(
      match.lostUserId,
      'status_change',
      'Item Handover Confirmed!',
      'Your item has been marked as recovered. Thank you for using LostLens!',
      match.id
    );
    addNotification(
      match.foundUserId,
      'reward_earned',
      '+50 Good Samaritan Points!',
      'Handover confirmed! You earned 50 Good Samaritan points for returning an item.',
      match.id
    );

    store.save();
    res.json({
      message: 'Handover confirmed and Good Samaritan reward awarded',
      match,
      finder: sanitizeUser(finder),
    });
  });

  // J. Rewards & Leaderboard
  app.get('/api/leaderboard', requireAuth, (req, res) => {
    const ranked = store.data.users
      .slice()
      .sort((a, b) => (b.points || 0) - (a.points || 0))
      .map((u, idx) => ({
        rank: idx + 1,
        id: u.id,
        name: u.name,
        department: u.department,
        role: u.role,
        points: u.points || 0,
        itemsReturned: u.itemsReturned || 0,
        badges: u.badges || [],
      }));
    res.json({ leaderboard: ranked, badgesCatalog: BADGES });
  });

  // K. Admin Dashboard
  app.get('/api/admin/overview', requireAuth, requireAdmin, (req, res) => {
    const reports = store.data.reports;
    const totalReports = reports.length;
    const lostCount = reports.filter((r) => r.type === 'lost').length;
    const foundCount = reports.filter((r) => r.type === 'found').length;
    const recoveredCount = reports.filter((r) => r.status === 'recovered').length;
    const flaggedCount = reports.filter((r) => r.status === 'flagged').length;

    const categoryCounts = {};
    const locationCounts = {};
    for (const r of reports) {
      categoryCounts[r.category] = (categoryCounts[r.category] || 0) + 1;
      const locName = r.location?.name || 'Unknown';
      locationCounts[locName] = (locationCounts[locName] || 0) + 1;
    }

    res.json({
      stats: {
        totalReports,
        lostCount,
        foundCount,
        recoveredCount,
        flaggedCount,
        recoveryRatePercent: totalReports ? Math.round((recoveredCount / totalReports) * 100) : 0,
      },
      analytics: {
        topCategories: Object.entries(categoryCounts)
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count),
        hotspotLocations: Object.entries(locationCounts)
          .map(([location, count]) => ({ location, count }))
          .sort((a, b) => b.count - a.count),
      },
      disputes: store.data.disputes,
      recentReports: reports.slice(0, 20).map((r) => sanitizeReport(r, req.user.id, true)),
    });
  });

  app.patch('/api/admin/reports/:id/moderate', requireAuth, requireAdmin, (req, res) => {
    const report = store.data.reports.find((r) => r.id === req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    const { action } = req.body || {};
    if (!['flag', 'restore', 'close'].includes(action)) {
      return res.status(400).json({ error: 'Action must be flag, restore, or close' });
    }
    report.status = action === 'flag' ? 'flagged' : action === 'close' ? 'closed' : 'open';
    store.save();
    res.json({ report: sanitizeReport(report, req.user.id, true) });
  });

  app.post('/api/admin/disputes', requireAuth, (req, res) => {
    const { reportId, reason } = req.body || {};
    if (!reportId || !reason) {
      return res.status(400).json({ error: 'reportId and reason are required' });
    }
    const dispute = {
      id: `disp-${crypto.randomUUID().slice(0, 8)}`,
      reportId,
      raisedBy: req.user.id,
      reason: reason.trim(),
      status: 'open',
      createdAt: new Date().toISOString(),
      resolutionNote: null,
    };
    store.data.disputes.unshift(dispute);
    store.save();
    res.status(201).json({ dispute });
  });

  app.patch('/api/admin/disputes/:id/resolve', requireAuth, requireAdmin, (req, res) => {
    const dispute = store.data.disputes.find((d) => d.id === req.params.id);
    if (!dispute) return res.status(404).json({ error: 'Dispute not found' });
    dispute.status = 'resolved';
    dispute.resolutionNote = (req.body?.resolutionNote || 'Resolved by campus admin').trim();
    dispute.resolvedAt = new Date().toISOString();
    store.save();
    res.json({ dispute });
  });

  return app;
}

module.exports = { createApp };
