// ============================================================
// Mood picker: say how you feel, get dishes that fit
// ============================================================
import { addToCart } from './CartState.js';
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { fetchRestaurants } from '../api/client.js';
import { getActiveLocation } from './LocationModal.js';
import { getFoodImage } from '../utils/foodImages.js';
import { esc } from '../utils/escapeHtml.js';
import { dialogHtml } from '../utils/dialog.js';
import { icon } from '../utils/icons.js';

let modalOverlayEl = null;
let onNavigateCallback = null;

export function initAICravingModal(onNavigate) {
  onNavigateCallback = onNavigate;
  if (modalOverlayEl) return;
  modalOverlayEl = document.createElement('div');
  modalOverlayEl.className = 'login-overlay';
  modalOverlayEl.id = 'ai-craving-modal-overlay';
  document.body.appendChild(modalOverlayEl);
}

export function openAICravingModal() {
  if (!modalOverlayEl) initAICravingModal(onNavigateCallback);
  modalOverlayEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  sounds.playPop();
  renderAICravingView();
}

export function closeAICravingModal() {
  if (modalOverlayEl) {
    modalOverlayEl.classList.remove('active');
    document.body.style.overflow = '';
  }
}

const MOODS = [
  { id: 'late-night', title: 'Late-night comfort', icon: 'moon', desc: 'Warm and rich', tags: ['biryani', 'pizza', 'burger', 'roll'] },
  { id: 'protein', title: 'After the gym', icon: 'barbell', desc: 'High in protein', tags: ['chicken', 'paneer', 'salad', 'egg'] },
  { id: 'party', title: 'Feeding friends', icon: 'users', desc: 'Easy to share', tags: ['pizza', 'platter', 'bucket', 'combo'] },
  { id: 'rainy', title: 'Rainy day', icon: 'rain', desc: 'Chai and hot snacks', tags: ['coffee', 'tea', 'chai', 'samosa', 'pakora', 'roll'] },
  { id: 'budget', title: 'Saving money', icon: 'money', desc: 'Filling, not pricey', tags: ['roll', 'thali', 'idli', 'dosa', 'vada'] },
  { id: 'healthy', title: 'Something light', icon: 'leaf', desc: 'Salads and bowls', tags: ['salad', 'bowl', 'idli', 'healthy'] },
  { id: 'sweet', title: 'Something sweet', icon: 'cake', desc: 'Cakes and ice cream', tags: ['cake', 'ice cream', 'brownie', 'chocolate', 'sundae'] },
  { id: 'sushi-asian', title: 'East Asian', icon: 'fish', desc: 'Noodles, momos, sushi', tags: ['sushi', 'noodle', 'momo', 'chinese'] },
  { id: 'spicy-challenge', title: 'Really spicy', icon: 'pepper', desc: 'Chilli and schezwan', tags: ['spicy', 'chilli', 'schezwan', 'andhra', 'peri'] },
  { id: 'italian-pasta', title: 'Italian', icon: 'pizza', desc: 'Pasta and pizza', tags: ['pasta', 'pizza', 'garlic bread'] },
  { id: 'street-chaat', title: 'Street food', icon: 'taco', desc: 'Chaat and pav bhaji', tags: ['chaat', 'puri', 'pav', 'bhel', 'samosa'] },
  { id: 'bbq-grill', title: 'Smoky and grilled', icon: 'grill', desc: 'Kebabs and tikka', tags: ['kebab', 'tikka', 'tandoori', 'grill', 'bbq'] }
];

const DIETS = [['all', 'Anything'], ['veg', 'Veg'], ['nonveg', 'Non-veg']];
const PICK_COUNT = 5;

