// ============================================================
// Toasts: one short line about what just happened.
// Several at once sit in a pile. Hover, tap or focus it to spread them out.
// ============================================================
import { esc } from '../utils/escapeHtml.js';
import { withoutEmoji } from '../utils/text.js';
import { icon } from '../utils/icons.js';

const PILE_STEP = 9; // px each older toast peeks out
const PILE_DEPTH = 3; // toasts you can see in the pile
const GAP = 8;
const LEAVE_MS = 240;
const MIN_TIME_LEFT = 1500; // after the pile closes again

let pile = null;
let toasts = []; // newest first

function createPile() {
  pile = document.createElement('div');
  pile.className = 'toast-container';
  pile.setAttribute('role', 'status');
  document.body.appendChild(pile);

  pile.addEventListener('pointerenter', () => spread(true));
  pile.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') spread(false);
  });
  pile.addEventListener('focusin', () => spread(true));
  pile.addEventListener('focusout', () => spread(false));
  // A finger leaves as soon as it lifts, so on a phone a press elsewhere closes the pile
  document.addEventListener('pointerdown', (e) => {
    if (!pile.contains(e.target)) spread(false);
  });
}

function spread(isOpen) {
  if (pile.classList.contains('is-spread') === isOpen) return;
  pile.classList.toggle('is-spread', isOpen);
  toasts.forEach(isOpen ? pause : resume);
  arrange();
}

// Nothing disappears while someone is reading the pile
function pause(toast) {
  clearTimeout(toast.timer);
  toast.timeLeft = Math.max(MIN_TIME_LEFT, toast.endsAt - Date.now());
}

function resume(toast) {
  toast.endsAt = Date.now() + toast.timeLeft;
  toast.timer = setTimeout(() => removeToast(toast), toast.timeLeft);
}

function arrange() {
  const isSpread = pile.classList.contains('is-spread');
  const front = toasts[0]?.el.offsetHeight || 0;
  let above = 0;
  toasts.forEach(({ el }, i) => {
    el.style.setProperty('--up', `${-(isSpread ? above : Math.min(i, PILE_DEPTH) * PILE_STEP)}px`);
    el.style.setProperty('--size', isSpread ? 1 : 1 - Math.min(i, PILE_DEPTH) * 0.05);
    el.style.zIndex = toasts.length - i;
    el.classList.toggle('is-under', !isSpread && i > 0);
    el.classList.toggle('is-buried', !isSpread && i >= PILE_DEPTH);
    above += el.offsetHeight + GAP;
  });
  // The pile itself catches the pointer, so moving between two toasts doesn't close it
  pile.style.height = `${isSpread ? above - GAP : front && front + Math.min(toasts.length - 1, PILE_DEPTH - 1) * PILE_STEP}px`;
}

export function showToast(message, iconName = 'check', duration = 3000) {
  if (!pile) createPile();

  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `
    ${icon(iconName)}
    <span class="toast__message">${esc(withoutEmoji(message))}</span>
    <button class="toast__close" aria-label="Dismiss">${icon('x')}</button>
  `;
  const toast = { el, timeLeft: duration };
  el.querySelector('.toast__close').addEventListener('click', () => removeToast(toast));

  pile.appendChild(el);
  toasts.unshift(toast);
  if (!pile.classList.contains('is-spread')) resume(toast);
  arrange();
}

function removeToast(toast) {
  if (!toasts.includes(toast)) return;
  clearTimeout(toast.timer);
  toasts = toasts.filter(t => t !== toast);
  toast.el.classList.add('removing');
  setTimeout(() => toast.el.remove(), LEAVE_MS);
  if (!toasts.length) pile.classList.remove('is-spread');
  arrange();
}
