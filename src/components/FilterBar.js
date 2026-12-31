// ============================================================
// Filters and sorting for the restaurant list
// ============================================================
import { icon } from '../utils/icons.js';

const filters = [
  { id: 'rating4', label: 'Rated 4.0+' },
  { id: 'fast', label: 'Under 30 min' },
  { id: 'offers', label: 'Has an offer' },
  { id: 'freeDelivery', label: 'Free delivery' },
  { id: 'favs', label: 'Favourites' },
];

const moreFilters = [
  { id: 'rating45', label: 'Rated 4.5+' },
  { id: 'fast20', label: 'Under 20 min' },
  { id: 'megaDiscount', label: '30% off or more' },
  { id: 'under200', label: 'Under ₹250 for two' },
  { id: 'under300', label: 'Under ₹300 for two' },
  { id: 'under500', label: '₹300 to ₹500 for two' },
  { id: 'premium', label: 'Fine dining' },
  { id: 'newPlaces', label: 'New here' },
];

const sortOptions = [
  { value: 'relevance', label: 'Best match' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'delivery', label: 'Fastest' },
  { value: 'costLow', label: 'Price, low to high' },
  { value: 'costHigh', label: 'Price, high to low' },
  { value: 'discount', label: 'Offers first' },
  { value: 'popularity', label: 'Most reviewed' },
];

const chip = ({ id, label }) => `<button class="filter-chip" data-filter="${id}" id="filter-${id}" aria-pressed="false">${label}</button>`;

export function renderFilterBar(onFilterChange) {
  const bar = document.createElement('div');
  bar.className = 'filter-bar';
  bar.id = 'filter-bar';

  const activeFilters = new Set();
  let currentSort = 'relevance';
  let dietPreference = 'all'; // 'all' | 'veg' | 'nonveg'

  bar.innerHTML = `
    <div class="diet-switch" role="group" aria-label="Diet">
      <button class="diet-btn active" data-diet="all">All</button>
      <button class="diet-btn" data-diet="veg"><span class="veg-indicator"></span> Veg</button>
      <button class="diet-btn" data-diet="nonveg"><span class="veg-indicator nonveg"></span> Non-veg</button>
    </div>
    ${filters.map(chip).join('')}
    <button class="filter-chip" id="more-filters-btn" aria-expanded="false" aria-controls="more-filters">${icon('sliders-horizontal')} <span>More filters</span></button>
    <div class="filter-bar__more" id="more-filters" hidden>${moreFilters.map(chip).join('')}</div>
    <label class="filter-bar__sort">
      Sort by
      <select id="sort-select">
        ${sortOptions.map(s => `<option value="${s.value}">${s.label}</option>`).join('')}
      </select>
    </label>
  `;

  const dietButtons = bar.querySelectorAll('.diet-btn');
  dietButtons.forEach(btn => btn.addEventListener('click', () => {
    dietButtons.forEach(b => b.classList.toggle('active', b === btn));
    dietPreference = btn.dataset.diet;
    triggerChange();
  }));

  bar.querySelectorAll('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.filter;
    const isOn = !activeFilters.has(id);
    if (isOn) activeFilters.add(id);
    else activeFilters.delete(id);
    btn.classList.toggle('active', isOn);
    btn.setAttribute('aria-pressed', isOn);
    triggerChange();
  }));

  const moreBtn = bar.querySelector('#more-filters-btn');
  moreBtn.addEventListener('click', () => {
    const more = bar.querySelector('#more-filters');
    more.hidden = !more.hidden;
    moreBtn.setAttribute('aria-expanded', !more.hidden);
    moreBtn.querySelector('span').textContent = more.hidden ? 'More filters' : 'Fewer filters';
  });

  bar.querySelector('#sort-select').addEventListener('change', (e) => {
    currentSort = e.target.value;
    triggerChange();
  });

  function triggerChange() {
    onFilterChange({
      filters: [...activeFilters],
      sort: currentSort,
      dietPreference,
      isPureVeg: dietPreference === 'veg',
      isNonVegOnly: dietPreference === 'nonveg'
    });
  }

  return bar;
}

export function applyFiltersAndSort(restaurants, { filters: activeFilters = [], sort = 'relevance', category = null, isPureVeg = false, isNonVegOnly = false, dietPreference = 'all', collectionFilter = null }) {
  let result = [...restaurants];

  // Category filter
  if (category) {
    result = result.filter(r => r.categories && r.categories.includes(category));
  }

  // Collection filter
  if (collectionFilter && typeof collectionFilter === 'function') {
    result = result.filter(collectionFilter);
  }

  // Diet switch
  if (dietPreference === 'veg' || isPureVeg) {
    result = result.filter(r => r.isVeg);
  } else if (dietPreference === 'nonveg' || isNonVegOnly) {
    result = result.filter(r => !r.isVeg);
  }

  // Active filters
  if (activeFilters.includes('rating45')) {
    result = result.filter(r => r.rating >= 4.5);
  }
  if (activeFilters.includes('rating4')) {
    result = result.filter(r => r.rating >= 4.0);
  }
  if (activeFilters.includes('fast20')) {
    result = result.filter(r => {
      const mins = parseInt(r.deliveryTime) || 30;
      return mins <= 20;
    });
  }
  if (activeFilters.includes('fast')) {
    result = result.filter(r => {
      const mins = parseInt(r.deliveryTime) || 30;
      return mins <= 30;
    });
  }
  if (activeFilters.includes('offers')) {
    result = result.filter(r => r.offer && r.offer.length > 0);
  }
  if (activeFilters.includes('megaDiscount')) {
    result = result.filter(r => {
      if (!r.offer) return false;
      const off = r.offer.toLowerCase();
      return off.includes('30%') || off.includes('40%') || off.includes('50%') || off.includes('150') || off.includes('125');
    });
  }
  if (activeFilters.includes('freeDelivery')) {
    result = result.filter(r => r.deliveryFee === 0);
  }
  if (activeFilters.includes('favs')) {
    try {
      const favs = JSON.parse(localStorage.getItem('fooddash_favs') || '[]');
      result = result.filter(r => favs.includes(r.id));
    } catch {
      // ignore
    }
  }
  if (activeFilters.includes('under200')) {
    result = result.filter(r => r.priceForTwo <= 250);
  }
  if (activeFilters.includes('under300')) {
    result = result.filter(r => r.priceForTwo <= 300);
  }
  if (activeFilters.includes('under500')) {
    result = result.filter(r => r.priceForTwo > 300 && r.priceForTwo <= 500);
  }
  if (activeFilters.includes('premium')) {
    result = result.filter(r => r.priceForTwo >= 600 || r.rating >= 4.6);
  }
  if (activeFilters.includes('newPlaces')) {
    result = result.filter(r => r.isNew);
  }

  // Sort
  switch (sort) {
    case 'rating':
      result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      break;
    case 'delivery':
      result.sort((a, b) => (parseInt(a.deliveryTime) || 30) - (parseInt(b.deliveryTime) || 30));
      break;
    case 'costLow':
      result.sort((a, b) => (a.priceForTwo || 0) - (b.priceForTwo || 0));
      break;
    case 'costHigh':
      result.sort((a, b) => (b.priceForTwo || 0) - (a.priceForTwo || 0));
      break;
    case 'discount':
      result.sort((a, b) => (b.offer ? 1 : 0) - (a.offer ? 1 : 0));
      break;
    case 'popularity':
      result.sort((a, b) => (b.ratingCount || 0) - (a.ratingCount || 0));
      break;
    default:
      break;
  }

  return result;
}
