// SPEC M5 1d (BACKLOG 125): the camera's nudge toward a boss's signature wind-up and toward 玛格 let go, the joystick
// stepping aside, and 赛琳娜's d9.hint. None of them locks the hero (maxLock unchanged).
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP, VW } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget } from '../../src/logic/combat';
import { cardAlpha } from '../../src/logic/absorb';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo } from '../../src/logic/dojo';
import { runStats } from '../../src/logic/stats';
import { aimShift, baseLeft, cam, halfOut, lookAtFree, resetCam } from '../../src/logic/camera';
import { circleHits, dangerRects, padAlpha } from '../../src/logic/padFade';
import { hintOnBreak, hintOnStart } from '../../src/logic/bossHint';
import { freeCaptive } from '../../src/logic/props';
import type { Mon } from '../../src/logic/types';

beforeEach(() => { endDojo(); overrideRandom(null); W.D = clone(DEFAULT_DATA); resetCam(); cam.viewW = VW; });

/** The boss room of the dungeon whose boss is `boss`, `cleared` dungeons cleared before it (its index: a first clear). */
function bossRoom(boss: string, cleared?: number): Mon {
  const D = W.D.dungeons.findIndex((d) => d.boss === boss);
  Object.assign(save, newSave(), { started: true, finished: true, cleared: cleared ?? D, lv: 38, branch: 'blood' });
  save.flags.awakened = true;
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: D, dojo: null, train: null });
  fixSeed(125); resetRun(); game.dungeon = D; skipToRoom(rooms().length - 1);
  const b = game.boss!; for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  return b;
}

