// ============================================================
// Your account: details, table bookings, addresses, preferences
// ============================================================
import { getCurrentUser, updateUserProfile, saveUserAddress, deleteUserAddress, saveUserSettings, fetchUserReservations, cancelTableReservation } from '../api/client.js';
import { openLoginModal } from '../components/LoginModal.js';
import { deliverToAddress, getActiveLocation } from '../components/LocationModal.js';
import { showToast } from '../components/Toast.js';
import { getDashCoins } from '../components/CartState.js';
import { esc } from '../utils/escapeHtml.js';
import { addressLine, inSavedOrder, saveAddressOrder } from '../utils/savedAddress.js';
import { avatarFor } from '../utils/avatar.js';
import { withoutEmoji } from '../utils/text.js';
import { statusBadge } from '../utils/orderStatus.js';
import { tabsHtml } from '../utils/tabs.js';
import { icon } from '../utils/icons.js';
import { rolling } from '../motion/rollingNumber.js';
import { dragHandle, enableDragSort } from '../motion/dragSort.js';
import { enableSwipe, swipeRowHtml } from '../motion/swipeRow.js';
import { collapseRow } from '../motion/collapse.js';

const TABS = { profile: 'Your details', reservations: 'Table bookings', addresses: 'Addresses', preferences: 'Preferences' };

const field = (id, label, value, attributes) => `
  <div class="login-modal__input-group">
    <label class="login-modal__label" for="${id}">${label}</label>
    <input id="${id}" class="login-modal__input" value="${esc(value || '')}" ${attributes} />
  </div>
`;

