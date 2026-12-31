// ============================================================
// For restaurants: orders, bookings, menu and sales
// ============================================================
import { showToast } from '../components/Toast.js';
import {
  addMenuItem,
  fetchRestaurantById,
  fetchRestaurantSettings,
  updateRestaurantSettings,
  toggleMenuItemStock,
  fetchRestaurantAnalytics,
  fetchMyRestaurants,
  registerRestaurant,
  fetchMerchantOrders,
  updateOrderStatus,
  fetchRestaurantReservations,
  updateReservationStatus
} from '../api/client.js';
import { esc } from '../utils/escapeHtml.js';
import { withoutEmoji } from '../utils/text.js';
import { statusBadge, formatDateTime } from '../utils/orderStatus.js';
import { tabsHtml } from '../utils/tabs.js';
import { icon } from '../utils/icons.js';

const PREP_TIMES = ['10 min', '20 min', '35 min', '45 min'];
const SURGES = [[1, 'Normal'], [1.2, '1.2 times'], [1.5, '1.5 times']];
const DISH_CATEGORIES = ['Main Course', 'Starters', 'Breads & Rice', 'Desserts', 'Beverages'];
// What the kitchen can do next with an order
const NEXT_STEP = {
  confirmed: ['preparing', 'Start cooking'],
  preparing: ['rider_assigned', 'Food is packed'],
  rider_assigned: ['delivered', 'Mark as delivered'],
  out_for_delivery: ['delivered', 'Mark as delivered']
};
const NEXT_BOOKING_STEP = { confirmed: ['seated', 'They’ve arrived'], seated: ['completed', 'They’ve left'] };

const rupees = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
const field = (id, label, attributes) => `
  <div class="login-modal__input-group">
    <label class="login-modal__label" for="${id}">${label}</label>
    <input id="${id}" class="login-modal__input" ${attributes} />
  </div>
`;

// Sample outlets. The server only lets people manage these in demo mode (npm run dev).
const DEMO_MERCHANTS = [
  { id: 1, name: 'Spice Garden', cuisine: 'North Indian, Biryani', area: 'Koramangala 4th Block, Bangalore', rating: 4.6, phone: '+91 98765 11001' },
  { id: 2, name: 'The Burger Club', cuisine: 'Burgers, American, Fast Food', area: 'Indiranagar 100ft Road, Bangalore', rating: 4.4, phone: '+91 98765 11002' },
  { id: 3, name: 'Pizza Paradise', cuisine: 'Italian, Pizza, Pastas', area: 'HSR Layout Sector 3, Bangalore', rating: 4.7, phone: '+91 98765 11003' },
  { id: 4, name: 'Biryani House', cuisine: 'Hyderabadi, Mughlai', area: 'Whitefield Main Road, Bangalore', rating: 4.8, phone: '+91 98765 11004' },
  { id: 5, name: 'Sushi Express', cuisine: 'Japanese, Asian, Bowls', area: 'MG Road Metro, Bangalore', rating: 4.5, phone: '+91 98765 11005' },
  { id: 6, name: 'Tandoori Nights', cuisine: 'Kebabs, Mughlai, Grills', area: 'JP Nagar 2nd Phase, Bangalore', rating: 4.3, phone: '+91 98765 11006' }
];

const ACTIVE_OUTLET_KEY = 'fooddash_active_merchant';

function toOutlet(restaurant) {
  return { ...restaurant, cuisine: restaurant.cuisines.join(', ') };
}