describe('the camera target (SPEC M5 1d)', () => {
  it('more than half off the view', () => {
    expect(halfOut(300, 340, 0, 320)).toBe(false); // 20 of 40 inside
    expect(halfOut(305, 345, 0, 320)).toBe(true);
    expect(halfOut(-30, 10, 0, 320)).toBe(true);
    expect(halfOut(100, 140, 0, 320)).toBe(false);
  });
  it('moves just enough for the whole boss to show while the hero stays 60 px from the edges', () => {
    // hero at 160 in a 320 view [0, 320]; boss 310..350 → move 30
    const d = aimShift(160, 310, 350, 0, 320, 60);
    expect(d).toBe(30);
    expect(160 - (0 + d)).toBeGreaterThanOrEqual(60);
    expect(350).toBeLessThanOrEqual(0 + d + 320);
    // to the left too
    expect(aimShift(160, -50, -10, 0, 320, 60)).toBe(-50);
    // already inside: no move
    expect(aimShift(160, 100, 140, 0, 320, 60)).toBe(0);
  });
  it('when both do not fit, the hero wins: the hero ends exactly 60 px from the edge', () => {
    const d = aimShift(160, 500, 540, 0, 320, 60);
    expect(d).toBe(100); // 160 − 60
    expect(160 - d).toBe(60);
    expect(aimShift(160, -400, -360, 0, 320, 60)).toBe(-(320 - 60 - 160));
  });
  it('a portrait view: 处刑斩 winding up with 维克多 half off the right edge brings him wholly in, the hero 60 px or more inside', () => {
    const b = bossRoom('victor', 10); cam.viewW = 320;
    const h = W.hero!; h.x = 300; h.face = 1; b.x = 300 + 160 + 4; b.face = -1;
    const vl0 = baseLeft();
    expect(halfOut(b.x - b.w / 2, b.x + b.w / 2, vl0, 320)).toBe(true);
    const lock0 = runStats().maxLock;
    go(b, 'wind'); b.mv = 'execute'; b.st = 0;
    for (let i = 0; i < 0.5 / STEP; i++) { tick(STEP); b.state = 'wind'; b.st = 0.1; b.x = 464; h.x = 300; h.vx = 0; }
    const vl = baseLeft() + cam.shift, pad = W.D.view.camPad;
    expect(b.x - b.w / 2 - pad).toBeGreaterThanOrEqual(vl - 0.5);
    expect(b.x + b.w / 2 + pad).toBeLessThanOrEqual(vl + 320 + 0.5);
    expect(h.x - vl).toBeGreaterThanOrEqual(60);
    expect(vl + 320 - h.x).toBeGreaterThanOrEqual(60);
    expect(runStats().maxLock).toBe(lock0);
    // after the wind-up it goes back within camOut s
    go(b, 'recover');
    for (let i = 0; i < (W.D.view.camOut + 0.05) / STEP; i++) { tick(STEP); h.x = 300; b.x = 464; b.state = 'idle'; b.cd = 99; }
    expect(cam.shift).toBe(0);
  });
  it('a move that is not the signature one, or a boss already half in view, does not move the camera', () => {
    const b = bossRoom('victor', 10); cam.viewW = 320;
    const h = W.hero!; h.x = 300; b.x = 464;
    go(b, 'wind'); b.mv = Object.keys(W.D.bosses.victor.attacks).find((k) => !W.D.bosses.victor.attacks[k].sig)!;
    for (let i = 0; i < 20; i++) { tick(STEP); b.state = 'wind'; b.st = 0.1; h.x = 300; b.x = 464; }
    expect(cam.shift).toBe(0);
  });
  it('玛格 let go on the 刑台: the camera looks over until camFree s, then comes back over camFreeOut s', () => {
    // M5.5 (Q145): 玛格 wins over the hero's 60 px (tests/unit/view143.test.ts has the real distances)
    const b = bossRoom('victor', 10); cam.viewW = 320; b.x = 200; b.state = 'idle';
    const h = W.hero!; h.x = 160;
    lookAtFree(560);
    for (let i = 0; i < 0.5 / STEP; i++) { tick(STEP); h.x = 160; b.x = 200; b.state = 'idle'; }
    expect(cam.shift).toBeGreaterThan(0);
    const vl = baseLeft() + cam.shift, pad = W.D.view.camPad;
    expect(560 + pad).toBeLessThanOrEqual(vl + 320 + 0.5); expect(560 - pad).toBeGreaterThanOrEqual(vl - 0.5);
    for (let i = 0; i < (W.D.view.camFree + W.D.view.camFreeOut) / STEP; i++) { tick(STEP); h.x = 160; b.x = 200; b.state = 'idle'; }
    expect(cam.shift).toBe(0);
  });
  it('freeing 玛格 on the 刑台 starts the look and drops the chain', () => {
    bossRoom('victor', 7);
    const m = W.ents.find((e) => e.kind === 'prop' && e.prop?.scaffold)!;
    expect(m).toBeTruthy();
    const n0 = W.parts.length;
    expect(freeCaptive(m)).toBe(true);
    expect(cam.free).toBeCloseTo(W.D.view.camFree);
    expect(W.parts.length).toBeGreaterThan(n0);
  });
});

describe('the joystick steps aside (SPEC M5 1d)', () => {
  it('circle and box overlap', () => {
    expect(circleHits({ x: 0, y: 0, r: 10 }, { x0: 5, y0: -5, x1: 20, y1: 5 })).toBe(true);
    expect(circleHits({ x: 0, y: 0, r: 10 }, { x0: 8, y0: 8, x1: 20, y1: 20 })).toBe(false);
  });
  it('drops to padFade at once while over something, back to 1 over padBack s', () => {
    const V = W.D.view;
    expect(padAlpha(1, true, 0.016)).toBe(V.padFade);
    expect(padAlpha(V.padFade, false, V.padBack / 2)).toBeCloseTo((1 + V.padFade) / 2);
    expect(padAlpha(V.padFade, false, V.padBack)).toBe(1);
    expect(padAlpha(1, false, 0.016)).toBe(1);
  });
  it('the boss body is something to step aside for', () => {
    const b = bossRoom('victor', 10);
    expect(dangerRects().some((r) => circleHits({ x: b.x, y: b.y - b.h / 2, r: 10 }, r))).toBe(true);
  });
});

