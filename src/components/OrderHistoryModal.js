import { fetchOrderHistory } from '../api/client.js';
import { openLiveTracking } from './LiveTrackingModal.js';
import { showToast } from './Toast.js';
import { esc } from '../utils/escapeHtml.js';
import { dialogHtml } from '../utils/dialog.js';
import { statusBadge, formatDateTime } from '../utils/orderStatus.js';
import { icon } from '../utils/icons.js';

export function createOrderHistoryModal() {
  const overlay = document.createElement('div');
  overlay.className = 'login-overlay';
  overlay.id = 'orders-history-overlay';

  overlay.innerHTML = dialogHtml({
    title: 'Your orders',
    closeId: 'orders-close-btn',
    width: 600,
    body: '<div id="orders-list-content"></div>'
  });

  document.body.appendChild(overlay);

  overlay.querySelector('#orders-close-btn').addEventListener('click', closeOrderHistoryModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeOrderHistoryModal();
  });
}

export async function openOrderHistoryModal() {
  const overlay = document.getElementById('orders-history-overlay');
  if (!overlay) return;

  overlay.classList.add('active');
  document.body.style.overflow = 'hidden';

  const content = overlay.querySelector('#orders-list-content');
  content.innerHTML = '<p>Loading your orders</p>';

  const res = await fetchOrderHistory();
  if (!res.success) {
    content.innerHTML = '<p>Your orders didn’t load. Check your connection and open this again.</p>';
  } else if (res.orders?.length > 0) {
    content.innerHTML = res.orders.map(order => `
      <article class="order">
        <header>
          <div>
            <h3>${esc(order.restaurantName)}</h3>
            <small>${esc(formatDateTime(order.createdAt))}, order ${esc(order.id)}</small>
          </div>
          ${statusBadge(esc(order.status))}
        </header>
        <p>${order.items.map(item => `${esc(item.qty)} × ${esc(item.name)}`).join(', ')}</p>
        <footer>
          <strong>₹${esc(order.bill?.grandTotal || 0)}</strong>
          <button class="btn btn-outline btn-sm track-order-history-btn" data-id="${esc(order.id)}">Track order</button>
        </footer>
      </article>
    `).join('');

    content.querySelectorAll('.track-order-history-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        closeOrderHistoryModal();
        openLiveTracking(id);
      });
    });
  } else {
    content.innerHTML = '<div class="dialog__empty"><div class="empty-plate"></div><h3>No orders yet</h3><p>Order something and it will show up here.</p></div>';
  }
}

export function closeOrderHistoryModal() {
  const overlay = document.getElementById('orders-history-overlay');
  if (overlay) {
    overlay.classList.remove('active');
    document.body.style.overflow = '';
  }
}
