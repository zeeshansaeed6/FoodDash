import { getCartCount, onCartChange, getDashCoins, onCoinsChange } from './CartState.js';
import { searchAll } from '../data/restaurants.js';
import { openLocationModal, getActiveLocation } from './LocationModal.js';
import { openLoginModal } from './LoginModal.js';
import { openOrderHistoryModal } from './OrderHistoryModal.js';
import { openAICravingModal } from './AICravingModal.js';
import { openSpinWheelModal } from './SpinWheelModal.js';
import { openGroupOrderModal } from './GroupOrderModal.js';
import { openThemeModal } from './ThemeModal.js';
import { openVoiceAssistantModal } from './VoiceAssistantModal.js';
import { open3DFoodInspectorModal } from './ThreeDFoodInspectorModal.js';
import { openFoodReelsModal } from './FoodReelsModal.js';
import { openFitMealPlannerModal } from './FitMealPlannerModal.js';
import { openMysteryBoxModal } from './MysteryBoxModal.js';
import { openTasteMatchModal } from './TasteMatchModal.js';
import { getCurrentUser, onAuthChange, logoutUser } from '../api/client.js';
import { showToast } from './Toast.js';
import { esc } from '../utils/escapeHtml.js';
import { avatarFor } from '../utils/avatar.js';
import { icon } from '../utils/icons.js';
import { isDark, onThemeChange, toggleDark } from '../utils/theme.js';
import { rolling } from '../motion/rollingNumber.js';
import { getFoodImage, getRestaurantCoverImage } from '../utils/foodImages.js';

const EXPLORE = [
  { id: 'drop-reels-btn', icon: 'play', title: 'Reels', text: 'Watch dishes being made', open: () => openFoodReelsModal(0) },
  { id: 'drop-match-btn', icon: 'heart', title: 'Taste match', text: 'Swipe through dishes', open: () => openTasteMatchModal() },
  { id: 'drop-mystery-btn', icon: 'gift', title: 'Mystery box', text: 'Set a budget, get a surprise', open: () => openMysteryBoxModal() },
  { id: 'drop-fitmeal-btn', icon: 'barbell', title: 'Meal planner', text: 'Plan by protein and calories', open: () => openFitMealPlannerModal() },
  { id: 'drop-group-btn', icon: 'users', title: 'Group order', text: 'Add together, split the bill', open: () => openGroupOrderModal() },
  { id: 'drop-spin-btn', icon: 'wheel', title: 'Daily spin', text: 'Win a coupon or coins', open: () => openSpinWheelModal() },
  { id: 'drop-3d-btn', icon: 'cube', title: '3D dishes', text: 'Turn a dish around', open: () => open3DFoodInspectorModal() },
  { id: 'drop-theme-btn', icon: 'palette', title: 'Appearance', text: 'Colours and corners', open: () => openThemeModal() }
];

