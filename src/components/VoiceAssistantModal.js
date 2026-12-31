import { showToast } from './Toast.js';
import { queryAiFoodConcierge } from '../api/client.js';
import { addToCart } from './CartState.js';
import { getActiveDeliveryLocation } from './LocationModal.js';
import { getFoodImage } from '../utils/foodImages.js';
import { esc } from '../utils/escapeHtml.js';
import { dialogHtml } from '../utils/dialog.js';
import { withoutEmoji } from '../utils/text.js';
import { icon } from '../utils/icons.js';

let voiceModalEl = null;
let speechRecognition = null;
let isSpeakingAudio = true;

const PROMPTS = [
  ['Spicy biryani under ₹350', 'Spicy Chicken Biryani under 350'],
  ['Veg pizza and pasta', 'Pure Veg Italian Pizza and Pasta'],
  ['A cheesy burger, fast', 'Fast delivery cheesy burger under 20 mins'],
  ['A healthy dinner bowl', 'Healthy protein salad and bowls for dinner'],
  ['Ice cream', 'Cold ice cream and chocolate desserts']
];
const IDLE_LABEL = 'Tap to speak';

const audioLabel = () => `${icon(isSpeakingAudio ? 'sound' : 'mute')} ${isSpeakingAudio ? 'Reads answers aloud' : 'Answers are silent'}`;

