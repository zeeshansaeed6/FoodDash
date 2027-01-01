// ============================================================
// Depth carousel: the card in the middle is sharp, the ones beside it
// shrink and blur. Scrolling stays native, so swiping feels right.
// ============================================================
import { wantsLessMotion } from './motion.js';

export function enableDepthCarousel(track, { previous, next, start = 0 }) {
  const slots = [...track.children];
  let current = -1;

  const middleOf = (slot) => slot.offsetLeft + slot.offsetWidth / 2;
  const goTo = (i, behavior = wantsLessMotion() ? 'instant' : 'smooth') => {
    const slot = slots[Math.max(0, Math.min(i, slots.length - 1))];
    track.scrollTo({ left: middleOf(slot) - track.clientWidth / 2, behavior });
  };

  function draw() {
    const middle = track.scrollLeft + track.clientWidth / 2;
    const distances = slots.map(slot => (middleOf(slot) - middle) / slot.offsetWidth);
    distances.forEach((distance, i) => {
      const away = Math.min(2.5, Math.abs(distance));
      slots[i].style.setProperty('--side', Math.max(-2.5, Math.min(2.5, distance)).toFixed(3));
      slots[i].style.setProperty('--away', away.toFixed(3));
      slots[i].style.zIndex = 10 - Math.round(away * 2);
    });
    const nearest = distances.reduce((best, d, i) => Math.abs(d) < Math.abs(distances[best]) ? i : best, 0);
    if (nearest === current) return;
    current = nearest;
    slots.forEach((slot, i) => slot.classList.toggle('is-front', i === current));
    previous.disabled = current === 0;
    next.disabled = current === slots.length - 1;
  }

  let isQueued = false;
  track.addEventListener('scroll', () => {
    if (isQueued) return;
    isQueued = true;
    requestAnimationFrame(() => {
      isQueued = false;
      draw();
    });
  }, { passive: true });

  previous.addEventListener('click', () => goTo(current - 1));
  next.addEventListener('click', () => goTo(current + 1));

  // A card at the side comes to the middle first; only the front one opens
  track.addEventListener('click', (e) => {
    const i = slots.findIndex(slot => slot.contains(e.target));
    if (i < 0 || i === current) return;
    e.stopPropagation();
    goTo(i);
  }, true);
  track.addEventListener('focusin', (e) => {
    if (e.target.matches(':focus-visible')) goTo(slots.findIndex(slot => slot.contains(e.target)));
  });

  // Runs once the track is on the page, and again when its width changes
  new ResizeObserver(() => {
    goTo(current < 0 ? start : current, 'instant');
    draw();
  }).observe(track);
}
