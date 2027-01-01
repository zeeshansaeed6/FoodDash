// ============================================================
// Order placed
// ============================================================
import { openLiveTracking } from './LiveTrackingModal.js';
import { sounds } from '../utils/audio.js';
import { esc } from '../utils/escapeHtml.js';
import { icon } from '../utils/icons.js';
import { drawnCheck } from '../motion/drawnCheck.js';

const STEPS = ['Order placed', 'Kitchen cooks it', 'Rider picks it up', 'At your door'];

export function showOrderSuccess(onGoHome, order) {
  sounds.playSuccess();

  const overlay = document.createElement('div');
  overlay.className = 'order-success-overlay';
  overlay.id = 'order-success';
  overlay.innerHTML = `
    <div class="order-success" role="dialog" aria-label="Order placed">
      ${drawnCheck()}
      <h2 class="order-success__title">Your food is on its way to the stove</h2>
      <p class="order-success__subtitle">
        ${order.restaurantName ? `${esc(order.restaurantName)} has your order.` : 'The kitchen has your order.'}
        Order number <b>${esc(order.id)}</b>.
      </p>
      <div class="order-success__steps">
        ${STEPS.map((step, i) => `
          <div class="track-step ${i === 0 ? 'done' : ''}">
            <span class="track-step__dot">${i === 0 ? icon('check') : ''}</span>${step}${i === 0 ? '<small>Just now</small>' : ''}
          </div>
        `).join('')}
      </div>
      <div class="order-success__actions">
        <button class="btn btn-primary btn-lg" id="order-track-gps-btn">${icon('map-trifold')} Track your order</button>
        <button class="btn btn-ghost btn-lg" id="order-success-home" style="color: inherit;">Back to home</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('active'));

  const closeThen = (next) => () => {
    overlay.classList.remove('active');
    setTimeout(() => {
      overlay.remove();
      next();
    }, 240);
  };
  overlay.querySelector('#order-track-gps-btn').addEventListener('click', closeThen(() => openLiveTracking(order.id)));
  overlay.querySelector('#order-success-home').addEventListener('click', closeThen(onGoHome));
}
