// SPEC M5.5 1c (BACKLOG 143): the boss's banners a quarter of the way down the scene, a speech bubble moving down off the
// combo count.
// 格挡's skill info line about breaking out of it: tests/unit/guard.test.ts.
import { describe, it, expect, beforeEach } from 'vitest';
import { VH } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W } from '../../src/logic/state';
import { bannerBox, bannerMid, comboBox, dodgeDown, dodgeUp, gearRowX, msgMid, overlaps, type Box } from '../../src/logic/hudDodge';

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

// ---- 玛格 let go on the 刑台 (Q145 AI 代答): real distances, every screen, measured on what is drawn ----
import { STEP, VW } from '../../src/logic/consts';
import { game, save, newSave } from '../../src/logic/state';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { hitTarget, go } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo } from '../../src/logic/dojo';
import { runStats } from '../../src/logic/stats';
import { cam, resetCam, shownLeft } from '../../src/logic/camera';
import type { Hero, Mon } from '../../src/logic/types';

/** 维克多's room, the hero at `hx` with him right beside it (as the walking bot fights him), 玛格 bound by the post at 820. */
function setUp(hx: number, viewW: number): { b: Mon; m: Mon } {
  endDojo(); overrideRandom(() => 0.5); W.D = clone(DEFAULT_DATA); resetCam(); cam.viewW = viewW;
  const D = W.D.dungeons.findIndex((d) => d.boss === 'victor');
  Object.assign(save, newSave(), { started: true, cleared: D, lv: 30, branch: 'blood' });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: D, dojo: null, train: null });
  fixSeed(143); resetRun(); game.dungeon = D; skipToRoom(rooms().length - 1);
  const b = game.boss!; for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  const h = W.hero!, m = W.ents.find((e) => e.kind === 'prop' && e.prop?.scaffold)!;
  h.x = hx; h.y = b.y; h.face = 1; b.x = hx + 30; b.face = -1; b.brkCd = 0; go(b, 'idle'); b.cd = 99;
  for (let i = 0; i < 120; i++) { tick(STEP); h.x = hx; b.x = hx + 30; b.cd = 99; } // the camera settles on the hero
  return { b, m };
}

/** Interrupts 处刑斩 with a real heavy hit, then steps the game: each frame's time since the release, what is drawn, 玛格, the hero, his state. */
function release(hx: number, viewW: number, secs: number, each?: (h: Hero, t: number) => void) {
  const { b, m } = setUp(hx, viewW), h = W.hero!, post = m.x, lock0 = runStats().maxLock;
  go(b, 'wind'); b.mv = 'execute'; b.st = 0.5; b.brkCd = 0;
  hitTarget(h, b, W.D.moves.atk3.hits![0], h.x);
  expect(b.state).toBe('interrupted'); expect(m.state).toBe('lit');
  const frames: { t: number; l: number; mag: number; hero: number; wind: boolean }[] = [];
  const t0 = game.atime; // game time: the interrupt's hit-stop does not count
  for (let i = 0; i < secs / STEP; i++) {
    each?.(h, game.atime - t0); tick(STEP); h.vx = 0; const t = game.atime - t0;
    frames.push({ t, l: shownLeft(), mag: m.x, hero: h.x, wind: b.state === 'wind' });
  }
  return { frames, post, lock0, h };
}

