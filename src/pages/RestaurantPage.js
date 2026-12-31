// ============================================================
// Restaurant page: facts, then the menu
// ============================================================
import { renderMenuItemCard } from '../components/MenuItemCard.js';
import { renderFooter } from '../components/Footer.js';
import { fetchRestaurantById, getCurrentUser } from '../api/client.js';
import { getActiveLocation } from '../components/LocationModal.js';
import { openReviewsModal } from '../components/ReviewsModal.js';
import { openTableBookingModal } from '../components/TableBookingModal.js';
import { getRestaurantCoverImage } from '../utils/foodImages.js';
import { esc } from '../utils/escapeHtml.js';
import { offerText } from '../utils/text.js';
import { icon } from '../utils/icons.js';

const sectionId = (category) => `menu-section-${category.replace(/\s+/g, '-')}`;

function renderMessage(container, title, text, onNavigate) {
  container.innerHTML = `
    <div class="container page-message">
      <h1>${esc(title)}</h1>
      <p>${esc(text)}</p>
      <button class="btn btn-primary" id="rest-error-back">See all restaurants</button>
    </div>
  `;
  container.querySelector('#rest-error-back').addEventListener('click', () => onNavigate('home'));
}

export async function renderRestaurantPage(container, restaurantId, onNavigate) {
  container.innerHTML = `
    <div class="skeleton" style="height: 380px; border-radius: 0;"></div>
    <p class="container" role="status" style="padding-top: var(--sp-6);">Opening the menu</p>
  `;
  window.scrollTo({ top: 0, behavior: 'instant' });

  const loc = getActiveLocation();
  try {
    const res = await fetchRestaurantById(restaurantId, {
      cityId: loc.cityId || 'bangalore',
      cityName: loc.cityName || 'Bangalore',
      area: loc.area || ''
    });
    // The person may have moved on while the menu was loading
    if (!window.location.hash.startsWith(`#restaurant/${restaurantId}`)) return;

    if (!res.success || !res.restaurant) {
      renderMessage(container, 'This restaurant isn’t here', `It may not deliver in ${loc.cityName || 'your city'}.`, onNavigate);
      return;
    }
    renderRestaurantContent(container, res.restaurant, onNavigate);
  } catch (err) {
    console.error('Failed to show restaurant:', err);
    renderMessage(container, 'The menu didn’t load', 'Check your connection and try again.', onNavigate);
  }
}