export function openVoiceAssistantModal(onNavigate) {
  const existing = document.getElementById('ai-voice-concierge-overlay');
  if (existing) existing.remove();

  voiceModalEl = document.createElement('div');
  voiceModalEl.className = 'login-overlay active';
  voiceModalEl.id = 'ai-voice-concierge-overlay';

  voiceModalEl.innerHTML = dialogHtml({
    title: 'Tell us what you want to eat',
    closeId: 'ai-voice-close',
    width: 620,
    body: `
      <form class="coupon-form" id="ai-text-search-form" style="margin: 0;">
        <input type="text" id="ai-text-input" class="login-modal__input" placeholder="Biryani under ₹350" aria-label="What do you want to eat?" autocomplete="off" style="text-transform: none;" />
        <button type="submit" class="btn btn-primary">Find dishes</button>
      </form>

      <div class="cart-drawer__chips" id="ai-preset-chips">
        ${PROMPTS.map(([label, prompt]) => `<button class="filter-chip ai-prompt-chip" data-prompt="${prompt}">${label}</button>`).join('')}
      </div>

      <div class="voice-row">
        <button class="mic-btn" id="btn-mic-pulse" aria-labelledby="mic-status-label">${icon('mic')}</button>
        <span id="mic-status-label" role="status">${IDLE_LABEL}</span>
        <button class="btn btn-ghost btn-sm" id="btn-toggle-voice-audio">${audioLabel()}</button>
      </div>

      <div id="ai-results-pane"></div>
    `
  });

  document.body.appendChild(voiceModalEl);

  // Close handlers
  voiceModalEl.querySelector('#ai-voice-close').addEventListener('click', () => {
    stopSpeechSynthesis();
    stopListening();
    voiceModalEl.remove();
  });
  voiceModalEl.addEventListener('click', (e) => {
    if (e.target === voiceModalEl) {
      stopSpeechSynthesis();
      stopListening();
      voiceModalEl.remove();
    }
  });

  // Audio Toggle
  const audioBtn = voiceModalEl.querySelector('#btn-toggle-voice-audio');
  audioBtn.addEventListener('click', () => {
    isSpeakingAudio = !isSpeakingAudio;
    audioBtn.innerHTML = audioLabel();
    if (!isSpeakingAudio) stopSpeechSynthesis();
  });

  // Text submit
  const textForm = voiceModalEl.querySelector('#ai-text-search-form');
  textForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = voiceModalEl.querySelector('#ai-text-input').value.trim();
    if (query) executeAiQuery(query);
  });

  // Prompt chips
  voiceModalEl.querySelectorAll('.ai-prompt-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      executeAiQuery(chip.dataset.prompt);
    });
  });

  // Microphone toggle
  const micBtn = voiceModalEl.querySelector('#btn-mic-pulse');
  micBtn.addEventListener('click', () => {
    toggleVoiceRecognition();
  });

  // Setup Web Speech API
  function initSpeech() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      speechRecognition = new SpeechRec();
      speechRecognition.continuous = false;
      speechRecognition.interimResults = false;
      speechRecognition.lang = 'en-IN';

      speechRecognition.onstart = () => {
        setListeningState(true);
      };

      speechRecognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        voiceModalEl.querySelector('#ai-text-input').value = transcript;
        setListeningState(false);
        executeAiQuery(transcript);
      };

      speechRecognition.onerror = (event) => {
        setListeningState(false);
        showToast('We didn’t catch that. Try again, or type it.', 'mic');
      };

      speechRecognition.onend = () => {
        setListeningState(false);
      };
    }
  }

  initSpeech();

  function setListeningState(isListening) {
    const mic = voiceModalEl.querySelector('#btn-mic-pulse');
    if (!mic) return;
    mic.classList.toggle('is-listening', isListening);
    voiceModalEl.querySelector('#mic-status-label').textContent = isListening ? 'Listening' : IDLE_LABEL;
  }

  function toggleVoiceRecognition() {
    if (!speechRecognition) {
      showToast('This browser can’t listen. Type what you want instead.', 'mic');
      return;
    }
    try {
      speechRecognition.start();
    } catch (e) {
      speechRecognition.stop();
    }
  }

  function stopListening() {
    if (speechRecognition) {
      try { speechRecognition.stop(); } catch (e) {}
    }
  }

  function speakText(text) {
    if (!isSpeakingAudio || !window.speechSynthesis) return;
    stopSpeechSynthesis();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeechSynthesis() {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  async function executeAiQuery(query) {
    const pane = voiceModalEl.querySelector('#ai-results-pane');
    if (!pane) return;

    stopSpeechSynthesis();
    pane.innerHTML = '<p>Looking through menus</p>';

    try {
      const activeLoc = getActiveDeliveryLocation() || {};
      const res = await queryAiFoodConcierge(query, {
        cityId: activeLoc.cityId || 'bangalore',
        cityName: activeLoc.cityName || 'Bangalore',
        area: activeLoc.area || ''
      });

      if (res && res.success) {
        speakText(withoutEmoji(res.aiMessage));
        renderAiResults(res);
      } else {
        pane.innerHTML = '<p>We couldn’t search the menus. Try again.</p>';
      }
    } catch (err) {
      pane.innerHTML = '<p>We couldn’t search the menus. Check your connection and try again.</p>';
    }
  }

  function renderAiResults(data) {
    const pane = voiceModalEl.querySelector('#ai-results-pane');
    if (!pane) return;

    pane.innerHTML = `
      <p>${esc(withoutEmoji(data.aiMessage))}</p>
      ${data.topDishes.map(({ dish, restaurant }, idx) => `
        <div class="row">
          <img src="${esc(dish.image && !dish.image.includes('/images/rest') ? dish.image : getFoodImage(dish.name, '', dish.isVeg))}" data-food="${esc(dish.name)}" alt="" />
          <div>
            <b>${esc(dish.name)}</b>
            <small>${esc(restaurant.name)}, ${esc(restaurant.deliveryTime)}</small>
          </div>
          <strong>₹${esc(dish.price)}</strong>
          <button class="btn btn-outline btn-sm btn-ai-add-cart" data-idx="${idx}" aria-label="Add ${esc(dish.name)}">Add</button>
        </div>
      `).join('')}
    `;

    pane.querySelectorAll('.btn-ai-add-cart').forEach(btn => {
      btn.addEventListener('click', () => {
        const { dish, restaurant } = data.topDishes[btn.dataset.idx];
        addToCart(dish, restaurant.id, restaurant.name);
        showToast(`${dish.name} added`);
        btn.textContent = 'Added';
      });
    });
  }
}
