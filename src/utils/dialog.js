// ============================================================
// Shared frame for dialogs: title, close button, scrolling body, footer
// ============================================================
import { icon } from './icons.js';

export function dialogHtml({ title, subtitle = '', closeId, body, footer = '', width = 640, className = '' }) {
  return `
    <div class="login-modal dialog ${className}" role="dialog" aria-labelledby="${closeId}-title" style="max-width: ${width}px;">
      <header class="dialog__header">
        <div>
          <h2 class="login-modal__title" id="${closeId}-title">${title}</h2>
          ${subtitle ? `<p class="login-modal__subtitle">${subtitle}</p>` : ''}
        </div>
        <button class="icon-btn" id="${closeId}" aria-label="Close">${icon('x')}</button>
      </header>
      <div class="dialog__body">${body}</div>
      ${footer ? `<footer class="dialog__footer">${footer}</footer>` : ''}
    </div>
  `;
}

// Escape presses the close button of the dialog on top
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const closeButtons = document.querySelectorAll(':is(.login-overlay, .modal-overlay) button[aria-label^="Close"], #payment-gateway-overlay #pay-close-btn, #cart-close-btn, #close-chat-btn');
  [...closeButtons].filter(btn => btn.checkVisibility({ visibilityProperty: true })).pop()?.click();
});