describe('赛琳娜 d9.hint (SPEC M5 1d)', () => {
  const said = (): number => game.talk.filter((t) => t.key === 'd9.hint').length;
  it('a first clear, the 6th move, not interrupted: said once, over the hero; maxLock unchanged', () => {
    const b = bossRoom('selene'); game.talk = []; const lock0 = runStats().maxLock;
    for (let i = 0; i < 5; i++) hintOnStart(b);
    expect(said()).toBe(0);
    hintOnStart(b);
    expect(said()).toBe(1);
    expect(game.talk.find((t) => t.key === 'd9.hint')!.ent).toBe(W.hero);
    for (let i = 0; i < 10; i++) hintOnStart(b);
    expect(said()).toBe(1);
    expect(runStats().maxLock).toBe(lock0);
    // only once: the next first-clear fight does not say it again
    const b2 = bossRoom('selene'); game.talk = []; save.flags.seen.push('d9.hint');
    for (let i = 0; i < 6; i++) hintOnStart(b2);
    expect(said()).toBe(0);
  });
  it('interrupted before the 6th move: not said', () => {
    const b = bossRoom('selene'); game.talk = [];
    for (let i = 0; i < 3; i++) hintOnStart(b);
    hintOnBreak(b);
    for (let i = 0; i < 10; i++) hintOnStart(b);
    expect(said()).toBe(0);
  });
  it('a replay (the star shade): not said', () => {
    const D = W.D.dungeons.findIndex((d) => d.boss === 'selene');
    const b = bossRoom('selene', D + 1); game.talk = [];
    expect(b.shade).toBe(true);
    for (let i = 0; i < 10; i++) hintOnStart(b);
    expect(said()).toBe(0);
  });
  it('wired to the fight: her own moves (her AI, the hero in front of her) count, the 6th says it', () => {
    const b = bossRoom('selene'); game.talk = [];
    for (let i = 0; i < 120 / STEP && (b.winds ?? 0) < 6; i++) tick(STEP);
    expect(b.winds).toBe(6);
    expect(save.flags.seen).toContain('d9.hint'); // queued over the hero at her 6th move (it may have shown and gone by now)
  });
  it('wired to the fight: a real heavy hit on her wind-up stops it', () => {
    const b = bossRoom('selene'); game.talk = [];
    for (let i = 0; i < 60 / STEP && b.state !== 'wind'; i++) tick(STEP);
    expect(b.state).toBe('wind');
    b.brkCd = 0;
    hitTarget(W.hero!, b, { dmg: 1, heavy: true, knock: 0, lift: 0, stun: 0.1 } as never, W.hero!.x);
    expect(b.state).toBe('interrupted');
    expect(b.broke).toBe(true);
    for (let i = 0; i < 120 / STEP && (b.winds ?? 0) < 8; i++) tick(STEP);
    expect(b.winds).toBeGreaterThanOrEqual(6);
    expect(save.flags.seen).not.toContain('d9.hint');
  });
  it('other bosses have no hint', () => {
    const b = bossRoom('victor'); game.talk = [];
    for (let i = 0; i < 10; i++) hintOnStart(b);
    expect(game.talk.some((t) => t.key === 'd9.hint')).toBe(false);
  });
});

describe('the skill card fades in on real time (SPEC M5 1d)', () => {
  it('fully shown after cardIn s of real time, in slow motion too, while its game time is still short of it', () => {
    bossRoom('victor', 10); const lock0 = runStats().maxLock;
    game.slowmo = true; game.card = { key: 'spin' as NonNullable<typeof game.card>['key'], t: 0 };
    for (let i = 0; i < Math.round(W.D.view.cardIn / STEP); i++) tick(STEP);
    const c = game.card!;
    expect(c.t).toBeLessThan(W.D.view.cardIn);
    expect(cardAlpha(c)).toBeCloseTo(1, 5);
    expect(cardAlpha({ t: 0, rt: W.D.view.cardIn / 2 })).toBeCloseTo(0.5);
    expect(cardAlpha({ t: W.D.absorb.card - 0.3, rt: 9 })).toBeCloseTo(0.5);
    game.slowmo = false;
    expect(runStats().maxLock).toBe(lock0);
  });
});
