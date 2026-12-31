// ============================================================
// Toasts: one short line about what just happened
// ============================================================
import { esc } from '../utils/escapeHtml.js';
import { withoutEmoji } from '../utils/text.js';
import { icon } from '../utils/icons.js';

export function showToast(message, iconName = 'check', duration = 3000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    ${icon(iconName)}
    <span class="toast__message">${esc(withoutEmoji(message))}</span>
    <button class="toast__close" aria-label="Dismiss">${icon('x')}</button>
  `;

  toast.querySelector('.toast__close').addEventListener('click', () => removeToast(toast));
  container.appendChild(toast);
  setTimeout(() => removeToast(toast), duration);
}

function removeToast(toast) {
  toast.classList.add('removing');
  setTimeout(() => toast.remove(), 300);
}
