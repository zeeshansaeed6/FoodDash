// ============================================================
// Cart bar that stays within reach while you browse
// ============================================================
import { getCartCount, getCartTotal, onCartChange } from './CartState.js';
import { rolling } from '../motion/rollingNumber.js';

export function createFloatingCartBar(onOpenCart) {
  const bar = document.createElement('button');
  bar.className = 'floating-cart-bar';
  bar.id = 'floating-cart-bar';

  function update() {
    const count = getCartCount();
    bar.classList.toggle('visible', count > 0);
    if (count === 0) return;

    bar.innerHTML = `
      <span>${rolling('bar-count', count)} ${count === 1 ? 'item' : 'items'}, <b>${rolling('bar-total', `₹${getCartTotal()}`)}</b></span>
      <span class="floating-cart-bar__action">View cart</span>
    `;
  }

  bar.addEventListener('click', onOpenCart);
  onCartChange(update);
  update();

  document.body.appendChild(bar);
}
