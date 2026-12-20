// SPEC M5.5 1c (BACKLOG 143): the boss's banners a quarter of the way down the scene, a speech bubble moving down off the
// combo count.
// 格挡's skill info line about breaking out of it: tests/unit/guard.test.ts.
import { describe, it, expect, beforeEach } from 'vitest';
import { VH } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W } from '../../src/logic/state';
import { bannerBox, bannerMid, comboBox, dodgeDown, overlaps, type Box } from '../../src/logic/hudDodge';

beforeEach(() => { W.D = clone(DEFAULT_DATA); });

describe('banners a quarter of the way down (view.json bannerY)', () => {
  it('desktop, landscape and portrait (under the 50 px HUD strip) all put it at 0.25 of the scene', () => {
    expect(W.D.view.bannerY).toBe(0.25);
    expect(bannerMid(0)).toBeCloseTo(VH * 0.25);
    expect(bannerMid(50)).toBeCloseTo(50 + VH * 0.25);
    // above where a boss stands (the floor starts at 186) and the "打断！" over its body (≥ 66 px tall bosses: heads at 120 or lower)
    expect(bannerMid(0) + 11).toBeLessThan(120 - 8);
  });
});

describe('a speech bubble moves down off the combo count', () => {
  it('the combo box covers the number at its largest pop and the word under it, at the right edge', () => {
    for (const [w, top] of [[480, 0], [320, 50]] as const) {
      const b = comboBox(w, top, 152);
      expect(b.x + b.w).toBeGreaterThanOrEqual(w - 26); expect(b.x + b.w).toBeLessThanOrEqual(w);
      expect(b.x).toBeLessThan(w - 28 - 3 * 16 * 1.4 * 0.5); // three digits at the largest size
      expect(b.y).toBeLessThanOrEqual(top + 96 - 16 * 1.4 / 2); expect(b.y + b.h).toBeGreaterThanOrEqual(top + 110 + 3);
    }
    expect(comboBox(480, 0, 9).w).toBeLessThan(comboBox(480, 0, 152).w);
  });
  it('a bubble over it moves to just below it; one clear of it, or with no combo shown, stays', () => {
    const c = comboBox(320, 50, 24), bottom = 50 + VH - 1;
    const over: Box = { x: 230, y: 130, w: 80, h: 20 };
    expect(overlaps(over, c)).toBe(true);
    const y = dodgeDown(over, [c], bottom);
    expect(y).toBeCloseTo(c.y + c.h + 2);
    expect(overlaps({ ...over, y }, c)).toBe(false);
    const clear: Box = { x: 20, y: 130, w: 80, h: 20 };
    expect(dodgeDown(clear, [c], bottom)).toBe(130);
    expect(dodgeDown(over, [null], bottom)).toBe(130);
    // a banner up too: below both, whichever it meets first
    const band = bannerBox(320, 50), hi: Box = { x: 200, y: band.y + 2, w: 100, h: 24 };
    const y2 = dodgeDown(hi, [c, band], bottom);
    expect(overlaps({ ...hi, y: y2 }, band)).toBe(false); expect(overlaps({ ...hi, y: y2 }, c)).toBe(false);
    expect(band.y + band.h / 2).toBeCloseTo(bannerMid(50));
    // never past the bottom of the scene
    expect(dodgeDown({ ...over, h: 200 }, [c], bottom)).toBe(bottom - 200);
  });
});
