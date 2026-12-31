import { 
  getCart, 
  getCartTotal, 
  getCartCount, 
  getCartMacros,
  getDashCoins,
  updateItemQty, 
  clearCart, 
  onCartChange,
  onCoinsChange,
  getGroupSession,
  getDeliverySchedule,
  setDeliverySchedule
} from './CartState.js';
import { showToast } from './Toast.js';
import { getActiveLocation, getActiveDeliveryLocation } from './LocationModal.js';
import { openPaymentPortal } from './PaymentModal.js';
import { openGroupOrderModal } from './GroupOrderModal.js';
import { getCurrentUser } from '../api/client.js';
import { openLoginModal } from './LoginModal.js';
import { loadGoogleMapsApi } from '../utils/googleMaps.js';
import { sounds } from '../utils/audio.js';
import { getFoodImage } from '../utils/foodImages.js';
import { esc } from '../utils/escapeHtml.js';
import { PROMOS, calculateBill, checkPromo } from '../../shared/pricing.js';
import { icon } from '../utils/icons.js';

const INSTRUCTIONS = ['Leave at door', 'Avoid calling', 'Do not ring bell', 'Leave with security', 'Call before arrival'];
const DELIVERY_SLOTS = ['Today: 7:30 PM - 8:00 PM', 'Today: 8:30 PM - 9:00 PM', 'Tomorrow: 1:00 PM - 1:30 PM', 'Tomorrow: 8:00 PM - 8:30 PM'];

let isOpen = false;
let drawerEl = null;
let overlayEl = null;
let tipAmount = 0;
let appliedCouponCode = '';
let selectedInstruction = 'Leave at door';
let selectedPayment = 'upi';
let isRedeemingCoins = false;
let selectedDeliverySpeed = 'standard';
let isNoCutlery = true;
let isGiftPackaging = false;

export function createCartDrawer(onGoHome) {
  overlayEl = document.createElement('div');
  overlayEl.className = 'overlay';
  overlayEl.id = 'cart-overlay';
  overlayEl.addEventListener('click', closeCartDrawer);

  drawerEl = document.createElement('aside');
  drawerEl.className = 'cart-drawer';
  drawerEl.id = 'cart-drawer';
  drawerEl.setAttribute('aria-label', 'Shopping cart');

  renderDrawerContent(onGoHome);

  onCartChange(() => {
    // Reset discount if cart becomes empty
    if (getCartCount() === 0) {
      appliedCouponCode = '';
      isRedeemingCoins = false;
    }
    renderDrawerContent(onGoHome);
  });

  onCoinsChange(() => renderDrawerContent(onGoHome));

  document.body.appendChild(overlayEl);
  document.body.appendChild(drawerEl);
}

export function openCartDrawer() {
  isOpen = true;
  drawerEl.classList.add('open');
  overlayEl.classList.add('active');
  document.body.style.overflow = 'hidden';
}

export function closeCartDrawer() {
  isOpen = false;
  drawerEl.classList.remove('open');
  overlayEl.classList.remove('active');
  document.body.style.overflow = '';
}

export function toggleCartDrawer() {
  if (isOpen) closeCartDrawer();
  else openCartDrawer();
}

