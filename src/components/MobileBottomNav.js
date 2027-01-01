// ============================================================
// Tab bar for phones
// ============================================================
import { getCartCount, onCartChange } from './CartState.js';
import { openOrderHistoryModal } from './OrderHistoryModal.js';
import { icon } from '../utils/icons.js';
import { rolling } from '../motion/rollingNumber.js';

export function createMobileBottomNav(onNavigate, onToggleCart) {
  const nav = document.createElement('nav');
  nav.className = 'mobile-bottom-nav';
  nav.id = 'mobile-bottom-nav';
  nav.setAttribute('aria-label', 'Main');

  nav.innerHTML = `
    <button class="mobile-nav-item active" data-route="home" id="mob-nav-home">${icon('house')}${icon('house-fill')}<span>Home</span></button>
    <button class="mobile-nav-item" data-route="search" id="mob-nav-search">${icon('search')}<span>Search</span></button>
    <button class="mobile-nav-item" data-route="cart" id="mob-nav-cart">
      ${icon('basket')}<span>Cart</span>
      <span class="mobile-nav-badge" id="mob-cart-badge" style="display: none;">0</span>
    </button>
    <button class="mobile-nav-item" data-route="orders" id="mob-nav-orders">${icon('receipt')}<span>Orders</span></button>
    <button class="mobile-nav-item" data-route="profile" id="mob-nav-profile">${icon('user')}${icon('user-fill')}<span>Account</span></button>
  `;

  nav.querySelector('#mob-nav-home').addEventListener('click', () => onNavigate('home'));
  nav.querySelector('#mob-nav-search').addEventListener('click', () => document.getElementById('nav-search-input')?.focus());
  nav.querySelector('#mob-nav-cart').addEventListener('click', onToggleCart);
  nav.querySelector('#mob-nav-orders').addEventListener('click', openOrderHistoryModal);
  nav.querySelector('#mob-nav-profile').addEventListener('click', () => onNavigate('profile'));

  function updateBadge() {
    const count = getCartCount();
    const badge = nav.querySelector('#mob-cart-badge');
    badge.innerHTML = rolling('mob-cart', count);
    badge.style.display = count > 0 ? '' : 'none';
  }

  function updateActive() {
    const hash = window.location.hash.slice(1).toLowerCase();
    const route = /^(profile|account|settings)/.test(hash) ? 'profile'
      : hash.startsWith('search') ? 'search'
      : /^(merchant|partner|driver|rider|delivery|restaurant-portal)/.test(hash) ? ''
      : 'home';
    nav.querySelectorAll('.mobile-nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.route === route);
    });
  }

  onCartChange(updateBadge);
  window.addEventListener('hashchange', updateActive);
  updateBadge();
  updateActive();

  return nav;
}
