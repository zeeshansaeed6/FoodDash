// ============================================================
// Book a table
// ============================================================
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { getCurrentUser } from '../api/client.js';
import { fetchRestaurantTables, bookTableReservation } from '../api/client.js';
import { esc } from '../utils/escapeHtml.js';
import { dialogHtml } from '../utils/dialog.js';
import { withoutEmoji } from '../utils/text.js';
import { icon } from '../utils/icons.js';
import { drawnCheck } from '../motion/drawnCheck.js';

const LUNCH = ['12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM'];
const DINNER = ['6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM', '10:00 PM'];
const OCCASIONS = [
  ['Casual Dining', 'Just a meal'], ['Romantic Date', 'Date'], ['Birthday', 'Birthday'], ['Anniversary', 'Anniversary'],
  ['Family Gathering', 'Family'], ['Reunion', 'Friends'], ['Business Meeting', 'Work']
];
const REQUESTS = ['High chair', 'A quiet corner', 'Birthday cake', 'Flowers on the table'];
const STEPS = { 1: 'When are you coming?', 2: 'Pick a table', 3: 'Who’s it for?', 4: 'Order ahead?' };
const MAX_GUESTS = 12;

let modalOverlay = null;
let currentRest = null;
let currentTables = [];
let selectedTable = null;
let currentStep = 1; // 1: when, 2: table, 3: details, 4: food, 5: booked
let zoneFilter = 'all';
let preOrderCart = {}; // itemId -> { item, count }
let lastReservation = null;

let bookingState = {};

// The date where the person is, not in UTC
const isoDate = (d) => d.toLocaleDateString('en-CA');
const daysFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};

function slotTime(date, slot) {
  const [, hours, minutes, half] = slot.match(/(\d+):(\d+) (AM|PM)/);
  const time = new Date(`${date}T00:00:00`);
  time.setHours(Number(hours) % 12 + (half === 'PM' ? 12 : 0), Number(minutes));
  return time;
}
const isPast = (slot) => slotTime(bookingState.date, slot) < new Date();

// Keep the chosen time if it is still ahead, otherwise take the next one, tomorrow if today is over
function keepSlotInFuture() {
  if (!isPast(bookingState.timeSlot)) return;
  const next = [...LUNCH, ...DINNER].find(slot => !isPast(slot));
  if (next) bookingState.timeSlot = next;
  else bookingState.date = isoDate(daysFromNow(1));
}

const longDate = (date) => new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

export function initTableBookingModal() {
  if (document.getElementById('table-booking-overlay')) return;
  modalOverlay = document.createElement('div');
  modalOverlay.className = 'login-overlay';
  modalOverlay.id = 'table-booking-overlay';
  document.body.appendChild(modalOverlay);

  // Close on backdrop click
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      closeTableBookingModal();
    }
  });
}

export async function openTableBookingModal(restaurant) {
  currentRest = restaurant;
  currentStep = 1;
  preOrderCart = {};
  selectedTable = null;
  lastReservation = null;

  const user = getCurrentUser();
  zoneFilter = 'all';
  bookingState = {
    date: isoDate(new Date()),
    timeSlot: '7:30 PM',
    guests: 2,
    occasion: 'Casual Dining',
    requests: [],
    specialRequests: '',
    customerName: user?.name || '',
    customerPhone: user?.phone || '',
    customerEmail: user?.email || ''
  };
  keepSlotInFuture();

  if (!modalOverlay) initTableBookingModal();
  modalOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';

  await loadTables();
  renderModal();
}

export function closeTableBookingModal() {
  if (modalOverlay) {
    modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
  }
}

async function loadTables() {
  if (!currentRest) return;
  try {
    const res = await fetchRestaurantTables(currentRest.id, bookingState.date, bookingState.timeSlot);
    if (res.success && res.tables) {
      currentTables = res.tables;
      // Auto select first available table matching guest capacity
      const suitable = currentTables.find(t => t.isAvailable && t.capacity >= bookingState.guests) || null;
      selectedTable = suitable;
    }
  } catch (e) {
    console.error('Could not load tables:', e);
  }
}

