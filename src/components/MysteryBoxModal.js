// ============================================================
// Mystery box: pick a budget, the kitchen picks the dishes
// ============================================================
import { addToCart } from './CartState.js';
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { MYSTERY_TIERS, MYSTERY_BOX_KITCHEN, mysteryBoxItem } from '../../shared/specialItems.js';
import { dialogHtml } from '../utils/dialog.js';
import { withoutEmoji } from '../utils/text.js';
import { icon } from '../utils/icons.js';

let modalOverlayEl = null;

let selectedTier = MYSTERY_TIERS[1]; // silver default
let dietaryType = 'all'; // all, veg, nonveg, desserts
let isUnboxed = false;

export function initMysteryBoxModal() {
  if (modalOverlayEl) return;
  modalOverlayEl = document.createElement('div');
  modalOverlayEl.className = 'login-overlay';
  modalOverlayEl.id = 'mystery-box-modal-overlay';
  document.body.appendChild(modalOverlayEl);
}

export function openMysteryBoxModal() {
  if (!modalOverlayEl) initMysteryBoxModal();
  isUnboxed = false;
  modalOverlayEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  sounds.playPop();
  renderMysteryBoxView();
}

export function closeMysteryBoxModal() {
  if (modalOverlayEl) {
    modalOverlayEl.classList.remove('active');
    document.body.style.overflow = '';
  }
}

const DIETS = [['all', 'Anything'], ['veg', 'Veg'], ['nonveg', 'Non-veg'], ['desserts', 'Only desserts']];

function renderMysteryBoxView() {
  if (!modalOverlayEl) return;

  const chooser = `
    <div>
      <h3 class="dialog__label">How big?</h3>
      <div class="choice-row">
        ${MYSTERY_TIERS.map(t => `
          <button class="choice mystery-tier-card ${t.id === selectedTier.id ? 'active' : ''}" data-tier-id="${t.id}" aria-pressed="${t.id === selectedTier.id}">
            <span class="choice__price">₹${t.price}</span>${withoutEmoji(t.name).split(' ')[0]}
            <small>${t.dishes.length} dishes</small>
          </button>
        `).join('')}
      </div>
    </div>
    <div>
      <h3 class="dialog__label">What do you eat?</h3>
      <div class="cart-drawer__chips">
        ${DIETS.map(([id, label]) => `<button class="filter-chip myst-diet-chip ${id === dietaryType ? 'active' : ''}" data-diet="${id}">${label}</button>`).join('')}
      </div>
    </div>
    <div class="mystery-lid">
      <img src="/images/plates/thali.webp" alt="" />
      <button class="btn btn-primary" id="open-crate-btn">Peek inside</button>
    </div>
  `;

  const contents = `
    <div>
      <h3 class="dialog__label">A box like this holds</h3>
      ${selectedTier.dishes.map(dish => `<div class="row"><b>${withoutEmoji(dish)}</b>${icon('check')}</div>`).join('')}
    </div>
  `;

  modalOverlayEl.innerHTML = dialogHtml({
    title: isUnboxed ? withoutEmoji(selectedTier.name) : 'Mystery box',
    subtitle: isUnboxed ? '' : 'You set the budget. The kitchen decides what’s inside.',
    closeId: 'mystery-close-btn',
    width: 540,
    body: isUnboxed ? contents : chooser,
    footer: `
      ${isUnboxed ? '<button class="btn btn-outline btn-lg" id="mystery-reroll-btn">Change box</button>' : ''}
      <button class="btn btn-primary btn-lg" id="mystery-add-cart-btn">Add to cart, ₹${selectedTier.price}</button>
    `
  });

  modalOverlayEl.querySelector('#mystery-close-btn').addEventListener('click', closeMysteryBoxModal);

  modalOverlayEl.querySelectorAll('.mystery-tier-card').forEach(card => card.addEventListener('click', () => {
    selectedTier = MYSTERY_TIERS.find(t => t.id === card.dataset.tierId);
    renderMysteryBoxView();
  }));

  modalOverlayEl.querySelectorAll('.myst-diet-chip').forEach(chip => chip.addEventListener('click', () => {
    dietaryType = chip.dataset.diet;
    renderMysteryBoxView();
  }));

  const showContents = (isOpen) => () => {
    isUnboxed = isOpen;
    sounds.playPop();
    renderMysteryBoxView();
  };
  modalOverlayEl.querySelector('#open-crate-btn')?.addEventListener('click', showContents(true));
  modalOverlayEl.querySelector('#mystery-reroll-btn')?.addEventListener('click', showContents(false));

  modalOverlayEl.querySelector('#mystery-add-cart-btn').addEventListener('click', () => {
    addToCart(mysteryBoxItem(selectedTier, dietaryType), MYSTERY_BOX_KITCHEN.id, MYSTERY_BOX_KITCHEN.name);
    sounds.playWinCoin();
    showToast(`${withoutEmoji(selectedTier.name)} added`);
    closeMysteryBoxModal();
  });
}
