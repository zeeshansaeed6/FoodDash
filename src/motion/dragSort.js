// ============================================================
// Drag to sort: the row lifts, and the others part around it.
// Arrow keys on the handle do the same.
// ============================================================
import { EASE, wantsLessMotion } from './motion.js';
import { icon } from '../utils/icons.js';
import { esc } from '../utils/escapeHtml.js';

const SETTLE = 260;

export const dragHandle = (name) => `<button type="button" class="drag-handle" aria-label="Move ${esc(name)}. Drag, or use the up and down arrow keys.">${icon('dots-six-vertical')}</button>`;

export function enableDragSort(list, { onSort }) {
  const rows = () => [...list.children];

  function moveRow(row, to) {
    const others = rows().filter(r => r !== row);
    list.insertBefore(row, others[to] || null);
    onSort(rows());
  }

  list.querySelectorAll('.drag-handle').forEach(handle => {
    const row = rows().find(r => r.contains(handle));

    handle.addEventListener('pointerdown', (e) => {
      if (e.button || list.querySelector('.is-lifted')) return;
      e.preventDefault();
      handle.focus();
      handle.setPointerCapture(e.pointerId);

      const all = rows();
      const boxes = all.map(r => r.getBoundingClientRect());
      const from = all.indexOf(row);
      const startY = e.clientY + scrollY;
      let to = from;
      row.classList.add('is-lifted');
      list.classList.add('is-sorting');

      const move = (ev) => {
        const dy = Math.min(boxes.at(-1).bottom - boxes[from].bottom, Math.max(boxes[0].top - boxes[from].top, ev.clientY + scrollY - startY));
        row.style.translate = `0 ${dy}px`;
        const middle = boxes[from].top + boxes[from].height / 2 + dy;
        to = boxes.filter((box, i) => i !== from && box.top + box.height / 2 < middle).length;
        all.forEach((other, i) => {
          if (other === row) return;
          const isPassed = i > from ? i <= to : i >= to;
          other.style.translate = isPassed ? `0 ${boxes[from].height * (i > from ? -1 : 1)}px` : '';
        });
      };

      const drop = (ev) => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', drop);
        handle.removeEventListener('pointercancel', drop);
        if (ev.type === 'pointercancel') to = from;

        const before = row.getBoundingClientRect().top;
        list.classList.remove('is-sorting');
        all.forEach(r => { r.style.translate = ''; });
        if (to !== from) moveRow(row, to);
        handle.focus({ preventScroll: true });
        row.classList.remove('is-lifted');
        const gap = before - row.getBoundingClientRect().top;
        if (gap && !wantsLessMotion()) {
          row.animate([{ translate: `0 ${gap}px`, zIndex: 2 }, { translate: '0 0', zIndex: 2 }], { duration: SETTLE, easing: EASE });
        }
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', drop);
      handle.addEventListener('pointercancel', drop);
    });

    handle.addEventListener('keydown', (e) => {
      const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const all = rows();
      const from = all.indexOf(row);
      const to = from + step;
      if (!all[to]) return;

      const tops = new Map(all.map(r => [r, r.getBoundingClientRect().top]));
      moveRow(row, to);
      handle.focus();
      if (wantsLessMotion()) return;
      rows().forEach(r => {
        const gap = tops.get(r) - r.getBoundingClientRect().top;
        if (gap) r.animate([{ translate: `0 ${gap}px` }, { translate: '0 0' }], { duration: SETTLE, easing: EASE });
      });
    });
  });
}