// Dishes that fit, best match first and at most one per restaurant
function pickDishes(restaurants, { mood, maxBudget, diet }) {
  const matches = restaurants.flatMap(restaurant => Object.values(restaurant.menu || {}).flat()
    .filter(item => !item.isSoldOut && item.price <= maxBudget && (diet === 'all' || item.isVeg === (diet === 'veg')))
    .map(item => {
      const name = item.name.toLowerCase();
      const about = `${item.desc || ''} ${restaurant.cuisines.join(' ')}`.toLowerCase();
      const score = mood.tags.reduce((sum, tag) => sum + (name.includes(tag) ? 3 : about.includes(tag) ? 1 : 0), 0);
      return { item, restaurant, score: score && score + (item.isBestseller ? 1 : 0) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 1));

  return matches.filter(m => m.score > 0).sort((a, b) => b.score - a.score).slice(0, PICK_COUNT);
}

function renderAICravingView() {
  const loc = getActiveLocation();
  let mood = MOODS[0];
  let maxBudget = 500;
  let diet = 'all';
  let latestRequest = 0;

  modalOverlayEl.innerHTML = dialogHtml({
    title: 'What are you in the mood for?',
    closeId: 'ai-close-btn',
    width: 720,
    body: `
      <div class="tile-grid" id="mood-grid">
        ${MOODS.map(m => `
          <button class="choice mood-card ${m === mood ? 'active' : ''}" data-mood-id="${m.id}" aria-pressed="${m === mood}">${icon(m.icon)}${m.title}<small>${m.desc}</small></button>
        `).join('')}
      </div>

      <div class="split-row">
        <label>
          <span class="dialog__label">Up to <span id="ai-budget-val">₹${maxBudget}</span> a dish</span>
          <input type="range" id="ai-budget-range" min="150" max="1200" step="50" value="${maxBudget}" />
        </label>
        <div class="diet-switch" id="ai-diet-chips" role="group" aria-label="Diet">
          ${DIETS.map(([id, label]) => `<button class="diet-btn ${id === diet ? 'active' : ''}" data-diet="${id}">${label}</button>`).join('')}
        </div>
      </div>

      <div id="ai-results-container" role="status"></div>
    `
  });

  modalOverlayEl.querySelector('#ai-close-btn').addEventListener('click', closeAICravingModal);

  const moodCards = modalOverlayEl.querySelectorAll('.mood-card');
  moodCards.forEach(card => card.addEventListener('click', () => {
    mood = MOODS.find(m => m.id === card.dataset.moodId);
    moodCards.forEach(c => {
      c.classList.toggle('active', c === card);
      c.setAttribute('aria-pressed', c === card);
    });
    sounds.playPop();
    showPicks();
  }));

  const budgetRange = modalOverlayEl.querySelector('#ai-budget-range');
  budgetRange.addEventListener('input', () => {
    maxBudget = Number(budgetRange.value);
    modalOverlayEl.querySelector('#ai-budget-val').textContent = `₹${maxBudget}`;
  });
  budgetRange.addEventListener('change', showPicks);

  const dietButtons = modalOverlayEl.querySelectorAll('#ai-diet-chips button');
  dietButtons.forEach(btn => btn.addEventListener('click', () => {
    diet = btn.dataset.diet;
    dietButtons.forEach(b => b.classList.toggle('active', b === btn));
    showPicks();
  }));

  async function showPicks() {
    const request = ++latestRequest;
    const resultsEl = modalOverlayEl.querySelector('#ai-results-container');
    if (!resultsEl.children.length) resultsEl.innerHTML = '<p>Looking through menus</p>';

    const res = await fetchRestaurants({ cityId: loc.cityId || 'bangalore', cityName: loc.cityName || 'Bangalore', area: loc.area || '' });
    if (request !== latestRequest) return;

    if (!res.success) {
      resultsEl.innerHTML = '<p>The menus didn’t load. Check your connection and pick a mood again.</p>';
      return;
    }

    const open = res.restaurants.filter(r => r.isOutletOpen !== false);
    const picks = pickDishes(open, { mood, maxBudget, diet });
    if (picks.length === 0) {
      resultsEl.innerHTML = `<p>Nothing under ₹${maxBudget} fits that mood. Raise the price or change the diet.</p>`;
      return;
    }

    resultsEl.innerHTML = `
      <h3 class="dialog__label">Try one of these</h3>
      ${picks.map(({ item, restaurant }, i) => `
        <div class="row">
          <img src="${esc(item.image && !item.image.includes('/images/rest') ? item.image : getFoodImage(item.name, '', item.isVeg))}" data-food="${esc(item.name)}" alt="" />
          <div>
            <b>${esc(item.name)}</b>
            <small>${esc(restaurant.name)}, ${esc(restaurant.deliveryTime)}</small>
          </div>
          <strong>₹${esc(item.price)}</strong>
          <button class="btn btn-outline btn-sm ai-add-btn" data-idx="${i}" aria-label="Add ${esc(item.name)}">Add</button>
        </div>
      `).join('')}
    `;

    resultsEl.querySelectorAll('.ai-add-btn').forEach(btn => btn.addEventListener('click', () => {
      const { item, restaurant } = picks[btn.dataset.idx];
      addToCart(item, restaurant.id, restaurant.name);
      sounds.playPop();
      showToast(`${item.name} added`);
      btn.textContent = 'Added';
    }));
  }

  showPicks();
}
