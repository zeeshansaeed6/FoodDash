// ============================================================
// Turn a plate around and look at it from any side
// ============================================================
import { addToCart } from './CartState.js';
import { showToast } from './Toast.js';
import { dialogHtml } from '../utils/dialog.js';

// Sold in the reels too, which is where the server finds the price
const DISH = {
  id: 'reel-dish-2',
  name: 'Gourmet Double Smash Truffle Burger',
  price: 349,
  isVeg: false,
  image: '/images/plates/burger.webp',
  desc: 'Two smashed patties with cheddar, truffle aioli and lettuce in a toasted brioche bun.'
};
const RESTAURANT = { id: 2, name: 'The Burger Club' };
const MAX_TILT = 58;

export function open3DFoodInspectorModal() {
  document.getElementById('food-3d-inspector-modal-overlay')?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'login-overlay active';
  overlay.id = 'food-3d-inspector-modal-overlay';
  overlay.innerHTML = dialogHtml({
    title: DISH.name,
    subtitle: DISH.desc,
    closeId: 'btn-3d-close',
    width: 560,
    body: `
      <div class="turntable" id="turntable" tabindex="0" role="img" aria-label="${DISH.name}. Drag or use the arrow keys to turn the plate.">
        <div class="turntable__plate" id="inspector-3d-dish-target"><img src="${DISH.image}" alt="" draggable="false" /></div>
      </div>
      <p style="text-align: center;">Drag the plate to turn and tilt it.</p>
    `,
    footer: `<button class="btn btn-primary btn-lg" id="btn-3d-add-cart">Add to cart, ₹${DISH.price}</button>`
  });
  document.body.appendChild(overlay);

  const stage = overlay.querySelector('#turntable');
  const plate = overlay.querySelector('#inspector-3d-dish-target');
  let turn = -18;
  let tilt = 42;
  let last = null;

  const move = (dx, dy) => {
    turn += dx;
    tilt = Math.min(MAX_TILT, Math.max(0, tilt - dy));
    plate.style.transform = `rotateX(${tilt}deg) rotateZ(${turn}deg)`;
  };
  move(0, 0);

  stage.addEventListener('pointerdown', (e) => {
    last = e;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!last) return;
    move((e.clientX - last.clientX) * -0.6, (e.clientY - last.clientY) * 0.4);
    last = e;
  });
  ['pointerup', 'pointercancel'].forEach(type => stage.addEventListener(type, () => { last = null; }));
  stage.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (!step) return;
    e.preventDefault();
    move(...step);
  });

  const close = () => overlay.remove();
  overlay.querySelector('#btn-3d-close').addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  overlay.querySelector('#btn-3d-add-cart').addEventListener('click', () => {
    addToCart(DISH, RESTAURANT.id, RESTAURANT.name);
    showToast(`${DISH.name} added`);
    close();
  });
}
