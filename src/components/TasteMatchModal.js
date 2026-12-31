// ============================================================
// Taste match: keep or skip one dish at a time
// ============================================================
import { addToCart } from './CartState.js';
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { TASTE_MATCH_DISHES, TASTE_MATCH_KITCHEN, tasteMatchItem } from '../../shared/specialItems.js';
import { dialogHtml } from '../utils/dialog.js';
import { withoutEmoji } from '../utils/text.js';
import { icon } from '../utils/icons.js';

let modalOverlayEl = null;

let currentIndex = 0;
let likedDishes = [];

export function initTasteMatchModal() {
  if (modalOverlayEl) return;
  modalOverlayEl = document.createElement('div');
  modalOverlayEl.className = 'login-overlay';
  modalOverlayEl.id = 'taste-match-modal-overlay';
  document.body.appendChild(modalOverlayEl);
}

export function openTasteMatchModal() {
  if (!modalOverlayEl) initTasteMatchModal();
  currentIndex = 0;
  likedDishes = [];
  modalOverlayEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  sounds.playPop();
  renderTasteMatchView();
}

export function closeTasteMatchModal() {
  if (modalOverlayEl) {
    modalOverlayEl.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function handleSwipe(action) {
  const currentDish = TASTE_MATCH_DISHES[currentIndex];
  if (!currentDish) return;

  if (action === 'like') {
    likedDishes.push(currentDish);
    sounds.playWinCoin();
  } else {
    sounds.playPop();
  }

  currentIndex++;
  renderTasteMatchView();
}

function renderTasteMatchView() {
  if (!modalOverlayEl) return;

  const currentDish = TASTE_MATCH_DISHES[currentIndex];

  modalOverlayEl.innerHTML = currentDish ? dialogHtml({
    title: 'Keep it or skip it?',
    subtitle: `Dish ${currentIndex + 1} of ${TASTE_MATCH_DISHES.length}${matchMedia('(hover: hover)').matches ? '. Your arrow keys work too.' : ''}`,
    closeId: 'match-close-btn',
    width: 460,
    body: `
      <article class="match-card" id="active-swipe-card">
        <img src="${currentDish.image}" alt="${currentDish.name}" draggable="false" />
        <h3>${currentDish.name}</h3>
        <p>${currentDish.restaurant}, ${currentDish.time}</p>
        <p>${currentDish.tags.map(withoutEmoji).join(', ')}</p>
        <strong>₹${currentDish.price}</strong>
      </article>
    `,
    footer: `
      <button class="btn btn-outline btn-lg" id="swipe-pass-btn">${icon('x')} Skip</button>
      <button class="btn btn-primary btn-lg" id="swipe-like-btn">${icon('heart-fill')} Keep</button>
    `
  }) : dialogHtml({
    title: likedDishes.length ? `You kept ${likedDishes.length} of ${TASTE_MATCH_DISHES.length}` : 'Nothing took your fancy',
    subtitle: likedDishes.length ? '' : 'Go round again and see if one grows on you.',
    closeId: 'match-close-btn',
    width: 460,
    body: likedDishes.map(d => `
      <div class="row">
        <img src="${d.image}" data-food="${d.name}" alt="" />
        <div><b>${d.name}</b><small>${d.restaurant}</small></div>
        <strong>₹${d.price}</strong>
      </div>
    `).join(''),
    footer: `
      <button class="btn btn-outline btn-lg" id="match-restart-btn">Start again</button>
      ${likedDishes.length ? '<button class="btn btn-primary btn-lg" id="match-add-all-btn">Add all to cart</button>' : ''}
    `
  });

  modalOverlayEl.querySelector('#match-close-btn').addEventListener('click', closeTasteMatchModal);
  modalOverlayEl.querySelector('#swipe-pass-btn')?.addEventListener('click', () => handleSwipe('pass'));
  modalOverlayEl.querySelector('#swipe-like-btn')?.addEventListener('click', () => handleSwipe('like'));

  const card = modalOverlayEl.querySelector('#active-swipe-card');
  if (card) enableDrag(card);

  modalOverlayEl.querySelector('#match-restart-btn')?.addEventListener('click', () => {
    currentIndex = 0;
    likedDishes = [];
    renderTasteMatchView();
  });

  modalOverlayEl.querySelector('#match-add-all-btn')?.addEventListener('click', () => {
    likedDishes.forEach(d => addToCart(tasteMatchItem(d), TASTE_MATCH_KITCHEN.id, TASTE_MATCH_KITCHEN.name));
    sounds.playWinCoin();
    showToast(`${likedDishes.length} ${likedDishes.length === 1 ? 'dish' : 'dishes'} added`);
    closeTasteMatchModal();
  });
}

const SWIPE_DISTANCE = 90;

function enableDrag(card) {
  let startX = null;
  card.addEventListener('pointerdown', (e) => {
    startX = e.clientX;
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    card.style.transform = `translateX(${dx}px) rotate(${dx / 24}deg)`;
  });
  const release = (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > SWIPE_DISTANCE) handleSwipe(dx > 0 ? 'like' : 'pass');
    else card.style.transform = '';
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', () => {
    startX = null;
    card.style.transform = '';
  });
}

document.addEventListener('keydown', (e) => {
  if (!modalOverlayEl?.classList.contains('active')) return;
  if (e.key === 'ArrowLeft') handleSwipe('pass');
  if (e.key === 'ArrowRight') handleSwipe('like');
});
