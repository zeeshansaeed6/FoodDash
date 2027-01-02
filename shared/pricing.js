// ============================================================
// FoodDash — Pricing rules, used by both the cart and the server
// The cart uses them to show a price. The server uses them to set it.
// ============================================================

// Dish customization
export const SIZE_OPTIONS = [
  { label: 'Solo / Small', rate: 0, desc: 'Light portion for 1' },
  { label: 'Regular', rate: 0, desc: 'Standard authentic portion' },
  { label: 'Medium Feast (+35%)', rate: 0.35, desc: 'Generous serving for 1-2' },
  { label: 'Jumbo Party Pack (+70%)', rate: 0.7, desc: 'Feast pack for sharing' }
];

export const STYLE_OPTIONS = [
  { id: 'classic', label: 'Classic Traditional', price: 0, desc: 'Chef’s original master recipe' },
  { id: 'multigrain', label: 'Whole Wheat / Multigrain', price: 20, desc: 'High fiber, healthy wholesome base' },
  { id: 'cheeseburst', label: 'Double Cheese Burst', price: 59, desc: 'Rich molten cheese center' },
  { id: 'keto', label: 'Keto / Low Carb', price: 35, desc: 'Grain-free, high protein base' }
];

export const DIP_OPTIONS = [
  { id: 'garlic-aioli', name: 'Garlic Truffle Aioli Dip', price: 29, kcal: 65, icon: '🧄' },
  { id: 'peri-mayo', name: 'Zesty Peri-Peri Mayo', price: 25, kcal: 70, icon: '🌶️' },
  { id: 'mint-chutney', name: 'Fresh Mint & Coriander Chutney', price: 19, kcal: 25, icon: '🌿' },
  { id: 'cheese-queso', name: 'Warm Molten Cheddar Queso', price: 35, kcal: 85, icon: '🧀' },
  { id: 'bbq-sauce', name: 'Smoky Chipotle BBQ Glaze', price: 29, kcal: 45, icon: '🍯' }
];

export const addonOptions = (isVeg) => [
  { id: 'cheese', name: 'Extra Molten Mozzarella / Cheese Blend', price: 49, kcal: 90, protein: 5 },
  { id: 'protein', name: isVeg ? 'Crispy Garlic Paneer Cubes' : 'Tender Grilled Chicken Tikka Strips', price: 69, kcal: 110, protein: 12 },
  { id: 'mushrooms', name: 'Sautéed Butter Herb Mushrooms & Sweet Corn', price: 45, kcal: 50, protein: 3 },
  { id: 'crunch', name: 'Crispy Fried Onion Shallots & Jalapenos', price: 25, kcal: 40, protein: 1 },
  { id: 'dryfruits', name: 'Toasted Cashew Nuts & Almond Flakes', price: 39, kcal: 80, protein: 4 },
  { id: 'beverage', name: 'Chilled Artisanal Masala Soda / Beverage', price: 45, kcal: 70, protein: 0 }
];

export const sizePrice = (basePrice, size) => Math.round(basePrice * size.rate);

// Returns { unitPrice, extras } for a dish with the chosen options, or null if an option does not exist
export function priceCustomization(item, { size, style, dips = [], addons = [] }) {
  const pick = (options, ids) => [...new Set(ids)].map(id => options.find(option => option.id === id));
  const chosenSize = SIZE_OPTIONS.find(option => option.label === size);
  const chosenStyle = STYLE_OPTIONS.find(option => option.label === style);
  const extras = [...pick(DIP_OPTIONS, dips), ...pick(addonOptions(item.isVeg), addons)];
  if (!chosenSize || !chosenStyle || extras.includes(undefined)) return null;

  const extrasTotal = extras.reduce((sum, extra) => sum + extra.price, 0);
  return {
    unitPrice: item.price + sizePrice(item.price, chosenSize) + chosenStyle.price + extrasTotal,
    extras: extras.map(extra => extra.name.split('/')[0].trim())
  };
}

