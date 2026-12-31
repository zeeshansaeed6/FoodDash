import crypto from 'crypto';
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../server/index.js';
import { calculateBill } from '../shared/pricing.js';

const call = (method, url, token, body) => {
  const req = request(app)[method](url);
  if (token) req.set('Authorization', `Bearer ${token}`);
  return req.send(body);
};

async function signUp() {
  const email = `${crypto.randomUUID()}@example.com`;
  return (await call('post', '/api/auth/register', null, { name: 'User', email, password: 'secret1' })).body.token;
}

describe('Closed kitchens and sold-out dishes', () => {
  let owner, customer, restaurant, soup, rice;

  const url = (path = '') => `/api/restaurants/${restaurant.id}${path}`;
  const setOpen = (isOutletOpen, token = owner) => call('put', url('/settings'), token, { isOutletOpen });
  const setSoldOut = (dish, isOutOfStock) => call('put', url('/stock'), owner, { itemId: dish.id, isOutOfStock });
  const order = (dishes, restaurantId = restaurant.id) => call('post', '/api/orders', customer, {
    restaurantId,
    items: dishes.map(dish => ({ id: dish.id, qty: 1 })),
    grandTotal: calculateBill({ itemTotal: dishes.reduce((sum, dish) => sum + dish.price, 0) }).grandTotal
  });
  const coins = async () => (await call('get', '/api/auth/me', customer)).body.user.dashCoins;

  beforeAll(async () => {
    [owner, customer] = await Promise.all([signUp(), signUp()]);
    restaurant = (await call('post', '/api/restaurants', owner, { name: 'Zed Kitchen', cityId: 'pune', cityName: 'Pune', cuisines: 'Indian' })).body.restaurant;
    soup = restaurant.menu.Recommended[0];
    rice = (await call('post', url('/menu'), owner, { name: 'Zedrice', price: 120, category: 'Recommended' })).body.item;
  });

  it('takes no orders while the kitchen is closed', async () => {
    expect((await setOpen(false, customer)).status).toBe(403);
    await setOpen(false);
    const refused = await order([soup]);
    expect(refused.status).toBe(400);
    expect(refused.body.message).toContain('Zed Kitchen is not taking orders');
    expect((await order([soup], `0${restaurant.id}`)).status).toBe(400);
    expect((await call('get', '/api/orders', customer)).body.orders).toEqual([]);
    expect(await coins()).toBe(250);

    await setOpen(true);
    expect((await order([soup])).status).toBe(201);
  });

  it('refuses sold-out dishes by name and still sells the rest', async () => {
    await setSoldOut(rice, true);
    const refused = await order([soup, rice]);
    expect(refused.status).toBe(400);
    expect(refused.body.message).toContain('Sold out: Zedrice.');
    expect((await order([soup])).status).toBe(201);

    await setSoldOut(rice, false);
    expect((await order([soup, rice])).status).toBe(201);
  });

  it('tells customers before they order', async () => {
    await setSoldOut(rice, true);
    await setOpen(false);
    // Found without naming its city, as the owner's dashboard asks for it
    const seen = (await call('get', url())).body.restaurant;
    expect(seen.isOutletOpen).toBe(false);
    expect(seen.menu.Recommended.map(dish => dish.isSoldOut)).toEqual([false, true]);
    const listed = (await call('get', '/api/restaurants?cityId=pune&cityName=Pune')).body.restaurants;
    expect(listed.find(r => r.id === restaurant.id).isOutletOpen).toBe(false);
    expect(listed.filter(r => r.id !== restaurant.id).every(r => r.isOutletOpen)).toBe(true);
  });

  it('keeps them out of the AI suggestions', async () => {
    const suggested = async () => (await call('post', '/api/ai/concierge', null, { prompt: 'zedrice', cityId: 'pune', cityName: 'Pune' }))
      .body.topDishes.some(({ dish }) => dish.id === rice.id);
    await setOpen(true);
    await setSoldOut(rice, false);
    expect(await suggested()).toBe(true);
    await setSoldOut(rice, true);
    expect(await suggested()).toBe(false);
    await setSoldOut(rice, false);
    await setOpen(false);
    expect(await suggested()).toBe(false);
  });

  it('still allows table bookings, which are for later', async () => {
    const res = await call('post', '/api/reservations/book', customer, {
      restaurantId: restaurant.id, date: '2030-01-01', timeSlot: '7:30 PM', guests: 2, preOrderedItems: [{ id: rice.id, quantity: 1 }]
    });
    expect(res.status).toBe(201);
  });
});
