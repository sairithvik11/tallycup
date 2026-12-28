import 'dotenv/config';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../server.js';
import Cafe from '../models/Cafe.js';
import Card from '../models/Card.js';
import Staff from '../models/Staff.js';
import Visit from '../models/Visit.js';

const runId = Date.now();
const cafe1Email = `test-cafe1-${runId}@example.com`;
const cafe2Email = `test-cafe2-${runId}@example.com`;

let server;
let baseUrl;
let cafe1;
let cafe1Cookie;
let cafe2;
let customerToken;
const createdCafeIds = [];

async function api(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  const setCookie = res.headers.get('set-cookie')?.split(';')[0] || null;
  return { status: res.status, data, cookie: setCookie, headers: res.headers };
}

before(async () => {
  assert.ok(process.env.MONGODB_URI, 'MONGODB_URI must be configured in .env to run API tests');
  assert.ok(process.env.JWT_SECRET, 'JWT_SECRET must be configured in .env to run API tests');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const app = createApp();
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (createdCafeIds.length > 0) {
    await Visit.deleteMany({ cafeId: { $in: createdCafeIds } });
    await Staff.deleteMany({ cafeId: { $in: createdCafeIds } });
    await Card.deleteMany({ cafeId: { $in: createdCafeIds } });
    await Cafe.deleteMany({ _id: { $in: createdCafeIds } });
  }
  await Cafe.deleteMany({ email: { $in: [cafe1Email, cafe2Email] } });
  if (server) server.close();
  await mongoose.disconnect();
});

