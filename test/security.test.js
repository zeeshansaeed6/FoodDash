import crypto from 'crypto';
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../server/index.js';
import { config } from '../server/config.js';
import { esc } from '../src/utils/escapeHtml.js';

const call = (method, url, token, body) => {
  const req = request(app)[method](url);
  if (token) req.set('Authorization', `Bearer ${token}`);
  return req.send(body);
};

async function signUp(name) {
  const email = `${name}-${crypto.randomUUID()}@example.com`;
  const res = await call('post', '/api/auth/register', null, { name, email, password: 'secret1' });
  expect(res.body.success).toBe(true);
  return { ...res.body.user, email, token: res.body.token };
}

beforeEach(() => { config.demoMode = false; });

describe('Sign-in', () => {
  it('signs up and signs in with email, ignoring letter case', async () => {
    const user = await signUp('case');
    const ok = await call('post', '/api/auth/login', null, { email: user.email.toUpperCase(), password: 'secret1' });
    expect(ok.body.user.id).toBe(user.id);
    expect((await call('post', '/api/auth/login', null, { email: user.email, password: 'wrong-1' })).body.success).toBe(false);
    expect((await call('post', '/api/auth/register', null, { email: user.email, password: 'secret1' })).body.success).toBe(false);
  });

  it('answers malformed input with 400 instead of crashing', async () => {
    expect((await call('post', '/api/auth/register', null, { email: ['a@b.co'], password: 123456 })).status).toBe(400);
    expect((await call('post', '/api/auth/login', null, { email: {}, password: [] })).status).toBe(400);
    const badJson = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{');
    expect(badJson.status).toBe(400);
    expect(badJson.body.success).toBe(false);
  });

  it('never gives out OTPs outside demo mode', async () => {
    const res = await call('post', '/api/auth/send-otp', null, { phone: '9000000001' });
    expect(res.status).toBe(503);
    expect(res.body).not.toHaveProperty('devOtp');
  });

  it('has no universal OTP and stops after five wrong guesses', async () => {
    config.demoMode = true;
    const phone = '9000000002';
    let { devOtp } = (await call('post', '/api/auth/send-otp', null, { phone })).body;
    while (devOtp === '1234') ({ devOtp } = (await call('post', '/api/auth/send-otp', null, { phone })).body);
    for (let i = 0; i < 5; i++) {
      expect((await call('post', '/api/auth/verify-otp', null, { phone, otp: '1234' })).body.success).toBe(false);
    }
    expect((await call('post', '/api/auth/verify-otp', null, { phone, otp: devOtp })).body.success).toBe(false);
  });

  it('rejects tokens signed with another secret', async () => {
    const user = await signUp('forged');
    const forged = jwt.sign({ id: user.id }, 'guessed-secret');
    expect((await call('get', '/api/auth/me', forged)).status).toBe(401);
    expect((await call('get', '/api/auth/me', user.token)).status).toBe(200);
  });

  it('does not let a profile take over another account\'s email', async () => {
    const [a, b] = [await signUp('a'), await signUp('b')];
    expect((await call('put', '/api/auth/profile', b.token, { email: a.email })).status).toBe(409);
  });
});

describe('Google sign-in', () => {
  const keys = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const claims = { sub: 'g-1', email: 'g1@example.com', email_verified: true, name: 'G' };
  const sign = (payload, { key = keys.privateKey, ...options } = {}) => jwt.sign(payload, key, {
    algorithm: 'RS256', keyid: 'test-key', audience: 'client-1', issuer: 'https://accounts.google.com', expiresIn: '1h', ...options
  });
  const google = (credential) => call('post', '/api/auth/google', null, { credential });

  beforeEach(() => {
    config.googleClientId = 'client-1';
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ 'test-key': keys.publicKey }) }));
  });
  afterEach(() => {
    config.googleClientId = null;
    vi.unstubAllGlobals();
  });

  it('accepts a valid token and finds the same account again', async () => {
    const first = await google(sign(claims));
    expect(first.status).toBe(200);
    expect((await google(sign(claims))).body.user.id).toBe(first.body.user.id);
  });

  it('rejects forged, foreign, expired and unverified tokens, and plain emails', async () => {
    const other = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    });
    const bad = [
      sign(claims, { key: other.privateKey }),
      sign(claims, { audience: 'someone-else' }),
      sign(claims, { issuer: 'https://evil.example' }),
      sign(claims, { expiresIn: -10 }),
      sign(claims, { keyid: 'unknown' }),
      sign({ ...claims, email_verified: false }),
      'not-a-token'
    ];
    for (const credential of bad) expect((await google(credential)).status).toBe(401);
    expect((await call('post', '/api/auth/google', null, { email: 'g1@example.com', name: 'G' })).status).toBe(401);
  });

  it('does not merge into an existing password account', async () => {
    const user = await signUp('victim');
    expect((await google(sign({ ...claims, sub: 'g-2', email: user.email }))).status).toBe(409);
  });

  it('is off when no client ID is set', async () => {
    config.googleClientId = null;
    expect((await google(sign(claims))).status).toBe(503);
  });
});

