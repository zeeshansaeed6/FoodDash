// ============================================================
// Decode: letters scramble, then settle into the headline
// ============================================================
import { wantsLessMotion } from './motion.js';

// Letters are swapped for ones of a similar width, so they don't run into each other
const WIDTHS = ['ijl', 'frt', 'aceksvxz', 'bdghnopquy', 'mw'];
const SETTLE_FIRST = 220;
const SETTLE_REST = 620;
const SWAP_EVERY = 45;

const randomLetter = (like) => {
  const letters = WIDTHS.find(group => group.includes(like.toLowerCase())) || WIDTHS[1];
  const letter = letters[Math.floor(Math.random() * letters.length)];
  return like === like.toLowerCase() ? letter : letter.toUpperCase();
};

export function decodeText(el, text) {
  const run = {}; // a newer call on the same element takes over from this one
  el.decodeRun = run;
  el.textContent = text;
  if (wantsLessMotion()) return;

  // The real letters stay in place but hidden, so the headline never changes size or wraps differently
  const line = document.createElement('span');
  line.setAttribute('aria-hidden', 'true');
  const letters = [];
  text.split(/(\s+)/).forEach(word => {
    if (!word.trim()) {
      line.append(word);
      return;
    }
    const wordEl = document.createElement('span');
    wordEl.className = 'decode__word';
    [...word].forEach(letter => {
      const span = document.createElement('span');
      span.className = 'decode__letter';
      span.textContent = letter;
      wordEl.append(span);
      letters.push({ span, letter, settlesAt: 0 });
    });
    line.append(wordEl);
  });
  letters.forEach((item, i) => {
    item.settlesAt = SETTLE_FIRST + (i + Math.random() * 3) / letters.length * SETTLE_REST;
  });

  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = text;
  el.replaceChildren(spoken, line);

  const start = performance.now();
  let lastSwap = -SWAP_EVERY;
  const tick = (now) => {
    if (el.decodeRun !== run || !el.isConnected) return;
    const time = now - start;
    const isSwap = time - lastSwap >= SWAP_EVERY;
    if (isSwap) lastSwap = time;

    let isDone = true;
    letters.forEach(({ span, letter, settlesAt }) => {
      if (time >= settlesAt) {
        delete span.dataset.scramble;
        return;
      }
      isDone = false;
      if (isSwap) span.dataset.scramble = randomLetter(letter);
    });
    if (isDone) el.textContent = text;
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
