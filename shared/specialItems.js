// ============================================================
// FoodDash — Dishes sold outside restaurant menus, with their prices
// ============================================================
import { foodReels } from '../src/data/foodReelsData.js';

// These features sell from their own kitchens rather than from a listed restaurant
export const TASTE_MATCH_KITCHEN = { id: 77, name: 'Taste Match Kitchen' };
export const MYSTERY_BOX_KITCHEN = { id: 88, name: 'Chef Curated Blind Box' };
export const FITMEAL_KITCHEN = { id: 99, name: 'FitMeal Kitchen' };

export const TASTE_MATCH_DISHES = [
  {
    id: 'swipe-1',
    name: 'Truffle Mushroom Double Cheese Smash Burger',
    restaurant: 'The Burger Den',
    price: 329,
    rating: 4.8,
    time: '20-25m',
    tags: ['🍔 Burger', '🧀 Cheesy', '🍄 Gourmet Truffle'],
    calories: '680 kcal',
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80',
    matchScore: '98% Taste Match 🔥',
    isVeg: true
  },
  {
    id: 'swipe-2',
    name: 'Charcoal Smoked Dum Hyderabadi Chicken Biryani',
    restaurant: 'Nawab Royal Kitchen',
    price: 379,
    rating: 4.9,
    time: '25-30m',
    tags: ['🍗 Authentic Dum', '🌶️ Medium Spice', '👑 Bestseller'],
    calories: '750 kcal',
    image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop&q=80',
    matchScore: '96% Taste Match 🔥',
    isVeg: false
  },
  {
    id: 'swipe-3',
    name: 'Creamy Garlic Butter Truffle Fettuccine Alfredo',
    restaurant: 'Trattoria Bella',
    price: 359,
    rating: 4.7,
    time: '20-30m',
    tags: ['🍝 Handmade Pasta', '🧄 Garlic Herb', '🇮🇹 Italian'],
    calories: '620 kcal',
    image: 'https://images.unsplash.com/photo-1621996346565-e3d5d6281734?w=600&auto=format&fit=crop&q=80',
    matchScore: '94% Taste Match 🔥',
    isVeg: true
  },
  {
    id: 'swipe-4',
    name: 'Crunchy Tempura Prawns & Salmon Sushi Maki Roll',
    restaurant: 'Tokyo Street Wok',
    price: 449,
    rating: 4.9,
    time: '25-35m',
    tags: ['🍣 Fresh Sushi', '🥢 Wasabi Aioli', '✨ Chef Special'],
    calories: '480 kcal',
    image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=600&auto=format&fit=crop&q=80',
    matchScore: '95% Taste Match 🔥',
    isVeg: false
  },
  {
    id: 'swipe-5',
    name: 'Belgian Dark Chocolate Molten Waffle with Ice Cream',
    restaurant: 'The Waffle & Berry Co.',
    price: 249,
    rating: 4.9,
    time: '15-20m',
    tags: ['🧇 Belgian Waffle', '🍫 Pure Callebaut', '🍦 Vanilla Bean'],
    calories: '540 kcal',
    image: 'https://images.unsplash.com/photo-1562376552-0d160a2f238d?w=600&auto=format&fit=crop&q=80',
    matchScore: '99% Sweet Tooth Match 🍰',
    isVeg: true
  }
];

