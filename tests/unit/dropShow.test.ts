// BACKLOG 130 (SPEC M5 5., docs/ART.md 特效“史诗掉落”“神器掉落”、结算的掉落): a 史诗 landing raises a gold pillar, plays a
// 星鸣 and slows the game to 0.2× (M5.5) for 0.3 s of real time (the hero still moves; stats().maxLock does not move); several
// 史诗 dropped at once slow it once; a 神器 gets a thin pink pillar and a bell, no slow-down; the pillars stay until the
// piece is picked up; the result marks 史诗 and 神器 rows.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks, type SfxName } from '../../src/logic/state';
import { keys } from '../../src/logic/input';
import { enterRoom, resetRun, tick } from '../../src/logic/flow';
import { dropItem, pickup } from '../../src/logic/loot';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { epicEdges, landed, lootMark, pillarsNow, resetDropShow, slowmoNow } from '../../src/logic/dropShow';

const E = DEFAULT_DATA.equipment;
const EPIC = E.findIndex((q) => q.name === '流星雨'), EPIC2 = E.findIndex((q) => q.name === '雷鸣');
const SET = E.findIndex((q) => q.tier === 3 && !q.branch), RARE = E.findIndex((q) => q.tier === 2);
let sounds: SfxName[] = [];
const prevSfx = hooks.sfx;

beforeEach(() => {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared: 10, started: true, lv: 40 });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dojo: null, train: null });
  for (const k in keys) keys[k] = false;
  fixSeed(130); resetRun(); enterRoom(0); W.ents = []; W.items = []; Object.assign(game, { wave: 99, cleared: false, doorOpen: false, slow: 0 });
  resetDropShow(true);
  sounds = []; hooks.sfx = (n) => { sounds.push(n); };
  W.hero!.x = 100; W.hero!.y = (ROOM.top + ROOM.bot) / 2;
});
afterEach(() => { hooks.sfx = prevSfx; fixSeed(null); for (const k in keys) keys[k] = false; });

/** Drops piece `id` far from the hero (so it is not picked up) and steps until it lands. */
function dropFar(...ids: number[]): void {
  for (const id of ids) dropItem('eq', id, { x: 600, y: W.hero!.y, z: 0 });
}
function stepUntil(f: () => boolean, max = 300): number { for (let i = 0; i < max; i++) { if (f()) return i; tick(STEP); } throw new Error('never'); }

