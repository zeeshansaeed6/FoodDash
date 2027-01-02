// Spin-the-wheel prizes, in wheel order. The server picks the prize and credits the coins.
export const SPIN_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export const SPIN_REWARDS = [
  { id: 'coins500', label: '+500 Coins', color: '#ff4757', desc: 'Added ₹250 to DashCoins Wallet!', type: 'coins', amount: 500 },
  { id: 'spin70', label: '70% MEGA', color: '#3742fa', desc: 'Code: MEGA70 (70% OFF up to ₹250, one order)', type: 'coupon', code: 'MEGA70' },
  { id: 'freedel', label: 'Free Delivery', color: '#2ed573', desc: 'Code: FREEDEL (Free express delivery pass)', type: 'coupon', code: 'FREEDEL' },
  { id: 'coins150', label: '+150 Coins', color: '#ffa502', desc: 'Added ₹75 to DashCoins Wallet!', type: 'coins', amount: 150 },
  { id: 'goldvip', label: '1-Mo Gold', color: '#8b5cf6', desc: 'Free delivery on every order for 30 days, no code needed', type: 'coupon', code: 'VIPGOLD' },
  { id: 'dessert', label: 'Free Dessert', color: '#ec4899', desc: 'Code: FREESWEET (one free waffle or brownie, where a restaurant sells them)', type: 'coupon', code: 'FREESWEET' },
  { id: 'flat40', label: '40% OFF', color: '#06b6d4', desc: 'Code: PARTY40 (40% OFF up to ₹200, on orders above ₹599)', type: 'coupon', code: 'PARTY40' },
  { id: 'coins50', label: '+50 Coins', color: '#eab308', desc: 'Added ₹25 to DashCoins Wallet!', type: 'coins', amount: 50 }
];