export const MYSTERY_TIERS = [
  {
    id: 'bronze',
    name: '🥉 Bronze Mystery Cravings',
    price: 199,
    value: '₹350+ value',
    color: '#cd7f32',
    icon: '🎁',
    desc: '1 Main Dish + 1 Appetizer + 1 Dip from top-rated kitchens',
    dishes: ['Paneer Butter Masala Roll', 'Crispy Peri-Peri Fries', 'Garlic Mayo Dip']
  },
  {
    id: 'silver',
    name: '🥈 Silver Gourmet Feast',
    price: 399,
    value: '₹650+ value',
    color: '#c0c0c0',
    icon: '✨',
    desc: '2 Main Courses + 1 Starter + 1 Dessert + Drink',
    dishes: ['Smoky Chicken Tikka Dum Biryani', 'Butter Garlic Naan', 'Gulab Jamun (2 pcs)', 'Spiced Mint Masala Chaas']
  },
  {
    id: 'gold',
    name: '🥇 Gold Luxury Crate',
    price: 699,
    value: '₹1,150+ value',
    color: '#ffd700',
    icon: '👑',
    desc: 'Chef Signature Platter + 2 Entrees + 2 Artisanal Desserts + 2 Premium Shakes',
    dishes: ['Truffle Alfredo Fettuccine', 'Classic Wood-fired Pizza', 'Warm Belgian Dark Chocolate Waffle', 'Lotus Biscoff Monster Shake']
  }
];

