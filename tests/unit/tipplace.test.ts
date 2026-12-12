// BACKLOG 80: the skill info box sits at fixed places — top right of the game view in the fight, beside the panel on a
// panel, top centre on touch — whichever skill it is about and wherever the hero stands. Always inside the window.
import { describe, it, expect } from 'vitest';
import { tipPlace, TIP_GAP } from '../../src/ui/tipPlace';

const win = { w: 1280, h: 720 }, view = { x: 0, y: 0, w: 1280, h: 0 };

describe('tipPlace', () => {
  it('fight: the same top right corner for every key (the input has no key or hero to follow)', () => {
    const a = tipPlace({ kind: 'fight', view }, 300, 200, win), b = tipPlace({ kind: 'fight', view }, 300, 140, win);
    expect(a).toEqual({ x: 1280 - 300 - TIP_GAP, y: TIP_GAP, w: 300, h: 200 });
    expect([b.x, b.y]).toEqual([a.x, a.y]); // a shorter box, same anchor
  });
  it('fight: inside an offset view; at 1280×720 a box at its widest (300) stays right of the boss bar', () => {
    const v = { x: 0, y: 20, w: 1280, h: 0 }, b = tipPlace({ kind: 'fight', view: v }, 300, 200, win);
    expect(b.x + b.w).toBe(v.x + v.w - TIP_GAP); expect(b.y).toBe(v.y + TIP_GAP);
    // the boss bar ends at x = 352 of the 480 wide view
    expect(b.x).toBeGreaterThanOrEqual(v.x + 352 * (v.w / 480) - 1);
  });
  it('panel: right of the panel, top lined up; left of it when the right has no room', () => {
    const p = { x: 300, y: 100, w: 500, h: 400 };
    expect(tipPlace({ kind: 'panel', panel: p }, 300, 200, win)).toEqual({ x: 806, y: 100, w: 300, h: 200 });
    const q = { x: 700, y: 60, w: 500, h: 400 };
    expect(tipPlace({ kind: 'panel', panel: q }, 300, 200, win)).toEqual({ x: 394, y: 60, w: 300, h: 200 });
    // no room either side: the roomier side, kept in the window
    expect(tipPlace({ kind: 'panel', panel: { x: 150, y: 60, w: 900, h: 400 } }, 300, 200, win).x).toBe(1280 - 300 - TIP_GAP);
    expect(tipPlace({ kind: 'panel', panel: { x: 250, y: 60, w: 900, h: 400 } }, 300, 200, win).x).toBe(TIP_GAP);
  });
  it('touch: top centre of the view', () => {
    const v = { x: 0, y: 0, w: 844, h: 0 }, b = tipPlace({ kind: 'touch', view: v }, 280, 150, { w: 844, h: 390 });
    expect(b.x + b.w / 2).toBe(422); expect(b.y).toBe(TIP_GAP);
  });
  it('a small window keeps the box inside', () => {
    const small = { w: 400, h: 300 };
    for (const at of [{ kind: 'fight' as const, view: { x: 0, y: 0, w: 400, h: 0 } }, { kind: 'panel' as const, panel: { x: 20, y: 250, w: 360, h: 40 } }, { kind: 'touch' as const, view: { x: 0, y: 0, w: 400, h: 0 } }]) {
      const b = tipPlace(at, 300, 260, small);
      expect(b.x).toBeGreaterThanOrEqual(TIP_GAP); expect(b.x + b.w).toBeLessThanOrEqual(small.w - TIP_GAP);
      expect(b.y).toBeGreaterThanOrEqual(TIP_GAP); expect(b.y + b.h).toBeLessThanOrEqual(small.h - TIP_GAP);
    }
  });
});
