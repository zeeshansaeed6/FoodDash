import { showToast } from './Toast.js';
import { placeOrder, getCurrentUser, createPaymentIntent } from '../api/client.js';
import { clearCart, setDashCoins } from './CartState.js';
import { showOrderSuccess } from './OrderSuccess.js';
import { getActiveDeliveryLocation } from './LocationModal.js';
import { playSuccessChime } from '../utils/soundEffects.js';
import { esc } from '../utils/escapeHtml.js';
import { icon } from '../utils/icons.js';

let paymentModalEl = null;
let currentOrderData = null;
let onOrderCompletedCb = null;

export function initPaymentModal(onCompleted) {
  onOrderCompletedCb = onCompleted;
  paymentModalEl = document.createElement('div');
  paymentModalEl.className = 'modal-overlay';
  paymentModalEl.id = 'payment-gateway-overlay';
  paymentModalEl.style.display = 'none';
  document.body.appendChild(paymentModalEl);
}

export function openPaymentPortal(orderData) {
  currentOrderData = orderData;
  renderPaymentPortal();
  paymentModalEl.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

export function closePaymentPortal() {
  if (paymentModalEl) {
    paymentModalEl.style.display = 'none';
    document.body.style.overflow = '';
  }
}

const METHODS = [
  { id: 'upi', label: 'UPI', options: [['gpay', 'Google Pay'], ['phonepe', 'PhonePe'], ['paytm', 'Paytm'], ['cred', 'CRED']] },
  { id: 'card', label: 'Card' },
  { id: 'cod', label: 'Cash' },
  { id: 'paylater', label: 'Pay later', options: [['simpl', 'Simpl'], ['lazypay', 'LazyPay'], ['amazonpay', 'Amazon Pay'], ['paytmwallet', 'Paytm wallet']] },
  { id: 'netbanking', label: 'Net banking', options: [['hdfc', 'HDFC Bank'], ['icici', 'ICICI Bank'], ['sbi', 'State Bank of India'], ['axis', 'Axis Bank']] },
  { id: 'mealcard', label: 'Meal card', options: [['sodexo', 'Pluxee (Sodexo)'], ['zeta', 'Zeta']] }
];

const optionList = ({ id, options }) => `
  <div class="pay-options">
    ${options.map(([value, label], i) => `
      <label class="custom-pay-sub"><input type="radio" name="${id}-option" value="${value}" ${i === 0 ? 'checked' : ''} /> ${label}</label>
    `).join('')}
  </div>
`;

const METHOD_DETAILS = {
  upi: (method) => `
    ${optionList(method)}
    <label class="login-modal__label" for="upi-id-input">Or use a UPI ID</label>
    <div class="coupon-form" style="margin: 0;">
      <input type="text" id="upi-id-input" placeholder="name@bank" class="login-modal__input" autocomplete="off" style="text-transform: none;" />
      <button class="btn btn-outline" id="verify-upi-btn">Check</button>
    </div>
  `,
  card: () => `
    <div class="test-card">
      <span>Test card</span>
      <b>4242 4242 4242 4242</b>
      <span>Expires 12/28</span>
    </div>
    <p>This card is filled in for you, so there is nothing to type.</p>
  `,
  cod: () => `
    <p style="margin-bottom: var(--sp-4);">Pay the rider in cash, or scan their UPI code at the door.</p>
    <h4 class="login-modal__label">Do you need change?</h4>
    <div class="cart-drawer__chips">
      <button class="filter-chip active change-chip" data-denom="exact">No, exact cash</button>
      <button class="filter-chip change-chip" data-denom="100">For ₹100</button>
      <button class="filter-chip change-chip" data-denom="200">For ₹200</button>
      <button class="filter-chip change-chip" data-denom="500">For ₹500</button>
    </div>
  `
};

function renderPaymentPortal() {
  if (!paymentModalEl || !currentOrderData) return;

  const { grandTotal, restaurantName, items } = currentOrderData;
  const payLabel = `Place order, ₹${grandTotal}`;
  let selectedMethod = 'upi';
  let changeDenom = 'exact';

  paymentModalEl.innerHTML = `
    <div class="login-modal" role="dialog" aria-label="Payment" style="max-width: 540px;">
      <button id="pay-close-btn" class="login-modal__close" aria-label="Close payment">${icon('x')}</button>
      <h2 class="login-modal__title">Pay ₹${grandTotal}</h2>
      <p class="login-modal__subtitle">${items.length} ${items.length === 1 ? 'dish' : 'dishes'} from ${esc(restaurantName)}</p>

      <div class="notice" style="margin-block: var(--sp-5); background: var(--clr-accent-bg);">
        ${icon('info')}
        <span><b>Test payments.</b> No money is taken here, so please don’t enter real card or bank details.</span>
      </div>

      <div class="cart-drawer__chips" id="pay-method-tabs">
        ${METHODS.map(m => `<button class="filter-chip ${m.id === selectedMethod ? 'active' : ''}" data-method="${m.id}">${m.label}</button>`).join('')}
      </div>

      ${METHODS.map(m => `
        <div id="method-${m.id}" class="pay-section" style="${m.id === selectedMethod ? '' : 'display: none;'}">
          ${(METHOD_DETAILS[m.id] || optionList)(m)}
        </div>
      `).join('')}

      <button id="authorize-payment-btn" class="cart-drawer__checkout-btn">${payLabel}</button>
    </div>
  `;

  // Bind Close
  paymentModalEl.querySelector('#pay-close-btn').addEventListener('click', closePaymentPortal);

  // Bind Method Tabs
  paymentModalEl.querySelectorAll('#pay-method-tabs .filter-chip').forEach(tab => {
    tab.addEventListener('click', () => {
      paymentModalEl.querySelectorAll('#pay-method-tabs .filter-chip').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      selectedMethod = tab.dataset.method;
      paymentModalEl.querySelectorAll('.pay-section').forEach(s => s.style.display = 'none');
      paymentModalEl.querySelector(`#method-${selectedMethod}`).style.display = 'block';
    });
  });

  // Bind Change chips
  paymentModalEl.querySelectorAll('.change-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      paymentModalEl.querySelectorAll('.change-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      changeDenom = chip.dataset.denom;
          });
  });

  // Verify UPI Button
  paymentModalEl.querySelector('#verify-upi-btn')?.addEventListener('click', () => {
    const val = paymentModalEl.querySelector('#upi-id-input').value.trim();
    if (/^[\w.-]+@[\w.-]+$/.test(val)) {
      showToast('That looks like a valid UPI ID');
    } else {
      showToast('A UPI ID looks like name@bank', 'warning');
    }
  });

  // Authorize Payment Button
  paymentModalEl.querySelector('#authorize-payment-btn').addEventListener('click', async () => {
    const btn = paymentModalEl.querySelector('#authorize-payment-btn');
    btn.disabled = true;
    btn.textContent = 'Placing your order';

    try {
      // Step 1: Create Payment Intent (Mock API Call)
      const intentRes = await createPaymentIntent({ amount: currentOrderData.grandTotal, orderId: currentOrderData.id });
      if (!intentRes || !intentRes.success) {
        showToast('The payment could not start. Try again.', 'x-circle');
        btn.disabled = false;
        btn.textContent = payLabel;
        return;
      }
      
      const txnId = intentRes.transactionId || `TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const user = getCurrentUser();
    const activeLoc = getActiveDeliveryLocation() || { lat: 12.9352, lng: 77.6245, fullTitle: 'Doorstep' };
    const orderPayload = {
      ...currentOrderData,
      userId: user?.id,
      userName: user?.name || 'Valued Customer',
      userPhone: user?.phone || '9876543210',
      userEmail: user?.email || '',
      paymentMethod: selectedMethod,
      changeRequested: selectedMethod === 'cod' ? changeDenom : undefined,
      transactionId: txnId,
      paymentStatus: selectedMethod === 'cod' ? 'PENDING_ON_DELIVERY' : 'PAID',
      deliveryAddress: currentOrderData.deliveryAddress || activeLoc.fullTitle || 'Current Location',
      customerLocation: {
        lat: activeLoc.lat || 12.9352,
        lng: activeLoc.lng || 77.6245,
        address: currentOrderData.deliveryAddress || activeLoc.fullTitle || 'Delivery Doorstep'
      }
    };

      const res = await placeOrder(orderPayload);
      if (!res.success) {
        if (res.code === 'PRICE_CHANGED') {
          currentOrderData.grandTotal = res.bill.grandTotal;
          renderPaymentPortal();
        } else {
          btn.disabled = false;
          btn.textContent = payLabel;
        }
        showToast(res.message || 'Your order could not be placed. Please try again.', 'warning', 6000);
        return;
      }

      closePaymentPortal();
      setDashCoins(res.dashCoins);
      clearCart();

      playSuccessChime();
      showOrderSuccess(() => {
        if (onOrderCompletedCb) onOrderCompletedCb('home');
      }, res.order);
    } catch (outerErr) {
      console.error('Payment Initialization Error:', outerErr);
      showToast('The payment did not go through. Try again.', 'warning');
      btn.disabled = false;
      btn.textContent = payLabel;
    }
  });
}