function renderModal() {
  if (!modalOverlay || !currentRest) return;
  const scrollTop = modalOverlay.querySelector('.dialog__body')?.scrollTop || 0;
  const wasStep = modalOverlay.querySelector('[data-step]')?.dataset.step;

  modalOverlay.innerHTML = dialogHtml(currentStep === 5 ? {
    title: 'Your table is booked',
    closeId: 'tb-close-btn',
    width: 560,
    body: drawnCheck() + renderConfirmedPass(lastReservation),
    footer: '<button type="button" class="btn btn-primary btn-lg" id="tb-done-btn">Done</button>'
  } : {
    title: STEPS[currentStep],
    subtitle: `${esc(currentRest.name)}. Step ${currentStep} of 4`,
    closeId: 'tb-close-btn',
    width: 720,
    body: `<div class="tb-step" data-step="${currentStep}">${[renderWhen, renderTables, renderDetails, renderFood][currentStep - 1]()}</div>`,
    footer: renderFooterControls()
  });

  if (wasStep === String(currentStep)) modalOverlay.querySelector('.dialog__body').scrollTop = scrollTop;
  attachEventListeners();
}

function renderWhen() {
  const days = [0, 1, 2].map(daysFromNow);
  const names = ['Today', 'Tomorrow', days[2].toLocaleDateString('en-IN', { weekday: 'long' })];
  const slots = (title, list) => `
    <h4>${title}</h4>
    <div class="tb-slot-grid">
      ${list.map(slot => `<button type="button" class="tb-slot-btn ${bookingState.timeSlot === slot ? 'active' : ''}" data-slot="${slot}" ${isPast(slot) ? 'disabled' : ''}>${slot.toLowerCase()}</button>`).join('')}
    </div>
  `;

  return `
    <div class="split-row">
      <div>
        <h3 class="dialog__label">Guests</h3>
        <div class="stepper stepper--lg">
          <button type="button" id="tb-guest-minus" aria-label="One guest fewer" ${bookingState.guests <= 1 ? 'disabled' : ''}>${icon('minus')}</button>
          <span aria-live="polite">${bookingState.guests}</span>
          <button type="button" id="tb-guest-plus" aria-label="One more guest" ${bookingState.guests >= MAX_GUESTS ? 'disabled' : ''}>${icon('plus')}</button>
        </div>
      </div>
      <label>
        <span class="dialog__label">Another day</span>
        <input type="date" id="tb-custom-date" value="${esc(bookingState.date)}" min="${isoDate(days[0])}" class="login-modal__input" />
      </label>
    </div>
    <div class="choice-row">
      ${days.map((day, i) => `
        <button type="button" class="choice tb-date-btn ${bookingState.date === isoDate(day) ? 'active' : ''}" data-date="${isoDate(day)}">${names[i]}<small>${day.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}</small></button>
      `).join('')}
    </div>
    <div>
      <h3 class="dialog__label">Time</h3>
      ${slots('Lunch', LUNCH)}
      ${slots('Dinner', DINNER)}
    </div>
  `;
}

function renderTables() {
  if (currentTables.length === 0) return '<p>The tables didn’t load. Go back and try again.</p>';

  const zones = [...new Set(currentTables.map(t => t.zone))];
  const shown = currentTables.filter(t => zoneFilter === 'all' || t.zone === zoneFilter);

  return `
    <div class="chip-scroll">
      ${['all', ...zones].map(zone => `<button type="button" class="filter-chip tb-zone-chip ${zoneFilter === zone ? 'active' : ''}" data-zone="${esc(zone)}">${zone === 'all' ? 'Everywhere' : esc(zone)}</button>`).join('')}
    </div>
    <div class="tb-floor-grid">
      ${shown.map(t => `
        <button type="button" class="tb-table-card ${selectedTable?.id === t.id ? 'selected' : ''} ${t.isAvailable ? '' : 'booked'}" data-table-id="${esc(t.id)}" ${t.isAvailable ? '' : 'disabled'}>
          ${tableDrawing(t.capacity)}
          <span>
            <b>${esc(withoutEmoji(t.name))}</b>
            <small>${esc(t.zone)}, seats ${esc(t.capacity)}</small>
            ${t.isAvailable ? (t.capacity < bookingState.guests ? '<small>Too small for your group</small>' : '') : '<small>Taken</small>'}
          </span>
        </button>
      `).join('')}
    </div>
  `;
}

// A table seen from above, with one chair for each seat
function tableDrawing(seats) {
  const chairs = Array.from({ length: seats }, (_, i) => {
    const angle = (i / seats) * 2 * Math.PI - Math.PI / 2;
    return `<circle cx="${(32 + Math.cos(angle) * 25).toFixed(1)}" cy="${(32 + Math.sin(angle) * 25).toFixed(1)}" r="4.5" />`;
  }).join('');
  return `<svg class="tb-drawing" viewBox="0 0 64 64" aria-hidden="true">${chairs}<circle class="tb-drawing__top" cx="32" cy="32" r="16" /></svg>`;
}

