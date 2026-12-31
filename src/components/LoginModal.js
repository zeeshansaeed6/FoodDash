// ============================================================
// Login Modal Component (Real Google & Email & Phone Auth + UX Features)
// ============================================================
import { showToast } from './Toast.js';
import { icon } from '../utils/icons.js';
import { sendOtp, verifyOtp, fetchAuthConfig, loginWithGoogle, signInOrRegister, setAuthState, registerDeliveryRider, registerRestaurant } from '../api/client.js';

let isOpen = false;
let currentPhone = '';

const VEHICLES = [
  { name: 'Electric Scooter', label: 'Scooter', avatar: '🛵', icon: 'moped' },
  { name: 'Bike', label: 'Motorbike', avatar: '🏍️', icon: 'motorcycle' },
  { name: 'Bicycle', label: 'Bicycle', avatar: '🚲', icon: 'bicycle' },
  { name: 'Car', label: 'Car', avatar: '🚗', icon: 'car' }
];

const field = (id, label, attributes) => `
  <div class="login-modal__input-group">
    <label class="login-modal__label" for="${id}">${label}</label>
    <input class="login-modal__input" id="${id}" ${attributes} />
  </div>
`;

const accountFields = (prefix) =>
  field(`${prefix}-email`, 'Email', 'type="email" placeholder="you@example.com" autocomplete="email" required') +
  field(`${prefix}-password`, 'Password', 'type="password" placeholder="At least 6 characters" minlength="6" autocomplete="new-password" required');

const PARTNER = {
  title: 'Run your restaurant on FoodDash',
  subtitle: 'Sign in to manage your menu and orders, or add a new restaurant.',
  tab: '<button class="login-modal__tab" data-tab="register-partner">Add a restaurant</button>',
  form: `
    <form class="login-modal__form" id="register-partner-form" style="display: none;">
      ${field('reg-rest-name', 'Restaurant name', 'type="text" placeholder="Spice Route" required')}
      <div class="login-modal__input-group">
        <label class="login-modal__label" for="reg-rest-city">City</label>
        <div style="display: flex; gap: 8px;">
          <input type="text" class="login-modal__input" placeholder="Bangalore" id="reg-rest-city" required />
          <button type="button" id="detect-city-btn" class="btn btn-outline" aria-label="Find my city">${icon('crosshair')}</button>
        </div>
      </div>
      ${field('reg-rest-cuisines', 'Cuisines, separated by commas', 'type="text" placeholder="South Indian, Chinese" required')}
      ${accountFields('reg-rest')}
      <button type="submit" class="login-modal__submit" id="reg-rest-btn">Add restaurant</button>
    </form>
  `
};

const RIDER = {
  title: 'Deliver with FoodDash',
  subtitle: 'Sign in to pick up deliveries, or join as a new rider.',
  tab: '<button class="login-modal__tab" data-tab="register-rider">Join as a rider</button>',
  form: `
    <form class="login-modal__form" id="register-rider-form" style="display: none;">
      ${field('reg-rider-name', 'Full name', 'type="text" placeholder="Ramesh Kumar" autocomplete="name" required')}
      ${field('reg-rider-phone', 'Phone number', 'type="tel" placeholder="10 digits" maxlength="10" autocomplete="tel-national" required')}
      <div class="login-modal__input-group">
        <span class="login-modal__label">What do you ride?</span>
        <div class="tile-grid" id="rider-avatar-selector">
          ${VEHICLES.map((v, i) => `
            <button type="button" class="choice avatar-btn ${i === 0 ? 'active' : ''}" data-vehicle="${v.name}" data-avatar="${v.avatar}" aria-pressed="${i === 0}">${icon(v.icon)}${v.label}</button>
          `).join('')}
        </div>
        <input type="hidden" id="reg-rider-vehicle" value="${VEHICLES[0].name}" />
        <input type="hidden" id="reg-rider-avatar" value="${VEHICLES[0].avatar}" />
      </div>
      ${accountFields('reg-rider')}
      <button type="submit" class="login-modal__submit" id="reg-rider-btn">Join as a rider</button>
    </form>
  `
};

const CUSTOMER = {
  title: 'Come hungry',
  subtitle: 'Sign in to order. New here? The same form makes your account.',
  tab: '',
  form: ''
};

// Plates laid out beside the form on the signed-out page
const TABLE = `
  <div class="login-wall__food" aria-hidden="true">
    ${['north-indian', 'biryani', 'healthy', 'pizza', 'sushi'].map(plate => `<img class="table-${plate}" src="/images/plates/${plate}.webp" alt="" />`).join('')}
  </div>
`;

