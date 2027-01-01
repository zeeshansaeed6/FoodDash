// ============================================================
// Home page
// ============================================================
import { renderHeroBanner } from '../components/HeroBanner.js';
import { renderCategorySlider } from '../components/CategorySlider.js';
import { renderRestaurantCard } from '../components/RestaurantCard.js';
import { renderFilterBar, applyFiltersAndSort } from '../components/FilterBar.js';
import { renderFoodStoriesBar } from '../components/FoodStoriesBar.js';
import { renderFooter } from '../components/Footer.js';
import { categories, collections } from '../data/restaurants.js';
import { PROMOS } from '../../shared/pricing.js';
import { fetchRestaurants } from '../api/client.js';
import { getActiveLocation } from '../components/LocationModal.js';
import { openAICravingModal } from '../components/AICravingModal.js';
import { openSpinWheelModal } from '../components/SpinWheelModal.js';
import { openGroupOrderModal } from '../components/GroupOrderModal.js';
import { openMysteryBoxModal } from '../components/MysteryBoxModal.js';
import { openTasteMatchModal } from '../components/TasteMatchModal.js';
import { openFitMealPlannerModal } from '../components/FitMealPlannerModal.js';
import { showToast } from '../components/Toast.js';
import { offerText } from '../utils/text.js';
import { icon } from '../utils/icons.js';
import { decodeText } from '../motion/decodeText.js';
import { esc } from '../utils/escapeHtml.js';

const OFFERS = ['WELCOME50', 'TASTY20', 'PARTY40', 'FLAT100']
  .map(code => PROMOS.find(p => p.code === code))
  .filter(Boolean);

const HELPERS = [
  { id: 'home-ai-banner', icon: 'smile', title: 'Tell us your mood', text: 'Say how you feel and what you want to spend, and get dishes that fit.', open: openAICravingModal },
  { id: 'home-match-banner', icon: 'heart', title: 'Swipe through dishes', text: 'Keep what looks good, skip what doesn’t.', open: openTasteMatchModal },
  { id: 'home-mystery-banner', icon: 'gift', title: 'Get a mystery box', text: 'Set a budget and let the kitchen surprise you.', open: openMysteryBoxModal },
  { id: 'home-fitmeal-banner', icon: 'barbell', title: 'Plan by protein and calories', text: 'Build a day of meals around your goal.', open: openFitMealPlannerModal },
  { id: 'home-group-banner', icon: 'users', title: 'Order as a group', text: 'Everyone adds their own dishes, then you split the bill.', open: openGroupOrderModal },
  { id: 'home-spin-banner', icon: 'wheel', title: 'Spin for a coupon', text: 'One free spin every day.', open: openSpinWheelModal }
];

