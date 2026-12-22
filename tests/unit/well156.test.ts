// BACKLOG 156 (SPEC M5.5 8., 验收“捞星和探底（单元）”的探底几条, docs/ART.md 物件·旧矿灯, docs/STORY.md 井里的 HUD 和提示):
// 探底's record counts only floors whose last room was cleared (the floor fallen on does not), and never goes down; the
// start floors are 1 and the floor after each 10 reached; every 5th floor's 旧矿灯 chest opens on the third knock (one per
// move), gives one piece not below 稀有 (神器 every 10th floor) and 2 星晶, once a run; floors 1–60 never get easier;
// what a fall leaves behind stays in the backpack; the HUD's 最深 line.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { setBot } from '../../src/logic/bot';
import { skipToWave, startWell, tick } from '../../src/logic/flow';
import { runStats } from '../../src/logic/stats';
import { rooms } from '../../src/logic/rooms';
import { kill, makeMon } from '../../src/logic/combat';
import { pickup } from '../../src/logic/loot';
import { propHit } from '../../src/logic/props';
import { bestHud, wellNow } from '../../src/logic/well';
import { wellRecap, wellStats } from '../../src/logic/wellEnd';
import { wellChest, wellDrops, wellLevel, wellRng } from '../../src/logic/wellGen';
import { abyssStarts, chestFloor, chestGrade, chestNow, placeChest } from '../../src/logic/abyss';
import { TXT } from '../../src/logic/text';

const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const DT = 1 / 60, G = DEFAULT_DATA.well.gear, E = DEFAULT_DATA.equipment, C = DEFAULT_DATA.well.abyss.chest;
const place = { name: '百星井' } as never;

function load(): void {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(CH2));
  fixSave();
  for (const k in inp.held) inp.held[k] = false;
}
beforeEach(() => { hooks.writeSave = () => {}; hooks.showResult = () => {}; hooks.showGameOver = () => {}; setBot(false); fixSeed(13); load(); });
afterEach(() => { fixSeed(null); game.well = null; game.mode = 'title'; });

