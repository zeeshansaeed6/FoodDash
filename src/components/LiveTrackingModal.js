// ============================================================
// Follow an order on the map
// ============================================================
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { mountDeliveryMap } from '../utils/map.js';
import { trackOrderLive, getSocketConnection } from '../api/client.js';
import { esc } from '../utils/escapeHtml.js';
import { dialogHtml } from '../utils/dialog.js';
import { statusLabel } from '../utils/orderStatus.js';
import { icon } from '../utils/icons.js';
import { rolling } from '../motion/rollingNumber.js';

let trackingModalEl = null;
let currentOrderId = null;
let lastStatus = null;
let deliveryMap = null;

// The steps the server sends, in our words
const STEP_LABELS = ['Order placed', 'Kitchen cooks it', 'Rider picks it up', 'At your door'];

const etaText = (mins) => rolling('track-eta', mins > 0 ? `${mins} min away` : 'It’s here');
const distanceText = (km) => rolling('track-distance', `${km} km`);
const speedText = (kmh) => rolling('track-speed', `${kmh} km/h`);

export function initLiveTrackingModal() {
  trackingModalEl = document.createElement('div');
  trackingModalEl.className = 'login-overlay';
  trackingModalEl.id = 'live-tracking-modal-overlay';
  document.body.appendChild(trackingModalEl);
}

export function openLiveTracking(orderId) {
  currentOrderId = orderId;
  trackingModalEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  renderLiveTracking();
}

export function closeLiveTracking() {
  if (trackingModalEl) {
    trackingModalEl.classList.remove('active');
    document.body.style.overflow = '';
  }
  getSocketConnection().off('driver_location_update', onRiderMoved);
}

async function renderLiveTracking() {
  if (!trackingModalEl) return;

  const data = await trackOrderLive(currentOrderId);
  if (!data?.success) {
    trackingModalEl.innerHTML = dialogHtml({
      title: 'We can’t find this order',
      closeId: 'track-close-btn',
      width: 460,
      body: `<p>${esc(data?.message || 'Check your connection and try again.')}</p>`
    });
    trackingModalEl.querySelector('#track-close-btn').addEventListener('click', closeLiveTracking);
    return;
  }

  const { driver } = data;
  const riderPhone = driver?.phone?.replace(/[^\d+]/g, '');

  lastStatus = data.status;

  trackingModalEl.innerHTML = dialogHtml({
    title: `<span id="track-eta">${etaText(data.etaMins)}</span>`,
    subtitle: `${esc(data.restaurantName)}, order ${esc(data.orderId)}`,
    closeId: 'track-close-btn',
    width: 620,
    className: 'tracking',
    body: `
      <div id="tracking-map"></div>

      <dl class="facts facts--3">
        <div><dt>Status</dt><dd id="track-status-badge">${esc(statusLabel(data.status))}</dd></div>
        <div><dt>Distance left</dt><dd id="track-distance-text">${distanceText(data.distanceRemainingKm ?? 0)}</dd></div>
        <div><dt>Rider speed</dt><dd id="track-speed-text">${speedText(data.speedKmh ?? 0)}</dd></div>
      </dl>

      ${driver ? `
        <div class="row">
          <div>
            <b>${esc(driver.name)}</b>
            <small>${esc(driver.vehicle)}</small>
          </div>
          ${riderPhone ? `
            <a class="btn btn-outline btn-sm" id="call-driver-btn" href="tel:${esc(riderPhone)}">${icon('phone')} Call</a>
            <a class="btn btn-outline btn-sm" id="chat-driver-btn" href="sms:${esc(riderPhone)}">${icon('chat')} Text</a>
          ` : ''}
        </div>
      ` : ''}

      <div>
        ${data.steps.map(step => `
          <div class="track-step ${step.completed ? 'done' : ''}">
            <span class="track-step__dot">${step.completed ? icon('check') : ''}</span>
            <span>${STEP_LABELS[step.id] || esc(step.label)}</span>
          </div>
        `).join('')}
      </div>

      ${data.customerLocation?.address ? `<p>Delivering to ${esc(data.customerLocation?.address)}</p>` : ''}
    `
  });

  trackingModalEl.querySelector('#track-close-btn').addEventListener('click', closeLiveTracking);

  deliveryMap = null;
  mountDeliveryMap(trackingModalEl.querySelector('#tracking-map'), {
    restaurant: { ...data.restaurantLocation, label: data.restaurantName },
    customer: { ...data.customerLocation, label: 'Your address' },
    rider: { ...data.driverLocation, label: 'Your rider' }
  }).then(map => { deliveryMap = map; });

  const socket = getSocketConnection();
  socket.emit('join_order_room', currentOrderId);
  socket.off('driver_location_update', onRiderMoved);
  socket.on('driver_location_update', onRiderMoved);
}

function onRiderMoved(updated) {
  const etaEl = trackingModalEl.querySelector('#track-eta');
  if (!updated || !etaEl) return;

  etaEl.innerHTML = etaText(updated.etaMins);
  trackingModalEl.querySelector('#track-distance-text').innerHTML = distanceText(updated.distanceRemainingKm);
  trackingModalEl.querySelector('#track-speed-text').innerHTML = speedText(updated.speedKmh);
  trackingModalEl.querySelector('#track-status-badge').textContent = statusLabel(updated.status);

  deliveryMap?.moveRider(updated);

  if (updated.status === 'delivered' && lastStatus !== 'delivered') {
    sounds.playSuccess();
    showToast('Your food is here', 'check', 5000);
  }
  lastStatus = updated.status;
}