describe('玛格 let go: the camera shows her first (SPEC M5.5 1c, Q145)', () => {
  const pad = (): number => W.D.view.camPad;
  for (const vw of [320, VW]) for (const hx of [137, 177, 368]) {
    it(`${vw === VW ? 'desktop' : 'portrait'} ${vw}, the hero at ${hx}: she and the post in view within 0.3 s for ≥ 0.35 s; the hero back by 0.9 s and inside 24 px when he next winds up`, () => {
      const { frames, post, lock0 } = release(hx, vw, 3);
      const inView = (f: typeof frames[0]): boolean => Math.min(f.mag, post) - pad() >= f.l - 0.5 && Math.max(f.mag, post) + pad() <= f.l + vw + 0.5;
      const first = frames.find(inView)!;
      expect(first, 'she comes into view').toBeTruthy();
      expect(first.t).toBeLessThanOrEqual(0.3 + 1e-9);
      let run = 0, best = 0; for (const f of frames) { run = inView(f) ? run + STEP : 0; best = Math.max(best, run); }
      expect(best).toBeGreaterThanOrEqual(0.35 - 1e-9);
      expect(frames.find((f) => Math.abs(f.t - 0.6) < STEP / 2 && inView(f)), 'still in view at 0.6 s as she walks').toBeTruthy();
      const out = frames.filter((f) => f.hero < f.l || f.hero > f.l + vw);
      for (const f of out) expect(f.t).toBeLessThanOrEqual(0.9 + 1e-9);
      const w = frames.find((f) => f.wind);
      expect(w, 'he winds up again').toBeTruthy();
      expect(w!.hero - w!.l).toBeGreaterThanOrEqual(24); expect(w!.l + vw - w!.hero).toBeGreaterThanOrEqual(24);
      expect(runStats().maxLock).toBe(lock0);
      process.stderr.write(`[143] view ${vw} hero ${hx}: she in view at ${first.t.toFixed(2)} s for ${best.toFixed(2)} s, hero off view ${(out.length * STEP).toFixed(2)} s, next wind-up at ${w!.t.toFixed(2)} s\n`);
    });
  }
  for (const vw of [320, VW]) it(`${vw === VW ? 'desktop' : 'portrait'}: the hero near the 刑台 (640) stays in view all along`, () => {
    const { frames } = release(640, vw, 1.5);
    for (const f of frames) { expect(f.hero).toBeGreaterThanOrEqual(f.l); expect(f.hero).toBeLessThanOrEqual(f.l + vw); }
  });
  it('the hero turning round while the camera goes over (the view he is followed by moves 48 px): still there by 0.3 s, and it stays (CI on BACKLOG 164: 20 px short)', () => {
    for (const vw of [320, VW]) for (const at of [0.05, 0.15, 0.22, 0.4]) {
      const { frames, post } = release(333, vw, 0.6, (h, t) => { h.face = t < at ? 1 : -1; });
      for (const f of frames.filter((q) => q.t >= 0.3 - 1e-9 && q.t < 0.6)) expect(Math.max(f.mag, post) + pad(), `view ${vw}, turned at ${at} s, ${f.t.toFixed(2)} s`).toBeLessThanOrEqual(f.l + vw + 1);
    }
  });

  it('the signature wind-up nudge keeps its 60 px (view125), and the data has the M5.5 numbers', () => {
    expect([W.D.view.camEdge, W.D.view.camFree, W.D.view.camFreeIn, W.D.view.camFreeOut]).toEqual([60, 0.65, 0.25, 0.25]);
  });
});

describe('BACKLOG 160: 残光\'s card, the pickup lines and the gear row', () => {
  it('a bubble over the card goes above it; with no room there (the banner, the top) it is left to dodgeDown; clear of it, stays', () => {
    const card: Box = { x: 200, y: 135, w: 120, h: 30 }, bubble: Box = { x: 210, y: 150, w: 38, h: 18 };
    const y = dodgeUp(bubble, card, [], 1)!;
    expect(y).toBe(135 - 18 - 2); expect(overlaps({ ...bubble, y }, card)).toBe(false);
    expect(dodgeUp(bubble, card, [{ x: 0, y: 100, w: 480, h: 20 }], 1)).toBeNull();
    expect(dodgeUp(bubble, card, [], 120)).toBeNull();
    expect(dodgeUp({ ...bubble, x: 20 }, card, [], 1)).toBeNull(); expect(dodgeUp(bubble, null, [], 1)).toBeNull();
    expect(overlaps({ ...bubble, y: dodgeDown(bubble, [card], VH) }, card)).toBe(false); // the way out below
  });
  it('the pickup lines start under the banner, so under the gear row and 残光\'s marks (39 to 60) with or without a boss', () => {
    for (const top of [0, 50]) { const b = bannerBox(480, top); expect(msgMid(top) - 5).toBeGreaterThanOrEqual(b.y + b.h); expect(msgMid(top) - 5).toBeGreaterThan(60); }
  });
  it('the gear row starts right of the weapon\'s name and of the room line, never left of 112, steady while the clock ticks', () => {
    expect(gearRowX(40, 60)).toBe(112);
    for (const w of [104, 110, 121.5, 140]) { expect(gearRowX(40, w)).toBeGreaterThanOrEqual(7 + w + 4); expect(gearRowX(w, 40)).toBe(gearRowX(40, w)); }
    expect(gearRowX(0, 121)).toBe(gearRowX(0, 122.5));
  });
});