export function renderNavbar(onCartClick, onNavigate) {
  const nav = document.createElement('nav');
  nav.className = 'navbar';
  nav.id = 'main-navbar';
  nav.setAttribute('aria-label', 'FoodDash');

  const ACCOUNT = [
    { id: 'menu-profile', icon: 'user', title: 'Profile', open: () => onNavigate('profile', 'profile') },
    { id: 'menu-my-orders', icon: 'receipt', title: 'Your orders', open: () => openOrderHistoryModal() },
    { id: 'menu-addresses', icon: 'house', title: 'Addresses', open: () => onNavigate('profile', 'addresses') },
    { id: 'menu-settings', icon: 'gear', title: 'Food preferences', open: () => onNavigate('profile', 'preferences') },
    { id: 'menu-change-loc', icon: 'map-pin', title: 'Change city', open: () => openLocationModal() },
    { id: 'menu-theme', icon: 'palette', title: 'Appearance', open: () => openThemeModal() },
    { id: 'menu-logout', icon: 'sign-out', title: 'Sign out', open: async () => {
      await logoutUser();
      showToast('Signed out', 'sign-out');
    } }
  ];

  let deferredInstall = null;

  function render() {
    const user = getCurrentUser();
    const loc = getActiveLocation();

    nav.innerHTML = `
      <div class="container navbar__inner">
        <a class="wordmark" id="nav-logo" href="#" aria-label="FoodDash home">fooddash</a>

        <button class="navbar__location" id="nav-location" aria-label="Change delivery location">
          ${icon('map-pin-fill')} <span id="nav-location-text">${esc(loc.fullTitle || 'Choose a location')}</span> ${icon('caret-down')}
        </button>

        <div class="navbar__search" id="nav-search-wrap">
          ${icon('search')}
          <input type="search" class="navbar__search-input" id="nav-search-input" placeholder="Search dishes or restaurants" autocomplete="off" aria-label="Search dishes or restaurants" />
          <button class="navbar__voice" id="nav-voice-btn" aria-label="Search by voice">${icon('mic')}</button>
          <div class="search-dropdown" id="nav-search-dropdown"></div>
        </div>

        <button class="icon-btn navbar__theme" id="nav-theme-btn">${icon('sun')}${icon('moon')}</button>

        <div class="navbar__actions">
          <button class="btn btn-outline btn-sm" id="nav-install-app-btn" ${deferredInstall ? '' : 'hidden'} style="${deferredInstall ? '' : 'display: none;'}">Install app</button>

          <div class="relative navbar__more" id="explore-menu-container">
            <button class="btn btn-ghost" id="nav-explore-btn" aria-expanded="false" aria-controls="explore-dropdown-menu">Explore ${icon('caret-down')}</button>
            <div class="menu-panel menu-panel--wide" id="explore-dropdown-menu" hidden>
              ${EXPLORE.map(item => `<button class="menu-panel__item" id="${item.id}">${icon(item.icon)}<span>${item.title}<small>${item.text}</small></span></button>`).join('')}
            </div>
          </div>

          <button class="btn btn-ghost navbar__coins" id="nav-coins-btn" aria-label="DashCoins, open the daily spin">${icon('coin')} <span id="nav-coins-val">${rolling('nav-coins', getDashCoins())}</span></button>

          <button class="btn btn-outline navbar__cart-btn" id="nav-cart-btn" aria-label="Open cart">
            ${icon('basket')} <span id="nav-cart-text">Cart</span> <b id="nav-cart-badge"></b>
          </button>

          ${user ? `
            <div class="relative" id="user-menu-container">
              <button class="navbar__user-btn" id="nav-user-profile-btn" aria-label="Your account" aria-expanded="false" aria-controls="user-dropdown-menu">
                <span class="avatar">${esc(avatarFor(user))}</span> ${icon('caret-down')}
              </button>
              <div class="menu-panel" id="user-dropdown-menu" hidden>
                <div class="menu-panel__who"><b>${esc(user.name)}</b>${esc(user.phone ? `+91 ${user.phone}` : user.email || '')}</div>
                ${ACCOUNT.map(item => `<button class="menu-panel__item" id="${item.id}">${icon(item.icon)}<span>${item.title}</span></button>`).join('')}
              </div>
            </div>
          ` : '<button class="btn btn-primary" id="nav-login-btn">Sign in</button>'}
        </div>
      </div>
    `;

    bindEvents();
    updateBadge();
    updateThemeButton();
  }

  function setMenuOpen(button, isOpen) {
    button.setAttribute('aria-expanded', isOpen);
    nav.querySelector(`#${button.getAttribute('aria-controls')}`).hidden = !isOpen;
  }

  function closeMenus() {
    nav.querySelectorAll('[aria-controls]').forEach(button => setMenuOpen(button, false));
    nav.querySelector('#nav-search-dropdown')?.classList.remove('active');
  }

  function bindEvents() {
    nav.querySelector('#nav-logo').addEventListener('click', (e) => {
      e.preventDefault();
      onNavigate('home');
    });
    nav.querySelector('#nav-location').addEventListener('click', openLocationModal);
    nav.querySelector('#nav-voice-btn').addEventListener('click', () => openVoiceAssistantModal(onNavigate));
    nav.querySelector('#nav-theme-btn').addEventListener('click', (e) => toggleDark(e.currentTarget));
    nav.querySelector('#nav-coins-btn').addEventListener('click', openSpinWheelModal);
    nav.querySelector('#nav-cart-btn').addEventListener('click', onCartClick);
    nav.querySelector('#nav-login-btn')?.addEventListener('click', openLoginModal);
    nav.querySelector('#nav-install-app-btn').addEventListener('click', async () => {
      if (!deferredInstall) return;
      deferredInstall.prompt();
      await deferredInstall.userChoice;
      deferredInstall = null;
      render();
    });

    nav.querySelectorAll('[aria-controls]').forEach(button => button.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = button.getAttribute('aria-expanded') !== 'true';
      closeMenus();
      setMenuOpen(button, willOpen);
    }));
    [...EXPLORE, ...ACCOUNT].forEach(item => nav.querySelector(`#${item.id}`)?.addEventListener('click', () => {
      closeMenus();
      item.open();
    }));

    const searchInput = nav.querySelector('#nav-search-input');
    const searchDropdown = nav.querySelector('#nav-search-dropdown');
    let debounceTimer;
    searchInput.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const query = searchInput.value.trim();
        if (query.length < 2) searchDropdown.classList.remove('active');
        else renderSearchDropdown(searchDropdown, query, onNavigate, searchInput);
      }, 200);
    });
    searchInput.addEventListener('keydown', (e) => {
      const query = searchInput.value.trim();
      if (e.key !== 'Enter' || query.length < 2) return;
      e.preventDefault();
      clearTimeout(debounceTimer);
      searchDropdown.classList.remove('active');
      onNavigate('search', query);
    });
  }

  const updateBadge = () => {
    const count = getCartCount();
    nav.querySelector('#nav-cart-badge').innerHTML = count ? rolling('nav-cart', count) : '';
    nav.querySelector('#nav-cart-btn').classList.toggle('has-items', count > 0);
  };

  const updateThemeButton = () => {
    const button = nav.querySelector('#nav-theme-btn');
    button.classList.toggle('is-dark', isDark());
    button.setAttribute('aria-label', isDark() ? 'Switch to light colours' : 'Switch to dark colours');
  };

  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.menu-panel, .navbar__search')) closeMenus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenus();
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    render();
  });
  window.addEventListener('appinstalled', () => showToast('FoodDash is installed', 'device'));

  onCartChange(updateBadge);
  onCoinsChange((coins) => {
    nav.querySelector('#nav-coins-val').innerHTML = rolling('nav-coins', coins);
  });
  onThemeChange(updateThemeButton);
  onAuthChange(() => render());

  render();
  return nav;
}

