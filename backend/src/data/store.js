const fs = require('fs');
const path = require('path');
const { hashPassword } = require('../utils/auth');
const { buildImageEmbedding, scorePair } = require('../matching/matchingEngine');

const DATA_DIR = path.join(__dirname, '../../data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function createSeedData() {
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();

  const users = [
    {
      id: 'u-aarav',
      name: 'Aarav Sharma',
      email: 'aarav.sharma@college.edu',
      role: 'student',
      department: 'Computer Science',
      studentId: 'CS2023-042',
      emailVerified: true,
      passwordHash: hashPassword('password123'),
      points: 80,
      itemsReturned: 1,
      badges: ['first_return'],
      createdAt: hoursAgo(240),
    },
    {
      id: 'u-priya',
      name: 'Priya Nair',
      email: 'priya.nair@college.edu',
      role: 'student',
      department: 'Electronics',
      studentId: 'EC2024-118',
      emailVerified: true,
      passwordHash: hashPassword('password123'),
      points: 210,
      itemsReturned: 4,
      badges: ['first_return', 'sharp_eye', 'good_samaritan'],
      createdAt: hoursAgo(300),
    },
    {
      id: 'u-rohan',
      name: 'Rohan Verma',
      email: 'rohan.verma@college.edu',
      role: 'staff',
      department: 'Campus Security & Admin',
      studentId: 'STAFF-009',
      emailVerified: true,
      passwordHash: hashPassword('admin123'),
      isAdmin: true,
      points: 350,
      itemsReturned: 7,
      badges: ['first_return', 'sharp_eye', 'good_samaritan', 'campus_hero'],
      createdAt: hoursAgo(500),
    },
    {
      id: 'u-meera',
      name: 'Meera Joshi',
      email: 'meera.joshi@college.edu',
      role: 'student',
      department: 'Mechanical Engineering',
      studentId: 'ME2023-077',
      emailVerified: true,
      passwordHash: hashPassword('password123'),
      points: 120,
      itemsReturned: 2,
      badges: ['first_return', 'sharp_eye'],
      createdAt: hoursAgo(180),
    },
  ];

  const rawReports = [
    {
      id: 'rep-lost-wallet',
      type: 'lost',
      userId: 'u-aarav',
      title: 'Black Leather Wallet',
      description: 'Lost my black bifold leather wallet near the college canteen seating area. Has a small scuff on the corner.',
      category: 'Wallet & Cards',
      color: 'Black',
      brand: 'Fossil',
      distinguishingFeatures: 'Silver zipper coin pocket inside, college ID and library card',
      location: { id: 'canteen', name: 'College Canteen', lat: 28.6139, lng: 77.2090 },
      timestamp: hoursAgo(6),
      createdAt: hoursAgo(5.5),
      status: 'matched',
      imageUrl: 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=400',
    },
    {
      id: 'rep-found-wallet',
      type: 'found',
      userId: 'u-priya',
      title: 'Dark Leather Wallet',
      description: 'Found a dark leather bifold wallet on a table outside the canteen.',
      category: 'Wallet & Cards',
      color: 'Dark Black',
      brand: 'Fossil',
      distinguishingFeatures: 'Leather bifold with zipper pocket',
      privateDetails: 'Contains a student library card ending in 042, ₹250 cash, and a metro smart card.',
      location: { id: 'canteen', name: 'College Canteen', lat: 28.6140, lng: 77.2091 },
      timestamp: hoursAgo(4),
      createdAt: hoursAgo(3.8),
      status: 'matched',
      imageUrl: 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=400',
    },
    {
      id: 'rep-found-airpods',
      type: 'found',
      userId: 'u-meera',
      title: 'White Wireless Earbuds Case',
      description: 'Found white wireless earbuds charging case on the 2nd floor reading desk.',
      category: 'Electronics',
      color: 'White',
      brand: 'Apple',
      distinguishingFeatures: 'Has a translucent blue silicone sleeve',
      privateDetails: 'Engraved initials M.K. inside the lid.',
      location: { id: 'library', name: 'Central Library', lat: 28.6145, lng: 77.2098 },
      timestamp: hoursAgo(10),
      createdAt: hoursAgo(9.5),
      status: 'open',
      imageUrl: 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=400',
    },
    {
      id: 'rep-lost-bottle',
      type: 'lost',
      userId: 'u-meera',
      title: 'Matte Blue Insulated Water Bottle',
      description: 'Left my matte navy blue steel flask near the basketball court benches.',
      category: 'Bottles & Gear',
      color: 'Blue',
      brand: 'Milton',
      distinguishingFeatures: 'NASA sticker near the bottom',
      location: { id: 'sports', name: 'Sports Complex', lat: 28.6125, lng: 77.2078 },
      timestamp: hoursAgo(14),
      createdAt: hoursAgo(13),
      status: 'open',
      imageUrl: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400',
    },
    {
      id: 'rep-found-keys',
      type: 'found',
      userId: 'u-priya',
      title: 'Hostel Keychain with 2 Brass Keys',
      description: 'Found keys with a red lanyard near CS Block entrance.',
      category: 'Keys & ID',
      color: 'Red',
      brand: 'Generic',
      distinguishingFeatures: 'Red lanyard and small metal whistle',
      privateDetails: 'Room tag says A-214.',
      location: { id: 'cs-block', name: 'CS & Engineering Block', lat: 28.6150, lng: 77.2084 },
      timestamp: hoursAgo(20),
      createdAt: hoursAgo(19),
      status: 'recovered',
      imageUrl: 'https://images.unsplash.com/photo-1582139329536-e7284fece509?w=400',
    },
  ];

  const reports = rawReports.map((r) => ({
    ...r,
    imageEmbedding: buildImageEmbedding(r),
  }));

  const walletEval = scorePair(reports[0], reports[1]);
  const matches = [
    {
      id: 'match-wallet-1',
      lostReportId: 'rep-lost-wallet',
      foundReportId: 'rep-found-wallet',
      lostUserId: 'u-aarav',
      foundUserId: 'u-priya',
      isReverseMatch: false,
      status: 'pending_verification',
      verificationQuestion: 'What cards or exact ID number are inside the wallet?',
      verificationAnswer: null,
      handoverCode: '482910',
      createdAt: hoursAgo(3.8),
      ...walletEval,
    },
  ];

  const messages = [
    {
      id: 'msg-1',
      matchId: 'match-wallet-1',
      senderId: 'u-priya',
      text: 'Hi! I found a dark leather wallet near the canteen table. Please answer the verification question so I can confirm it is yours.',
      createdAt: hoursAgo(3.5),
    },
  ];

  const notifications = [
    {
      id: 'notif-1',
      userId: 'u-aarav',
      type: 'match_found',
      title: 'Potential AI Match Found!',
      body: `Your "Black Leather Wallet" matched (${walletEval.confidencePercent}% similarity) with a found report near College Canteen.`,
      relatedId: 'match-wallet-1',
      read: false,
      createdAt: hoursAgo(3.8),
    },
    {
      id: 'notif-2',
      userId: 'u-priya',
      type: 'match_found',
      title: 'Match Identified for Found Item',
      body: `Your "Dark Leather Wallet" report matched a lost report (${walletEval.confidencePercent}% similarity).`,
      relatedId: 'match-wallet-1',
      read: false,
      createdAt: hoursAgo(3.8),
    },
  ];

  const disputes = [
    {
      id: 'disp-1',
      reportId: 'rep-found-airpods',
      raisedBy: 'u-aarav',
      reason: 'Two students claimed similar earbuds; requesting admin review.',
      status: 'open',
      createdAt: hoursAgo(2),
      resolutionNote: null,
    },
  ];

  return {
    users,
    reports,
    matches,
    messages,
    notifications,
    disputes,
    pendingVerifications: {},
  };
}

class Store {
  constructor(dbPath = DB_PATH) {
    this.dbPath = dbPath;
    this.data = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        return JSON.parse(raw);
      }
    } catch {
      // Fall back to seed data if corrupted
    }
    const seeded = createSeedData();
    this._save(seeded);
    return seeded;
  }

  _save(data = this.data) {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.dbPath, JSON.stringify(data, null, 2), 'utf8');
  }

  save() {
    this._save(this.data);
  }

  reset() {
    this.data = createSeedData();
    this.save();
  }
}

module.exports = {
  Store,
  createSeedData,
};
