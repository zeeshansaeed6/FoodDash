import { esc } from './escapeHtml.js';

// A person's first initial, shown in a round badge
export const avatarFor = ({ name } = {}) => (name || '?').trim().charAt(0).toUpperCase();

const MOST_FACES = 6;

// Overlapping faces that fan out when you point at them
export function avatarStack(names) {
  const faces = names.slice(0, MOST_FACES).map(name => ({ text: avatarFor({ name }), name }));
  const rest = names.slice(MOST_FACES);
  if (rest.length) faces.push({ text: `+${rest.length}`, name: rest.join(', ') });
  return `
    <div class="faces" role="img" aria-label="${esc(names.join(', '))}" style="--count: ${faces.length};">
      ${faces.map(({ text, name }, i) => `<span class="avatar faces__face" style="--i: ${i};">${esc(text)}<small>${esc(name)}</small></span>`).join('')}
    </div>
  `;
}