export function renderHomePage(container, onNavigate) {
  container.innerHTML = '';

  let activeCategory = null;
  let activeCollection = null;
  let filterState = { filters: [], sort: 'relevance', dietPreference: 'all' };
  let latestRequest = 0;
  let listTitle = '';

  const categoriesSection = renderCategorySlider(pickCategory);

  function pickCategory(category) {
    activeCategory = category;
    categoriesSection.setCategory(category);
    loadRestaurants();
  }

  container.appendChild(renderHeroBanner({
    onSearch: (query) => onNavigate('search', query),
    onCategory: (category) => {
      pickCategory(category);
      restaurantSection.scrollIntoView({ behavior: 'smooth' });
    }
  }));
  container.appendChild(categoriesSection);

  // Restaurants
  const restaurantSection = document.createElement('section');
  restaurantSection.className = 'home-section';
  restaurantSection.id = 'restaurants-section';
  restaurantSection.innerHTML = `
    <div class="container">
      <div class="section-header">
        <div>
          <h2 class="section-title" id="restaurants-section-title"></h2>
          <p class="section-subtitle" id="restaurant-count" role="status"></p>
        </div>
      </div>
      <div class="collections" id="collections-grid">
        <button class="collection-card active" data-col="">All</button>
        ${collections.filter(c => c.id !== 'dine-in').map(c => `<button class="collection-card" data-col="${c.id}">${c.title}</button>`).join('')}
      </div>
      <div id="filter-slot"></div>
      <div class="restaurant-grid" id="restaurant-grid"></div>
    </div>
  `;
  const titleEl = restaurantSection.querySelector('#restaurants-section-title');
  const countEl = restaurantSection.querySelector('#restaurant-count');
  const grid = restaurantSection.querySelector('#restaurant-grid');

  restaurantSection.querySelector('#filter-slot').replaceWith(renderFilterBar((state) => {
    filterState = state;
    loadRestaurants();
  }));

  const collectionTabs = restaurantSection.querySelectorAll('.collection-card');
  collectionTabs.forEach(tab => tab.addEventListener('click', () => {
    collectionTabs.forEach(t => t.classList.toggle('active', t === tab));
    activeCollection = collections.find(c => c.id === tab.dataset.col)?.filter || null;
    loadRestaurants();
  }));
  container.appendChild(restaurantSection);

  // Coupons
  const offersSection = document.createElement('section');
  offersSection.className = 'home-section';
  offersSection.innerHTML = `
    <div class="container">
      <div class="section-header"><h2 class="section-title">Coupons you can use today</h2></div>
      <div class="offers">
        ${OFFERS.map(o => `
          <button class="offer-card" data-code="${o.code}">
            <span>
              <span class="offer-card__title">${offerText(o.title)}</span>
              <span class="offer-card__desc" style="display: block;">${o.desc}</span>
            </span>
            <span class="offer-card__code">${o.code} ${icon('copy')}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
  offersSection.querySelectorAll('.offer-card').forEach(card => card.addEventListener('click', async () => {
    const { code } = card.dataset;
    try {
      await navigator.clipboard.writeText(code);
      showToast(`${code} copied. Paste it in your cart.`, 'ticket');
    } catch {
      showToast(`Type ${code} in your cart to use this coupon.`, 'ticket');
    }
  }));
  container.appendChild(offersSection);

  container.appendChild(renderFoodStoriesBar());

  // For the undecided
  const helpers = document.createElement('section');
  helpers.className = 'helpers';
  helpers.innerHTML = `
    <div class="container helpers__grid">
      <div>
        <h2 class="section-title">Can’t decide?</h2>
        <p class="section-subtitle">Six ways to land on something good.</p>
      </div>
      <div class="helpers__list">
        ${HELPERS.map(h => `
          <button class="helper" id="${h.id}">${icon(h.icon)}<span><b>${h.title}</b>${h.text}</span>${icon('caret-right')}</button>
        `).join('')}
      </div>
    </div>
  `;
  HELPERS.forEach(h => helpers.querySelector(`#${h.id}`).addEventListener('click', () => h.open()));
  container.appendChild(helpers);

  container.appendChild(renderFooter());

  async function loadRestaurants() {
    const request = ++latestRequest;
    const loc = getActiveLocation();
    const categoryName = categories.find(c => c.id === activeCategory)?.name;

    const title = `${categoryName || 'Restaurants'} in ${loc.cityName}`;
    if (!titleEl.textContent) titleEl.textContent = title;
    else if (title !== listTitle) decodeText(titleEl, title);
    listTitle = title;
    countEl.textContent = 'Finding kitchens near you';
    if (!grid.children.length) {
      grid.innerHTML = '<div class="restaurant-card skeleton" style="height: 320px;"></div>'.repeat(3);
    }

    const res = await fetchRestaurants({
      cityId: loc.cityId || 'bangalore',
      cityName: loc.cityName || 'Bangalore',
      area: loc.area || '',
      category: activeCategory || '',
      sort: filterState.sort
    });
    // A newer choice may have been made while this one was loading
    if (request !== latestRequest) return;

    const list = applyFiltersAndSort(res.success ? res.restaurants : [], { ...filterState, collectionFilter: activeCollection });
    grid.innerHTML = '';

    if (list.length === 0) {
      countEl.textContent = '';
      grid.innerHTML = res.success ? `
        <div class="no-results">
          <div class="no-results__title">No kitchen in ${esc(loc.cityName)} fits all of that</div>
          <div class="no-results__desc">Turn off a filter, or pick another plate.</div>
        </div>
      ` : `
        <div class="no-results">
          <div class="no-results__title">The restaurant list didn’t load</div>
          <div class="no-results__desc">Check your connection, then reload the page.</div>
        </div>
      `;
      return;
    }

    countEl.textContent = `${list.length} ${list.length === 1 ? 'kitchen delivers' : 'kitchens deliver'} to ${loc.fullTitle}`;
    list.forEach((restaurant, i) => {
      grid.appendChild(renderRestaurantCard(restaurant, (id) => onNavigate('restaurant', id), { isLead: i === 0 && list.length > 2 }));
    });
  }

  loadRestaurants();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
