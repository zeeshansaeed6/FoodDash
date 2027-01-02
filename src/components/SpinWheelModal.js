// ============================================================
// Daily spin: one prize a day
// ============================================================
import { setDashCoins, setPrizes, getDashCoins } from './CartState.js';
import { showToast } from './Toast.js';
import { sounds } from '../utils/audio.js';
import { getCurrentUser, claimDailySpin } from '../api/client.js';
import { openLoginModal } from './LoginModal.js';
import { SPIN_REWARDS, SPIN_COOLDOWN_MS } from '../../shared/spinRewards.js';
import { dialogHtml } from '../utils/dialog.js';
import { icon } from '../utils/icons.js';

let modalOverlayEl = null;
let isSpinning = false;
let countdownInterval = null;

const SLICE_COLOURS = [
  { fill: '#ffc526', text: '#34123f' },
  { fill: '#34123f', text: '#ffffff' },
  { fill: '#1c6b41', text: '#ffffff' },
  { fill: '#c3232c', text: '#ffffff' }
];
const CONFETTI_COLOURS = SLICE_COLOURS.map(c => c.fill);

export function initSpinWheelModal() {
  if (modalOverlayEl) return;
  modalOverlayEl = document.createElement('div');
  modalOverlayEl.className = 'modal-overlay';
  modalOverlayEl.id = 'spin-wheel-modal-overlay';
  modalOverlayEl.style.display = 'none';
  document.body.appendChild(modalOverlayEl);
}

export function openSpinWheelModal() {
  const user = getCurrentUser();
  if (!user) {
    openLoginModal();
    showToast('Sign in to spin', 'lock');
    return;
  }

  if (!modalOverlayEl) initSpinWheelModal();
  modalOverlayEl.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  sounds.playPop();
  renderSpinWheel();
}

export function closeSpinWheelModal() {
  if (countdownInterval) clearInterval(countdownInterval);
  if (modalOverlayEl) {
    modalOverlayEl.style.display = 'none';
    document.body.style.overflow = '';
  }
}