function renderDetails() {
  return `
    <div class="form-grid">
      <div class="login-modal__input-group">
        <label class="login-modal__label" for="tb-name">Name</label>
        <input type="text" id="tb-name" value="${esc(bookingState.customerName)}" class="login-modal__input" autocomplete="name" required />
      </div>
      <div class="login-modal__input-group">
        <label class="login-modal__label" for="tb-phone">Phone number</label>
        <input type="tel" id="tb-phone" value="${esc(bookingState.customerPhone)}" class="login-modal__input" autocomplete="tel" required />
      </div>
      <div class="login-modal__input-group form-grid__full">
        <label class="login-modal__label" for="tb-email">Email (optional)</label>
        <input type="email" id="tb-email" value="${esc(bookingState.customerEmail)}" class="login-modal__input" autocomplete="email" />
      </div>
    </div>
    <div>
      <h3 class="dialog__label">What’s the occasion?</h3>
      <div class="cart-drawer__chips">
        ${OCCASIONS.map(([id, label]) => `<button type="button" class="filter-chip tb-occasion-btn ${bookingState.occasion === id ? 'active' : ''}" data-occasion="${id}">${label}</button>`).join('')}
      </div>
    </div>
    <fieldset>
      <legend class="dialog__label">Ask the restaurant for</legend>
      <div class="options">
        ${REQUESTS.map(label => `<label class="option"><input type="checkbox" class="tb-addon-check" value="${label}" ${bookingState.requests.includes(label) ? 'checked' : ''} /><span><b>${label}</b></span></label>`).join('')}
      </div>
    </fieldset>
    <div class="login-modal__input-group">
      <label class="login-modal__label" for="tb-notes">Anything else they should know?</label>
      <textarea id="tb-notes" placeholder="Someone is allergic to peanuts" class="login-modal__input" rows="2">${esc(bookingState.specialRequests)}</textarea>
    </div>
  `;
}

const preOrderEntries = () => Object.values(preOrderCart);
const preOrderTotal = () => preOrderEntries().reduce((sum, { item, count }) => sum + item.price * count, 0);

function renderFood() {
  const categories = Object.entries(currentRest.menu || {});
  if (categories.length === 0) return '<p>You’ll order at the restaurant.</p>';

  return `
    <p>Choose dishes now and they’ll know what to cook before you arrive. You can skip this.</p>
    ${categories.map(([category, items]) => `
      <div>
        <h3 class="dialog__label">${esc(category)}</h3>
        ${items.map(item => {
          const count = preOrderCart[item.id]?.count || 0;
          return `
            <div class="row">
              <div>
                <b><span class="veg-indicator ${item.isVeg ? '' : 'nonveg'}"></span> ${esc(item.name)}</b>
                <small>₹${esc(item.price)}</small>
              </div>
              ${count > 0 ? `
                <div class="stepper">
                  <button type="button" class="tb-ic-btn" data-action="minus" data-id="${esc(item.id)}" aria-label="One ${esc(item.name)} fewer">${icon('minus')}</button>
                  <span>${count}</span>
                  <button type="button" class="tb-ic-btn" data-action="plus" data-id="${esc(item.id)}" aria-label="One more ${esc(item.name)}">${icon('plus')}</button>
                </div>
              ` : `<button type="button" class="btn btn-outline btn-sm tb-add-btn" data-action="plus" data-id="${esc(item.id)}" aria-label="Add ${esc(item.name)}">Add</button>`}
            </div>
          `;
        }).join('')}
      </div>
    `).join('')}
  `;
}

