// ============================================================
// Collapse: a row folds away and the list closes the gap
// ============================================================
import { EASE, wantsLessMotion } from './motion.js';

const DURATION = 300;

// Resolves once the row has folded. Remove it from the list after that.
export async function collapseRow(row) {
  row.inert = true; // one press is enough
  if (wantsLessMotion()) return;
  const { height, paddingTop, paddingBottom, marginTop, marginBottom } = getComputedStyle(row);
  row.style.overflow = 'hidden';
  row.style.minHeight = '0';
  await row.animate([
    { height, paddingTop, paddingBottom, marginTop, marginBottom, opacity: 1 },
    { opacity: 0, offset: 0.6 },
    { height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0, opacity: 0 }
  ], { duration: DURATION, easing: EASE, fill: 'forwards' }).finished;
}