export function createLoginModal() {
  const hash = window.location.hash.slice(1).toLowerCase();
  const view = /^(partner|merchant)$/.test(hash) ? PARTNER : /^(rider|driver)$/.test(hash) ? RIDER : CUSTOMER;

  const overlay = document.createElement('div');
  overlay.className = 'login-overlay';
  overlay.id = 'login-overlay';

  overlay.innerHTML = `
    <div class="login-modal" id="login-modal">
      <button class="login-modal__close" id="login-close-btn" aria-label="Close">${icon('x')}</button>

      <div class="login-modal__header">
        <div class="wordmark" style="margin-bottom: var(--sp-8);">fooddash</div>
        <h1 class="login-modal__title" id="auth-title">${view.title}</h1>
        <p class="login-modal__subtitle" id="auth-subtitle">${view.subtitle}</p>
      </div>

      <div class="login-modal__tabs" id="auth-tabs">
        <button class="login-modal__tab active" data-tab="email">Email</button>
        <button class="login-modal__tab" data-tab="google" style="display: none;">Google</button>
        <button class="login-modal__tab" data-tab="phone" style="display: none;">Phone</button>
        ${view.tab}
      </div>

      <!-- Google renders its own button here once it is configured -->
      <div class="login-modal__form" id="google-form" style="display: none; align-items: flex-start;"></div>

      <form class="login-modal__form" id="email-form">
        ${field('login-email', 'Email', 'type="email" placeholder="you@example.com" autocomplete="email" required')}
        <div class="login-modal__input-group">
          <label class="login-modal__label" for="login-password">Password</label>
          <input type="password" class="login-modal__input" placeholder="At least 6 characters" id="login-password" autocomplete="current-password" required style="padding-right: 52px;" />
          <button type="button" class="icon-btn login-modal__reveal" id="toggle-password-btn" aria-label="Show password">${icon('eye')}</button>
        </div>
        ${field('email-name', 'Your name, if you’re new', 'type="text" autocomplete="name"')}
        <button type="submit" class="login-modal__submit" id="email-login-btn">Continue</button>
      </form>

      <div id="phone-container" style="display: none;">
        <form class="login-modal__form" id="phone-step-1">
          <div class="login-modal__input-group">
            <label class="login-modal__label" for="login-phone">Mobile number</label>
            <div class="login-modal__phone-wrap">
              <span class="login-modal__country-code">+91</span>
              <input type="tel" class="login-modal__input" placeholder="10 digits" maxlength="10" id="login-phone" autocomplete="tel-national" required />
            </div>
          </div>
          <button type="submit" class="login-modal__submit" id="send-otp-btn">Send code</button>
        </form>

        <form class="login-modal__form" id="phone-step-2" style="display: none;">
          <p>We sent a code to <b id="otp-phone-display"></b>. <span id="otp-banner-text"></span></p>
          ${field('login-otp-val', 'Code', 'type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" required')}
          <button type="submit" class="login-modal__submit" id="verify-otp-btn">Sign in</button>
          <button type="button" class="btn btn-ghost" id="change-phone-btn">Use a different number</button>
        </form>
      </div>

      ${view.form}
    </div>
    ${TABLE}
  `;

  document.body.appendChild(overlay);

  // Helper function for form shake animation
  const triggerShake = (form) => {
    form.classList.remove('form-shake');
    void form.offsetWidth; // trigger reflow
    form.classList.add('form-shake');
  };

  // 1. Password Visibility Toggle
  const togglePwdBtn = overlay.querySelector('#toggle-password-btn');
  if (togglePwdBtn) {
    togglePwdBtn.addEventListener('click', () => {
      const pwdInput = overlay.querySelector('#login-password');
      const isShown = pwdInput.type === 'password';
      pwdInput.type = isShown ? 'text' : 'password';
      togglePwdBtn.innerHTML = icon(isShown ? 'eye-off' : 'eye');
      togglePwdBtn.setAttribute('aria-label', isShown ? 'Hide password' : 'Show password');
    });
  }

  // 2. Detect City Logic
  const detectCityBtn = overlay.querySelector('#detect-city-btn');
  if (detectCityBtn) {
    detectCityBtn.addEventListener('click', async () => {
      detectCityBtn.disabled = true;
      try {
        const res = await fetch('https://ipapi.co/json/');
        const data = await res.json();
        if (data.city) {
          overlay.querySelector('#reg-rest-city').value = data.city;
        } else {
          throw new Error('City not found');
        }
      } catch (e) {
        showToast('Couldn’t find your city. Type it in instead.', 'warning');
      }
      detectCityBtn.disabled = false;
    });
  }

  // 3. Custom Rider Avatar Selector
  const avatarBtns = overlay.querySelectorAll('.avatar-btn');
  avatarBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      avatarBtns.forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', b === btn);
      });
      overlay.querySelector('#reg-rider-vehicle').value = btn.dataset.vehicle;
      overlay.querySelector('#reg-rider-avatar').value = btn.dataset.avatar;
    });
  });

  // Tab switching
  overlay.querySelectorAll('.login-modal__tab').forEach(tab => {
    tab.addEventListener('click', () => {
      overlay.querySelectorAll('.login-modal__tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      const forms = ['google-form', 'email-form', 'phone-container', 'register-partner-form', 'register-rider-form'];
      forms.forEach(fId => {
        const f = overlay.querySelector(`#${fId}`);
        if (f) f.style.display = 'none';
      });

      if (tab.dataset.tab === 'google') {
        overlay.querySelector('#google-form').style.display = '';
      } else if (tab.dataset.tab === 'email') {
        overlay.querySelector('#email-form').style.display = '';
      } else if (tab.dataset.tab === 'phone') {
        overlay.querySelector('#phone-container').style.display = '';
      } else if (tab.dataset.tab === 'register-partner') {
        overlay.querySelector('#register-partner-form').style.display = '';
      } else if (tab.dataset.tab === 'register-rider') {
        overlay.querySelector('#register-rider-form').style.display = '';
      }
    });
  });

  setUpOptionalSignIn(overlay);

  // Email login / registration
  overlay.querySelector('#email-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = overlay.querySelector('#email-name')?.value.trim();
    const email = overlay.querySelector('#login-email').value.trim();
    const password = overlay.querySelector('#login-password').value;

    if (!email || password.length < 6) {
      triggerShake(overlay.querySelector('#email-form'));
      return;
    }

    const btn = overlay.querySelector('#email-login-btn');
    btn.disabled = true;
    btn.textContent = 'Signing you in';

    const res = await signInOrRegister({ name, email, password });

    btn.disabled = false;
    btn.textContent = 'Continue';

    if (res.success) {
      setAuthState(res.user, res.token);
      showToast(`Welcome, ${res.user.name}`, 'hand');
      closeLoginModal();
    } else {
      showToast(res.message || 'That didn’t work. Try again.', 'warning');
      triggerShake(overlay.querySelector('#email-form'));
    }
  });

  // Phone Step 1: Send OTP
  overlay.querySelector('#phone-step-1').addEventListener('submit', async (e) => {
    e.preventDefault();
    const phoneInput = overlay.querySelector('#login-phone');
    const phone = phoneInput.value.trim();
    if (phone.length < 10) {
      triggerShake(overlay.querySelector('#phone-step-1'));
      showToast('Enter all 10 digits of your number', 'warning');
      return;
    }

    const btn = overlay.querySelector('#send-otp-btn');
    btn.disabled = true;
    btn.textContent = 'Sending';

    const res = await sendOtp(phone);
    btn.disabled = false;
    btn.textContent = 'Send code';

    if (res.success) {
      currentPhone = res.phone;
      overlay.querySelector('#otp-phone-display').textContent = `+91-${currentPhone}`;
      overlay.querySelector('#otp-banner-text').textContent = res.devOtp ? `Demo mode, so your code is ${res.devOtp}.` : '';
      overlay.querySelector('#phone-step-1').style.display = 'none';
      overlay.querySelector('#phone-step-2').style.display = '';
      overlay.querySelector('#login-otp-val').value = res.devOtp || '';
      overlay.querySelector('#login-otp-val').focus();
    } else {
      showToast(res.message || 'The code could not be sent. Try again.', 'warning');
      triggerShake(overlay.querySelector('#phone-step-1'));
    }
  });

  // Phone Step 2: Verify OTP
  overlay.querySelector('#phone-step-2').addEventListener('submit', async (e) => {
    e.preventDefault();
    const otp = overlay.querySelector('#login-otp-val').value.trim();
    if (!otp) {
      triggerShake(overlay.querySelector('#phone-step-2'));
      showToast('Enter the code we sent you', 'warning');
      return;
    }

    const btn = overlay.querySelector('#verify-otp-btn');
    btn.disabled = true;
    btn.textContent = 'Checking';

    const res = await verifyOtp(currentPhone, otp);
    btn.disabled = false;
    btn.textContent = 'Sign in';

    if (res.success) {
      showToast(`Welcome back, ${res.user.name}`, 'hand');
      closeLoginModal();
    } else {
      showToast(res.message || 'That code isn’t right', 'warning');
      triggerShake(overlay.querySelector('#phone-step-2'));
    }
  });

  overlay.querySelector('#change-phone-btn').addEventListener('click', () => {
    overlay.querySelector('#phone-step-1').style.display = '';
    overlay.querySelector('#phone-step-2').style.display = 'none';
  });

  // 4. Partner Registration Handler (With Auto-Login)
  const partnerForm = overlay.querySelector('#register-partner-form');
  if (partnerForm) {
    partnerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = overlay.querySelector('#reg-rest-name').value.trim();
      const cityName = overlay.querySelector('#reg-rest-city').value.trim();
      const cuisinesInput = overlay.querySelector('#reg-rest-cuisines').value.trim();
      
      if (!name || !cityName || !cuisinesInput) {
        triggerShake(partnerForm);
        return;
      }
      const cuisines = cuisinesInput.split(',').map(s => s.trim());
      
      const btn = overlay.querySelector('#reg-rest-btn');
      btn.disabled = true;
      btn.textContent = 'Adding';

      const res = await registerWithAccount(
        {
          name,
          email: overlay.querySelector('#reg-rest-email').value.trim(),
          password: overlay.querySelector('#reg-rest-password').value
        },
        (token) => registerRestaurant({ name, cityName, cuisines }, token)
      );

      if (res.success) {
        showToast('Restaurant added', 'storefront');
        closeLoginModal();
      } else {
        btn.disabled = false;
        btn.textContent = 'Add restaurant';
        showToast(res.message || 'That didn’t work. Check the form and try again.', 'warning');
        triggerShake(partnerForm);
      }
    });
  }

  // 5. Rider Registration Handler (With Auto-Login)
  const riderForm = overlay.querySelector('#register-rider-form');
  if (riderForm) {
    riderForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = overlay.querySelector('#reg-rider-name').value.trim();
      const phone = overlay.querySelector('#reg-rider-phone').value.trim();
      const vehicleType = overlay.querySelector('#reg-rider-vehicle').value;
      const avatar = overlay.querySelector('#reg-rider-avatar').value;
      
      if (!name || phone.length < 10) {
        triggerShake(riderForm);
        return;
      }

      const btn = overlay.querySelector('#reg-rider-btn');
      btn.disabled = true;
      btn.textContent = 'Joining';

      const email = overlay.querySelector('#reg-rider-email').value.trim();
      const res = await registerWithAccount(
        { name, email, password: overlay.querySelector('#reg-rider-password').value },
        (token) => registerDeliveryRider({ name, phone, email, vehicleType, avatar }, token)
      );

      if (res.success) {
        showToast('You’re in. Welcome!', 'moped');
        closeLoginModal();
      } else {
        btn.disabled = false;
        btn.textContent = 'Join as a rider';
        showToast(res.message || 'That didn’t work. Check the form and try again.', 'warning');
        triggerShake(riderForm);
      }
    });
  }

  // Close
  overlay.querySelector('#login-close-btn').addEventListener('click', closeLoginModal);
  overlay.addEventListener('click', (e) => {
    // The signed-out page has nothing behind it to go back to
    if (e.target === overlay && !overlay.classList.contains('is-wall')) closeLoginModal();
  });
}