export async function renderMerchantPage(container, onNavigate) {
  const { restaurants = [], demoMode } = await fetchMyRestaurants();
  const outlets = [...restaurants.map(toOutlet), ...(demoMode ? DEMO_MERCHANTS : [])];
  const savedId = Number(localStorage.getItem(ACTIVE_OUTLET_KEY));
  let currentMerchant = outlets.find(o => o.id === savedId) || outlets[0] || null;

  let activeTab = 'orders';
  let outletSettings = {
    prepTime: '20 min',
    surgeMultiplier: 1.0,
    isOutletOpen: true,
    outOfStockItemIds: []
  };

  function saveActiveMerchant(merchant) {
    currentMerchant = merchant;
    if (merchant) {
      localStorage.setItem(ACTIVE_OUTLET_KEY, merchant.id);
    } else {
      localStorage.removeItem(ACTIVE_OUTLET_KEY);
    }
    renderHub();
  }

  async function loadOutletSettings() {
    if (!currentMerchant || !currentMerchant.id) return;
    try {
      const res = await fetchRestaurantSettings(currentMerchant.id);
      if (res && res.success && res.settings) {
        outletSettings = res.settings;
      }
    } catch (e) {
      console.warn('Could not load outlet settings, using default:', e);
    }
  }

  async function renderHub() {
    if (!currentMerchant) {
      renderMerchantLogin();
      return;
    }
    await loadOutletSettings();
    renderMerchantDashboard();
  }

  function renderMerchantLogin() {
    container.innerHTML = `
      <div class="container portal portal--split">
        <div>
          <h1>Put your restaurant on FoodDash</h1>
          <form id="merchant-register-form" class="login-modal__form portal__form">
            ${field('merchant-name-input', 'Restaurant name', 'type="text" required')}
            ${field('merchant-city-input', 'City', 'type="text" required')}
            ${field('merchant-cuisines-input', 'What do you serve?', 'type="text" placeholder="North Indian, Chinese" required')}
            <button type="submit" class="btn btn-primary btn-lg">Add restaurant</button>
          </form>
        </div>

        ${outlets.length === 0 ? '' : `
          <div>
            <h2>Open a kitchen</h2>
            ${outlets.map(m => `
              <button class="row row--link btn-open-outlet" data-id="${esc(m.id)}">
                <div><b>${esc(m.name)}</b><small>${esc(m.cuisine)}</small></div>
                ${icon('caret-right')}
              </button>
            `).join('')}
          </div>
        `}
      </div>
    `;

    container.querySelectorAll('.btn-open-outlet').forEach(btn => {
      btn.addEventListener('click', () => saveActiveMerchant(outlets.find(m => m.id === Number(btn.dataset.id))));
    });

    container.querySelector('#merchant-register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await registerRestaurant({
        name: container.querySelector('#merchant-name-input').value.trim(),
        cityName: container.querySelector('#merchant-city-input').value.trim(),
        cuisines: container.querySelector('#merchant-cuisines-input').value.trim()
      });
      if (!res.success) {
        showToast(res.message || 'The restaurant wasn’t added. Try again.', 'warning');
        return;
      }
      const outlet = toOutlet(res.restaurant);
      outlets.unshift(outlet);
      showToast(`${outlet.name} added`);
      activeTab = 'add-dish';
      saveActiveMerchant(outlet);
    });
  }

  function renderMerchantDashboard() {
    const isOpen = outletSettings.isOutletOpen !== false;
    const prepTime = outletSettings.prepTime || '20 min';
    const surge = Number(outletSettings.surgeMultiplier || 1);
    const tabs = { orders: 'Orders', reservations: 'Table bookings', menu: 'Menu', analytics: 'Sales', 'add-dish': 'Add a dish' };

    container.innerHTML = `
      <div class="container portal">
        <header class="portal__head">
          <div>
            <h1>${esc(currentMerchant.name)}</h1>
            <p>${esc([currentMerchant.area, currentMerchant.cuisine].filter(Boolean).join('. '))}</p>
          </div>
          <button class="btn btn-ghost btn-sm" id="btn-merchant-logout">Switch restaurant</button>
        </header>

        <section class="controls" aria-label="Kitchen settings">
          <div class="controls__status ${isOpen ? 'is-on' : ''}">
            <b>${isOpen ? 'You’re taking orders' : 'You’re closed'}</b>
            <button class="btn ${isOpen ? 'btn-outline' : 'btn-primary'} btn-sm" id="btn-toggle-outlet-status">${isOpen ? 'Stop taking orders' : 'Start taking orders'}</button>
          </div>
          <div>
            <h2 id="prep-label">Cooking time</h2>
            <div class="diet-switch" role="group" aria-labelledby="prep-label">
              ${PREP_TIMES.map(time => `<button class="diet-btn btn-prep-chip ${prepTime === time ? 'active' : ''}" data-val="${time}" aria-pressed="${prepTime === time}">${time}</button>`).join('')}
            </div>
          </div>
          <div>
            <h2 id="surge-label">Busy pricing</h2>
            <div class="diet-switch" role="group" aria-labelledby="surge-label">
              ${SURGES.map(([value, label]) => `<button class="diet-btn btn-surge-chip ${surge === value ? 'active' : ''}" data-val="${value}" aria-pressed="${surge === value}">${label}</button>`).join('')}
            </div>
          </div>
        </section>

        <nav class="tabs" aria-label="Kitchen">${tabsHtml(tabs, activeTab, 'merchant-tab-btn')}</nav>
        <div class="portal__body" id="merchant-tab-pane"><p>Loading</p></div>
      </div>
    `;

    const pane = container.querySelector('#merchant-tab-pane');

    container.querySelector('#btn-merchant-logout').addEventListener('click', () => saveActiveMerchant(null));

    async function saveSetting(change, message) {
      const res = await updateRestaurantSettings(currentMerchant.id, change);
      if (!res.success) {
        showToast(res.message || 'That wasn’t saved. Try again.', 'warning');
        return;
      }
      Object.assign(outletSettings, change);
      showToast(message);
      renderMerchantDashboard();
    }
    container.querySelector('#btn-toggle-outlet-status').addEventListener('click', () => {
      saveSetting({ isOutletOpen: !isOpen }, isOpen ? 'Orders are stopped' : 'You’re taking orders');
    });
    container.querySelectorAll('.btn-prep-chip').forEach(chip => chip.addEventListener('click', () => {
      saveSetting({ prepTime: chip.dataset.val }, `Cooking time is ${chip.dataset.val}`);
    }));
    container.querySelectorAll('.btn-surge-chip').forEach(chip => chip.addEventListener('click', () => {
      saveSetting({ surgeMultiplier: Number(chip.dataset.val) }, `Busy pricing: ${chip.textContent.toLowerCase()}`);
    }));

    function switchTab(tab) {
      activeTab = tab;
      renderMerchantDashboard();
    }
    container.querySelectorAll('.merchant-tab-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

    async function fetchMyOrders() {
      const { orders = [] } = await fetchMerchantOrders();
      return orders.filter(o => parseInt(o.restaurantId) === currentMerchant.id);
    }

    const refreshButton = '<button class="btn btn-outline btn-sm btn-refresh">Refresh</button>';
    const bindRefresh = (render) => pane.querySelector('.btn-refresh')?.addEventListener('click', render);

    async function renderOrders() {
      const orders = await fetchMyOrders();
      if (!pane.isConnected) return;

      pane.innerHTML = `
        <div class="section-header"><h2>${orders.length === 0 ? 'No orders yet' : `${orders.length} ${orders.length === 1 ? 'order' : 'orders'}`}</h2>${refreshButton}</div>
        ${orders.length === 0 ? '<p>New orders show up here. Keep this page open while you’re cooking.</p>' : ''}
        <div class="order-grid">
          ${orders.map(order => {
            const next = NEXT_STEP[order.status];
            return `
              <article class="order">
                <header>
                  <div>
                    <h3>${esc(order.userName || 'Customer')}</h3>
                    <small>${esc(formatDateTime(order.createdAt))}, order ${esc(String(order.id).slice(-6))}</small>
                  </div>
                  ${statusBadge(esc(order.status))}
                </header>
                <ul>${(order.items || []).map(item => `<li><b>${esc(item.qty || 1)} ×</b> ${esc(item.name)}</li>`).join('')}</ul>
                <small>${esc([order.deliveryAddress, order.userPhone].filter(Boolean).join('. '))}</small>
                <footer>
                  <strong>${rupees(order.bill?.grandTotal)}</strong>
                  ${next ? `<button class="btn btn-primary btn-sm btn-advance-status" data-id="${esc(order.id)}" data-status="${next[0]}">${next[1]}</button>` : ''}
                </footer>
              </article>
            `;
          }).join('')}
        </div>
      `;
      bindRefresh(renderOrders);
      pane.querySelectorAll('.btn-advance-status').forEach(btn => btn.addEventListener('click', async () => {
        const { id, status } = btn.dataset;
        const res = await updateOrderStatus(id, status, `Updated by ${currentMerchant.name}`);
        if (!res.success) showToast(res.message || 'The order wasn’t updated. Try again.', 'warning');
        renderOrders();
      }));
    }

    async function renderReservations() {
      const { reservations = [] } = await fetchRestaurantReservations(currentMerchant.id);
      if (!pane.isConnected) return;

      pane.innerHTML = `
        <div class="section-header"><h2>${reservations.length === 0 ? 'No bookings yet' : `${reservations.length} ${reservations.length === 1 ? 'booking' : 'bookings'}`}</h2>${refreshButton}</div>
        ${reservations.length === 0 ? '<p>When someone books a table, you’ll see their name, time and table here.</p>' : ''}
        <div class="order-grid">
          ${reservations.map(r => {
            const next = NEXT_BOOKING_STEP[r.status];
            return `
              <article class="order">
                <header>
                  <div>
                    <h3>${esc(r.customerName)}, ${esc(r.guests)} ${r.guests === 1 ? 'guest' : 'guests'}</h3>
                    <small>${esc(new Date(`${r.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }))}, ${esc(r.timeSlot.toLowerCase())}</small>
                  </div>
                  ${r.status === 'confirmed' ? '<span class="badge badge-accent">Expected</span>' : statusBadge(esc(r.status))}
                </header>
                <p>${esc(withoutEmoji(r.tableNames || ''))}</p>
                ${r.specialRequests ? `<p>${esc(r.specialRequests)}</p>` : ''}
                <small>${esc([r.occasion, r.customerPhone, r.id].filter(Boolean).join('. '))}</small>
                ${next ? `<footer><button class="btn btn-primary btn-sm btn-res-action" data-id="${esc(r.id)}" data-status="${next[0]}">${next[1]}</button></footer>` : ''}
              </article>
            `;
          }).join('')}
        </div>
      `;
      bindRefresh(renderReservations);
      pane.querySelectorAll('.btn-res-action').forEach(btn => btn.addEventListener('click', async () => {
        const res = await updateReservationStatus(btn.dataset.id, btn.dataset.status);
        if (!res.success) showToast(res.message || 'The booking wasn’t updated. Try again.', 'warning');
        renderReservations();
      }));
    }

    async function renderMenu() {
      const res = await fetchRestaurantById(currentMerchant.id);
      if (!pane.isConnected) return;
      const categories = Object.entries(res.restaurant?.menu || {}).filter(([, dishes]) => dishes.length > 0);
      const soldOutIds = new Set(outletSettings.outOfStockItemIds || []);

      pane.innerHTML = categories.length === 0 ? `
        <h2>Your menu is empty</h2>
        <p>People can’t order until you add a dish.</p>
        <button class="btn btn-primary" id="btn-menu-add-shortcut">Add a dish</button>
      ` : `
        <p>Turn off a dish when it runs out. Nobody can order it until you turn it back on.</p>
        ${categories.map(([category, dishes]) => `
          <h2>${esc(category)}</h2>
          <div class="stock-list">
            ${dishes.map(dish => {
              const isSoldOut = soldOutIds.has(Number(dish.id));
              return `
                <div class="row ${isSoldOut ? 'is-off' : ''}">
                  <div><b><span class="veg-indicator ${dish.isVeg ? '' : 'nonveg'}"></span> ${esc(dish.name)}</b><small>${rupees(dish.price)}</small></div>
                  <button class="veg-toggle-wrap btn-stock-toggle ${isSoldOut ? '' : 'active'}" data-item-id="${esc(dish.id)}" role="switch" aria-checked="${!isSoldOut}" aria-label="${esc(dish.name)} is available">${isSoldOut ? 'Sold out' : 'Available'} <span class="veg-toggle-switch"></span></button>
                </div>
              `;
            }).join('')}
          </div>
        `).join('')}
      `;

      pane.querySelector('#btn-menu-add-shortcut')?.addEventListener('click', () => switchTab('add-dish'));
      pane.querySelectorAll('.btn-stock-toggle').forEach(btn => btn.addEventListener('click', async () => {
        const isSoldOut = btn.getAttribute('aria-checked') === 'true';
        const stock = await toggleMenuItemStock(currentMerchant.id, btn.dataset.itemId, isSoldOut);
        if (stock?.success) {
          outletSettings.outOfStockItemIds = stock.settings.outOfStockItemIds || [];
          renderMenu();
        } else {
          showToast(stock?.message || 'The dish wasn’t updated. Try again.', 'warning');
        }
      }));
    }

    async function renderSales() {
      const [analytics, orders] = await Promise.all([fetchRestaurantAnalytics(currentMerchant.id), fetchMyOrders()]);
      if (!pane.isConnected) return;
      if (!analytics?.summary) {
        pane.innerHTML = '<p>Your sales didn’t load. Check your connection and open this tab again.</p>';
        return;
      }
      const { summary, topDishes } = analytics;
      if (summary.totalOrders === 0) {
        pane.innerHTML = '<h2>No sales yet</h2><p>Your first order will show up here.</p>';
        return;
      }

      const byHour = Array(24).fill(0);
      orders.forEach(order => { byHour[new Date(order.createdAt).getHours()] += 1; });
      const busiest = Math.max(...byHour, 1);
      const mostSold = Math.max(...topDishes.map(d => d.count), 1);
      const hourName = (hour) => new Date(2000, 0, 1, hour).toLocaleTimeString('en-IN', { hour: 'numeric' });

      pane.innerHTML = `
        <div class="section-header">
          <h2>${rupees(summary.grossRevenue)} from ${esc(summary.totalOrders)} ${summary.totalOrders === 1 ? 'order' : 'orders'}</h2>
          <button class="btn btn-outline btn-sm" id="btn-export-settlement">${icon('download-simple')} Download orders</button>
        </div>
        <p>You keep ${rupees(summary.netPayout)} after FoodDash’s 18% fee. The average order is ${rupees(summary.avgOrderValue)}.</p>

        <div class="portal--split">
          <section>
            <h2>What sells most</h2>
            ${topDishes.map(dish => `
              <div class="bar">
                <span>${esc(dish.name)}</span><b>${esc(dish.count)} sold</b>
                <i style="width: ${dish.count / mostSold * 100}%"></i>
              </div>
            `).join('')}
          </section>
          <section>
            <h2>When people order</h2>
            <div class="hours" role="img" aria-label="Orders by hour. Busiest at ${hourName(byHour.indexOf(busiest))}.">
              ${byHour.map((count, hour) => `<i style="height: ${count / busiest * 100}%" title="${hourName(hour)}: ${count}"></i>`).join('')}
            </div>
            <div class="hours__axis"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>12 am</span></div>
          </section>
        </div>
      `;

      pane.querySelector('#btn-export-settlement').addEventListener('click', () => {
        const cell = (value) => `"${String(value ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
        const rows = orders.map(o => [o.id, o.createdAt, o.status, o.items.map(i => `${i.qty} x ${i.name}`).join('; '), o.bill?.grandTotal].map(cell).join(','));
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([['Order,Placed,Status,Items,Total', ...rows].join('\n')], { type: 'text/csv' }));
        link.download = 'fooddash-orders.csv';
        link.click();
        URL.revokeObjectURL(link.href);
      });
    }

    function renderAddDish() {
      pane.innerHTML = `
        <form id="new-dish-form" class="form-grid portal__body--narrow">
          <div class="form-grid__full">${field('dish-name', 'Dish name', 'type="text" required')}</div>
          ${field('dish-price', 'Price in ₹', 'type="number" min="1" inputmode="numeric" required')}
          <div class="login-modal__input-group">
            <label class="login-modal__label" for="dish-cat">Menu section</label>
            <select id="dish-cat" class="login-modal__input">${DISH_CATEGORIES.map(c => `<option>${esc(c)}</option>`).join('')}</select>
          </div>
          <div class="login-modal__input-group form-grid__full">
            <label class="login-modal__label" for="dish-desc">What’s in it?</label>
            <textarea id="dish-desc" rows="2" class="login-modal__input"></textarea>
          </div>
          <label class="check-row form-grid__full"><input type="checkbox" id="dish-is-veg" /><span>This dish is vegetarian</span></label>
          <div class="form-grid__full"><button type="submit" class="btn btn-primary btn-lg">Add to menu</button></div>
        </form>
      `;

      pane.querySelector('#new-dish-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = pane.querySelector('#dish-name').value;
        const res = await addMenuItem(currentMerchant.id, {
          name,
          price: parseInt(pane.querySelector('#dish-price').value),
          category: pane.querySelector('#dish-cat').value,
          isVeg: pane.querySelector('#dish-is-veg').checked,
          desc: pane.querySelector('#dish-desc').value
        });
        if (!res.success) {
          showToast(res.message || 'The dish wasn’t added. Try again.', 'warning');
          return;
        }
        showToast(`${name} added to your menu`);
        switchTab('menu');
      });
    }

    ({ orders: renderOrders, reservations: renderReservations, menu: renderMenu, analytics: renderSales, 'add-dish': renderAddDish })[activeTab]();
  }

  renderHub();
}
