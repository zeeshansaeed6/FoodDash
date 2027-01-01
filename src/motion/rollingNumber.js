// ============================================================
// Odometer: <rolling-number data-key="cart-total">₹240</rolling-number>
// Each digit rolls from the value last shown under the same key, so it
// still works when the screen around it is redrawn.
// ============================================================
import { esc } from '../utils/escapeHtml.js';
import { EASE, wantsLessMotion } from './motion.js';

const DURATION = 420;
const PER_PLACE = 70;
const lastShown = new Map();

const isDigits = (part) => /^\d+$/.test(part);
const split = (text) => text.match(/\d+|\D+/g) || [];
const withoutDigits = (text) => text.replace(/\d+/g, '#');

// The digits a wheel passes on its way, such as 8, 9, 0, 1
export function wheel(from, to, isRising) {
  const step = isRising ? 1 : 9;
  const digits = [from];
  while (digits.at(-1) !== to) digits.push((digits.at(-1) + step) % 10);
  return digits;
}

function createDigit(from, to, isRising) {
  const column = document.createElement('span');
  column.className = 'roll__digit';
  const digits = wheel(from, to, isRising);
  if (!isRising) digits.reverse();
  // The first digit keeps the column's place on the line of text, the wheel sits on top of it
  column.innerHTML = `<span class="roll__place">${to}</span><span class="roll__wheel">${digits.map(d => `<span>${d}</span>`).join('')}</span>`;
  column.travel = -(digits.length - 1) / digits.length * 100;
  return column;
}

export class RollingNumber extends HTMLElement {
  connectedCallback() {
    this.show(this.textContent.trim());
  }

  set value(next) {
    this.show(String(next));
  }

  show(text) {
    const previous = lastShown.get(this.dataset.key);
    lastShown.set(this.dataset.key, text);
    const canRoll = previous !== undefined && previous !== text && withoutDigits(previous) === withoutDigits(text);
    if (canRoll && !wantsLessMotion()) this.roll(previous, text);
    else this.textContent = text;
  }

  roll(previous, text) {
    const isRising = parseFloat(text.replace(/[^\d.]/g, '')) > parseFloat(previous.replace(/[^\d.]/g, ''));
    const before = split(previous);

    const line = document.createElement('span');
    line.setAttribute('aria-hidden', 'true');
    const wheels = [];
    split(text).forEach((part, p) => {
      if (!isDigits(part)) {
        line.append(part);
        return;
      }
      const old = before[p].padStart(part.length, ' ').slice(-part.length);
      [...part].forEach((digit, i) => {
        const isNew = old[i] === ' ';
        const column = createDigit(isNew ? 0 : Number(old[i]), Number(digit), isRising);
        line.append(column);
        wheels.push({ column, isNew, place: part.length - 1 - i });
      });
    });

    const spoken = document.createElement('span');
    spoken.className = 'sr-only';
    spoken.textContent = text;
    this.replaceChildren(spoken, line);

    const rolls = wheels.map(({ column, isNew, place }) => {
      const timing = { duration: DURATION + place * PER_PLACE, easing: EASE, fill: 'both' };
      if (isNew) column.animate([{ width: 0, opacity: 0 }, { width: `${column.offsetWidth}px`, opacity: 1 }], timing);
      const [start, end] = isRising ? [0, column.travel] : [column.travel, 0];
      return column.lastChild.animate([{ transform: `translateY(${start}%)` }, { transform: `translateY(${end}%)` }], timing).finished;
    });
    Promise.all(rolls).then(() => {
      if (spoken.isConnected) this.textContent = text;
    }, () => {});
  }
}

export const rolling = (key, text) => `<rolling-number data-key="${esc(key)}">${esc(text)}</rolling-number>`;

customElements.define('rolling-number', RollingNumber);
