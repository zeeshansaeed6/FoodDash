// ============================================================
// Help chat
// ============================================================
import { sounds } from '../utils/audio.js';
import { apiRequest } from '../api/client.js';
import { esc } from '../utils/escapeHtml.js';
import { withoutEmoji } from '../utils/text.js';
import { icon } from '../utils/icons.js';

let botWidgetEl = null;
let isOpen = false;

export function initSupportBot() {
  botWidgetEl = document.createElement('div');
  botWidgetEl.id = 'support-bot-container';
  document.body.appendChild(botWidgetEl);
  renderBotWidget();
}

function renderBotWidget() {
  botWidgetEl.innerHTML = `
    <button class="chat-trigger" id="support-bot-trigger" aria-label="Help" aria-expanded="false">${icon('chat')}</button>

    <section class="chat" id="support-chat-window" role="dialog" aria-label="Help" hidden>
      <header class="dialog__header">
        <h2 class="dialog__label" style="margin: 0;">Help</h2>
        <button class="icon-btn" id="close-chat-btn" aria-label="Close help">${icon('x')}</button>
      </header>

      <div class="chat__messages" id="chat-messages" aria-live="polite">
        <p class="chat__msg">What do you need help with?</p>
        <div class="cart-drawer__chips" id="bot-quick-chips">
          <button class="cart-chip" data-msg="Where is my order?">Where’s my order?</button>
          <button class="cart-chip" data-msg="Today's best discount coupons?">Any coupons?</button>
          <button class="cart-chip" data-msg="Refund and cancellation policy">Can I cancel?</button>
        </div>
      </div>

      <form class="chat__form" id="chat-input-form">
        <input type="text" id="chat-text-input" placeholder="Write a message" aria-label="Write a message" class="login-modal__input" autocomplete="off" />
        <button type="submit" class="btn btn-primary" aria-label="Send">${icon('arrow-up-right')}</button>
      </form>
    </section>
  `;

  const trigger = botWidgetEl.querySelector('#support-bot-trigger');
  const chatWindow = botWidgetEl.querySelector('#support-chat-window');
  const closeBtn = botWidgetEl.querySelector('#close-chat-btn');
  const messagesEl = botWidgetEl.querySelector('#chat-messages');
  const form = botWidgetEl.querySelector('#chat-input-form');
  const input = botWidgetEl.querySelector('#chat-text-input');

  const setOpen = (open) => {
    isOpen = open;
    chatWindow.hidden = !open;
    trigger.setAttribute('aria-expanded', open);
  };

  trigger.addEventListener('click', () => {
    setOpen(!isOpen);
    if (isOpen) {
      sounds.playPop();
      input.focus();
    }
  });

  closeBtn.addEventListener('click', () => {
    setOpen(false);
    trigger.focus();
  });

  botWidgetEl.querySelectorAll('#bot-quick-chips button').forEach(btn => {
    btn.addEventListener('click', () => {
      const text = btn.dataset.msg;
      sendUserMessage(text);
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (text) {
      sendUserMessage(text);
      input.value = '';
    }
  });

  function addMessage(html, className = '') {
    const message = document.createElement('p');
    message.className = `chat__msg ${className}`;
    message.innerHTML = html;
    messagesEl.appendChild(message);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return message;
  }

  async function sendUserMessage(text) {
    addMessage(esc(text), 'chat__msg--mine');
    const answer = addMessage('One moment');

    const res = await apiRequest('/orders/support/chat', {
      method: 'POST',
      body: JSON.stringify({ message: text })
    }).catch(() => ({}));

    answer.innerHTML = res.reply
      ? esc(withoutEmoji(res.reply)).replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
      : 'That didn’t go through. Check your connection and send it again.';
    messagesEl.scrollTop = messagesEl.scrollHeight;
    if (res.reply) sounds.playChime();
  }
}