function renderRestaurantContent(container, restaurant, onNavigate) {
  let isVegOnlyMenu = Boolean(getCurrentUser()?.settings?.vegOnly);
  let menuSearchQuery = '';

  const cuisines = restaurant.cuisines || [];
  const menu = restaurant.menu || {};
  const menuCategories = Object.keys(menu);
  const photo = (restaurant.image && !restaurant.image.includes('/images/rest'))
    ? restaurant.image
    : getRestaurantCoverImage(restaurant.name, cuisines);

  const page = document.createElement('div');
  page.className = 'restaurant-page';
  page.innerHTML = `
    <header class="restaurant-hero">
      <div class="restaurant-hero__text">
        <button class="back-btn" id="rest-back-btn">${icon('caret-left')} All restaurants</button>
        <h1>${esc(restaurant.name)}</h1>
        <p class="restaurant-hero__cuisines">${esc(cuisines.join(', '))}</p>
        <div class="restaurant-hero__facts">
          <span>${icon('moped')} ${esc(restaurant.deliveryTime)}</span>
          <span>${icon('map-pin')} ${esc(restaurant.distance)} away</span>
          <span>${icon('wallet')} ₹${esc(restaurant.priceForTwo)} for two</span>
        </div>
        <div class="restaurant-hero__actions">
          <button id="open-rest-table-booking-btn" class="btn">${icon('chair')} Book a table</button>
          <button id="open-rest-reviews-btn" class="btn">${icon('star-fill')} ${esc(restaurant.rating)}, read reviews</button>
        </div>
        ${restaurant.isOutletOpen ? '' : `
          <div class="notice" role="status" id="rest-closed-notice">
            ${icon('clock')}
            <span><b>Not taking orders right now.</b> You can look through the menu and order when the kitchen opens again.</span>
          </div>
        `}
      </div>
      <img class="restaurant-hero__image" src="${esc(photo)}" data-food="${esc(`${restaurant.name} ${cuisines.join(' ')}`)}" alt="" />
    </header>

    <div class="container">
      <div class="offer-lines">
        ${restaurant.offer ? `<span>${icon('tag')} ${esc(offerText(restaurant.offer))}</span>` : ''}
        ${restaurant.address ? `<span style="font-weight: 400;">${icon('storefront')} ${esc(restaurant.address)}</span>` : ''}
      </div>
      <div class="menu-layout">
        <nav class="menu-nav" id="menu-nav-list" aria-label="Menu sections">
          ${menuCategories.map((cat, i) => `
            <button class="menu-nav__item ${i === 0 ? 'active' : ''}" data-section="${esc(cat)}">${esc(cat)} <small>${menu[cat].length}</small></button>
          `).join('')}
        </nav>
        <div>
          <div class="menu-tools">
            <div class="menu-tools__search">
              ${icon('search')}
              <input type="search" id="menu-search-input" class="login-modal__input" placeholder="Search this menu" aria-label="Search this menu" />
            </div>
            <button class="veg-toggle-wrap ${isVegOnlyMenu ? 'active' : ''}" id="menu-veg-toggle" role="switch" aria-checked="${isVegOnlyMenu}">Veg only <span class="veg-toggle-switch"></span></button>
          </div>
          <div id="menu-sections-container"></div>
        </div>
      </div>
    </div>
  `;

  const menuContainer = page.querySelector('#menu-sections-container');
  const navItems = page.querySelectorAll('.menu-nav__item');

  function renderMenu() {
    menuContainer.innerHTML = '';

    menuCategories.forEach(cat => {
      const items = menu[cat].filter(item =>
        (!isVegOnlyMenu || item.isVeg) &&
        (!menuSearchQuery || `${item.name} ${item.desc}`.toLowerCase().includes(menuSearchQuery))
      );
      if (items.length === 0) return;

      const section = document.createElement('section');
      section.className = 'menu-section';
      section.id = sectionId(cat);
      section.innerHTML = `<h2 class="menu-section__title">${esc(cat)}</h2>`;
      items.forEach(item => section.appendChild(renderMenuItemCard(item, restaurant)));
      menuContainer.appendChild(section);
    });

    if (!menuContainer.children.length) {
      menuContainer.innerHTML = `
        <div class="no-results">
          <div class="no-results__title">No dish on this menu matches</div>
          <div class="no-results__desc">Clear the search${isVegOnlyMenu ? ' or turn off Veg only' : ''}.</div>
        </div>
      `;
    }
  }

  renderMenu();
  page.appendChild(renderFooter());
  container.innerHTML = '';
  container.appendChild(page);

  page.querySelector('#rest-back-btn').addEventListener('click', () => onNavigate('home'));
  page.querySelector('#open-rest-table-booking-btn').addEventListener('click', () => openTableBookingModal(restaurant));
  page.querySelector('#open-rest-reviews-btn').addEventListener('click', () => openReviewsModal(restaurant.id, restaurant.name));

  page.querySelector('#menu-search-input').addEventListener('input', (e) => {
    menuSearchQuery = e.target.value.toLowerCase().trim();
    renderMenu();
  });

  const vegToggle = page.querySelector('#menu-veg-toggle');
  vegToggle.addEventListener('click', () => {
    isVegOnlyMenu = !isVegOnlyMenu;
    vegToggle.classList.toggle('active', isVegOnlyMenu);
    vegToggle.setAttribute('aria-checked', isVegOnlyMenu);
    renderMenu();
  });

  const markSection = (current) => navItems.forEach(n => n.classList.toggle('active', n === current));
  navItems.forEach(item => item.addEventListener('click', () => {
    document.getElementById(sectionId(item.dataset.section))?.scrollIntoView({ behavior: 'smooth' });
    markSection(item);
  }));

  // Keep the section list in step with the scroll position
  const onScroll = () => {
    if (!page.isConnected) {
      window.removeEventListener('scroll', onScroll);
      return;
    }
    const current = [...navItems].filter(n => {
      const section = document.getElementById(sectionId(n.dataset.section));
      return section && section.getBoundingClientRect().top < 220;
    }).pop();
    if (current) markSection(current);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
}
