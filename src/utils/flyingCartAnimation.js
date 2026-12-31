import { esc } from './escapeHtml.js';
import { playSwooshSound } from './soundEffects.js';
import { icon } from './icons.js';

const FLIGHT_MS = 650;
const SIZE = 72;

// Arcs a small disc from one point to another
function fly(html, from, to, delay = 0) {
  const disc = document.createElement('div');
  disc.className = 'flying-disc';
  disc.innerHTML = html;
  disc.style.cssText = `left: ${from.x - SIZE / 2}px; top: ${from.y - SIZE / 2}px; width: ${SIZE}px; height: ${SIZE}px;`;
  document.body.appendChild(disc);

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const flight = disc.animate([
    { transform: 'none' },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.7 - 90}px) scale(0.75)`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0.6 }
  ], { duration: FLIGHT_MS, delay, easing: 'ease-in-out' });
  flight.onfinish = () => disc.remove();
  return flight.finished;
}

const centre = (el) => {
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};
const isVisible = (el) => el && el.getClientRects().length > 0;
const screenCentre = () => ({ x: innerWidth / 2, y: innerHeight / 2 });
const wantsLessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function startPoint(source) {
  if (source instanceof Event && source.clientX) return { x: source.clientX, y: source.clientY };
  if (source instanceof Element) return centre(source);
  return screenCentre();
}

export function flyItemToCart(source, imageSrcOrIcon) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  playSwooshSound();
  const cart = [...document.querySelectorAll('#nav-cart-btn, #mob-nav-cart')].find(isVisible);
  if (!cart || wantsLessMotion()) return;

  const isImage = /^(\/|https?:|data:)/.test(imageSrcOrIcon);
  // Anything that is not a picture is one of our own icons
  const html = isImage ? `<img src="${esc(imageSrcOrIcon)}" alt="" />` : icon('bowl');
  fly(html, startPoint(source), centre(cart)).then(() => {
    cart.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
  });
}

export function flyCoinsToDriver(source) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  playSwooshSound();
  const earnings = document.getElementById('rider-earnings-val');
  if (!earnings || wantsLessMotion()) return;
  for (let i = 0; i < 3; i++) fly(icon('coin'), startPoint(source), centre(earnings), i * 90);
}