function renderSpinWheel() {
  if (!modalOverlayEl) return;

  const user = getCurrentUser();
  const storageKey = `fooddash_last_spin_${user ? user.id : 'guest'}`;
  const lastSpinTime = parseInt(localStorage.getItem(storageKey) || '0', 10);
  const timeSince = Date.now() - lastSpinTime;
  const isOnCooldown = timeSince < SPIN_COOLDOWN_MS;

  const currentCoins = getDashCoins();

  modalOverlayEl.innerHTML = dialogHtml({
    title: 'Daily spin',
    subtitle: `One free spin every 24 hours. You have <b id="modal-coin-balance">${currentCoins}</b> DashCoins.`,
    closeId: 'spin-close-btn',
    width: 460,
    className: 'spin-modal',
    body: `
      <canvas id="spin-confetti-canvas"></canvas>
      <div class="wheel">
        <canvas id="lucky-wheel-canvas" width="600" height="600" role="img" aria-label="Prize wheel"></canvas>
        <span class="wheel__pointer"></span>
      </div>
      <div id="spin-result-box" role="status">${isOnCooldown ? '<p id="spin-countdown-display"></p>' : ''}</div>
    `,
    footer: `<button class="btn btn-primary btn-lg" id="spin-wheel-btn" ${isOnCooldown ? 'disabled' : ''}>${isOnCooldown ? 'Come back tomorrow' : 'Spin the wheel'}</button>`
  });

  // Draw initial wheel
  const canvas = modalOverlayEl.querySelector('#lucky-wheel-canvas');
  const ctx = canvas.getContext('2d');
  let currentAngle = 0;

  drawWheel(ctx, currentAngle);

  // Close
  modalOverlayEl.querySelector('#spin-close-btn').addEventListener('click', closeSpinWheelModal);

  // Start live ticking timer if on cooldown
  if (isOnCooldown) {
    if (countdownInterval) clearInterval(countdownInterval);
    const updateCountdown = () => {
      const remaining = SPIN_COOLDOWN_MS - (Date.now() - lastSpinTime);
      const timerEl = modalOverlayEl.querySelector('#spin-countdown-display');
      if (remaining <= 0) {
        clearInterval(countdownInterval);
        renderSpinWheel();
      } else if (timerEl) {
        const hours = Math.floor(remaining / (1000 * 60 * 60));
        const mins = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((remaining % (1000 * 60)) / 1000);
        timerEl.textContent = `Next free spin in ${hours}h ${mins}m ${secs}s`;
      }
    };
    updateCountdown();
    countdownInterval = setInterval(updateCountdown, 1000);
  }

  // Spin Button
  const spinBtn = modalOverlayEl.querySelector('#spin-wheel-btn');
  const resultBox = modalOverlayEl.querySelector('#spin-result-box');

  if (!isOnCooldown) {
    spinBtn.addEventListener('click', async () => {
      if (isSpinning) return;
      isSpinning = true;
      spinBtn.disabled = true;
      spinBtn.textContent = 'Spinning';

      const spin = await claimDailySpin();
      if (!spin.success) {
        isSpinning = false;
        // The server knows about spins made on other devices
        if (spin.nextSpinAt) localStorage.setItem(storageKey, spin.nextSpinAt - SPIN_COOLDOWN_MS);
        showToast(spin.message, 'warning');
        renderSpinWheel();
        return;
      }
      localStorage.setItem(storageKey, Date.now().toString());
      setPrizes(spin.prizes);

      const winIndex = spin.rewardIndex;
      const winningReward = SPIN_REWARDS[winIndex];

      const numSlices = SPIN_REWARDS.length;
      const sliceAngle = (2 * Math.PI) / numSlices;
      const extraSpins = 5 + Math.floor(Math.random() * 3);
      const targetSliceCenter = (numSlices - winIndex - 0.5) * sliceAngle - (Math.PI / 2);
      const totalRotation = extraSpins * 2 * Math.PI + targetSliceCenter;

      const duration = 4000;
      const startTimestamp = performance.now();
      const startAngle = currentAngle;
      let lastTickAngle = 0;

      function animateSpin(now) {
        const elapsed = now - startTimestamp;
        const progress = Math.min(elapsed / duration, 1);
        const easeOut = 1 - Math.pow(1 - progress, 3);
        currentAngle = startAngle + totalRotation * easeOut;

        if (Math.floor(currentAngle / (sliceAngle / 2)) !== lastTickAngle) {
          sounds.playSpinTick();
          lastTickAngle = Math.floor(currentAngle / (sliceAngle / 2));
        }

        drawWheel(ctx, currentAngle);

        if (progress < 1) {
          requestAnimationFrame(animateSpin);
        } else {
          isSpinning = false;
          spinBtn.textContent = 'Come back tomorrow';

          sounds.playWinCoin();
          triggerConfetti();

          if (winningReward.type === 'coins') {
            setDashCoins(spin.dashCoins);
            const balEl = modalOverlayEl.querySelector('#modal-coin-balance');
            if (balEl) balEl.textContent = getDashCoins();
          }

          resultBox.innerHTML = `
            <p><b>You won ${winningReward.label}</b></p>
            <p>${winningReward.desc.replace('!', '')}</p>
          `;
        }
      }

      requestAnimationFrame(animateSpin);
    });
  }
}

function drawWheel(ctx, rotation) {
  const width = 600;
  const height = 600;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 290;
  const numSlices = SPIN_REWARDS.length;
  const sliceAngle = (2 * Math.PI) / numSlices;

  ctx.clearRect(0, 0, width, height);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  for (let i = 0; i < numSlices; i++) {
    const start = i * sliceAngle;
    const end = start + sliceAngle;
    const reward = SPIN_REWARDS[i];

    // Sector arc
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, start, end);
    ctx.closePath();

    const { fill, text } = SLICE_COLOURS[i % SLICE_COLOURS.length];
    ctx.fillStyle = fill;
    ctx.fill();

    // Text Label
    ctx.save();
    ctx.rotate(start + sliceAngle / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = text;
    ctx.font = "700 27px 'Anek Latin Variable', sans-serif";
    ctx.fillText(reward.label.replace('OFF', 'off').replace('MEGA', 'off').replace('1-Mo', '1 month'), radius - 26, 9);
    ctx.restore();
  }

  ctx.restore();
}

function triggerConfetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = modalOverlayEl?.querySelector('#spin-confetti-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  canvas.height = canvas.offsetHeight;

  const particles = Array.from({ length: 60 }, () => ({
    x: canvas.width / 2,
    y: canvas.height / 2,
    vx: (Math.random() - 0.5) * 12,
    vy: (Math.random() - 0.7) * 14,
    size: 4 + Math.random() * 6,
    color: CONFETTI_COLOURS[Math.floor(Math.random() * CONFETTI_COLOURS.length)],
    alpha: 1,
    rotation: Math.random() * Math.PI * 2
  }));

  function renderParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;

    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.4; // gravity
      p.alpha -= 0.015;

      if (p.alpha > 0) {
        alive = true;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }
    });

    if (alive) {
      requestAnimationFrame(renderParticles);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  requestAnimationFrame(renderParticles);
}
