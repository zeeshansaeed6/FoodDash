// ============================================================
// One dish on a restaurant's menu
// ============================================================
import { removeFromCart, getItemQty, onCartChange } from './CartState.js';
import { openCustomizationModal } from './CustomizationModal.js';
import { getFoodImage } from '../utils/foodImages.js';
import { esc } from '../utils/escapeHtml.js';
import { icon } from '../utils/icons.js';
import { rolling } from '../motion/rollingNumber.js';

export function renderMenuItemCard(item, { id: restaurantId, name: restaurantName, isOutletOpen }) {
  const unavailable = !isOutletOpen ? 'Closed' : item.isSoldOut ? 'Sold out' : '';
  const el = document.createElement('div');
  el.className = `menu-item ${unavailable ? 'is-off' : ''}`;
  el.id = `menu-item-${item.id}`;

  const photo = (item.image && !item.image.includes('/images/rest')) ? item.image : getFoodImage(item.name, '', item.isVeg);

  el.innerHTML = `
    <div>
      ${item.isBestseller ? '<span class="menu-item__bestseller">Bestseller</span>' : ''}
      <h3 class="menu-item__name">
        <span class="veg-indicator ${item.isVeg ? '' : 'nonveg'}" role="img" aria-label="${item.isVeg ? 'Veg' : 'Non-veg'}"></span>
        ${esc(item.name)}
      </h3>
      <div class="menu-item__price">₹${esc(item.price)}</div>
      <p class="menu-item__desc">${esc(item.desc)}</p>
    </div>
    <div class="menu-item__image-wrap">
      <img class="menu-item__image" src="${esc(photo)}" data-food="${esc(item.name)}" alt="" loading="lazy" />
      <div class="menu-item__control"></div>
    </div>
  `;

  const control = el.querySelector('.menu-item__control');
  const customize = () => openCustomizationModal(item, restaurantId, restaurantName);

  function renderControl() {
    const qty = getItemQty(item.id);

    if (qty === 0) {
      control.innerHTML = unavailable
        ? `<button class="menu-item__add-btn" disabled>${unavailable}</button>`
        : `<button class="menu-item__add-btn" data-action="custom-add" aria-label="Add ${esc(item.name)}">Add</button>`;
    } else {
      control.innerHTML = `
        <div class="menu-item__qty-controls">
          <button class="menu-item__qty-btn" data-action="remove" aria-label="Remove one ${esc(item.name)}">${icon('minus')}</button>
          <span class="menu-item__qty-value">${rolling(`menu-${item.id}`, qty)}</span>
          <button class="menu-item__qty-btn" data-action="add-more" ${unavailable ? 'disabled' : ''} aria-label="Add one more ${esc(item.name)}">${icon('plus')}</button>
        </div>
      `;
    }

    control.querySelector('[data-action="custom-add"]')?.addEventListener('click', customize);
    control.querySelector('[data-action="add-more"]')?.addEventListener('click', customize);
    control.querySelector('[data-action="remove"]')?.addEventListener('click', () => removeFromCart(item.id));
  }

  renderControl();
  onCartChange(renderControl);

  return el;
}
