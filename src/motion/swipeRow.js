// ============================================================
// Swipe actions: the row slides and its actions stretch out behind it.
// Swipe all the way to run the last action.
// ============================================================
import { esc } from '../utils/escapeHtml.js';
import { icon } from '../utils/icons.js';

const ACTION_WIDTH = 84;
const START_AFTER = 8; // px of movement before it counts as a swipe
const FULL_SWIPE = 0.6; // share of the row's width

let openRow = null;

// Every action here must also have a button inside the row, for people who can't swipe
export const swipeRowHtml = ({ content, actions, attributes = '' }) => `
  <div class="swipe" ${attributes}>
    <div class="swipe__actions" aria-hidden="true" inert>
      ${actions.map(({ id, label, iconName, tone = '' }) => `<button class="swipe__action ${tone}" data-swipe="${id}" tabindex="-1">${icon(iconName)}<span>${esc(label)}</span></button>`).join('')}
    </div>
    <div class="swipe__front">${content}</div>
  </div>
`;

export function enableSwipe(row, onAction) {
  const front = row.querySelector('.swipe__front');
  const actions = row.querySelector('.swipe__actions');
  const buttons = [...actions.children];
  const openWidth = buttons.length * ACTION_WIDTH;
  let offset = 0;
  let drag = null;

  function place(x) {
    front.style.transform = x ? `translateX(${-x}px)` : '';
    actions.style.width = `${Math.max(0, x)}px`;
    actions.classList.toggle('is-full', x > row.clientWidth * FULL_SWIPE);
  }

  function settle(x) {
    offset = x;
    actions.inert = x === 0;
    place(x);
    if (x) {
      if (openRow !== row) openRow?.closeSwipe?.();
      openRow = row;
    } else if (openRow === row) openRow = null;
  }
  row.closeSwipe = () => settle(0);

  front.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('.drag-handle')) return;
    drag = { x: e.clientX, y: e.clientY, from: offset, isSwipe: false };
  });
  front.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = drag.x - e.clientX;
    if (!drag.isSwipe) {
      if (Math.abs(e.clientY - drag.y) > Math.abs(dx) && Math.abs(e.clientY - drag.y) > START_AFTER) drag = null;
      if (!drag || Math.abs(dx) < START_AFTER) return;
      drag.isSwipe = true;
      front.setPointerCapture(e.pointerId);
      row.classList.add('is-swiping');
    }
    const x = drag.from + dx;
    place(x < 0 ? x * 0.2 : x); // the row resists being pulled the wrong way
  });

  const release = (e) => {
    if (!drag) return;
    const { from, x, isSwipe } = drag;
    drag = null;
    if (!isSwipe) {
      if (from && e.type === 'pointerup') settle(0);
      return;
    }
    row.classList.remove('is-swiping');
    // The press that ends a swipe shouldn't also click what is under the finger
    front.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => front.removeEventListener('click', stop, { capture: true }), 0);

    const end = from + x - e.clientX;
    if (e.type === 'pointercancel') settle(from);
    else if (end > row.clientWidth * FULL_SWIPE) {
      settle(row.clientWidth);
      onAction(buttons.at(-1).dataset.swipe);
    } else settle(end > openWidth / 2 ? openWidth : 0);
  };
  const stop = (e) => {
    e.stopPropagation();
    e.preventDefault();
  };
  front.addEventListener('pointerup', release);
  front.addEventListener('pointercancel', release);
  front.addEventListener('dragstart', e => e.preventDefault());

  buttons.forEach(button => button.addEventListener('click', () => onAction(button.dataset.swipe)));
}

// Pressing anywhere else closes the open row
document.addEventListener('pointerdown', (e) => {
  if (openRow && !openRow.contains(e.target)) openRow.closeSwipe();
});
