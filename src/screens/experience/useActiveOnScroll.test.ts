import { describe, expect, it } from 'vitest';
import { activeIndex } from './useActiveOnScroll';

describe('activeIndex', () => {
  it('пока ни один кусок не дошёл до линии, подсвечено первое место', () => {
    expect(activeIndex([400, 900, 1600], 300)).toBe(0);
  });

  it('подсвечено последнее место, чей верх выше линии', () => {
    expect(activeIndex([-1200, -300, 250, 1400], 300)).toBe(2);
  });

  it('куски без элемента не мешают', () => {
    expect(activeIndex([-500, Infinity], 300)).toBe(0);
    expect(activeIndex([], 300)).toBe(0);
  });
});