describe('Access control', () => {
  let owner, customer, rider, stranger, restaurant, driver;

  const placeOrder = async () => (await call('post', '/api/orders', customer.token, {
    restaurantId: restaurant.id, restaurantName: restaurant.name, deliveryAddress: 'Secret Street 1',
    items: [{ id: restaurant.menu.Recommended[0].id, qty: 1 }], grandTotal: 299 + 15 + 6
  })).body.order;
  const act = (order, action, token) => call('put', `/api/orders/${order.id}/delivery-action`, token, { action });

  beforeAll(async () => {
    config.demoMode = false;
    [owner, customer, rider, stranger] = await Promise.all(['owner', 'customer', 'rider', 'stranger'].map(signUp));
    restaurant = (await call('post', '/api/restaurants', owner.token, { name: 'Mine', cityName: 'Pune', cuisines: 'Indian' })).body.restaurant;
    driver = (await call('post', '/api/drivers/register', rider.token, { name: 'Rider', phone: '9111111111' })).body.driver;
  });

  it('requires sign-in on every private route', async () => {
    const routes = [
      ['post', '/api/orders'], ['get', '/api/orders'], ['get', '/api/orders/merchant/all'], ['put', '/api/orders/x/status'],
      ['get', '/api/orders/delivery/feed'], ['put', '/api/orders/x/delivery-action'], ['put', '/api/orders/x/driver-location'],
      ['get', '/api/orders/x/track'], ['get', '/api/orders/x'],
      ['get', '/api/drivers'], ['post', '/api/drivers/register'], ['get', '/api/drivers/x'], ['put', '/api/drivers/x/status'],
      ['post', '/api/reservations/book'], ['get', '/api/reservations/user'], ['get', '/api/reservations/restaurant/1'],
      ['get', '/api/reservations/x'], ['patch', '/api/reservations/x/cancel'], ['patch', '/api/reservations/x/status'],
      ['post', '/api/restaurants'], ['post', '/api/restaurants/1/menu'], ['delete', '/api/restaurants/1/menu/1'],
      ['get', '/api/restaurants/merchant/all'], ['put', '/api/restaurants/1/settings'], ['put', '/api/restaurants/1/stock'],
      ['get', '/api/restaurants/1/analytics']
    ];
    for (const [method, url] of routes) {
      expect((await call(method, url)).status, `${method} ${url}`).toBe(401);
    }
  });

  it('lets only the owner manage a restaurant', async () => {
    const base = `/api/restaurants/${restaurant.id}`;
    for (const [method, url, body] of [
      ['post', `${base}/menu`, { name: 'Dish', price: 10, category: 'Starters' }],
      ['put', `${base}/settings`, { prepTime: '10 min' }],
      ['put', `${base}/stock`, { itemId: 1, isOutOfStock: true }],
      ['get', `${base}/analytics`],
      ['get', `/api/reservations/restaurant/${restaurant.id}`]
    ]) {
      expect((await call(method, url, stranger.token, body)).status, url).toBe(403);
      expect((await call(method, url, owner.token, body)).body.success, url).toBe(true);
    }
    // Built-in sample restaurants belong to nobody outside demo mode
    expect((await call('put', '/api/restaurants/1/settings', owner.token, {})).status).toBe(403);
    expect((await call('get', '/api/restaurants/merchant/all', stranger.token)).body.restaurants).toEqual([]);
    expect((await call('get', '/api/restaurants/merchant/all', owner.token)).body.restaurants).toHaveLength(1);
  });

  it('keeps malformed restaurants from breaking the public list', async () => {
    expect((await call('post', '/api/restaurants', owner.token, { name: 'Bad', cityName: { a: 1 } })).status).toBe(400);
    const list = await call('get', '/api/restaurants');
    expect(list.status).toBe(200);
    expect(JSON.stringify(list.body)).not.toContain('ownerId');
  });

  it('shows an order only to its customer, restaurant and rider', async () => {
    const order = await placeOrder();
    expect(order.userId).toBe(customer.id);
    for (const path of ['', '/track']) {
      const url = `/api/orders/${order.id}${path}`;
      expect((await call('get', url, stranger.token)).status).toBe(403);
      expect((await call('get', url, rider.token)).status).toBe(403);
      expect((await call('get', url, customer.token)).status).toBe(200);
      expect((await call('get', url, owner.token)).status).toBe(200);
    }
    expect((await call('get', '/api/orders/merchant/all', stranger.token)).body.orders).toEqual([]);
    expect((await call('put', `/api/orders/${order.id}/status`, customer.token, { status: 'delivered' })).status).toBe(403);
    expect((await call('put', `/api/orders/${order.id}/status`, owner.token, { status: '<b>' })).status).toBe(400);
    expect((await call('put', `/api/orders/${order.id}/status`, owner.token, { status: 'preparing' })).status).toBe(200);
  });

  it('does not reveal other people\'s orders in the support chat', async () => {
    const order = await placeOrder();
    for (const token of [null, stranger.token]) {
      const res = await call('post', '/api/orders/support/chat', token, { message: 'where is my order', activeOrderId: order.id });
      expect(res.body.success).toBe(true);
      expect(res.body.reply).not.toContain(order.id);
    }
  });

  it('runs a delivery for the assigned rider only and pays once', async () => {
    const order = await placeOrder();
    expect((await call('get', '/api/orders/delivery/feed', stranger.token)).status).toBe(403);
    const open = (await call('get', '/api/orders/delivery/feed', rider.token)).body.orders.find(o => o.id === order.id);
    expect(JSON.stringify(open)).not.toMatch(/Secret Street|customer/i);

    const rival = await signUp('rival');
    await call('post', '/api/drivers/register', rival.token, { name: 'Rival', phone: '9222222222' });

    expect((await act(order, 'deliver', rider.token)).status).toBe(403);
    expect((await act(order, 'accept', stranger.token)).status).toBe(403);
    const accepted = await act(order, 'accept', rider.token);
    expect(accepted.body.order.deliveryAddress).toBe('Secret Street 1');
    expect((await act(order, 'accept', rival.token)).status).toBe(409);
    expect((await act(order, 'deliver', rival.token)).status).toBe(403);
    const location = { lat: 12, lng: 77 };
    expect((await call('put', `/api/orders/${order.id}/driver-location`, rival.token, location)).status).toBe(403);
    expect((await call('put', `/api/orders/${order.id}/driver-location`, rider.token, location)).status).toBe(200);

    expect((await act(order, 'pickup', rider.token)).status).toBe(200);
    expect((await act(order, 'deliver', rider.token)).status).toBe(200);
    expect((await act(order, 'deliver', rider.token)).status).toBe(409);
    const profile = (await call('get', `/api/drivers/${driver.id}`, rider.token)).body.driver;
    expect(profile.totalEarnings).toBe(driver.totalEarnings + 60);
    expect((await call('post', `/api/drivers/${driver.id}/earnings`, rider.token, { amount: 1000 })).status).toBe(404);
  });

  it('hides rider contact and licence details from others', async () => {
    const seen = (await call('get', `/api/drivers/${driver.id}`, stranger.token)).body.driver;
    for (const field of ['phone', 'email', 'licenseNumber', 'vehicleNumber', 'totalEarnings', 'userId']) {
      expect(seen).not.toHaveProperty(field);
    }
    expect((await call('put', `/api/drivers/${driver.id}/status`, stranger.token, { status: 'offline' })).status).toBe(403);
  });

  it('shows a booking only to the guest and the restaurant', async () => {
    const booking = (await call('post', '/api/reservations/book', customer.token, {
      restaurantId: restaurant.id, date: '2030-01-01', timeSlot: '7:00 PM', guests: 2, tableIds: ['T-1'], userId: stranger.id
    })).body.reservation;
    expect(booking.userId).toBe(customer.id);
    const url = `/api/reservations/${booking.id}`;
    expect((await call('get', url, stranger.token)).status).toBe(403);
    expect((await call('patch', `${url}/cancel`, stranger.token, {})).status).toBe(403);
    expect((await call('patch', `${url}/status`, customer.token, { status: 'seated' })).status).toBe(403);
    expect((await call('get', '/api/reservations/user', stranger.token)).body.reservations).toEqual([]);
    expect((await call('patch', `${url}/status`, owner.token, { status: 'seated' })).body.success).toBe(true);
    expect((await call('patch', `${url}/cancel`, customer.token, {})).body.success).toBe(true);
  });
});

describe('esc', () => {
  it('neutralises HTML in text and attributes', () => {
    expect(esc('<img src=x onerror="a(\'b\')">&')).toBe('&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
    expect(esc(null)).toBe('');
    expect(esc(0)).toBe('0');
  });
});
