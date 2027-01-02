import crypto from 'crypto';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../server/index.js';
import { getRestaurantsForLocation } from '../server/menus.js';
import { calculateBill, checkPromo, priceCustomization } from '../shared/pricing.js';
import { db } from '../server/db.js';
import { SPIN_REWARDS, SPIN_COOLDOWN_MS } from '../shared/spinRewards.js';
import { FITMEAL_PLANS, MYSTERY_TIERS, fitMealItem, mysteryBoxItem } from '../shared/specialItems.js';
import { foodReels } from '../src/data/foodReelsData.js';

const call = (method, url, token, body) => {
  const req = request(app)[method](url);
  if (token) req.set('Authorization', `Bearer ${token}`);
  return req.send(body);
};

async function signUp() {
  const email = `${crypto.randomUUID()}@example.com`;
  return (await call('post', '/api/auth/register', null, { name: 'Diner', email, password: 'secret1' })).body.token;
}

const firstDish = (restaurant) => Object.values(restaurant.menu).flat()[0];
const plain = { size: 'Regular', style: 'Classic Traditional', dips: [], addons: [] };

// A dish of exactly ₹329, so expected totals can be written out: tax 16, platform fee 6, free delivery
const DISH = { restaurantId: 77, items: [{ id: 'swipe-1', qty: 1 }] };

let token;
beforeEach(async () => { token = await signUp(); });
const order = (body) => call('post', '/api/orders', token, body);
const coins = async () => (await call('get', '/api/auth/me', token)).body.user.dashCoins;

describe('Order prices', () => {
  it('ignores prices, names and discounts sent by the browser', async () => {
    const forged = {
      ...DISH, restaurantName: 'Fake', itemTotal: 1, tax: 0, discount: 300, grandTotal: 1,
      items: [{ id: 'swipe-1', qty: 1, name: 'Fake', price: 1, unitPrice: 1 }]
    };
    const rejected = await order(forged);
    expect(rejected.status).toBe(409);
    expect(rejected.body).toMatchObject({ code: 'PRICE_CHANGED', bill: { itemTotal: 329, grandTotal: 351 } });
    expect((await call('get', '/api/orders', token)).body.orders).toEqual([]);

    const placed = await order({ ...forged, grandTotal: 351 });
    expect(placed.status).toBe(201);
    expect(placed.body.order).toMatchObject({
      restaurantName: 'Taste Match Kitchen',
      items: [{ name: 'Truffle Mushroom Double Cheese Smash Burger', price: 329, unitPrice: 329 }],
      bill: { itemTotal: 329, tax: 16, discount: 0, grandTotal: 351 }
    });
  });

  it.each([
    ['no items', { items: [] }],
    ['an unknown dish', { items: [{ id: 'nope', qty: 1 }] }],
    ['a dish from another restaurant', { restaurantId: 88 }],
    ['a broken item', { items: [null] }],
    ['a negative quantity', { items: [{ id: 'swipe-1', qty: -1 }] }],
    ['part of a dish', { items: [{ id: 'swipe-1', qty: 0.1 }] }],
    ['a quantity in text', { items: [{ id: 'swipe-1', qty: '1' }] }],
    ['too many', { items: [{ id: 'swipe-1', qty: 100 }] }],
    ['a negative tip', { tip: -300 }],
    ['an unknown delivery speed', { deliverySpeed: 'constructor' }],
    ['an unknown coupon', { couponCode: 'FREE' }],
    ['a coupon below its minimum', { couponCode: 'PARTY40' }],
    ['an unknown add-on', { items: [{ id: 'swipe-1', qty: 1, customization: { options: { ...plain, addons: ['gold'] } } }] }],
    ['malformed options', { items: [{ id: 'swipe-1', qty: 1, customization: { options: { ...plain, dips: 'x' } } }] }],
    ['a malformed city', { cityName: {} }]
  ])('refuses an order with %s', async (_, change) => {
    const res = await order({ ...DISH, grandTotal: 351, ...change });
    expect(res.status).toBe(400);
    expect(res.body.message).toBeTruthy();
  });

  it('prices every fee, option and coupon the way the cart shows it', async () => {
    const options = { ...plain, size: 'Medium Feast (+35%)', style: 'Double Cheese Burst', dips: ['peri-mayo', 'peri-mayo'], addons: ['cheese'] };
    const unitPrice = 329 + 115 + 59 + 25 + 49;
    expect(priceCustomization({ price: 329, isVeg: true }, options).unitPrice).toBe(unitPrice);

    const extras = { deliverySpeed: 'priority', isGiftPackaging: true, tip: 50, couponCode: 'TASTY20' };
    const { grandTotal } = calculateBill({ itemTotal: unitPrice * 2, ...extras });
    expect(grandTotal).toBe(1154 + 29 + 15 + 58 + 6 + 50 - 120);

    const res = await order({ restaurantId: 77, items: [{ id: 'swipe-1', qty: 2, customization: { totalPrice: 1, options } }], ...extras, grandTotal });
    expect(res.status).toBe(201);
    expect(res.body.order.items[0].customization.addons).toEqual(['Zesty Peri-Peri Mayo', 'Extra Molten Mozzarella']);
  });

  it('uses the menu of the right city', async () => {
    for (const [cityId, cityName] of [['bangalore', 'Bangalore'], ['mumbai', 'Mumbai']]) {
      const restaurant = getRestaurantsForLocation(cityId, cityName)[0];
      const dish = firstDish(restaurant);
      const { grandTotal } = calculateBill({ itemTotal: dish.price });
      const res = await order({ restaurantId: restaurant.id, cityId, cityName, items: [{ id: dish.id, qty: 1 }], grandTotal });
      expect(res.body.order).toMatchObject({ restaurantName: restaurant.name, items: [{ name: dish.name, price: dish.price }] });
    }
  });

  it('accepts dishes sold outside restaurant menus', async () => {
    const reel = foodReels[0].dish;
    const specials = [[88, mysteryBoxItem(MYSTERY_TIERS[2], 'veg')], [99, fitMealItem('keto', 3)], [reel.restaurantId, reel]];
    for (const [restaurantId, item] of specials) {
      const { grandTotal } = calculateBill({ itemTotal: item.price });
      expect((await order({ restaurantId, items: [{ id: item.id, qty: 1 }], grandTotal })).status).toBe(201);
    }
    expect(FITMEAL_PLANS.keto[3].price).toBe(299);
  });

  it('checks coupon minimums', () => {
    expect(checkPromo('flat100', 399)).toMatchObject({ success: true, discount: 100 });
    expect(checkPromo('FLAT100', 398).success).toBe(false);
    expect(checkPromo({}, 999).success).toBe(false);
  });

  it('does not let a merchant set a price below ₹1', async () => {
    const { restaurant } = (await call('post', '/api/restaurants', token, { name: 'Mine', cuisines: 'Indian' })).body;
    for (const price of [-50, 'free']) {
      expect((await call('post', `/api/restaurants/${restaurant.id}/menu`, token, { name: 'Dal', price })).status).toBe(400);
    }
  });

  it('prices dishes pre-ordered with a table', async () => {
    const booking = { restaurantId: 77, date: '2030-01-01', timeSlot: '7:30 PM', guests: 2, preOrderTotal: 1, depositPaid: 5000 };
    const book = (preOrderedItems) => call('post', '/api/reservations/book', token, { ...booking, preOrderedItems });
    const { reservation } = (await book([{ id: 'swipe-1', price: 1, quantity: 2 }])).body;
    expect(reservation).toMatchObject({ preOrderTotal: 658, depositPaid: 0, preOrderedItems: [{ price: 329, quantity: 2 }] });
    expect((await book([{ id: 'nope', quantity: 1 }])).status).toBe(400);
    expect((await book([])).status).toBe(201);
  });
});