// Coupons
export const PROMOS = [
  { code: 'WELCOME50', title: 'Flat ₹50 OFF', desc: 'On orders above ₹199', discount: 50, minOrder: 199 },
  { code: 'TASTY20', title: '20% OFF up to ₹120', desc: 'On orders above ₹250', discountPercent: 20, maxDiscount: 120, minOrder: 250 },
  { code: 'FREEDEL', title: 'Free Delivery', desc: 'Free delivery on orders above ₹199', discount: 25, minOrder: 199 },
  { code: 'PARTY40', title: '40% OFF up to ₹200', desc: 'On party orders above ₹599', discountPercent: 40, maxDiscount: 200, minOrder: 599 },
  { code: 'FLAT100', title: 'Flat ₹100 OFF', desc: 'Special weekend deal on orders above ₹399', discount: 100, minOrder: 399 },
  { code: 'SPIN50', title: '50% OFF up to ₹150', desc: 'Lucky Spin deal', discountPercent: 50, maxDiscount: 150, minOrder: 0 }
];

// Coupons that only the person who won them in the daily spin can use, once each
export const PRIZE_PROMOS = [
  { code: 'MEGA70', title: '70% OFF up to ₹250', discountPercent: 70, maxDiscount: 250, minOrder: 0 },
  { code: 'FREESWEET', title: 'Free waffle or brownie', freeDish: /waffle|brownie/i, minOrder: 0 }
];

// The other spin prize: no delivery fee for a while. It needs no code at checkout.
export const FREE_DELIVERY_PASS = 'VIPGOLD';
export const FREE_DELIVERY_PASS_MS = 30 * 24 * 60 * 60 * 1000;

// `prizes` is what the customer has won: { MEGA70: true, FREESWEET: true, VIPGOLD: <when it ends> }
export const hasFreeDelivery = (prizes = {}) => (prizes[FREE_DELIVERY_PASS] || 0) > Date.now();

// `items` are the dishes in the order, needed for a free-dish coupon
export function checkPromo(code, itemTotal, { prizes = {}, items = [] } = {}) {
  const wanted = String(code || '').toUpperCase().trim();
  if (wanted === FREE_DELIVERY_PASS) {
    return { success: false, message: hasFreeDelivery(prizes)
      ? 'Your free delivery is already on this order. No code needed.'
      : `${wanted} is a daily spin prize. Win it to get free delivery.` };
  }
  const prize = PRIZE_PROMOS.find(p => p.code === wanted);
  if (prize && !prizes[wanted]) {
    return { success: false, message: `${wanted} is a daily spin prize. Win it to use it.` };
  }
  const promo = prize || PROMOS.find(p => p.code === wanted);
  if (!promo) {
    return { success: false, message: `Invalid coupon code "${wanted}"` };
  }
  if (itemTotal < promo.minOrder) {
    return {
      success: false,
      message: `Coupon "${wanted}" requires minimum cart value of ₹${promo.minOrder} (Add ₹${promo.minOrder - itemTotal} more)`
    };
  }
  let discount;
  if (promo.freeDish) {
    const free = items.filter(item => promo.freeDish.test(item.name)).map(item => item.price);
    if (free.length === 0) {
      return { success: false, message: `Add a waffle or brownie to use ${wanted}` };
    }
    discount = Math.min(...free);
  } else {
    discount = promo.discount ?? Math.min(promo.maxDiscount, Math.round(itemTotal * promo.discountPercent / 100));
  }
  return { success: true, code: wanted, discount, message: `🎉 Coupon "${wanted}" applied! You saved ₹${discount}` };
}

// Bill
export const COINS_PER_RUPEE = 2;
export const SPEED_FEES = { standard: 0, priority: 29, eco: -10 };

// `coins` is the balance the customer wants to redeem from, or 0
export function calculateBill({ itemTotal, deliverySpeed = 'standard', isGiftPackaging = false, tip = 0, couponCode = '', coins = 0, prizes = {}, items = [] }) {
  const promo = couponCode ? checkPromo(couponCode, itemTotal, { prizes, items }) : null;
  const bill = {
    itemTotal,
    deliveryFee: itemTotal > 199 || hasFreeDelivery(prizes) ? 0 : 25,
    speedFee: SPEED_FEES[deliverySpeed],
    giftFee: isGiftPackaging ? 15 : 0,
    tax: Math.round(itemTotal * 0.05),
    platformFee: 6,
    tip,
    couponCode: promo?.success ? promo.code : '',
    couponDiscount: promo?.success ? promo.discount : 0,
    coinsDiscount: Math.min(Math.floor(coins / COINS_PER_RUPEE), Math.round(itemTotal * 0.3))
  };
  bill.discount = bill.couponDiscount + bill.coinsDiscount;
  bill.grandTotal = Math.max(0, itemTotal + bill.deliveryFee + bill.speedFee + bill.giftFee + bill.tax + bill.platformFee + tip - bill.discount);
  return bill;
}
