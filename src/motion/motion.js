// Shared by every effect in this folder
export const EASE = 'cubic-bezier(0.2, 0, 0, 1)';
export const wantsLessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