export const FITMEAL_PLANS = {
  muscle: [
    { meal: 'Breakfast (8:30 AM)', name: 'Egg White & Oats Power Bowl with Peanut Butter', rest: 'Protein Co. Cafe', calories: 480, protein: 36, carbs: 52, fats: 14, price: 199, image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Lunch (1:30 PM)', name: 'Grilled Herb Chicken Breast with Brown Rice & Broccoli', rest: 'FitFuel Gourmet', calories: 650, protein: 55, carbs: 62, fats: 16, price: 299, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Pre-Workout Snack (5:00 PM)', name: 'Whey Protein Greek Yogurt Parfait with Berries', rest: 'The Healthy Bowl', calories: 280, protein: 28, carbs: 26, fats: 6, price: 149, image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Dinner (8:30 PM)', name: 'Paneer / Tofu Tikka Quinoa Power Bowl', rest: 'Green Detox Kitchen', calories: 520, protein: 38, carbs: 48, fats: 16, price: 269, image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop&q=80' }
  ],
  fatloss: [
    { meal: 'Breakfast (8:30 AM)', name: 'Avocado & Boiled Egg Protein Mash on Sourdough', rest: 'FitFuel Gourmet', calories: 340, protein: 24, carbs: 28, fats: 12, price: 189, image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Lunch (1:30 PM)', name: 'Smoky Tandoori Chicken Tikka with Garden Greens', rest: 'Protein Co. Cafe', calories: 420, protein: 46, carbs: 18, fats: 14, price: 279, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Snack (5:00 PM)', name: 'Cold Pressed Green Celery & Apple Detox Juice', rest: 'Green Detox Kitchen', calories: 110, protein: 3, carbs: 22, fats: 1, price: 129, image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Dinner (8:30 PM)', name: 'Zucchini Noodle Bowl with Grilled Lemon Tofu', rest: 'The Healthy Bowl', calories: 360, protein: 28, carbs: 24, fats: 12, price: 239, image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop&q=80' }
  ],
  keto: [
    { meal: 'Breakfast (8:30 AM)', name: 'Double Cheese & Butter Scrambled Eggs with Sausage', rest: 'FitFuel Gourmet', calories: 460, protein: 32, carbs: 4, fats: 34, price: 219, image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Lunch (1:30 PM)', name: 'Grilled Salmon / Paneer Caesar Bowl with Parmesan', rest: 'The Healthy Bowl', calories: 580, protein: 42, carbs: 8, fats: 42, price: 349, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Snack (5:00 PM)', name: 'Roasted Almond & Sea Salt Keto Fat Bomb Bowl', rest: 'Protein Co. Cafe', calories: 220, protein: 8, carbs: 5, fats: 19, price: 139, image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Dinner (8:30 PM)', name: 'Creamy Garlic Butter Herb Chicken with Spinach', rest: 'Green Detox Kitchen', calories: 540, protein: 48, carbs: 6, fats: 38, price: 299, image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop&q=80' }
  ],
  endurance: [
    { meal: 'Breakfast (8:30 AM)', name: 'Overnight Chia Banana Berry Power Oatmeal', rest: 'The Healthy Bowl', calories: 520, protein: 22, carbs: 84, fats: 12, price: 179, image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Lunch (1:30 PM)', name: 'Teriyaki Chicken / Tofu Soba Noodle Bowl', rest: 'FitFuel Gourmet', calories: 680, protein: 40, carbs: 95, fats: 14, price: 289, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Snack (5:00 PM)', name: 'High Electrolyte Coconut Date Energy Smoothie', rest: 'Green Detox Kitchen', calories: 290, protein: 12, carbs: 52, fats: 4, price: 149, image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Dinner (8:30 PM)', name: 'Slow Roasted Sweet Potato & Grilled Paneer Bowl', rest: 'Protein Co. Cafe', calories: 590, protein: 32, carbs: 82, fats: 15, price: 259, image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop&q=80' }
  ],
  balanced: [
    { meal: 'Breakfast (8:30 AM)', name: 'South Indian Steamed Idli Sambar & Almond Shake', rest: 'The Healthy Bowl', calories: 420, protein: 18, carbs: 64, fats: 10, price: 169, image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Lunch (1:30 PM)', name: 'Classic Brown Rice Mediterranean Thali Bowl', rest: 'FitFuel Gourmet', calories: 580, protein: 35, carbs: 70, fats: 16, price: 279, image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Snack (5:00 PM)', name: 'Mixed Fruit & Flax Seed Antioxidant Bowl', rest: 'Green Detox Kitchen', calories: 210, protein: 6, carbs: 38, fats: 5, price: 139, image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80' },
    { meal: 'Dinner (8:30 PM)', name: 'Herb Grilled Paneer / Chicken with Sauteed Veggies', rest: 'Protein Co. Cafe', calories: 490, protein: 38, carbs: 42, fats: 18, price: 289, image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop&q=80' }
  ]
};

export const MYSTERY_DIETS = ['all', 'veg', 'nonveg', 'desserts'];

// Cart items
export const tasteMatchItem = (dish) => ({
  id: dish.id,
  name: dish.name,
  price: dish.price,
  restaurant: dish.restaurant,
  image: dish.image,
  isVeg: dish.isVeg
});

export const mysteryBoxItem = (tier, diet) => ({
  id: `mystery-${tier.id}-${diet}`,
  name: `${tier.name} (${diet.toUpperCase()})`,
  price: tier.price,
  image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
  isVeg: diet === 'veg'
});

export const fitMealItem = (goal, index) => {
  const meal = FITMEAL_PLANS[goal][index];
  return {
    id: `fit-${goal}-${index}`,
    name: `${meal.name} (${meal.meal.split(' ')[0]})`,
    price: meal.price,
    restaurant: meal.rest,
    image: meal.image,
    isVeg: !/chicken|salmon|egg/i.test(meal.name)
  };
};

// Every special dish by restaurant, so the server can look up its price
const inKitchen = (kitchen, items) => items.map(item => ({ ...item, restaurantId: kitchen.id, restaurantName: kitchen.name }));

const SPECIAL_ITEMS = [
  ...inKitchen(TASTE_MATCH_KITCHEN, TASTE_MATCH_DISHES.map(tasteMatchItem)),
  ...inKitchen(MYSTERY_BOX_KITCHEN, MYSTERY_TIERS.flatMap(tier => MYSTERY_DIETS.map(diet => mysteryBoxItem(tier, diet)))),
  ...inKitchen(FITMEAL_KITCHEN, Object.keys(FITMEAL_PLANS).flatMap(goal => FITMEAL_PLANS[goal].map((_, index) => fitMealItem(goal, index)))),
  ...foodReels.map(reel => reel.dish)
];

export function specialItemsOf(restaurantId) {
  return SPECIAL_ITEMS.filter(item => item.restaurantId === restaurantId);
}