export function renderProfilePage(container, onNavigate, initialTab = 'profile') {
  const user = getCurrentUser();

  if (!user) {
    container.innerHTML = `
      <div class="container page-message">
        <h1>Sign in to see your account</h1>
        <p>Your addresses, bookings and past orders are saved there.</p>
        <button class="btn btn-primary btn-lg" id="btn-login-profile-page">Sign in</button>
      </div>
    `;
    container.querySelector('#btn-login-profile-page').addEventListener('click', openLoginModal);
    return;
  }

  let activeTab = TABS[initialTab] ? initialTab : 'profile';

  container.innerHTML = `
    <div class="container portal">
      <header class="portal__head">
        <span class="avatar avatar--lg">${esc(avatarFor(user))}</span>
        <div>
          <h1>${esc(user.name)}</h1>
          <p>${esc(user.email || user.phone || '')}</p>
        </div>
        <p class="portal__figure"><strong>${rolling('profile-coins', getDashCoins())}</strong> DashCoins</p>
      </header>
      <nav class="tabs" id="profile-tabs" aria-label="Account"></nav>
      <div class="portal__body portal__body--narrow" id="profile-page-content"></div>
    </div>
  `;

  const content = container.querySelector('#profile-page-content');
  const tabs = container.querySelector('#profile-tabs');

  function switchTab(tab) {
    activeTab = tab;
    tabs.innerHTML = tabsHtml(TABS, activeTab, 'profile-nav-tab');
    tabs.querySelectorAll('.profile-nav-tab').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    ({ profile: renderDetails, reservations: renderBookings, addresses: renderAddresses, preferences: renderPreferences })[tab]();
  }

  const reload = () => renderProfilePage(container, onNavigate, activeTab);

  function renderDetails() {
    content.innerHTML = `
      <form id="edit-profile-form" class="form-grid">
        <div class="form-grid__full">${field('prof-name', 'Name', user.name, 'type="text" autocomplete="name" required')}</div>
        ${field('prof-phone', 'Phone number', user.phone, 'type="tel" autocomplete="tel"')}
        ${field('prof-email', 'Email', user.email, 'type="email" autocomplete="email"')}
        <div class="form-grid__full"><button type="submit" class="btn btn-primary btn-lg">Save changes</button></div>
      </form>
    `;

    content.querySelector('#edit-profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await updateUserProfile({
        name: content.querySelector('#prof-name').value,
        phone: content.querySelector('#prof-phone').value,
        email: content.querySelector('#prof-email').value,
        avatar: user.avatar
      });
      showToast(res.success ? 'Changes saved' : res.message || 'Your changes weren’t saved. Try again.', res.success ? 'check' : 'warning');
      if (res.success) reload();
    });
  }

  function renderAddresses() {
    const addresses = inSavedOrder(user.addresses);
    content.innerHTML = `
      ${addresses.length === 0 ? '<p>Save an address and pick it whenever you order.</p>' : ''}
      ${addresses.length > 1 ? '<p>Drag the one you use most to the top. It comes first when you choose where to deliver.</p>' : ''}
      <div class="address-list">${addresses.map(addr => swipeRowHtml({
        attributes: `data-id="${esc(addr.id)}"`,
        actions: [
          { id: 'deliver', label: 'Deliver here', iconName: 'map-pin' },
          { id: 'delete', label: 'Delete', iconName: 'trash', tone: 'is-danger' }
        ],
        content: `
          <div class="row">
            ${addresses.length > 1 ? dragHandle(addr.label) : ''}
            <div>
              <b>${esc(addr.label)}</b>
              <small>${esc(addressLine(addr))}</small>
            </div>
            <button class="btn btn-outline btn-sm" data-act="deliver" aria-label="Deliver to ${esc(addr.label)}">Deliver here</button>
            <button class="btn btn-ghost btn-sm btn-delete-address" data-act="delete" aria-label="Delete ${esc(addr.label)}">Delete</button>
          </div>
        `
      })).join('')}</div>

      <form id="new-addr-form" class="login-modal__form portal__form">
        <h2>Add an address</h2>
        <div class="form-grid">
          ${field('new-addr-label', 'Call it', '', 'type="text" placeholder="Home" required')}
          ${field('new-addr-house', 'Flat or house', '', 'type="text" autocomplete="address-line1" required')}
          ${field('new-addr-street', 'Street (optional)', '', 'type="text" autocomplete="address-line2"')}
          ${field('new-addr-area', 'Area', '', 'type="text" placeholder="Koramangala" required')}
          ${field('new-addr-city', 'City', getActiveLocation().cityName, 'type="text" autocomplete="address-level2" required')}
          ${field('new-addr-pincode', 'PIN code (optional)', '', 'type="text" inputmode="numeric" autocomplete="postal-code"')}
        </div>
        <button type="submit" class="btn btn-primary btn-lg">Save address</button>
      </form>
    `;

    content.querySelector('#new-addr-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const value = (id) => content.querySelector(`#new-addr-${id}`).value.trim();
      const res = await saveUserAddress({
        label: value('label'),
        houseNo: value('house'),
        street: value('street'),
        area: value('area'),
        city: value('city'),
        pincode: value('pincode')
      });
      showToast(res.success ? 'Address saved' : res.message || 'The address wasn’t saved. Try again.', res.success ? 'check' : 'warning');
      if (res.success) reload();
    });

    const list = content.querySelector('.address-list');
    enableDragSort(list, { onSort: (rows) => saveAddressOrder(rows.map(row => row.dataset.id)) });

    [...list.children].forEach(row => {
      const act = async (action) => {
        if (action === 'deliver') {
          row.closeSwipe();
          deliverToAddress(addresses.find(addr => String(addr.id) === row.dataset.id));
          return;
        }
        if (!confirm('Delete this address?')) {
          row.closeSwipe();
          return;
        }
        const res = await deleteUserAddress(row.dataset.id);
        showToast(res.success ? 'Address deleted' : res.message || 'The address wasn’t deleted. Try again.', res.success ? 'check' : 'warning');
        if (!res.success) {
          row.closeSwipe();
          return;
        }
        await collapseRow(row);
        reload();
      };
      enableSwipe(row, act);
      row.querySelectorAll('[data-act]').forEach(btn => btn.addEventListener('click', () => act(btn.dataset.act)));
    });
  }

  async function renderBookings() {
    content.innerHTML = '<p>Loading your bookings</p>';
    const res = await fetchUserReservations();
    if (activeTab !== 'reservations') return;
    const reservations = res.reservations || [];

    if (reservations.length === 0) {
      content.innerHTML = `
        <p>${res.success === false ? 'Your bookings didn’t load. Check your connection and try again.' : 'You haven’t booked a table yet.'}</p>
        <button class="btn btn-primary" id="btn-explore-dinein">Find a restaurant</button>
      `;
      content.querySelector('#btn-explore-dinein').addEventListener('click', () => onNavigate('home'));
      return;
    }

    content.innerHTML = reservations.map(r => `
      <article class="order">
        <header>
          <div>
            <h3>${esc(r.restaurantName)}</h3>
            <small>${esc(r.restaurantAddress)}</small>
          </div>
          ${r.status === 'confirmed' ? '<span class="badge badge-success">Booked</span>' : statusBadge(esc(r.status))}
        </header>
        <p><b>${esc(new Date(`${r.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }))}, ${esc(r.timeSlot.toLowerCase())}</b></p>
        <p>${esc(withoutEmoji(r.tableNames))} for ${esc(r.guests)}. Booking number ${esc(r.id)}</p>
        ${r.preOrderedItems?.length > 0 ? `<p>Ordered ahead: ${r.preOrderedItems.map(it => `${esc(it.quantity)} × ${esc(it.name)}`).join(', ')}, ₹${esc(r.preOrderTotal)}</p>` : ''}
        <footer>
          <a class="btn btn-outline btn-sm" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.restaurantName}, ${r.restaurantAddress}`)}" target="_blank" rel="noopener">${icon('map-pin')} Directions</a>
          ${r.status === 'confirmed' ? `<button class="btn btn-ghost btn-sm btn-cancel-res" data-id="${esc(r.id)}">Cancel booking</button>` : ''}
        </footer>
      </article>
    `).join('');

    content.querySelectorAll('.btn-cancel-res').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm('Cancel this table?')) return;
      const cancelled = await cancelTableReservation(btn.dataset.id);
      showToast(cancelled.success ? 'Booking cancelled' : cancelled.message || 'The booking wasn’t cancelled. Try again.', cancelled.success ? 'check' : 'warning');
      if (cancelled.success) renderBookings();
    }));
  }

  function renderPreferences() {
    content.innerHTML = `
      <label class="check-row">
        <input type="checkbox" id="pref-veg" ${user.settings?.vegOnly ? 'checked' : ''} />
        <span>I only eat vegetarian<small>Menus open with Veg only switched on. You can still switch it off.</small></span>
      </label>
      <button class="btn btn-primary btn-lg portal__form" id="btn-save-prefs">Save preferences</button>
    `;
    content.querySelector('#btn-save-prefs').addEventListener('click', async () => {
      const res = await saveUserSettings({ vegOnly: content.querySelector('#pref-veg').checked });
      showToast(res.success ? 'Preferences saved' : res.message || 'Your preferences weren’t saved. Try again.', res.success ? 'check' : 'warning');
    });
  }

  switchTab(activeTab);
}
