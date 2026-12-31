// ============================================================
// FoodDash Theme & Template Style Engine
// ============================================================
import { sounds } from './audio.js';

const THEME_KEY = 'fooddash_theme';
const TEMPLATE_KEY = 'fooddash_template_style';

export const THEMES = [
  { id: 'haldi', name: 'Haldi', desc: 'Turmeric and brinjal', ground: '#ffc526', ink: '#34123f' },
  { id: 'raat', name: 'Raat', desc: 'Dark, for late orders', ground: '#1f0b27', ink: '#ffc526' },
  { id: 'kela', name: 'Kela', desc: 'Banana leaf green', ground: '#1c6b41', ink: '#ffc526' },
  { id: 'mirchi', name: 'Mirchi', desc: 'Red chilli', ground: '#c3232c', ink: '#ffc526' },
  { id: 'neel', name: 'Neel', desc: 'Indigo blue', ground: '#1d3a8f', ink: '#ffc526' }
];

export const TEMPLATES = [
  { id: 'round', name: 'Round' },
  { id: 'sharp', name: 'Square' }
];

// Styles saved by an older version may no longer exist
const savedOr = (key, options) => {
  const saved = localStorage.getItem(key);
  return options.some(o => o.id === saved) ? saved : options[0].id;
};

let currentTheme = savedOr(THEME_KEY, THEMES);
let currentTemplate = savedOr(TEMPLATE_KEY, TEMPLATES);
let listeners = [];

export function getTheme() {
  return currentTheme;
}

export function getTemplateStyle() {
  return currentTemplate;
}

export function setTheme(themeId) {
  currentTheme = themeId;
  localStorage.setItem(THEME_KEY, themeId);
  applyThemeToDOM();
  sounds.playPop();
  listeners.forEach(fn => fn({ theme: currentTheme, template: currentTemplate }));
}

export function setTemplateStyle(templateId) {
  currentTemplate = templateId;
  localStorage.setItem(TEMPLATE_KEY, templateId);
  applyThemeToDOM();
  sounds.playPop();
  listeners.forEach(fn => fn({ theme: currentTheme, template: currentTemplate }));
}

export function onThemeChange(fn) {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter(l => l !== fn);
  };
}

export function applyThemeToDOM() {
  document.documentElement.setAttribute('data-theme', currentTheme);
  document.documentElement.setAttribute('data-template', currentTemplate);
}

// Initial apply
applyThemeToDOM();