function renderSearchDropdown(dropdown, query, onNavigate, searchInput) {
  const { restaurants, dishes } = searchAll(query);
  const row = ({ id, name, sub, image }) => `
    <button class="search-dropdown__item" data-id="${esc(id)}">
      <img src="${esc(image)}" data-food="${esc(name)}" alt="" />
      <span><span class="search-dropdown__item-name">${esc(name)}</span><br /><span class="search-dropdown__item-sub">${esc(sub)}</span></span>
    </button>
  `;

  dropdown.innerHTML = restaurants.length + dishes.length === 0
    ? `<div class="search-dropdown__none">Nothing matches “${esc(query)}”. Try a dish like biryani or dosa.</div>`
    : `
      ${dishes.length ? '<div class="search-dropdown__section-title">Dishes</div>' : ''}
      ${dishes.slice(0, 5).map(d => row({ id: d.restaurantId, name: d.name, sub: `₹${d.price} at ${d.restaurantName}`, image: getFoodImage(d.name, '', d.isVeg) })).join('')}
      ${restaurants.length ? '<div class="search-dropdown__section-title">Restaurants</div>' : ''}
      ${restaurants.slice(0, 4).map(r => row({ id: r.id, name: r.name, sub: r.cuisines.join(', '), image: getRestaurantCoverImage(r.name, r.cuisines) })).join('')}
    `;
  dropdown.classList.add('active');

  dropdown.querySelectorAll('.search-dropdown__item').forEach(item => item.addEventListener('click', () => {
    dropdown.classList.remove('active');
    searchInput.value = '';
    onNavigate('restaurant', parseInt(item.dataset.id));
  }));
}
