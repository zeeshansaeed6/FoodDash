// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';

globalThis.matchMedia = () => ({ matches: true }); // less motion, so the text settles at once
const { rolling, wheel } = await import('../src/motion/rollingNumber.js');

describe('odometer', () => {
  it('rolls forwards past 9 when a number goes up, and back when it goes down', () => {
    expect(wheel(8, 1, true)).toEqual([8, 9, 0, 1]);
    expect(wheel(1, 8, false)).toEqual([1, 0, 9, 8]);
    expect(wheel(4, 4, true)).toEqual([4]);
  });

  it('shows the plain value, with names escaped', () => {
    document.body.innerHTML = rolling('owes-<b>', '₹240');
    expect(document.body.textContent).toBe('₹240');
    expect(document.querySelector('b')).toBeNull();
  });
});