function renderConfirmedPass(res) {
  const dishes = res.preOrderedItems || [];
  return `
    <div class="tb-ticket-card" id="tb-printable-pass">
      <div class="tb-ticket-header">
        <h3>${esc(res.restaurantName)}</h3>
        <p>${esc(res.restaurantAddress)}</p>
        <p class="tb-ticket-when">${esc(longDate(res.date))}<br>${esc(res.timeSlot.toLowerCase())}</p>
      </div>
      <div class="tb-ticket-cutout"><i class="tb-notch left"></i><i class="tb-dash-line"></i><i class="tb-notch right"></i></div>
      <dl class="tb-ticket-body">
        <div><dt>Table</dt><dd>${esc(withoutEmoji(res.tableNames))}</dd></div>
        <div><dt>Guests</dt><dd>${esc(res.guests)}</dd></div>
        <div><dt>Name</dt><dd>${esc(res.customerName)}</dd></div>
        <div><dt>Booking number</dt><dd>${esc(res.id)}</dd></div>
        ${dishes.length > 0 ? `<div class="tb-ticket-wide"><dt>Ordered ahead</dt><dd>${dishes.map(it => `${esc(it.quantity)} × ${esc(it.name)}`).join(', ')}</dd></div>` : ''}
      </dl>
    </div>
    <p>Give the booking number at the door. You’ll also find this under your account.</p>
    <div class="cart-drawer__chips">
      <button id="tb-calendar-btn" class="btn btn-outline btn-sm">${icon('calendar')} Add to calendar</button>
      <button id="tb-directions-btn" class="btn btn-outline btn-sm">${icon('map-pin')} Directions</button>
      <button id="tb-print-pass-btn" class="btn btn-outline btn-sm">${icon('printer')} Print</button>
    </div>
  `;
}

function renderFooterControls() {
  const back = currentStep === 1 ? '' : '<button type="button" class="btn btn-outline btn-lg" id="tb-prev-btn">Back</button>';
  if (currentStep === 4) {
    const total = preOrderTotal();
    return `${back}<button type="button" class="btn btn-primary btn-lg" id="tb-confirm-booking-btn">${total > 0 ? `Book with ₹${total} of food` : 'Book the table'}</button>`;
  }
  const next = { 1: 'See tables', 2: 'Continue', 3: 'Continue' }[currentStep];
  return `${back}<button type="button" class="btn btn-primary btn-lg" id="tb-next-btn" ${currentStep === 2 && !selectedTable ? 'disabled' : ''}>${next}</button>`;
}

function saveDetails() {
  const value = (id) => modalOverlay.querySelector(id).value.trim();
  Object.assign(bookingState, {
    customerName: value('#tb-name'),
    customerPhone: value('#tb-phone'),
    customerEmail: value('#tb-email'),
    specialRequests: value('#tb-notes'),
    requests: [...modalOverlay.querySelectorAll('.tb-addon-check:checked')].map(input => input.value)
  });
}

