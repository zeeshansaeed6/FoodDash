// ============================================================
// Theme & Template Customization Studio Modal
// ============================================================
import { 
  THEMES, 
  TEMPLATES, 
  getTheme, 
  getTemplateStyle, 
  setTheme, 
  setTemplateStyle, 
  onThemeChange 
} from '../utils/theme.js';
import { icon } from '../utils/icons.js';

let modalOverlayEl = null;

export function initThemeModal() {
  if (modalOverlayEl) return;
  modalOverlayEl = document.createElement('div');
  modalOverlayEl.className = 'login-overlay';
  modalOverlayEl.id = 'theme-modal-overlay';
  document.body.appendChild(modalOverlayEl);

  onThemeChange(() => {
    if (modalOverlayEl.classList.contains('active')) {
      markCurrent();
    }
  });
}

// Updates the ticks in place, so the dialog isn't rebuilt while the colours change
function markCurrent() {
  const mark = (selector, isCurrent) => modalOverlayEl.querySelectorAll(selector).forEach(card => {
    card.classList.toggle('active', isCurrent(card));
    card.setAttribute('aria-pressed', isCurrent(card));
  });
  mark('.theme-palette-card', card => card.dataset.themeId === getTheme());
  mark('.template-style-card', card => card.dataset.tplId === getTemplateStyle());
}

export function openThemeModal() {
  if (!modalOverlayEl) initThemeModal();
  modalOverlayEl.classList.add('active');
  document.body.style.overflow = 'hidden';
  renderThemeView();
}

export function closeThemeModal() {
  if (modalOverlayEl) {
    modalOverlayEl.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function renderThemeView() {
  if (!modalOverlayEl) return;

  const currentTheme = getTheme();
  const currentTemplate = getTemplateStyle();

  modalOverlayEl.innerHTML = `
    <div class="login-modal theme-studio-modal" role="dialog" aria-label="Appearance">
      <button id="theme-close-btn" class="login-modal__close" aria-label="Close">${icon('x')}</button>
      <h2 class="login-modal__title">Appearance</h2>

      <h3 class="theme-picker__label">Colour</h3>
      <div class="theme-picker">
        ${THEMES.map(theme => `
          <button class="theme-palette-card ${theme.id === currentTheme ? 'active' : ''}" data-theme-id="${theme.id}" aria-pressed="${theme.id === currentTheme}">
            <span class="theme-swatch" style="background: ${theme.ground};"><i style="background: ${theme.ink};"></i></span>
            <span><b>${theme.name}</b><small>${theme.desc}</small></span>
            ${icon('check')}
          </button>
        `).join('')}
      </div>

      <h3 class="theme-picker__label">Corners</h3>
      <div class="diet-switch">
        ${TEMPLATES.map(tpl => `
          <button class="template-style-card diet-btn ${tpl.id === currentTemplate ? 'active' : ''}" data-tpl-id="${tpl.id}" aria-pressed="${tpl.id === currentTemplate}">${tpl.name}</button>
        `).join('')}
      </div>

      <button class="login-modal__submit" id="theme-done-btn" style="width: 100%; margin-top: var(--sp-8);">Done</button>
    </div>
  `;

  // Attach Listeners
  modalOverlayEl.querySelector('#theme-close-btn').addEventListener('click', closeThemeModal);
  modalOverlayEl.querySelector('#theme-done-btn').addEventListener('click', closeThemeModal);

  // Palette Click
  modalOverlayEl.querySelectorAll('.theme-palette-card').forEach(card => {
    card.addEventListener('click', () => {
      setTheme(card.dataset.themeId, card.querySelector('.theme-swatch'));
    });
  });

  // Template Click
  modalOverlayEl.querySelectorAll('.template-style-card').forEach(card => {
    card.addEventListener('click', () => {
      setTemplateStyle(card.dataset.tplId);
    });
  });
}