describe('DashCoins', () => {
  afterEach(() => vi.useRealTimers());

  it('are held by the server and can be spent once', async () => {
    expect(await coins()).toBe(250);
    // 30% of ₹329 is ₹99, which costs 198 coins
    const first = await order({ ...DISH, redeemCoins: true, grandTotal: 351 - 99 });
    expect(first.body).toMatchObject({ success: true, dashCoins: 52, order: { bill: { coinsDiscount: 99 } } });

    const again = await order({ ...DISH, redeemCoins: true, dashCoins: 9999, grandTotal: 351 - 99 });
    expect(again.status).toBe(409);
    expect(again.body.bill.coinsDiscount).toBe(26);
    expect(await coins()).toBe(52);
  });

  it('cannot be set from the profile', async () => {
    await call('put', '/api/auth/profile', token, { name: 'X', dashCoins: 99999 });
    await call('put', '/api/auth/settings', token, { dashCoins: 99999 });
    expect(await coins()).toBe(250);
  });

  it('come from one spin a day', async () => {
    expect((await call('post', '/api/user/spin')).status).toBe(401);
    const { rewardIndex, dashCoins } = (await call('post', '/api/user/spin', token)).body;
    expect(dashCoins).toBe(250 + (SPIN_REWARDS[rewardIndex].amount || 0));
    expect((await call('post', '/api/user/spin', token)).status).toBe(429);
    expect(await coins()).toBe(dashCoins);

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + SPIN_COOLDOWN_MS + 1000 });
    expect((await call('post', '/api/user/spin', token)).status).toBe(200);
  });
});

describe('Spin prize coupons', () => {
  const dessert = [{ name: 'Belgian Chocolate Waffle', price: 180 }, { name: 'Brownie Bomb Sundae', price: 210 }];

  it('are refused to anyone who has not won them', async () => {
    expect(checkPromo('MEGA70', 500).success).toBe(false);
    expect(checkPromo('FREESWEET', 500, { items: dessert }).success).toBe(false);
    expect((await order({ ...DISH, couponCode: 'MEGA70', grandTotal: 101 })).status).toBe(400);
  });

  it('take off what they promise', () => {
    expect(checkPromo('mega70', 300, { prizes: { MEGA70: true } }).discount).toBe(210);
    expect(checkPromo('MEGA70', 900, { prizes: { MEGA70: true } }).discount).toBe(250);
    const won = { prizes: { FREESWEET: true } };
    expect(checkPromo('FREESWEET', 390, { ...won, items: dessert }).discount).toBe(180);
    expect(checkPromo('FREESWEET', 329, { ...won, items: [{ name: 'Biryani', price: 329 }] }).success).toBe(false);
  });

  it('give free delivery until the pass ends', () => {
    expect(calculateBill({ itemTotal: 100, prizes: { VIPGOLD: Date.now() + 1000 } }).deliveryFee).toBe(0);
    expect(calculateBill({ itemTotal: 100, prizes: { VIPGOLD: Date.now() - 1000 } }).deliveryFee).toBe(25);
  });

  it('work once, on the account that won them', async () => {
    const me = (await call('get', '/api/auth/me', token)).body.user;
    db.updateUser(me.id, { prizes: { MEGA70: true } });
    // ₹329 + ₹16 tax + ₹6 platform fee − ₹230
    const first = await order({ ...DISH, couponCode: 'MEGA70', grandTotal: 121 });
    expect(first.body).toMatchObject({ success: true, prizes: {}, order: { bill: { couponDiscount: 230 } } });
    expect((await order({ ...DISH, couponCode: 'MEGA70', grandTotal: 121 })).status).toBe(400);
  });
});
