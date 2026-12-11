const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { Store } = require('../src/data/store');
const { createApp } = require('../src/app');
const { scorePair } = require('../src/matching/matchingEngine');

function createTestServer() {
  const tmpDb = path.join(os.tmpdir(), `lostlens-test-${Date.now()}-${Math.random()}.json`);
  const store = new Store(tmpDb);
  const app = createApp(store);
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    store,
    close: () => {
      server.close();
      if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
    },
  };
}

async function apiReq(baseUrl, pathUrl, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${pathUrl}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Illustrative wallet matching produces high weighted score with breakdown and disclaimer', () => {
  const now = Date.now();
  const lostWallet = {
    type: 'lost',
    title: 'Black Leather Wallet',
    description: 'Lost my black leather wallet near the college canteen',
    category: 'Wallet & Cards',
    color: 'Black',
    brand: 'Fossil',
    location: { id: 'canteen', name: 'College Canteen', lat: 28.6139, lng: 77.209 },
    timestamp: new Date(now - 3 * 3600 * 1000).toISOString(),
  };
  const foundWallet = {
    type: 'found',
    title: 'Dark Leather Wallet',
    description: 'Found a dark leather wallet near the canteen',
    category: 'Wallet & Cards',
    color: 'Dark Black',
    brand: 'Fossil',
    location: { id: 'canteen', name: 'College Canteen', lat: 28.614, lng: 77.2091 },
    timestamp: new Date(now - 1 * 3600 * 1000).toISOString(),
  };

  const result = scorePair(lostWallet, foundWallet);
  assert.ok(result.confidencePercent >= 80, `Expected >=80%, got ${result.confidencePercent}%`);
  assert.ok(result.breakdown.image.score > 0.7);
  assert.ok(result.breakdown.text.score > 0.7);
  assert.ok(result.breakdown.location.score > 0.9);
  assert.ok(result.breakdown.time.score > 0.9);
  assert.match(result.disclaimer, /not guaranteed ownership/i);
});

test('End-to-end auth, reverse matching, privacy, verification, handover & admin flow', async () => {
  const ctx = createTestServer();
  try {
    // 1. Register & verify college email
    const badReg = await apiReq(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Test User', email: 'test@gmail.com', password: 'secret' },
    });
    assert.equal(badReg.status, 400);

    const reg = await apiReq(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Karan Mehta', email: 'karan.mehta@college.edu', password: 'password123' },
    });
    assert.equal(reg.status, 201);

    const verify = await apiReq(ctx.baseUrl, '/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'karan.mehta@college.edu', code: reg.data.demoVerificationCode },
    });
    assert.equal(verify.status, 200);
    const karanToken = verify.data.token;

    // 2. Private details of found items are hidden from other users
    const reportsRes = await apiReq(ctx.baseUrl, '/api/reports', { token: karanToken });
    const airpods = reportsRes.data.reports.find((r) => r.id === 'rep-found-airpods');
    assert.equal(airpods.privateDetails, undefined);
    assert.equal(airpods.hasPrivateVerificationDetails, true);

    // 3. Reverse matching: Karan submits a LOST report AFTER Meera's FOUND AirPods report
    const lostAirpods = await apiReq(ctx.baseUrl, '/api/reports', {
      method: 'POST',
      token: karanToken,
      body: {
        type: 'lost',
        title: 'White Wireless Earbuds',
        description: 'Lost my white Apple AirPods charging case with blue silicone sleeve in library',
        category: 'Electronics',
        color: 'White',
        brand: 'Apple',
        location: { id: 'library', name: 'Central Library', lat: 28.6145, lng: 77.2098 },
      },
    });
    assert.equal(lostAirpods.status, 201);
    assert.ok(lostAirpods.data.matchesFound >= 1, 'Expected reverse match against existing found AirPods');
    assert.equal(lostAirpods.data.matches[0].isReverseMatch, true);

    // 4. Ownership verification & handover confirmation awards Good Samaritan points
    const priyaLogin = await apiReq(ctx.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'priya.nair@college.edu', password: 'password123' },
    });
    const priyaToken = priyaLogin.data.token;

    const aaravLogin = await apiReq(ctx.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'aarav.sharma@college.edu', password: 'password123' },
    });
    const aaravToken = aaravLogin.data.token;

    const aaravMatches = await apiReq(ctx.baseUrl, '/api/matches', { token: aaravToken });
    const walletMatch = aaravMatches.data.matches.find((m) => m.id === 'match-wallet-1');
    assert.ok(walletMatch.handoverCode);

    const ansRes = await apiReq(ctx.baseUrl, `/api/matches/${walletMatch.id}/verify-answer`, {
      method: 'POST',
      token: aaravToken,
      body: { answer: 'Library card ending in 042 and metro card' },
    });
    assert.equal(ansRes.status, 200);

    const handoverRes = await apiReq(
      ctx.baseUrl,
      `/api/matches/${walletMatch.id}/confirm-handover`,
      {
        method: 'POST',
        token: priyaToken,
        body: { handoverCode: walletMatch.handoverCode },
      }
    );
    assert.equal(handoverRes.status, 200);
    assert.equal(handoverRes.data.match.status, 'recovered');
    assert.equal(handoverRes.data.finder.points, 260); // 210 + 50

    // 5. Admin dashboard overview
    const adminLogin = await apiReq(ctx.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'rohan.verma@college.edu', password: 'admin123' },
    });
    const adminOverview = await apiReq(ctx.baseUrl, '/api/admin/overview', {
      token: adminLogin.data.token,
    });
    assert.equal(adminOverview.status, 200);
    assert.ok(adminOverview.data.analytics.hotspotLocations.length > 0);
  } finally {
    ctx.close();
  }
});