const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(DT); };
const standAt = (x: number, y = W.hero!.y): void => { Object.assign(W.hero!, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle' }); };
const clearLast = (): void => { game.room = rooms().length - 1; game.wave = -1; skipToWave(99); };
function goDown(): void {
  const r = game.well!, d = r.d;
  clearLast(); standAt(G.shaftX); let n = 0; while (r.d === d && n < 120) { tick(DT); n++; }
  expect(r.d).toBe(d + 1);
}
function fall(): void { W.hero!.hp = 0; kill(W.hero!, 1); game.overT = 0; tick(DT); expect(game.mode).toBe('over'); }
/** Knocks the chest with moves `casts` (one id per hero move). */
const knock = (...casts: number[]): boolean[] => casts.map((c) => propHit(chestNow()!, c));

describe('探底: the deepest floor', () => {
  it('counts a floor once its last room is cleared; the floor fallen on does not; it never goes down', () => {
    startWell('abyss', 3, 1, true);
    expect(save.well.best).toBe(0);
    goDown(); expect(save.well.best).toBe(1); // floor 2 entered, not cleared
    goDown(); expect(save.well.best).toBe(2);
    fall(); expect(save.well.best).toBe(2); // fell on floor 3
    const r = game.well!; expect(r.end).toBe('fall');
    expect(wellRecap(runStats(), place, r)[1]).toBe('倒在了第 3 层。'); // BACKLOG 161b: not 下到了, which 最深 2 would argue with
    startWell('abyss', 3, 1, true); clearLast(); expect(save.well.best).toBe(2); // only up
    startWell('abyss', 3, 4, true); clearLast(); expect(save.well.best).toBe(4);
    expect(wellRecap(runStats(), place, game.well!)[1]).toBe('比上回深了 2 层。');
  });

  it('the HUD line 最深 {层数} on 探底 only, the record as it stands', () => {
    startWell('abyss', 3, 1, true);
    expect(bestHud(game.well!)).toBeNull(); // nothing cleared yet: no 最深 0 (BACKLOG 161b)
    clearLast(); expect(bestHud(game.well!)).toBe('最深 1');
    expect(TXT.well.hudBest).toBe('最深 {层数}');
    startWell('dig', 3, 1, true); expect(bestHud(game.well!)).toBeNull();
  });

  it('start floors: 1, then 11, 21, … once floors 10, 20, … are reached', () => {
    for (const [best, want] of [[0, [1]], [9, [1]], [10, [1, 11]], [19, [1, 11]], [20, [1, 11, 21]], [35, [1, 11, 21, 31]]] as const) {
      save.well.best = best; expect(abyssStarts()).toEqual(want);
    }
    expect(DEFAULT_DATA.well.abyss.start).toBe(10);
  });

  it('floors 1–60 never get easier: level, HP and attack ≥ the floor above', () => {
    let prev = wellLevel('abyss', 1, 40, DEFAULT_DATA);
    for (let d = 2; d <= 60; d++) {
      const L = wellLevel('abyss', d, 40, DEFAULT_DATA);
      expect(L.lv).toBeGreaterThanOrEqual(prev.lv); expect(L.hp).toBeGreaterThanOrEqual(prev.hp); expect(L.atk).toBeGreaterThanOrEqual(prev.atk);
      prev = L;
    }
    expect(prev.lv).toBe(DEFAULT_DATA.well.deep.lv.max);
  });

  it('a fall keeps what was picked up: it is in the backpack', () => {
    startWell('abyss', 3, 1, true); steps(10);
    const id = E.findIndex((q) => q.tier === 2 && !q.branch), n0 = save.bag.length;
    W.items.push({ isItem: true, k: 'eq', v: id, x: W.hero!.x, y: W.hero!.y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 });
    pickup(W.items[W.items.length - 1]);
    expect(save.bag.length).toBe(n0 + 1);
    fall();
    expect(save.bag.length).toBe(n0 + 1); expect(save.bag[n0].id).toBe(id);
  });
});

describe('探底: the 旧矿灯', () => {
  it('only on every 5th floor\'s last room, once it is cleared', () => {
    for (const d of [4, 5, 6, 10]) {
      startWell('abyss', 3, d, true);
      expect(chestNow()).toBeNull();
      clearLast();
      expect(!!chestNow()).toBe(d % 5 === 0);
      expect(chestFloor(game.well!)).toBe(d % 5 === 0);
    }
    startWell('dig', 3, 5, true); clearLast(); expect(chestNow()).toBeNull(); // 捞星 has none
    startWell('rogue', 3, 5, true); clearLast(); expect(chestNow()).toBeNull();
    expect([chestGrade(5), chestGrade(10), chestGrade(15), chestGrade(20)]).toEqual([C.grade, C.bigGrade, C.grade, C.bigGrade]);
    expect([C.grade, C.bigGrade, C.hits, C.mats.grade, C.mats.n]).toEqual([2, 3, 3, 3, 2]);
  });

  it('three knocks (one per move) open it: one piece not below 稀有, 2 星晶, once a run', () => {
    startWell('abyss', 3, 5, true); clearLast(); W.items = [];
    const e = chestNow()!, mats = [...save.mats];
    expect([e.x, e.y]).toEqual([G.chestX, G.chestY]);
    expect(wellNow()!.chest).toEqual({ x: G.chestX, y: G.chestY, hits: 0, state: 'idle', got: null });
    expect(knock(1, 1, 2)).toEqual([true, false, true]); // the same move twice counts once
    expect(e.state).toBe('idle'); expect(W.items.filter((i) => i.k === 'eq')).toHaveLength(0);
    expect(knock(3)).toEqual([true]);
    expect(e.state).toBe('open');
    const eq = W.items.filter((i) => i.k === 'eq');
    expect(eq).toHaveLength(1); expect(E[eq[0].v].tier).toBeGreaterThanOrEqual(2);
    expect(save.mats[C.mats.grade]).toBe(mats[C.mats.grade] + C.mats.n);
    expect(wellStats().at(-1)!.mats).toBe(C.mats.n);
    expect(game.well!.chests).toEqual([{ d: 5, id: eq[0].v }]);
    expect(wellNow()!.chest).toMatchObject({ hits: 3, state: 'open', got: eq[0].v });
    expect(knock(4, 5, 6)).toEqual([false, false, false]); // open: no more
    expect(W.items.filter((i) => i.k === 'eq')).toHaveLength(1);
    placeChest(game.well!, (x, y) => makeMon('prop', x, y)); // the floor ending twice: no second chest
    expect(W.ents.filter((x) => x.prop?.kind === 'chest')).toHaveLength(1);
    W.ents = W.ents.filter((x) => x.prop?.kind !== 'chest');
    placeChest(game.well!, (x, y) => makeMon('prop', x, y)); // opened this run: never again
    expect(chestNow()).toBeNull();
  });

  it('floors 5, 15, … give 稀有 or better and 10, 20, … 神器 or better, over many seeds; the same seed the same piece', () => {
    for (const d of [5, 10, 15, 20, 25, 30]) {
      const L = wellLevel('abyss', d, 40, DEFAULT_DATA), min = d % 10 ? 2 : 3;
      for (let seed = 1; seed <= 60; seed++) {
        for (const b of ['blood', 'rune', 'saint']) {
          const id = wellChest(L, min, wellRng(seed, 'abyss', d, 'chest'), DEFAULT_DATA, b);
          expect(id).toBeGreaterThanOrEqual(0);
          expect(E[id].tier).toBeGreaterThanOrEqual(min);
          expect(wellChest(L, min, wellRng(seed, 'abyss', d, 'chest'), DEFAULT_DATA, b)).toBe(id);
        }
      }
    }
  });

  it('a 神器 or 史诗 from the chest is of the highest item level not had yet; all had, of the highest there is (BACKLOG 158); other drops as before', () => {
    const L = wellLevel('abyss', 10, 40, DEFAULT_DATA), top = Math.max(...E.filter((q) => q.tier >= 3 && (q.branch === undefined || q.branch === 'saint') && q.only === undefined).map((q) => q.lv));
    expect(top).toBe(40);
    for (const grade of [3, 4]) {
      const mine = E.filter((q) => q.tier === grade && (q.branch === undefined || q.branch === 'saint') && q.only === undefined), had = new Set(mine.filter((q) => q.lv === top).map((q) => q.name));
      const next = Math.max(...mine.filter((q) => q.lv < top).map((q) => q.lv));
      const roll = (own?: (n: string) => boolean): Set<number> => { const s = new Set<number>(); for (let i = 1; i <= 300; i++) { const q = E[wellChest(L, 3, wellRng(i, 'abyss', 10, 'chest'), DEFAULT_DATA, 'saint', own)]; if (q.tier === grade) s.add(q.lv); } return s; };
      expect(roll(() => false), `grade ${grade}, none had`).toEqual(new Set([top]));
      expect(roll((n) => had.has(n)), `grade ${grade}, the top ones had`).toEqual(new Set([next]));
      expect(roll(() => true), `grade ${grade}, all had`).toEqual(new Set([top]));
    }
    const lvs = new Set<number>(); const r = wellRng(1, 'abyss', 10, 'drops'); for (let i = 0; i < 400; i++) for (const id of wellDrops(L, 'boss', r, DEFAULT_DATA, 'saint')) if (E[id].tier === 3) lvs.add(E[id].lv);
    expect(lvs.size).toBeGreaterThan(1); // a boss still drops the older sets' pieces
  });
  it('the floor-10 chest opened in play gives a 神器 or better', () => {
    startWell('abyss', 3, 10, true); clearLast(); W.items = [];
    knock(1, 2, 3);
    const eq = W.items.filter((i) => i.k === 'eq');
    expect(eq).toHaveLength(1); expect(E[eq[0].v].tier).toBeGreaterThanOrEqual(3);
  });
});