describe('a 史诗 lands', () => {
  it('off the view, the edge on its side points at it until it is in view or picked up; a 神器 does not (BACKLOG 160)', () => {
    dropFar(EPIC); expect(epicEdges(0, 480)).toEqual([]); // still in the air
    stepUntil(() => pillarsNow().length > 0);
    const y = pillarsNow()[0].y;
    expect(epicEdges(0, 480)).toEqual([{ side: 1, y }]); expect(epicEdges(700, 320)).toEqual([{ side: -1, y }]);
    expect(epicEdges(400, 480)).toEqual([]);
    pickup(W.items[0]); expect(epicEdges(0, 480)).toEqual([]);
    W.items = []; dropFar(SET); stepUntil(() => pillarsNow().length > 0); expect(epicEdges(0, 480)).toEqual([]);
  });
  it('a gold pillar where it lies, a 星鸣, and the game at 0.2× (M5.5, was 0.3×) for 0.3 s of real time', () => {
    expect(W.D.view.slowEpic).toEqual({ scale: 0.2, time: 0.3 });
    dropFar(EPIC);
    expect(pillarsNow()).toEqual([]); // not before it touches the floor
    stepUntil(() => pillarsNow().length > 0);
    const it = W.items[0], p = pillarsNow()[0];
    expect(p).toEqual({ id: EPIC, tier: 4, x: it.x, y: it.y });
    expect(sounds).toContain('star');
    const s = slowmoNow(); expect(s.n).toBe(1); expect(s.scale).toBe(0.2); expect(s.left).toBeGreaterThan(0.28);
    // game time runs at 0.2× while it lasts, then back to 1×
    const a0 = game.atime; tick(STEP); expect(game.atime - a0).toBeCloseTo(STEP * 0.2, 6);
    let real = STEP; while (slowmoNow().left > 0) { tick(STEP); real += STEP; }
    expect(real).toBeCloseTo(0.3 + STEP, 2); // counted on real time
    const a1 = game.atime; tick(STEP); expect(game.atime - a1).toBeCloseTo(STEP, 6);
  });

  it('the hero still moves through it, and nothing counts as locked (maxLock)', () => {
    const lock0 = runStats().maxLock;
    dropFar(EPIC); stepUntil(() => slowmoNow().left > 0);
    const x0 = W.hero!.x; keys.ArrowRight = true;
    for (let i = 0; i < 6; i++) tick(STEP);
    expect(slowmoNow().left).toBeGreaterThan(0);
    expect(W.hero!.x).toBeGreaterThan(x0);
    expect(['walk', 'run']).toContain(W.hero!.state);
    keys.ArrowRight = false;
    stepUntil(() => slowmoNow().left === 0);
    expect(runStats().maxLock).toBe(lock0);
  });

  it('two 史诗 dropped together slow the game once; each has its own pillar and 星鸣', () => {
    dropFar(EPIC, EPIC2);
    stepUntil(() => pillarsNow().length === 2);
    expect(slowmoNow().n).toBe(1);
    expect(sounds.filter((s) => s === 'star').length).toBe(2);
    // a later one (another drop) slows it again
    stepUntil(() => slowmoNow().left === 0);
    dropFar(EPIC); stepUntil(() => pillarsNow().length === 3);
    expect(slowmoNow().n).toBe(2);
  });

  it('with the boss-down slow-down running the slower of the two counts, not both', () => {
    dropFar(EPIC); stepUntil(() => slowmoNow().left > 0);
    game.slow = 1; const a0 = game.atime; tick(STEP);
    expect(game.atime - a0).toBeCloseTo(STEP * 0.2, 6);
  });

  it('the pillar follows the piece and is gone once it is picked up; caught before landing it still shows', () => {
    dropFar(EPIC); stepUntil(() => pillarsNow().length === 1);
    const it = W.items[0]; it.x += 30;
    expect(pillarsNow()[0].x).toBe(it.x);
    pickup(it); tick(STEP);
    expect(pillarsNow()).toEqual([]);
    expect(save.bag.some((b) => b.id === EPIC)).toBe(true);
    // a 史诗 caught in the air: the 星鸣 and the slow-down on pickup
    resetDropShow(); sounds = [];
    dropFar(EPIC2); const air = W.items[W.items.length - 1]; expect(air.z).toBeGreaterThan(0);
    pickup(air);
    expect(sounds).toContain('star'); expect(slowmoNow().left).toBeGreaterThan(0);
    landed(air); expect(sounds.filter((s) => s === 'star').length).toBe(1); // once only
  });
});

describe('walking over it', () => {
  it('a 史诗 or 神器 in the air is not picked up; once landed it is', () => {
    for (const id of [EPIC, SET]) {
      W.items = []; resetDropShow();
      dropItem('eq', id, { x: W.hero!.x, y: W.hero!.y, z: 0 });
      const it = W.items[0];
      let caughtInAir = false;
      for (let i = 0; i < 120 && !it.got; i++) { tick(STEP); if (it.got && !it.shown) caughtInAir = true; Object.assign(W.hero!, { x: it.x, y: it.y }); }
      expect(caughtInAir).toBe(false);
      expect(it.got).toBe(true); expect(it.shown).toBe(true);
    }
  });
});

describe('a 神器 lands', () => {
  it('a thin pink pillar and a bell, no slow-down; lower grades nothing new', () => {
    dropFar(SET); stepUntil(() => pillarsNow().length > 0);
    expect(pillarsNow()[0].tier).toBe(3);
    expect(sounds).toContain('bell'); expect(sounds).not.toContain('star');
    expect(slowmoNow()).toEqual({ left: 0, scale: 1, n: 0 });
    W.items = []; dropFar(RARE); for (let i = 0; i < 90; i++) tick(STEP);
    expect(W.items[0].z).toBe(0);
    expect(pillarsNow()).toEqual([]);
  });
});

describe('the result', () => {
  it('a 史诗 row is marked epic (gold frame, star), a 神器 row set (pink), the others nothing', () => {
    expect(lootMark(4)).toBe('epic'); expect(lootMark(3)).toBe('set');
    for (const t of [0, 1, 2]) expect(lootMark(t)).toBe('');
  });
});