// Creates the account (or signs in to it), then registers the restaurant or rider as its owner
async function registerWithAccount(account, register) {
  const auth = await signInOrRegister(account);
  if (!auth.success) return auth;

  const res = await register(auth.token);
  if (res.success) setAuthState(auth.user, auth.token);
  return res;
}

// Shows the Google and phone tabs only when the server supports them
async function setUpOptionalSignIn(overlay) {
  const { googleClientId, phoneOtp } = await fetchAuthConfig();
  if (phoneOtp) overlay.querySelector('[data-tab="phone"]').style.display = '';
  if (!googleClientId) return;

  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.onload = () => {
    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async ({ credential }) => {
        const res = await loginWithGoogle(credential);
        if (res.success) {
          showToast(`Welcome, ${res.user.name}`, 'hand');
          closeLoginModal();
        } else {
          showToast(res.message || 'Google sign-in didn’t work. Try again.', 'warning');
        }
      }
    });
    window.google.accounts.id.renderButton(overlay.querySelector('#google-form'), { theme: 'outline', size: 'large' });
    overlay.querySelector('[data-tab="google"]').style.display = '';
  };
  document.head.appendChild(script);
}

export function openLoginModal() {
  isOpen = true;
  const overlay = document.getElementById('login-overlay');
  if (overlay) {
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    overlay.querySelector('#login-email')?.focus();
  }
}

export function closeLoginModal() {
  isOpen = false;
  const overlay = document.getElementById('login-overlay');
  if (overlay) {
    overlay.classList.remove('active');
    document.body.style.overflow = '';
  }
}
