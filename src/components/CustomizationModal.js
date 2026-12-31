// ============================================================
// Choose how you want a dish
// ============================================================
import { addToCart } from './CartState.js';
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { getFoodImage } from '../utils/foodImages.js';
import { esc } from '../utils/escapeHtml.js';
import {
  SIZE_OPTIONS,
  STYLE_OPTIONS as styleOptions,
  DIP_OPTIONS as dipOptions,
  addonOptions as addonOptionsFor,
  sizePrice,
  priceCustomization
} from '../../shared/pricing.js';
import { dialogHtml } from '../utils/dialog.js';
import { icon } from '../utils/icons.js';

let modalOverlayEl = null;
let currentItem = null;
let currentRestId = null;
let currentRestName = null;

export function initCustomizationModal() {
  if (modalOverlayEl) return;
  modalOverlayEl = document.createElement('div');
  modalOverlayEl.className = 'login-overlay';
  modalOverlayEl.id = 'customization-modal-overlay';
  document.body.appendChild(modalOverlayEl);
}

export function openCustomizationModal(item, restaurantId, restaurantName) {
  initCustomizationModal();
  currentItem = item;
  currentRestId = restaurantId;
  currentRestName = restaurantName;

  modalOverlayEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  renderCustomizationView();
}

export function closeCustomizationModal() {
  if (modalOverlayEl) {
    modalOverlayEl.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function renderCustomizationView() {
  if (!modalOverlayEl || !currentItem) return;

  const basePrice = currentItem.price;
  const isVeg = currentItem.isVeg;

  // Options state
  let selectedSize = 'Regular';
  let selectedStyle = 'Classic Traditional';
  let stylePrice = 0;
  let selectedSpice = 'Medium Balanced';
  const selectedDips = new Set();
  const selectedAddons = new Set();
  const cookingPreferences = new Set();

  const sizeOptions = SIZE_OPTIONS.map(size => ({ ...size, price: sizePrice(basePrice, size) }));

  const spiceOptions = [
    { value: 'Zero Spice', label: 'None' },
    { value: 'Mild Aromatic', label: 'Mild' },
    { value: 'Medium Balanced', label: 'Medium' },
    { value: 'Fiery Hot', label: 'Hot' },
    { value: 'Ghost Pepper', label: 'Very hot' }
  ];

  const addonOptions = addonOptionsFor(isVeg);

  const cookingToggles = ['Less oil and salt', 'Extra crispy', 'No onion or garlic', 'No plastic cutlery'];

  function calculateTotals() {
    let addonsTotal = 0;
    let extraKcal = 0;
    let extraProtein = 0;

    selectedDips.forEach(dipId => {
      const found = dipOptions.find(d => d.id === dipId);
      if (found) {
        addonsTotal += found.price;
        extraKcal += found.kcal;
      }
    });

    selectedAddons.forEach(addonId => {
      const found = addonOptions.find(a => a.id === addonId);
      if (found) {
        addonsTotal += found.price;
        extraKcal += found.kcal;
        extraProtein += found.protein;
      }
    });

    const { unitPrice: totalPrice } = priceCustomization(currentItem, {
      size: selectedSize,
      style: selectedStyle,
      dips: [...selectedDips],
      addons: [...selectedAddons]
    });
    const baseKcal = isVeg ? 340 : 480;
    const baseProtein = isVeg ? 14 : 30;
    const baseCarbs = 42;
    const baseFats = isVeg ? 12 : 20;

    const sizeMult = selectedSize.includes('Small') ? 0.8 : selectedSize.includes('Medium') ? 1.35 : selectedSize.includes('Jumbo') ? 1.7 : 1;

    const finalKcal = Math.round(baseKcal * sizeMult + extraKcal + (stylePrice > 0 ? 60 : 0));
    const finalProtein = Math.round(baseProtein * sizeMult + extraProtein + (selectedStyle.includes('Keto') ? 6 : 0));
    const finalCarbs = Math.round(baseCarbs * sizeMult - (selectedStyle.includes('Keto') ? 15 : 0));
    const finalFats = Math.round(baseFats * sizeMult + Math.round(addonsTotal / 10));

    return {
      totalPrice,
      macros: {
        calories: finalKcal,
        protein: finalProtein,
        carbs: finalCarbs,
        fats: finalFats
      }
    };
  }

  function updateUI() {
    const { totalPrice, macros } = calculateTotals();

    modalOverlayEl.querySelector('#custom-add-btn').textContent = `Add to cart, ₹${totalPrice}`;
    modalOverlayEl.querySelector('#custom-macros').textContent =
      `Roughly ${macros.calories} kcal, with ${macros.protein} g protein, ${macros.carbs} g carbs and ${macros.fats} g fat`;
  }

  const foodImg = (currentItem.image && !currentItem.image.includes('/images/rest')) ? currentItem.image : getFoodImage(currentItem.name, '', isVeg);

  const priceText = (price) => price ? `${price > 0 ? '+' : '−'}₹${Math.abs(price)}` : '';
  const option = ({ type, name, value, label, desc = '', price = 0, checked = false }) => `
    <label class="option">
      <input type="${type}" name="${name}" value="${value}" ${checked ? 'checked' : ''} />
      <span><b>${label}</b>${desc ? `<small>${desc}</small>` : ''}</span>
      <span class="option__price">${priceText(price)}</span>
    </label>
  `;
  const group = (title, options, className = '') => `
    <fieldset>
      <legend class="dialog__label">${title}</legend>
      <div class="options ${className}">${options}</div>
    </fieldset>
  `;

  modalOverlayEl.innerHTML = dialogHtml({
    title: esc(currentItem.name),
    subtitle: `${esc(currentRestName)}, ₹${basePrice}`,
    closeId: 'custom-close-btn',
    width: 640,
    className: 'dish-builder',
    body: `
      <img class="dish-builder__photo" src="${esc(foodImg)}" data-food="${esc(currentItem.name)}" alt="" />

      ${group('How much?', sizeOptions.map(s => option({
        type: 'radio', name: 'custom-size', value: s.label, label: s.label.replace(/ \(.*\)/, ''), desc: s.desc, price: s.price, checked: s.label === selectedSize
      })).join(''))}

      ${group('How should we make it?', styleOptions.map(s => option({
        type: 'radio', name: 'custom-style', value: s.label, label: s.label, desc: s.desc, price: s.price, checked: s.label === selectedStyle
      })).join(''))}

      ${group('How spicy?', spiceOptions.map(s => `
        <label class="segment"><input type="radio" name="custom-spice" value="${s.value}" ${s.value === selectedSpice ? 'checked' : ''} /><span>${s.label}</span></label>
      `).join(''), 'options--row')}

      ${group('Add a dip', dipOptions.map(d => option({
        type: 'checkbox', name: 'custom-dip', value: d.id, label: d.name, price: d.price
      })).join(''))}

      ${group('Add something extra', addonOptions.map(a => option({
        type: 'checkbox', name: 'custom-addon', value: a.id, label: a.name, price: a.price
      })).join(''))}

      ${group('For the kitchen', cookingToggles.map(label => option({
        type: 'checkbox', name: 'custom-cook-pref', value: label, label
      })).join(''))}

      <div class="login-modal__input-group">
        <label class="login-modal__label" for="custom-instructions">Anything else?</label>
        <input type="text" id="custom-instructions" placeholder="Pack the gravy separately" class="login-modal__input" maxlength="150" />
      </div>

      <p id="custom-macros"></p>
    `,
    footer: '<button class="btn btn-primary btn-lg" id="custom-add-btn"></button>'
  });

  // Attach Event Listeners
  modalOverlayEl.querySelector('#custom-close-btn').addEventListener('click', closeCustomizationModal);

  const onChange = (name, handler) => modalOverlayEl.querySelectorAll(`input[name="${name}"]`).forEach((input, i) => {
    input.addEventListener('change', () => {
      handler(input, i);
      updateUI();
    });
  });
  const toggle = (set) => (input) => input.checked ? set.add(input.value) : set.delete(input.value);

  onChange('custom-size', (input) => { selectedSize = input.value; });
  onChange('custom-style', (input, i) => {
    selectedStyle = input.value;
    stylePrice = styleOptions[i].price;
  });
  onChange('custom-spice', (input) => { selectedSpice = input.value; });
  onChange('custom-dip', toggle(selectedDips));
  onChange('custom-addon', toggle(selectedAddons));
  onChange('custom-cook-pref', toggle(cookingPreferences));

  // Add to cart submission
  modalOverlayEl.querySelector('#custom-add-btn').addEventListener('click', () => {
    const rawNote = modalOverlayEl.querySelector('#custom-instructions')?.value.trim() || '';
    const prefs = Array.from(cookingPreferences);
    const combinedInstructions = [prefs.join(', '), rawNote].filter(Boolean).join('. ');
    const { totalPrice, macros } = calculateTotals();

    const selectedDipNames = Array.from(selectedDips).map(id => {
      return dipOptions.find(d => d.id === id)?.name;
    }).filter(Boolean);

    const selectedAddonNames = Array.from(selectedAddons).map(id => {
      return addonOptions.find(a => a.id === id)?.name.split('/')[0].trim();
    }).filter(Boolean);

    const allExtras = [...selectedDipNames, ...selectedAddonNames];

    const customization = {
      size: selectedSize,
      style: selectedStyle,
      spice: selectedSpice,
      addons: allExtras,
      instructions: combinedInstructions,
      totalPrice,
      macros,
      options: {
        size: selectedSize,
        style: selectedStyle,
        spice: selectedSpice,
        dips: Array.from(selectedDips),
        addons: Array.from(selectedAddons),
        preferences: prefs,
        instructions: combinedInstructions
      }
    };

    addToCart(currentItem, currentRestId, currentRestName, customization);
    sounds.playPop();
    showToast(`${currentItem.name} added`);
    closeCustomizationModal();
  });

  updateUI();
}
