// A circle that closes, then a tick that draws itself
export const drawnCheck = () => `
  <svg class="drawn-check" viewBox="0 0 96 96" fill="none" aria-hidden="true">
    <circle cx="48" cy="48" r="42" pathLength="1" transform="rotate(-90 48 48)" />
    <path d="M29 50 L43 63.5 L68 35.5" pathLength="1" />
  </svg>
`;