function attachEventListeners() {
  if (!modalOverlay) return;

  // Close button
  modalOverlay.querySelector('#tb-close-btn')?.addEventListener('click', closeTableBookingModal);
  modalOverlay.querySelector('#tb-done-btn')?.addEventListener('click', closeTableBookingModal);

  // Stepper navigation
  modalOverlay.querySelector('#tb-prev-btn')?.addEventListener('click', () => {
    if (currentStep === 3) saveDetails();
    currentStep = Math.max(1, currentStep - 1);
    renderModal();
  });

  modalOverlay.querySelector('#tb-next-btn')?.addEventListener('click', async () => {
    if (currentStep === 1) {
      await loadTables();
      currentStep = 2;
    } else if (currentStep === 2) {
      currentStep = 3;
    } else if (currentStep === 3) {
      saveDetails();
      if (!bookingState.customerName) {
        showToast('Add a name for the booking', 'warning');
        modalOverlay.querySelector('#tb-name').focus();
        return;
      }
      if (bookingState.customerPhone.length < 6) {
        showToast('Add a phone number the restaurant can call', 'warning');
        modalOverlay.querySelector('#tb-phone').focus();
        return;
      }
      currentStep = 4;
    }
    renderModal();
  });

  // Step 1 Events
  if (currentStep === 1) {
    modalOverlay.querySelectorAll('.tb-date-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        bookingState.date = btn.dataset.date;
        keepSlotInFuture();
        renderModal();
      });
    });

    const customDateInput = modalOverlay.querySelector('#tb-custom-date');
    if (customDateInput) {
      customDateInput.addEventListener('change', (e) => {
        if (!e.target.value) return;
        bookingState.date = e.target.value;
        keepSlotInFuture();
        renderModal();
      });
    }

    modalOverlay.querySelector('#tb-guest-minus')?.addEventListener('click', () => {
      if (bookingState.guests > 1) {
        bookingState.guests--;
        renderModal();
      }
    });

    modalOverlay.querySelector('#tb-guest-plus')?.addEventListener('click', () => {
      if (bookingState.guests < MAX_GUESTS) {
        bookingState.guests++;
        renderModal();
      }
    });

    modalOverlay.querySelectorAll('.tb-slot-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        bookingState.timeSlot = btn.dataset.slot;
        renderModal();
      });
    });
  }

  // Step 2 Events: Table Selection
  if (currentStep === 2) {
    modalOverlay.querySelectorAll('.tb-table-card').forEach(card => {
      card.addEventListener('click', () => {
        selectedTable = currentTables.find(t => t.id === card.dataset.tableId);
        renderModal();
      });
    });
    modalOverlay.querySelectorAll('.tb-zone-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        zoneFilter = chip.dataset.zone;
        renderModal();
      });
    });
  }

  // Step 3 Events: Occasion
  if (currentStep === 3) {
    modalOverlay.querySelectorAll('.tb-occasion-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        saveDetails();
        bookingState.occasion = btn.dataset.occasion;
        renderModal();
      });
    });
  }

  // Step 4 Events: Pre-order Menu Counter
  if (currentStep === 4) {
    modalOverlay.querySelectorAll('.tb-add-btn, .tb-ic-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const { id, action } = btn.dataset;
        const item = Object.values(currentRest.menu).flat().find(dish => String(dish.id) === id);
        const count = (preOrderCart[id]?.count || 0) + (action === 'plus' ? 1 : -1);
        if (count > 0) preOrderCart[id] = { item, count };
        else delete preOrderCart[id];
        renderModal();
      });
    });

    // Confirm Booking Submission
    modalOverlay.querySelector('#tb-confirm-booking-btn')?.addEventListener('click', async () => {
      const confirmBtn = modalOverlay.querySelector('#tb-confirm-booking-btn');
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Booking your table';

      // Build payload
      const preOrderedItems = Object.values(preOrderCart).map(entry => ({
        id: entry.item.id,
        name: entry.item.name,
        price: entry.item.price,
        quantity: entry.count,
        image: entry.item.image
      }));

      const user = getCurrentUser();
      const payload = {
        restaurantId: currentRest.id,
        restaurantName: currentRest.name,
        cityId: currentRest.cityId,
        cityName: currentRest.cityName || currentRest.city,
        restaurantAddress: currentRest.address || `${currentRest.area || 'Downtown'}, ${currentRest.city || 'Bangalore'}`,
        restaurantImage: currentRest.image || '',
        date: bookingState.date,
        timeSlot: bookingState.timeSlot,
        guests: bookingState.guests,
        tableIds: [selectedTable.id],
        tableNames: `${withoutEmoji(selectedTable.name)} (${selectedTable.zone})`,
        occasion: bookingState.occasion,
        specialRequests: [...bookingState.requests, bookingState.specialRequests].filter(Boolean).join('. '),
        customerName: bookingState.customerName,
        customerPhone: bookingState.customerPhone,
        customerEmail: bookingState.customerEmail,
        preOrderedItems,
        userId: user?.id || 'guest_' + Date.now()
      };

      try {
        const res = await bookTableReservation(payload);
        if (res.success && res.reservation) {
          sounds.playSuccess();
          lastReservation = res.reservation;
          currentStep = 5;
          renderModal();
        } else {
          showToast(res.message || 'The table wasn’t booked. Try again.', 'warning');
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Book the table';
        }
      } catch (err) {
        console.error('Error reserving table:', err);
        showToast('The table wasn’t booked. Check your connection and try again.', 'warning');
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Book the table';
      }
    });
  }

  // Step 5 Events: Pass Actions
  if (currentStep === 5 && lastReservation) {
    modalOverlay.querySelector('#tb-print-pass-btn')?.addEventListener('click', () => {
      window.print();
    });

    modalOverlay.querySelector('#tb-calendar-btn')?.addEventListener('click', () => {
      downloadICSFile(lastReservation);
      showToast('Calendar file downloaded', 'calendar');
    });

    modalOverlay.querySelector('#tb-directions-btn')?.addEventListener('click', () => {
      const q = encodeURIComponent(`${lastReservation.restaurantName}, ${lastReservation.restaurantAddress}`);
      window.open(`https://www.google.com/maps/search/?api=1&query=${q}`, '_blank');
    });
  }
}

// Generate .ics calendar download file
function downloadICSFile(res) {
  const start = slotTime(res.date, res.timeSlot);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const stamp = (d) => d.toISOString().replace(/[-:]|\.\d+/g, '');

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FoodDash Table Reservation//EN',
    'BEGIN:VEVENT',
    `SUMMARY:Table at ${res.restaurantName}`,
    `DESCRIPTION:Booking number ${res.id}\\n${res.tableNames}\\n${res.guests} guests`,
    `LOCATION:${res.restaurantAddress}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = window.URL.createObjectURL(blob);
  link.setAttribute('download', `Reservation-${res.id}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
