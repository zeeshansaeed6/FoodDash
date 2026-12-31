// ============================================================
// Icons — one single-colour set for the whole app
// icon('map-pin') returns SVG markup that takes the colour and size of the text around it
// ============================================================
import { ICON_PATHS } from './iconPaths.js';

export function icon(name, className = '') {
  const paths = ICON_PATHS[name];
  if (!paths) return '';
  return `<svg class="icon ${className}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${paths}</svg>`;
}
