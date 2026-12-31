// ============================================================
// For riders: deliveries to pick up, the current trip, earnings
// ============================================================
import { showToast } from '../components/Toast.js';
import { mountActiveGoogleMap } from '../utils/googleMaps.js';
import {
  fetchRegisteredDrivers,
  updateDriverDutyStatus,
  fetchDeliveryFeed,
  sendDriverDeliveryAction
} from '../api/client.js';
import { openRiderRegisterModal } from '../components/RiderRegisterModal.js';
import { flyCoinsToDriver } from '../utils/flyingCartAnimation.js';
import { esc } from '../utils/escapeHtml.js';
import { statusLabel } from '../utils/orderStatus.js';
import { tabsHtml } from '../utils/tabs.js';
import { icon } from '../utils/icons.js';

const PAY_PER_DELIVERY = 60;
const WAITING_FOR_A_RIDER = ['confirmed', 'preparing', 'ready', 'rider_assigned'];
const FINISHED = ['delivered', 'cancelled'];

const itemList = (order) => (order.items || []).map(i => `${esc(i.qty || 1)} × ${esc(i.name)}`).join(', ');

export async function renderDriverPage(container, onNavigate) {
  let activeTab = 'tasks';
  let activeOrder = null;
  let driversList = [];
  let currentDriver = null;

  // Load registered drivers from backend. A rider can only act as their own profiles (isMine).
  async function loadFleetDrivers() {
    const res = await fetchRegisteredDrivers();
    driversList = res.drivers || [];
    const mine = driversList.filter(d => d.isMine);
    currentDriver = mine.find(d => d.id === currentDriver?.id) || mine[0] || null;
  }

  function onRiderRegistered(newRider) {
    driversList.unshift(newRider);
    switchDriver(newRider);
  }

  function switchDriver(driver) {
    currentDriver = driver;
    activeOrder = null;
    renderPageShell();
  }

  function renderRegisterPrompt() {
    container.innerHTML = `
      <div class="container page-message">
        <h1>Ride for FoodDash</h1>
        <p>Sign up to see orders near you. You earn ₹${PAY_PER_DELIVERY} for each delivery.</p>
        <button class="btn btn-primary btn-lg" id="btn-open-rider-register">Sign up as a rider</button>
      </div>
    `;
    bindHeaderEvents();
  }

  await loadFleetDrivers();

  function renderPageShell() {
    if (!currentDriver) {
      renderRegisterPrompt();
      return;
    }
    const isOnline = currentDriver.status === 'online';
    const mine = driversList.filter(d => d.isMine);
    const tabs = { tasks: 'Pick up', active: 'Current trip', earnings: 'Earnings', fleet: 'Riders' };

    container.innerHTML = `
      <div class="container portal">
        <header class="portal__head">
          <div>
            ${mine.length > 1 ? `
              <label class="sr-only" for="rider-profile-select">Rider</label>
              <select id="rider-profile-select" class="portal__select">
                ${mine.map(d => `<option value="${esc(d.id)}" ${d.id === currentDriver.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
              </select>
            ` : `<h1>${esc(currentDriver.name)}</h1>`}
            <p>${esc([currentDriver.vehicleType, currentDriver.vehicleNumber, currentDriver.zone].filter(Boolean).join(', '))}</p>
          </div>
          <p class="portal__figure"><strong id="rider-earnings-val">₹${esc(currentDriver.totalEarnings || 0)}</strong> earned</p>
        </header>

        <section class="controls" aria-label="Availability">
          <div class="controls__status ${isOnline ? 'is-on' : ''}">
            <b>${isOnline ? 'You’re available' : 'You’re off duty'}</b>
            <button class="btn ${isOnline ? 'btn-outline' : 'btn-primary'} btn-sm" id="btn-toggle-duty">${isOnline ? 'Go off duty' : 'Go on duty'}</button>
          </div>
        </section>

        <nav class="tabs" aria-label="Rider">${tabsHtml(tabs, activeTab, 'driver-tab-btn')}</nav>
        <div class="portal__body" id="driver-tab-pane"></div>
      </div>
    `;

    bindHeaderEvents();
    renderTabPane();
  }

  function showTab(tab) {
    activeTab = tab;
    renderPageShell();
  }

  function bindHeaderEvents() {
    container.querySelector('#btn-open-rider-register')?.addEventListener('click', () => openRiderRegisterModal(onRiderRegistered));

    container.querySelector('#rider-profile-select')?.addEventListener('change', (e) => {
      switchDriver(driversList.find(d => d.id === e.target.value));
    });

    container.querySelector('#btn-toggle-duty')?.addEventListener('click', async () => {
      const status = currentDriver.status === 'online' ? 'offline' : 'online';
      const res = await updateDriverDutyStatus(currentDriver.id, status);
      if (res?.success === false) {
        showToast(res.message || 'That wasn’t saved. Try again.', 'warning');
        return;
      }
      currentDriver.status = status;
      renderPageShell();
    });

    container.querySelectorAll('.driver-tab-btn').forEach(btn => btn.addEventListener('click', () => showTab(btn.dataset.tab)));
  }

  function renderTabPane() {
    const pane = container.querySelector('#driver-tab-pane');
    ({ tasks: renderTasks, active: renderTrip, earnings: renderEarnings, fleet: renderFleet })[activeTab](pane);
  }

  async function renderTasks(pane) {
    pane.innerHTML = '<p>Looking for orders</p>';
    const res = await fetchDeliveryFeed();
    if (!pane.isConnected) return;
    if (res.success === false) {
      pane.innerHTML = '<p>The orders didn’t load. Check your connection and open this tab again.</p>';
      return;
    }
    const orders = res.orders || [];
    const available = orders.filter(o => !o.driverId && WAITING_FOR_A_RIDER.includes(o.status));

    // Pick the current trip up again after a page reload
    activeOrder ||= orders.find(o => o.driverId === currentDriver.id && !FINISHED.includes(o.status)) || null;

    pane.innerHTML = `
      <div class="section-header">
        <h2>${available.length === 0 ? 'Nothing to pick up right now' : `${available.length} ${available.length === 1 ? 'order needs' : 'orders need'} a rider`}</h2>
        <button class="btn btn-outline btn-sm" id="btn-driver-refresh">Refresh</button>
      </div>
      ${available.length === 0 ? '<p>New orders show up here. Refresh to check again.</p>' : ''}
      <div class="order-grid">
        ${available.map(order => `
          <article class="order">
            <header>
              <h3>${esc(order.restaurantName || 'Restaurant')}</h3>
              <span class="badge badge-accent">${esc(statusLabel(order.status))}</span>
            </header>
            <p>${itemList(order)}</p>
            <small>You’ll see the address when you take the order.</small>
            <footer>
              <strong>You earn ₹${PAY_PER_DELIVERY}</strong>
              <button class="btn btn-primary btn-sm btn-accept-task" data-id="${esc(order.id)}">Take this order</button>
            </footer>
          </article>
        `).join('')}
      </div>
    `;

    pane.querySelector('#btn-driver-refresh').addEventListener('click', () => renderTasks(pane));
    pane.querySelectorAll('.btn-accept-task').forEach(btn => btn.addEventListener('click', async () => {
      btn.disabled = true;
      const accepted = await sendDriverDeliveryAction(btn.dataset.id, 'accept', { driverId: currentDriver.id });
      if (!accepted.success) {
        showToast(accepted.message || 'You didn’t get this order. Try another.', 'warning');
        renderTasks(pane);
        return;
      }
      activeOrder = accepted.order;
      showTab('active');
    }));
  }

  function renderTrip(pane) {
    if (!activeOrder) {
      pane.innerHTML = `
        <h2>You’re not on a trip</h2>
        <p>Take an order and the map shows up here.</p>
        <button class="btn btn-primary" id="btn-to-radar">See orders</button>
      `;
      pane.querySelector('#btn-to-radar').addEventListener('click', () => showTab('tasks'));
      return;
    }

    const phone = activeOrder.userPhone?.replace(/[^\d+]/g, '');
    pane.innerHTML = `
      <div class="trip">
        <div id="gmaps-driver-nav-container"></div>
        <div class="trip__details">
          <h2>${esc(activeOrder.userName || 'Customer')}</h2>
          <p>${esc(activeOrder.deliveryAddress || '')}</p>
          <p>Collect from <b>${esc(activeOrder.restaurantName || 'the restaurant')}</b>: ${itemList(activeOrder)}</p>
          <div class="cart-drawer__chips">
            <a class="btn btn-outline btn-sm" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(activeOrder.deliveryAddress || '')}" target="_blank" rel="noopener">${icon('navigation')} Directions</a>
            ${phone ? `
              <a class="btn btn-outline btn-sm" id="btn-call-cust" href="tel:${esc(phone)}">${icon('phone')} Call</a>
              <a class="btn btn-outline btn-sm" id="btn-sms-cust" href="sms:${esc(phone)}">${icon('chat')} Text</a>
            ` : ''}
          </div>
          <button class="btn btn-primary btn-lg" id="btn-complete-delivery">I’ve delivered it</button>
        </div>
      </div>
    `;

    const from = activeOrder.restaurantLocation || { lat: 12.9352, lng: 77.6245 };
    const to = activeOrder.customerLocation || { lat: 12.9279, lng: 77.6271 };
    mountActiveGoogleMap(pane.querySelector('#gmaps-driver-nav-container'), {
      origin: { lat: from.lat, lng: from.lng, label: activeOrder.restaurantName || 'Restaurant' },
      destination: { lat: to.lat, lng: to.lng, label: activeOrder.userName || 'Customer' },
      driverPos: { lat: from.lat, lng: from.lng, label: currentDriver.name },
      height: '380px'
    });

    pane.querySelector('#btn-complete-delivery').addEventListener('click', async (e) => {
      const res = await sendDriverDeliveryAction(activeOrder.id, 'deliver');
      if (!res.success) {
        showToast(res.message || 'The delivery wasn’t saved. Try again.', 'warning');
        return;
      }
      flyCoinsToDriver(e);
      showToast(`Delivered. ₹${PAY_PER_DELIVERY} added to your earnings`, 'wallet', 4000);
      activeOrder = null;
      await loadFleetDrivers();
      showTab('tasks');
    });
  }

  function renderEarnings(pane) {
    const trips = currentDriver.totalTrips || 0;
    pane.innerHTML = `
      <h2>₹${esc(currentDriver.totalEarnings || 0)} earned so far</h2>
      <p>${trips === 0 ? 'You haven’t made a delivery yet. ' : `You’ve made ${esc(trips)} ${trips === 1 ? 'delivery' : 'deliveries'}. `}Each delivery pays ₹${PAY_PER_DELIVERY}.</p>
    `;
  }

  function renderFleet(pane) {
    pane.innerHTML = `
      <div class="section-header">
        <h2>${driversList.length} ${driversList.length === 1 ? 'rider' : 'riders'}</h2>
        <button class="btn btn-outline btn-sm" id="btn-fleet-add-rider">Add a rider</button>
      </div>
      <div class="stock-list">
        ${driversList.map(d => `
          <div class="row">
            <div><b>${esc(d.name)}</b><small>${esc(d.vehicleType)} in ${esc(d.city)}, ${esc(d.totalTrips || 0)} ${d.totalTrips === 1 ? 'delivery' : 'deliveries'}</small></div>
            ${d.id === currentDriver.id ? '<span class="badge badge-success">You</span>' : d.isMine ? `<button class="btn btn-outline btn-sm btn-switch-rider" data-id="${esc(d.id)}">Switch</button>` : ''}
          </div>
        `).join('')}
      </div>
    `;
    pane.querySelector('#btn-fleet-add-rider').addEventListener('click', () => openRiderRegisterModal(onRiderRegistered));
    pane.querySelectorAll('.btn-switch-rider').forEach(btn => btn.addEventListener('click', () => {
      switchDriver(driversList.find(d => d.id === btn.dataset.id));
    }));
  }

  renderPageShell();
}
