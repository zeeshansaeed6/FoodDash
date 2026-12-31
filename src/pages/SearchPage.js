// ============================================================
// Search results
// ============================================================
import { searchAll } from '../data/restaurants.js';
import { renderRestaurantCard } from '../components/RestaurantCard.js';
import { renderFooter } from '../components/Footer.js';
import { getFoodImage } from '../utils/foodImages.js';
import { esc } from '../utils/escapeHtml.js';
import { icon } from '../utils/icons.js';

const MAX_DISHES = 18;
const SUGGESTIONS = ['Biryani', 'Pizza', 'Dosa', 'Burger', 'Momos'];
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : (word.endsWith('sh') ? 'es' : 's')}`;

export function renderSearchPage(container, query, onNavigate) {
  const { restaurants, dishes } = searchAll(query);
  const hasResults = restaurants.length + dishes.length > 0;

  container.innerHTML = '';
  const page = document.createElement('div');
  page.className = 'container';
  page.innerHTML = `
    <button class="back-btn" id="search-back-btn">${icon('caret-left')} Home</button>
    <h1 class="search-page__title">${hasResults ? esc(query) : `Nothing for “${esc(query)}”`}</h1>
    ${hasResults ? `
      <p class="search-page__count">${plural(dishes.length, 'dish')} and ${plural(restaurants.length, 'restaurant')}</p>
      ${dishes.length ? `
        <h2 class="section-title" style="margin-bottom: var(--sp-4);">Dishes</h2>
        <div class="dish-results">
          ${dishes.slice(0, MAX_DISHES).map(d => `
            <button class="dish-result" data-id="${esc(d.restaurantId)}">
              <img src="${esc(d.image && !d.image.includes('/images/rest') ? d.image : getFoodImage(d.name, '', d.isVeg))}" data-food="${esc(d.name)}" alt="" loading="lazy" />
              <span><b>${esc(d.name)}</b><small>${esc(d.restaurantName)}</small></span>
              <strong>₹${esc(d.price)}</strong>
            </button>
          `).join('')}
        </div>
      ` : ''}
      ${restaurants.length ? '<h2 class="section-title" style="margin-bottom: var(--sp-6);">Restaurants</h2><div class="restaurant-grid"></div>' : ''}
    ` : `
      <p class="search-page__count">Check the spelling, or try one of these.</p>
      <div class="cart-drawer__chips">${SUGGESTIONS.map(s => `<button class="filter-chip" data-suggestion="${s}">${s}</button>`).join('')}</div>
    `}
  `;

  const openRestaurant = (id) => onNavigate('restaurant', id);
  const grid = page.querySelector('.restaurant-grid');
  restaurants.forEach(restaurant => grid.appendChild(renderRestaurantCard(restaurant, openRestaurant)));

  page.querySelectorAll('.dish-result').forEach(row => row.addEventListener('click', () => openRestaurant(parseInt(row.dataset.id))));
  page.querySelectorAll('[data-suggestion]').forEach(chip => chip.addEventListener('click', () => onNavigate('search', chip.dataset.suggestion)));
  page.querySelector('#search-back-btn').addEventListener('click', () => onNavigate('home'));

  container.appendChild(page);
  container.appendChild(renderFooter());
  window.scrollTo({ top: 0, behavior: 'instant' });
}