function renderDrawerContent(onGoHome) {
  if (!drawerEl) return;

  const cart = getCart();
  const total = getCartTotal();
  const count = getCartCount();
  const loc = getActiveLocation();
  const macros = getCartMacros();
  const availableCoins = getDashCoins();
  const group = getGroupSession();
  const schedule = getDeliverySchedule();

  if (count === 0) {
    drawerEl.innerHTML = `
      <div class="cart-drawer__header">
        <h2 class="cart-drawer__title">Cart</h2>
        <button class="icon-btn" id="cart-close-btn" aria-label="Close cart">${icon('x')}</button>
      </div>
      <div class="cart-drawer__empty">
        <div class="empty-plate"></div>
        <h3 class="cart-section__title" style="margin: 0;">Nothing on your plate yet</h3>
        <p style="color: var(--clr-text-secondary);">Dishes you add show up here.</p>
        <button class="btn btn-outline" id="empty-cart-group-btn">${icon('users')} Start a group order</button>
      </div>
    `;

    drawerEl.querySelector('#cart-close-btn')?.addEventListener('click', closeCartDrawer);
    drawerEl.querySelector('#empty-cart-group-btn')?.addEventListener('click', () => {
      closeCartDrawer();
      openGroupOrderModal();
    });
    return;
  }

  const billFor = (coins) => calculateBill({
    itemTotal: total,
    deliverySpeed: selectedDeliverySpeed,
    isGiftPackaging,
    tip: tipAmount,
    couponCode: appliedCouponCode,
    coins
  });
  const maxCoinDiscount = billFor(availableCoins).coinsDiscount;
  const bill = billFor(isRedeemingCoins ? availableCoins : 0);
  const { deliveryFee, speedFee, tax, platformFee, coinsDiscount, grandTotal } = bill;
  const discount = bill.couponDiscount;
  // Removing dishes can take the cart below the coupon's minimum
  appliedCouponCode = bill.couponCode;

  const itemsHtml = cart.items.map(item => {
    const itemKey = item.customKey || item.id;
    const price = item.unitPrice || item.price;
    const custom = item.customization;

    const foodImg = (item.image && !item.image.includes('/images/rest')) ? item.image : getFoodImage(item.name, '', item.isVeg);

    const notes = [
      custom && `${custom.size}, ${custom.spice}`,
      custom?.addons?.length && `With ${custom.addons.join(', ')}`,
      custom?.instructions && `Note: ${custom.instructions}`,
      item.participant && `For ${item.participant}`
    ].filter(Boolean);

    return `
      <div class="cart-drawer__item" data-key="${esc(itemKey)}">
        <img src="${esc(foodImg)}" data-food="${esc(item.name)}" alt="" />
        <div>
          <div class="cart-drawer__item-name">
            <span class="veg-indicator ${item.isVeg ? '' : 'nonveg'}" role="img" aria-label="${item.isVeg ? 'Veg' : 'Non-veg'}"></span>
            <span>${esc(item.name)}</span>
          </div>
          ${notes.map(note => `<div class="cart-drawer__item-note">${esc(note)}</div>`).join('')}
          <button class="cart-drawer__item-note" data-action="delete" data-key="${esc(itemKey)}" aria-label="Remove ${esc(item.name)}" style="text-decoration: underline; text-underline-offset: 3px; padding: 6px 0;">Remove</button>
        </div>
        <div class="cart-drawer__item-side">
          <div class="stepper">
            <button data-action="decrease" data-key="${esc(itemKey)}" aria-label="One less ${esc(item.name)}">${icon('minus')}</button>
            <span>${esc(item.qty)}</span>
            <button data-action="increase" data-key="${esc(itemKey)}" aria-label="One more ${esc(item.name)}">${icon('plus')}</button>
          </div>
          <div class="cart-drawer__item-total">₹${price * item.qty}</div>
        </div>
      </div>
    `;
  }).join('');

  const chip = (group, value, label, isActive) => `<button class="cart-chip ${isActive ? 'active' : ''}" data-${group}="${value}" aria-pressed="${isActive}">${label}</button>`;
  const speed = (id, name, detail) => `
    <button class="choice ${selectedDeliverySpeed === id ? 'active' : ''}" id="speed-${id}-btn" aria-pressed="${selectedDeliverySpeed === id}">${name}<small>${detail}</small></button>
  `;
  const billRow = (label, amount, className = '') => `<div class="cart-drawer__bill-row ${className}"><span>${label}</span><span>${amount}</span></div>`;

  // Every change redraws the drawer, so put the scroll back where it was
  const scrollTop = drawerEl.querySelector('.cart-drawer__scroll-area')?.scrollTop || 0;
  drawerEl.innerHTML = `
    <div class="cart-drawer__header">
      <h2 class="cart-drawer__title">Cart <div class="cart-drawer__restaurant">${esc(cart.restaurantName)}, to ${esc(loc.fullTitle)}</div></h2>
      <button id="clear-all-cart-btn" class="btn btn-ghost btn-sm">Empty cart</button>
      <button class="icon-btn" id="cart-close-btn" aria-label="Close cart">${icon('x')}</button>
    </div>

    <div class="cart-drawer__scroll-area">
      <section class="cart-section" style="padding-block: var(--sp-2) var(--sp-4);">
        <div class="cart-drawer__items">${itemsHtml}</div>
        <p class="cart-drawer__nutrition">About ${macros.calories} kcal, with ${macros.protein} g protein, ${macros.carbs} g carbs and ${macros.fats} g fat.</p>
        ${group ? `
          <button class="btn btn-outline btn-sm" id="cart-group-modal-btn" style="margin-top: var(--sp-3);">${icon('users')} ${esc(group.roomName)}: split the bill between ${group.participants.length}</button>
        ` : `
          <button class="btn btn-outline btn-sm" id="cart-start-group-btn" style="margin-top: var(--sp-3);">${icon('users')} Make it a group order</button>
        `}
      </section>

      <section class="cart-section">
        <h3 class="cart-section__title">Coupon</h3>
        ${discount > 0 ? `
          <div class="coupon-applied">
            <span>${icon('check')} ${esc(appliedCouponCode)} takes off ₹${discount}</span>
            <button id="remove-coupon-btn">Remove</button>
          </div>
        ` : `
          <form class="coupon-form" id="coupon-form">
            <input type="text" class="login-modal__input" id="coupon-input" placeholder="Enter a code" aria-label="Coupon code" autocomplete="off" />
            <button class="btn btn-outline" id="apply-coupon-btn">Apply</button>
          </form>
        `}
        <div class="cart-drawer__chips" id="quick-coupons-wrap">
          ${PROMOS.map(p => chip('code', p.code, p.code, appliedCouponCode === p.code)).join('')}
        </div>
        ${availableCoins >= 50 ? `
          <label class="check-row" style="margin-top: var(--sp-3);">
            <input type="checkbox" id="redeem-coins-checkbox" ${isRedeemingCoins ? 'checked' : ''} />
            <span>Use DashCoins<small>You have ${availableCoins}, worth ₹${maxCoinDiscount} on this order</small></span>
          </label>
        ` : ''}
      </section>

      <section class="cart-section">
        <h3 class="cart-section__title">When</h3>
        <div class="choice-row">
          ${speed('priority', 'Priority', '15 to 20 min, ₹29')}
          ${speed('standard', 'Standard', '30 to 40 min')}
          ${speed('eco', 'No rush', '45 min, ₹10 off')}
        </div>
        <div class="cart-drawer__chips" style="margin-top: var(--sp-3);">
          <button class="cart-chip ${schedule.mode === 'asap' ? 'active' : ''}" id="sched-asap-btn">Now</button>
          <button class="cart-chip ${schedule.mode === 'scheduled' ? 'active' : ''}" id="sched-later-btn">Pick a time</button>
        </div>
        ${schedule.mode === 'scheduled' ? `
          <select id="sched-slot-select" class="login-modal__input" aria-label="Delivery time" style="margin-top: var(--sp-3);">
            ${DELIVERY_SLOTS.map(slot => `<option ${slot === schedule.timeSlot ? 'selected' : ''}>${slot}</option>`).join('')}
          </select>
        ` : ''}
      </section>

      <section class="cart-section">
        <h3 class="cart-section__title">For the rider</h3>
        <div class="cart-drawer__chips" id="instructions-chips">
          ${INSTRUCTIONS.map(text => chip('val', text, text, selectedInstruction === text)).join('')}
        </div>
        <h3 class="cart-section__title" style="margin-top: var(--sp-5);">Tip</h3>
        <div class="cart-drawer__chips" id="tip-chips">
          ${[0, 20, 30, 50, 100].map(tip => chip('tip', tip, tip ? `₹${tip}` : 'No tip', tipAmount === tip)).join('')}
        </div>
        <label class="check-row" style="margin-top: var(--sp-3);">
          <input type="checkbox" id="eco-cutlery-chk" ${isNoCutlery ? 'checked' : ''} /><span>Skip plastic cutlery and napkins</span>
        </label>
        <label class="check-row">
          <input type="checkbox" id="gift-pack-chk" ${isGiftPackaging ? 'checked' : ''} /><span>Gift wrap it for ₹15</span>
        </label>
      </section>

      <section class="cart-section" style="border-bottom: none;">
        <h3 class="cart-section__title">Bill</h3>
        ${billRow('Dishes', `₹${total}`)}
        ${billRow('Delivery', deliveryFee === 0 ? 'Free' : `₹${deliveryFee}`)}
        ${speedFee > 0 ? billRow('Priority delivery', `₹${speedFee}`) : ''}
        ${speedFee < 0 ? billRow('No rush', `−₹${Math.abs(speedFee)}`, 'discount') : ''}
        ${isGiftPackaging ? billRow('Gift wrap', '₹15') : ''}
        ${billRow('Platform fee', `₹${platformFee}`)}
        ${billRow('GST and restaurant charges', `₹${tax}`)}
        ${tipAmount > 0 ? billRow('Tip', `₹${tipAmount}`) : ''}
        ${discount > 0 ? billRow(`Coupon ${esc(appliedCouponCode)}`, `−₹${discount}`, 'discount') : ''}
        ${coinsDiscount > 0 ? billRow('DashCoins', `−₹${coinsDiscount}`, 'discount') : ''}
        ${billRow('To pay', `₹${grandTotal}`, 'total')}
      </section>
    </div>

    <div class="cart-drawer__footer">
      <button class="cart-drawer__checkout-btn" id="proceed-to-pay-btn">Go to payment, ₹${grandTotal}</button>
    </div>
  `;

  drawerEl.querySelector('.cart-drawer__scroll-area').scrollTop = scrollTop;

  // Bind close & clear
  drawerEl.querySelector('#cart-close-btn')?.addEventListener('click', closeCartDrawer);
  
  drawerEl.querySelector('#clear-all-cart-btn')?.addEventListener('click', () => {
    clearCart();
    sounds.playPop();
    showToast('Cart emptied', 'trash');
  });

  // Group modal triggers
  drawerEl.querySelector('#cart-group-modal-btn')?.addEventListener('click', () => {
    closeCartDrawer();
    openGroupOrderModal();
  });
  drawerEl.querySelector('#cart-start-group-btn')?.addEventListener('click', () => {
    closeCartDrawer();
    openGroupOrderModal();
  });

  // Delivery Speed Buttons
  drawerEl.querySelector('#speed-priority-btn')?.addEventListener('click', () => {
    selectedDeliverySpeed = 'priority';
    sounds.playPop();
    renderDrawerContent(onGoHome);
  });
  drawerEl.querySelector('#speed-standard-btn')?.addEventListener('click', () => {
    selectedDeliverySpeed = 'standard';
    sounds.playPop();
    renderDrawerContent(onGoHome);
  });
  drawerEl.querySelector('#speed-eco-btn')?.addEventListener('click', () => {
    selectedDeliverySpeed = 'eco';
    sounds.playPop();
    renderDrawerContent(onGoHome);
  });

  // Eco & Gift checkboxes
  drawerEl.querySelector('#eco-cutlery-chk')?.addEventListener('change', (e) => {
    isNoCutlery = e.target.checked;
    showToast(isNoCutlery ? 'No cutlery will be sent' : 'Cutlery will be sent', 'fork-knife');
  });
  drawerEl.querySelector('#gift-pack-chk')?.addEventListener('change', (e) => {
    isGiftPackaging = e.target.checked;
    sounds.playPop();
    renderDrawerContent(onGoHome);
  });

  // Schedule Buttons
  drawerEl.querySelector('#sched-asap-btn')?.addEventListener('click', () => {
    setDeliverySchedule({ mode: 'asap', timeSlot: '25-35 mins (Express)' });
    renderDrawerContent(onGoHome);
  });
  drawerEl.querySelector('#sched-later-btn')?.addEventListener('click', () => {
    setDeliverySchedule({ mode: 'scheduled', timeSlot: DELIVERY_SLOTS[0] });
    renderDrawerContent(onGoHome);
  });
  drawerEl.querySelector('#sched-slot-select')?.addEventListener('change', (e) => {
    setDeliverySchedule({ mode: 'scheduled', timeSlot: e.target.value });
  });

  // Coins Checkbox
  drawerEl.querySelector('#redeem-coins-checkbox')?.addEventListener('change', (e) => {
    isRedeemingCoins = e.target.checked;
    sounds.playPop();
    renderDrawerContent(onGoHome);
  });

  // Instructions chips
  drawerEl.querySelectorAll('#instructions-chips .cart-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      selectedInstruction = chip.dataset.val;
      drawerEl.querySelectorAll('#instructions-chips .cart-chip').forEach(c => {
        c.classList.toggle('active', c === chip);
        c.setAttribute('aria-pressed', c === chip);
      });
    });
  });

  // Tip chips
  drawerEl.querySelectorAll('#tip-chips .cart-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      tipAmount = parseInt(chip.dataset.tip);
      renderDrawerContent(onGoHome);
    });
  });

  // Quick coupon buttons
  drawerEl.querySelectorAll('#quick-coupons-wrap button').forEach(btn => {
    btn.addEventListener('click', () => {
      const code = btn.dataset.code;
      applyCoupon(code, total, onGoHome);
    });
  });

  // Coupon input apply button
  drawerEl.querySelector('#coupon-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = drawerEl.querySelector('#coupon-input')?.value?.trim();
    if (code) {
      applyCoupon(code, total, onGoHome);
    }
  });

  // Remove coupon button
  drawerEl.querySelector('#remove-coupon-btn')?.addEventListener('click', () => {
    appliedCouponCode = '';
    showToast('Coupon removed', 'info');
    renderDrawerContent(onGoHome);
  });

  // Action Buttons (Increase, Decrease, and Delete)
  drawerEl.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      const action = btn.dataset.action;

      if (action === 'increase') {
        updateItemQty(key, 1);
        sounds.playPop();
      } else if (action === 'decrease') {
        updateItemQty(key, -1);
        sounds.playPop();
      } else if (action === 'delete') {
        const item = cart.items.find(i => (i.customKey || i.id.toString()) === key.toString());
        if (item) {
          updateItemQty(key, -999);
          sounds.playPop();
          showToast(`Removed ${item.name} from cart`, 'trash');
        }
      }
    });
  });

  // Proceed to Payment Portal
  drawerEl.querySelector('#proceed-to-pay-btn')?.addEventListener('click', async () => {
    const user = getCurrentUser();
    if (!user) {
      closeCartDrawer();
      openLoginModal();
      showToast('Sign in to place your order', 'user');
      return;
    }

    const checkoutBtn = drawerEl.querySelector('#proceed-to-pay-btn');
    const loc = getActiveDeliveryLocation() || { lat: 12.9352, lng: 77.6245, fullTitle: 'Bangalore' };
    const originalBtnText = checkoutBtn.innerHTML;
    checkoutBtn.innerHTML = 'Finding the kitchen';
    checkoutBtn.disabled = true;

    // Use Google Maps Places API to find a real nearby outlet
    let realRestLoc = null;
    try {
      const maps = await loadGoogleMapsApi();
      if (maps && maps.places && maps.places.PlacesService) {
        const dummyDiv = document.createElement('div');
        const service = new maps.places.PlacesService(dummyDiv);
        
        const request = {
          location: new maps.LatLng(loc.lat, loc.lng),
          radius: '6000', // 6km search radius
          query: cart.restaurantName
        };

        const getPlace = () => new Promise(resolve => {
           service.textSearch(request, (results, status) => {
             if (status === maps.places.PlacesServiceStatus.OK && results.length > 0) {
               resolve(results[0]);
             } else {
               resolve(null);
             }
           });
        });

        const place = await getPlace();
        if (place && place.geometry && place.geometry.location) {
          realRestLoc = {
            lat: place.geometry.location.lat(),
            lng: place.geometry.location.lng(),
            address: place.formatted_address || place.name
          };
        }
      }
    } catch (e) {
      console.warn('Failed to fetch Places API:', e);
    }

    checkoutBtn.innerHTML = originalBtnText;
    checkoutBtn.disabled = false;

    // Fallback: simulate a logical nearby location (~2km) if API key fails
    if (!realRestLoc) {
       realRestLoc = {
         lat: loc.lat + 0.015,
         lng: loc.lng + 0.012,
         address: `${cart.restaurantName} (Nearest Outlet)`
       };
    }

    const orderPayload = {
      restaurantId: cart.restaurantId,
      restaurantName: cart.restaurantName,
      restaurantLocation: realRestLoc,
      customerLocation: { lat: loc.lat, lng: loc.lng, address: loc.fullTitle },
      cityId: cart.cityId,
      cityName: cart.cityName,
      area: cart.area,
      items: cart.items,
      deliverySpeed: selectedDeliverySpeed,
      isNoCutlery,
      isGiftPackaging,
      tip: tipAmount,
      couponCode: appliedCouponCode,
      redeemCoins: isRedeemingCoins,
      grandTotal,
      deliveryAddress: loc.fullTitle,
      deliveryInstruction: selectedInstruction,
      paymentMethod: selectedPayment,
      schedule: getDeliverySchedule()
    };

    closeCartDrawer();
    openPaymentPortal(orderPayload);
  });
}

function applyCoupon(code, itemTotal, onGoHome) {
  const promo = checkPromo(code, itemTotal);
  if (!promo.success) {
    showToast(promo.message, 'warning');
    return;
  }
  appliedCouponCode = promo.code;
  sounds.playSuccess();
  showToast(promo.message, 'ticket');
  renderDrawerContent(onGoHome);
}
