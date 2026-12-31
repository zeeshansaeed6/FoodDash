// ============================================================
// Sign up as a rider
// ============================================================
import { showToast } from './Toast.js';
import { registerDeliveryRider } from '../api/client.js';
import { dialogHtml } from '../utils/dialog.js';
import { icon } from '../utils/icons.js';

let registerModalEl = null;
let onRegisteredCb = null;

const CITIES = ['Bangalore', 'Hyderabad', 'Mumbai', 'Delhi NCR', 'Pune', 'Chennai', 'Kolkata', 'Ahmedabad', 'Jaipur', 'Goa', 'Dubai'];
const VEHICLES = [
  ['Electric Scooter', 'lightning', 'Electric scooter'],
  ['Motorcycle / Bike', 'motorcycle', 'Motorbike'],
  ['Bicycle', 'bicycle', 'Bicycle'],
  ['EV Van / Car', 'car', 'Car or van']
];

const field = (id, label, attributes = '') => `
  <div class="login-modal__input-group">
    <label class="login-modal__label" for="${id}">${label}</label>
    <input id="${id}" class="login-modal__input" ${attributes} />
  </div>
`;

export function openRiderRegisterModal(onSuccess) {
  onRegisteredCb = onSuccess;

  const existing = document.getElementById('rider-register-modal-overlay');
  if (existing) existing.remove();

  registerModalEl = document.createElement('div');
  registerModalEl.className = 'login-overlay active';
  registerModalEl.id = 'rider-register-modal-overlay';

  registerModalEl.innerHTML = dialogHtml({
    title: 'Ride for FoodDash',
    subtitle: 'You start with a ₹500 joining bonus and earn ₹60 for each delivery.',
    closeId: 'rider-reg-close',
    width: 600,
    body: `
      <form id="rider-registration-form" class="form-grid">
        ${field('reg-name', 'Full name', 'type="text" autocomplete="name" required')}
        ${field('reg-phone', 'Phone number', 'type="tel" autocomplete="tel" required')}
        ${field('reg-email', 'Email (optional)', 'type="email" autocomplete="email"')}
        <div class="login-modal__input-group">
          <label class="login-modal__label" for="reg-city">City</label>
          <select id="reg-city" class="login-modal__input">${CITIES.map(city => `<option>${city}</option>`).join('')}</select>
        </div>
        <fieldset class="form-grid__full">
          <legend class="login-modal__label">What will you ride?</legend>
          <div class="options">
            ${VEHICLES.map(([value, iconName, label], i) => `
              <label class="option"><input type="radio" name="vehicleType" value="${value}" ${i === 0 ? 'checked' : ''} /><span><b>${label}</b></span>${icon(iconName)}</label>
            `).join('')}
          </div>
        </fieldset>
        ${field('reg-plate', 'Number plate', 'type="text" required')}
        ${field('reg-license', 'Driving licence or ID number', 'type="text" required')}
        <div class="form-grid__full">${field('reg-zone', 'Area you want to work in (optional)', 'type="text" placeholder="Koramangala"')}</div>
      </form>
    `,
    footer: '<button type="submit" form="rider-registration-form" class="btn btn-primary btn-lg" id="btn-submit-rider-reg">Sign up</button>'
  });

  document.body.appendChild(registerModalEl);

  // Close handlers
  registerModalEl.querySelector('#rider-reg-close').addEventListener('click', () => registerModalEl.remove());
  registerModalEl.addEventListener('click', (e) => {
    if (e.target === registerModalEl) registerModalEl.remove();
  });

  // Form submit
  const form = registerModalEl.querySelector('#rider-registration-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = registerModalEl.querySelector('#reg-name').value;
    const phone = registerModalEl.querySelector('#reg-phone').value;
    const email = registerModalEl.querySelector('#reg-email').value;
    const city = registerModalEl.querySelector('#reg-city').value;
    const zone = registerModalEl.querySelector('#reg-zone').value || city;
    const selectedVehicle = registerModalEl.querySelector('input[name="vehicleType"]:checked')?.value || 'Electric Scooter';
    const vehicleNumber = registerModalEl.querySelector('#reg-plate').value;
    const licenseNumber = registerModalEl.querySelector('#reg-license').value;

    const btn = registerModalEl.querySelector('#btn-submit-rider-reg');
    btn.disabled = true;
    btn.textContent = 'Signing up';

    try {
      const res = await registerDeliveryRider({
        name,
        phone,
        email,
        city,
        zone,
        vehicleType: selectedVehicle,
        vehicleNumber,
        licenseNumber
      });

      if (res && res.success) {
        showToast(`You’re signed up, ${res.driver.name}`, 'moped', 5000);
        registerModalEl.remove();
        if (onRegisteredCb) onRegisteredCb(res.driver);
      } else {
        showToast(res?.message || 'You weren’t signed up. Try again.', 'warning');
        btn.disabled = false;
        btn.textContent = 'Sign up';
      }
    } catch (err) {
      showToast('You weren’t signed up. Check your connection and try again.', 'warning');
      btn.disabled = false;
      btn.textContent = 'Sign up';
    }
  });
}