describe('TallyCup API', () => {
  it('GET /api/health reports connected database', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);
    assert.equal(res.data.db, 'connected');
  });

  it('rejects invalid owner signup fields', async () => {
    const res = await api('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'not-an-email',
        password: '123',
        name: 'A',
        rewardText: 'X',
        stampsNeeded: 2,
        pin: '12ab',
      },
    });
    assert.equal(res.status, 400);
  });

  it('creates an owner account without leaking password or PIN hashes', async () => {
    const res = await api('/api/auth/signup', {
      method: 'POST',
      body: {
        email: cafe1Email,
        password: 'StrongPassword123!',
        name: 'Roast Test Cafe',
        rewardText: 'Free Cappuccino',
        stampsNeeded: 3,
        pin: '112233',
      },
    });
    assert.equal(res.status, 201);
    assert.ok(res.cookie, 'should set auth cookie');
    assert.equal(res.data.cafe.passwordHash, undefined);
    assert.equal(res.data.cafe.pinHash, undefined);
    assert.equal(res.data.cafe.stampsNeeded, 3);
    cafe1 = res.data.cafe;
    cafe1Cookie = res.cookie;
    createdCafeIds.push(cafe1.id);
  });

  it('rejects duplicate owner email signup', async () => {
    const res = await api('/api/auth/signup', {
      method: 'POST',
      body: {
        email: cafe1Email,
        password: 'StrongPassword123!',
        name: 'Duplicate Cafe',
        rewardText: 'Free Tea',
        stampsNeeded: 5,
        pin: '112233',
      },
    });
    assert.equal(res.status, 409);
  });

  it('rejects wrong owner password and allows valid login', async () => {
    const bad = await api('/api/auth/login', {
      method: 'POST',
      body: { email: cafe1Email, password: 'WrongPassword!' },
    });
    assert.equal(bad.status, 401);

    const good = await api('/api/auth/login', {
      method: 'POST',
      body: { email: cafe1Email, password: 'StrongPassword123!' },
    });
    assert.equal(good.status, 200);
    assert.equal(good.data.cafe.passwordHash, undefined);
    assert.equal(good.data.cafe.pinHash, undefined);
    cafe1Cookie = good.cookie;
  });

  it('blocks unauthenticated dashboard access', async () => {
    const res = await api('/api/cafe/dashboard');
    assert.equal(res.status, 401);
  });

  it('generates a printable join QR code and updates cafe settings including PIN', async () => {
    const qrRes = await api('/api/cafe/join-qr', { cookie: cafe1Cookie });
    assert.equal(qrRes.status, 200);
    assert.ok(qrRes.data.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.ok(qrRes.data.joinUrl.endsWith(`/join/${cafe1.slug}`));

    const setRes = await api('/api/cafe/settings', {
      method: 'PUT',
      cookie: cafe1Cookie,
      body: {
        name: 'Roast Test Cafe Updated',
        rewardText: 'Free Iced Latte',
        stampsNeeded: 3,
        pin: '445566',
      },
    });
    assert.equal(setRes.status, 200);
    assert.equal(setRes.data.cafe.name, 'Roast Test Cafe Updated');
    assert.equal(setRes.data.cafe.pinHash, undefined);
    assert.equal(setRes.data.cafe.passwordHash, undefined);
  });

  it('rejects invalid customer phone numbers', async () => {
    const res = await api(`/api/join/${cafe1.slug}`, {
      method: 'POST',
      body: { name: 'Maya', phone: '12345abc' },
    });
    assert.equal(res.status, 400);
  });

  it('creates a customer card and blocks duplicate phone without leaking existing card', async () => {
    const joinRes = await api(`/api/join/${cafe1.slug}`, {
      method: 'POST',
      body: { name: 'Maya', phone: '9876501234' },
    });
    assert.equal(joinRes.status, 201);
    assert.equal(joinRes.data.card.stamps, 0);
    assert.equal(joinRes.data.card.remaining, 3);
    customerToken = joinRes.data.card.cardToken;

    const dupRes = await api(`/api/join/${cafe1.slug}`, {
      method: 'POST',
      body: { name: 'Intruder', phone: '9876501234' },
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.data.card, undefined);
    assert.ok(!JSON.stringify(dupRes.data).includes(customerToken), 'must never leak token');
  });

  it('allows the same phone number to join a different cafe', async () => {
    const res2 = await api('/api/auth/signup', {
      method: 'POST',
      body: {
        email: cafe2Email,
        password: 'StrongPassword123!',
        name: 'Second Bakery',
        rewardText: 'Free Croissant',
        stampsNeeded: 4,
        pin: '998877',
      },
    });
    assert.equal(res2.status, 201);
    cafe2 = res2.data.cafe;
    createdCafeIds.push(cafe2.id);

    const join2 = await api(`/api/join/${cafe2.slug}`, {
      method: 'POST',
      body: { name: 'Maya', phone: '9876501234' },
    });
    assert.equal(join2.status, 201);
    assert.notEqual(join2.data.card.cardToken, customerToken);
  });

  it('serves customer card with QR code and masked phone', async () => {
    const res = await api(`/api/cards/${customerToken}`);
    assert.equal(res.status, 200);
    assert.ok(res.data.card.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.equal(res.data.card.phoneMasked, '••••••1234');
    assert.equal(res.data.card.phone, undefined);
    assert.ok(res.data.card.staffUrl.includes(`/staff/${customerToken}`));

    const bad = await api('/api/cards/invalid-short-token');
    assert.equal(bad.status, 404);
  });

  it('rejects wrong staff PIN (old and invalid) on stamp and redeem', async () => {
    const oldPin = await api(`/api/staff/cards/${customerToken}/stamp`, {
      method: 'POST',
      body: { pin: '112233' }, // old PIN before settings update
    });
    assert.equal(oldPin.status, 401);

    const wrongRedeem = await api(`/api/staff/cards/${customerToken}/redeem`, {
      method: 'POST',
      body: { pin: '000000' },
    });
    assert.equal(wrongRedeem.status, 401);
  });

  it('prevents redeeming before the card is full', async () => {
    const res = await api(`/api/staff/cards/${customerToken}/redeem`, {
      method: 'POST',
      body: { pin: '445566' },
    });
    assert.equal(res.status, 409);
  });

  it('makes double-tap stamping atomic and enforces 1-hour cooldown', async () => {
    const [a, b] = await Promise.all([
      api(`/api/staff/cards/${customerToken}/stamp`, {
        method: 'POST',
        body: { pin: '445566' },
      }),
      api(`/api/staff/cards/${customerToken}/stamp`, {
        method: 'POST',
        body: { pin: '445566' },
      }),
    ]);

    const statuses = [a.status, b.status].sort();
    assert.deepEqual(statuses, [200, 429]);

    const third = await api(`/api/staff/cards/${customerToken}/stamp`, {
      method: 'POST',
      body: { pin: '445566' },
    });
    assert.equal(third.status, 429);

    const dbCard = await Card.findOne({ cardToken: customerToken });
    assert.equal(dbCard.stamps, 1);
    const stampVisits = await Visit.countDocuments({ cardId: dbCard._id, type: 'stamp' });
    assert.equal(stampVisits, 1);
  });

  it('fills card, rejects extra stamp, and makes double-tap redeeming atomic', async () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

    await Card.updateOne({ cardToken: customerToken }, { $set: { lastStampedAt: twoHoursAgo } });
    const s2 = await api(`/api/staff/cards/${customerToken}/stamp`, {
      method: 'POST',
      body: { pin: '445566', staffName: 'Rahul' },
    });
    assert.equal(s2.status, 200);
    assert.equal(s2.data.card.stamps, 2);

    await Card.updateOne({ cardToken: customerToken }, { $set: { lastStampedAt: twoHoursAgo } });
    const s3 = await api(`/api/staff/cards/${customerToken}/stamp`, {
      method: 'POST',
      body: { pin: '445566', staffName: 'Rahul' },
    });
    assert.equal(s3.status, 200);
    assert.equal(s3.data.card.isFull, true);

    await Card.updateOne({ cardToken: customerToken }, { $set: { lastStampedAt: twoHoursAgo } });
    const overflow = await api(`/api/staff/cards/${customerToken}/stamp`, {
      method: 'POST',
      body: { pin: '445566', staffName: 'Rahul' },
    });
    assert.equal(overflow.status, 409);

    const [r1, r2] = await Promise.all([
      api(`/api/staff/cards/${customerToken}/redeem`, {
        method: 'POST',
        body: { pin: '445566', staffName: 'Priya' },
      }),
      api(`/api/staff/cards/${customerToken}/redeem`, {
        method: 'POST',
        body: { pin: '445566', staffName: 'Priya' },
      }),
    ]);

    const redeemStatuses = [r1.status, r2.status].sort();
    assert.deepEqual(redeemStatuses, [200, 409]);

    const after = await Card.findOne({ cardToken: customerToken });
    assert.equal(after.stamps, 0);
    assert.equal(after.totalRewards, 1);

    const redeemVisits = await Visit.countDocuments({ cardId: after._id, type: 'redeem' });
    assert.equal(redeemVisits, 1);
  });

  it('reports accurate counts on owner dashboard', async () => {
    const dash = await api('/api/cafe/dashboard', { cookie: cafe1Cookie });
    assert.equal(dash.status, 200);
    assert.deepEqual(dash.data.stats, {
      customers: 1,
      visits: 3,
      rewards: 1,
    });
  });

  it('lists customer details (without cardToken) and staff activity for the owner', async () => {
    const unauthCust = await api('/api/cafe/customers');
    assert.equal(unauthCust.status, 401);

    const custRes = await api('/api/cafe/customers', { cookie: cafe1Cookie });
    assert.equal(custRes.status, 200);
    assert.equal(custRes.data.customers.length, 1);
    assert.equal(custRes.data.customers[0].name, 'Maya');
    assert.equal(custRes.data.customers[0].phone, '9876501234');
    assert.equal(custRes.data.customers[0].totalVisits, 3);
    assert.equal(custRes.data.customers[0].totalRewards, 1);
    assert.equal(custRes.data.customers[0].cardToken, undefined);

    const unauthStaff = await api('/api/cafe/staff-activity');
    assert.equal(unauthStaff.status, 401);

    const staffRes = await api('/api/cafe/staff-activity', { cookie: cafe1Cookie });
    assert.equal(staffRes.status, 200);
    const byName = Object.fromEntries(staffRes.data.staff.map((s) => [s.name, s]));
    assert.equal(byName.Rahul.stampsMarked, 2);
    assert.equal(byName.Rahul.rewardsRedeemed, 0);
    assert.equal(byName.Staff.stampsMarked, 1);
    assert.equal(byName.Priya.rewardsRedeemed, 1);
  });

  it('supports staff login accounts, PIN-free stamping, personal stats, isolation, and removal', async () => {
    const unauth = await api('/api/cafe/staff');
    assert.equal(unauth.status, 401);

    const createRes = await api('/api/cafe/staff', {
      method: 'POST',
      cookie: cafe1Cookie,
      body: { name: 'Anita', username: 'anita1', password: 'StaffPassword123' },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.data.staff.passwordHash, undefined);
    const staffId = createRes.data.staff.id;

    const dupStaff = await api('/api/cafe/staff', {
      method: 'POST',
      cookie: cafe1Cookie,
      body: { name: 'Anita Two', username: 'anita1', password: 'StaffPassword123' },
    });
    assert.equal(dupStaff.status, 409);

    const wrongLogin = await api('/api/staff-auth/login', {
      method: 'POST',
      body: { cafeSlug: cafe1.slug, username: 'anita1', password: 'wrong' },
    });
    assert.equal(wrongLogin.status, 401);

    const loginRes = await api('/api/staff-auth/login', {
      method: 'POST',
      body: { cafeSlug: cafe1.slug, username: 'anita1', password: 'StaffPassword123' },
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.cookie);
    assert.equal(loginRes.data.staff.passwordHash, undefined);
    const staffCookie = loginRes.cookie;

    // Staff cookie must NOT grant access to owner dashboard
    const ownerDashAttempt = await api('/api/cafe/dashboard', { cookie: staffCookie });
    assert.equal(ownerDashAttempt.status, 401);

    // Staff can stamp without entering a PIN and it records under their account
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    await Card.updateOne({ cardToken: customerToken }, { $set: { lastStampedAt: twoHoursAgo } });
    const stampRes = await api(`/api/staff/cards/${customerToken}/stamp`, {
      method: 'POST',
      cookie: staffCookie,
      body: {},
    });
    assert.equal(stampRes.status, 200);
    assert.equal(stampRes.data.card.stamps, 1);

    const myStats = await api('/api/staff-auth/my-stats', { cookie: staffCookie });
    assert.equal(myStats.status, 200);
    assert.deepEqual(myStats.data.stats, {
      stampsMarked: 1,
      rewardsRedeemed: 0,
      totalMarked: 1,
    });

    // Staff from cafe1 cannot stamp a card belonging to cafe2
    const joinCafe2 = await api(`/api/join/${cafe2.slug}`, {
      method: 'POST',
      body: { name: 'Leo', phone: '9111122222' },
    });
    const cafe2Token = joinCafe2.data.card.cardToken;
    const crossCafe = await api(`/api/staff/cards/${cafe2Token}/stamp`, {
      method: 'POST',
      cookie: staffCookie,
      body: {},
    });
    assert.equal(crossCafe.status, 403);

    // Removing the staff account immediately invalidates their session
    const delRes = await api(`/api/cafe/staff/${staffId}`, {
      method: 'DELETE',
      cookie: cafe1Cookie,
    });
    assert.equal(delRes.status, 200);

    const afterDelete = await api('/api/staff-auth/me', { cookie: staffCookie });
    assert.equal(afterDelete.status, 401);
  });

  it('rate-limits repeated wrong PIN attempts', async () => {
    let hit429 = false;
    for (let i = 0; i < 16; i += 1) {
      const res = await api(`/api/staff/cards/${customerToken}/stamp`, {
        method: 'POST',
        body: { pin: '000000' },
      });
      if (res.status === 429) {
        hit429 = true;
        break;
      }
      assert.equal(res.status, 401);
    }
    assert.equal(hit429, true, 'expected pinLimiter to return 429 after repeated wrong PINs');
  });
});
