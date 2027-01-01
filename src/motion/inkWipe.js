// ============================================================
// Ink wipe: the new look soaks outwards from the button you pressed
// ============================================================
import { wantsLessMotion } from './motion.js';

const DURATION = 950;
const POINTS = 220;
// How far the ink has soaked at each moment (0 to 1), and how ragged its edge is
const STAGES = [
  { offset: 0, reach: 0, ragged: 0.3 },
  { offset: 0.14, reach: 0.07, ragged: 0.5 },
  { offset: 0.4, reach: 0.3, ragged: 0.34 },
  { offset: 0.7, reach: 0.68, ragged: 0.22 },
  { offset: 1, reach: 1, ragged: 0.12 }
];

// A wobbly outline, different every time. Values run from -1 to 1 and join up at the ends.
function raggedOutline() {
  const waves = [2, 3, 5, 9, 16, 27].map(count => ({ count, phase: Math.random() * Math.PI * 2, size: count ** -0.35 }));
  const total = waves.reduce((sum, wave) => sum + wave.size, 0);
  return Array.from({ length: POINTS }, (_, i) => {
    const angle = i / POINTS * Math.PI * 2;
    return waves.reduce((sum, { count, phase, size }) => sum + Math.sin(angle * count + phase) * size, 0) / total;
  });
}

function blot({ x, y }, outline, radius, ragged) {
  const points = outline.map((bump, i) => {
    const angle = i / POINTS * Math.PI * 2;
    const r = radius * (1 + bump * ragged);
    return `${(x + Math.cos(angle) * r).toFixed(1)}px ${(y + Math.sin(angle) * r).toFixed(1)}px`;
  });
  return `polygon(${points.join(', ')})`;
}

// Runs `change` and reveals the result from the middle of `source`
export async function inkWipe(source, change) {
  if (!source || !document.startViewTransition || wantsLessMotion()) {
    change();
    return;
  }

  const box = source.getBoundingClientRect();
  const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const root = document.documentElement;
  root.classList.add('is-inking'); // stops colours fading underneath the ink

  const transition = document.startViewTransition(change);
  transition.finished.finally(() => root.classList.remove('is-inking'));
  try {
    await transition.ready;
  } catch {
    return; // the browser skipped the effect; the new look is already on
  }

  const corner = Math.hypot(Math.max(centre.x, innerWidth - centre.x), Math.max(centre.y, innerHeight - centre.y));
  const fullReach = corner / (1 - STAGES.at(-1).ragged) * 1.02;
  const outline = raggedOutline();
  root.animate(
    STAGES.map(({ offset, reach, ragged }) => ({ offset, clipPath: blot(centre, outline, fullReach * reach, ragged) })),
    { duration: DURATION, pseudoElement: '::view-transition-new(root)', fill: 'both' }
  );
}
