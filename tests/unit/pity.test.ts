// BACKLOG 129 (SPEC M5 4., docs/GROWTH.md 装备掉落): a drop table per difficulty (王者's boss drops three); 高一档 (the
// next item level up, only when it has that grade); 神器 and 史诗 not had first; a branch's own only for that branch;
// 史诗保底 — per difficulty, runs in a row that could drop a 史诗 and dropped none; at `pity` the boss's first piece is a
// 史诗; any 史诗 clears it; other runs, quits and falls leave it; saved, old saves 0.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type DiffId } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { keys } from '../../src/logic/input';
import { staffOnFloor } from '../../src/logic/staff';
import { enterRoom, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { dropLoot, dungeonTop, pickPiece, pickup } from '../../src/logic/loot';
import { fixSeed, random } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { fixSave } from '../../src/logic/gear';
import { endPity, epicHere, epicRun, pityDue, pityLine, setPity } from '../../src/logic/pity';

const E = DEFAULT_DATA.equipment, DG = DEFAULT_DATA.dungeons;
const idx = (name: string): number => DG.findIndex((d) => d.name === name);
const BRASS = idx('黄铜大厅'), STAIRS = idx('星阶'), TOP = idx('观星台'), MUD = idx('黑泥洼');

function fresh(extra: Partial<typeof save> = {}): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared: 10, started: true, lv: 40 }, extra);
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dojo: null, train: null });
  fixSeed(129); resetRun();
}
beforeEach(() => fresh());
afterEach(() => fixSeed(null));

function onRun(i: number, d: DiffId = 'normal'): void { resetRun(); game.dungeon = i; game.diff = d; }
/** The boss falls: what it drops (equipment ids, in order). */
function bossDrop(): number[] { W.items = []; dropLoot(makeMon('boss', 100, 100)); return W.items.filter((it) => it.k === 'eq').map((it) => it.v); }
/** The run's result, for real (the last room cleared, the hero walks out). */
function toResult(): void {
  enterRoom(rooms().length - 1); W.ents = []; W.items = []; Object.assign(game, { wave: 99, cleared: true, doorOpen: true });
  W.hero!.x = ROOM.w - 50; tick(STEP);
  expect(game.mode).toBe('result');
}
/** Boss tables with no 史诗 (so only the 保底 gives one). */
function noEpics(): void { for (const d of ['normal', 'adventure', 'king'] as const) W.D.drops.equip[d].boss.grades = [0, 1, 1, 0, 0]; }

describe('a drop table per difficulty (SPEC M5 4.)', () => {
  it('普通 and 冒险 bosses drop two pieces, 王者 three; monsters by their difficulty\'s chance', () => {
    for (const [d, n] of [['normal', 2], ['adventure', 2], ['king', 3]] as const) {
      onRun(BRASS, d);
      let got = 0; for (let i = 0; i < 50; i++) got += bossDrop().length;
      expect(got, d).toBe(50 * n);
      W.D.drops.hpPotion = 0; W.D.drops.mpPotion = 0; W.items = [];
      for (let i = 0; i < 4000; i++) dropLoot(makeMon('clock', 100, 100));
      const mob = W.items.filter((it) => it.k === 'eq').length / 4000;
      expect(Math.abs(mob - W.D.drops.equip[d].mob.chance!), d).toBeLessThan(0.02);
    }
  });

  it('the grades follow the run\'s difficulty: 王者 bosses drop more 神器 than 普通', () => {
    const share = (d: DiffId): number => { onRun(STAIRS, d); let n = 0, t = 0; for (let i = 0; i < 1500; i++) for (const id of bossDrop()) { t++; if (E[id].tier === 3) n++; } return n / t; };
    // 星阶 for a hero with no branch: Lv35 has no 神器, Lv40's are all a branch's own — so none
    expect(share('king')).toBe(0);
    save.branch = 'blood';
    const nk = share('normal'), kk = share('king');
    expect(kk).toBeGreaterThan(nk * 1.6);
  });
});

describe('高一档 (SPEC M5 4.)', () => {
  it('moves to the next item level up when that level has the grade; `top` keeps a Lv40 dungeon there, Lv45 since 天洞 is open (BACKLOG 167); none on 0', () => {
    const r = random;
    for (let i = 0; i < 200; i++) {
      expect(E[pickPiece(E, [15], [0, 0, 1, 0, 0], r, undefined, null, { up: 1 })].lv).toBe(20); // rare at Lv20 too
      expect(E[pickPiece(E, [20], [0, 0, 0, 0, 1], r, undefined, null, { up: 1 })].name).toBe('雷鸣'); // Lv25's 史诗
      expect(E[pickPiece(E, [1], [1, 0, 0, 0, 0], r, undefined, null, { up: 1 })].lv).toBe(5);
      expect(E[pickPiece(E, [40], [0, 0, 1, 0, 0], r, undefined, null, { up: 1, top: 40 })].lv).toBe(40);
      expect(E[pickPiece(E, [40], [0, 0, 1, 0, 0], r, undefined, null, { up: 1, top: dungeonTop(DEFAULT_DATA) })].lv).toBe(45);
      expect(E[pickPiece(E, [40], [0, 0, 1, 0, 0], r, undefined, null, { up: 1 })].lv).toBe(45); // BACKLOG 151: the well has no `top`
      // Lv35's 史诗 (破绽) up: Lv40's are a branch's own, none for a hero with no branch: stays
      expect(E[pickPiece(E, [35], [0, 0, 0, 0, 1], r, undefined, null, { up: 1 })].name).toBe('破绽');
      // Lv10's 神器 (灰烬) up: Lv15 has no 神器: stays
      expect(E[pickPiece(E, [10], [0, 0, 0, 1, 0], r, undefined, null, { up: 1 })].lv).toBe(10);
      expect(E[pickPiece(E, [15], [0, 0, 1, 0, 0], r, undefined, null, { up: 0 })].lv).toBe(15);
    }
    // by its chance (冒险 0.1, 王者 0.25)
    for (const up of [0.1, 0.25]) {
      let n = 0; for (let i = 0; i < 6000; i++) if (E[pickPiece(E, [15], [0, 0, 1, 0, 0], r, undefined, null, { up })].lv === 20) n++;
      expect(Math.abs(n / 6000 - up), String(up)).toBeLessThan(0.02);
    }
  });

  it('a boss on 王者 drops from the level above sometimes (the run\'s tierUp); 普通 never', () => {
    const lvs = (d: DiffId): Set<number> => { onRun(idx('发条矿场'), d); const s = new Set<number>(); for (let i = 0; i < 300; i++) for (const id of bossDrop()) s.add(E[id].lv); return s; };
    expect([...lvs('normal')]).toEqual([15]);
    expect(lvs('king')).toEqual(new Set([15, 20]));
  });
});

describe('挑件: 神器 and 史诗 not had first; a branch\'s own only for that branch (SPEC M5 4.)', () => {
  it('with an empty bag, the five pieces of a level\'s only set come up all different in the first five, then any', () => {
    for (let seed = 1; seed <= 20; seed++) {
      fresh(); fixSeed(seed); save.bag = [];
      const own = (n: string): boolean => save.bag.some((b) => E[b.id].name === n), names: string[] = [];
      for (let i = 0; i < 5; i++) { const id = pickPiece(E, [5], [0, 0, 0, 1, 0], random, undefined, null, { own }); names.push(E[id].name); save.bag.push({ id, lv: 0, fails: 0, new: true, lock: false }); }
      expect(new Set(names).size, `seed ${seed}`).toBe(5);
      expect(names.every((n) => n.startsWith('巡夜者'))).toBe(true);
      expect(E[pickPiece(E, [5], [0, 0, 0, 1, 0], random, undefined, null, { own })].name.startsWith('巡夜者')).toBe(true); // all had: any of them
    }
  });

  it('worn pieces count as had; plain to rare grades are not filtered', () => {
    const own = (n: string): boolean => n === '流星雨';
    // Lv20's only 史诗 had: still 流星雨 (nothing else to pick)
    expect(E[pickPiece(E, [20], [0, 0, 0, 0, 1], random, undefined, null, { own })].name).toBe('流星雨');
    // Lv20 + Lv25: 雷鸣 first while 流星雨 is had... unless the level picked was Lv20 (each level by its own chance)
    for (let i = 0; i < 200; i++) { const q = E[pickPiece(E, [25], [0, 0, 0, 0, 1], random, undefined, null, { own: (n) => n === '雷鸣' })]; expect(q.name).toBe('雷鸣'); }
    // a real drop: the bag (worn included) is what counts
    fresh({ branch: 'saint' }); onRun(TOP, 'king'); W.D.drops.equip.king.boss.grades = [0, 0, 0, 0, 1];
    const blade = E.findIndex((q) => q.name === '千刃');
    save.bag.push({ id: blade, lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1;
    for (let i = 0; i < 30; i++) expect(bossDrop().map((id) => E[id].name)).toEqual(['剑匣', '剑匣', '剑匣']);
  });

  it('a branch\'s own: never before 转职 or for another branch; a grade left with nothing falls one lower', () => {
    for (const branch of [null, 'blood', 'rune', 'saint'] as const) {
      fresh({ branch }); onRun(TOP, 'king'); W.D.drops.equip.king.boss.grades = [0, 0, 0, 1, 1];
      for (let i = 0; i < 200; i++) for (const id of bossDrop()) {
        const q = E[id];
        expect(q.branch === undefined || q.branch === branch, `${branch} ${q.name}`).toBe(true);
        if (branch === null) expect(q.tier, q.name).toBe(2); // no 神器 or 史诗 at Lv40 for nobody: rare
      }
    }
  });
});

describe('史诗保底 (SPEC M5 4.)', () => {
  it('“掉得出史诗的一趟”: by the dungeon\'s own levels and the branch (not by wearing it)', () => {
    expect(epicRun(E, [20], null)).toBe(true); // 流星雨
    expect(epicRun(E, [15], null)).toBe(false);
    expect(epicRun(E, [40], null)).toBe(false); // Lv40's are a branch's own
    expect(epicRun(E, [40], 'rune')).toBe(true);
    save.lv = 1; onRun(BRASS); expect(epicHere()).toBe(true); // too low to wear it: still counts
    onRun(MUD); expect(epicHere()).toBe(false);
    fresh({ branch: null }); onRun(TOP); expect(epicHere()).toBe(false);
    fresh({ branch: 'blood' }); onRun(TOP); expect(epicHere()).toBe(true);
  });

  it('at `pity` the next boss\'s first piece is a 史诗 (stats().epics counts it as the 保底\'s); below it, none from the 保底', () => {
    for (const [d, p] of [['normal', 5], ['adventure', 4], ['king', 3]] as const) {
      fresh(); noEpics(); onRun(BRASS, d);
      save.pity[d] = p - 1; expect(pityDue()).toBe(false);
      expect(bossDrop().some((id) => E[id].tier === 4)).toBe(false);
      onRun(BRASS, d); save.pity[d] = p; expect(pityDue()).toBe(true);
      const got = bossDrop();
      expect(E[got[0]].name, d).toBe('流星雨');
      expect(got.slice(1).every((id) => E[id].tier < 4)).toBe(true); // only the first
      expect(runStats().epics).toEqual({ drops: 1, pity: 1, boss: got.length }); // boss: the pieces it dropped (BACKLOG 140)
      expect(got.length).toBe(d === 'king' ? 3 : W.D.drops.equip[d].boss.count);
      expect(pityDue()).toBe(false);
    }
  });

  it('the 保底 史诗 picks its level and piece as usual (a branch\'s own for that branch, those not had first)', () => {
    fresh({ branch: 'blood' }); noEpics(); onRun(TOP, 'king'); save.pity.king = 3;
    const got = bossDrop();
    expect(['饮血者', '饿狼']).toContain(E[got[0]].name);
  });

  it('a run that already dropped a 史诗 is not forced again; a run with no boss drop leaves stats alone', () => {
    fresh(); onRun(BRASS); W.D.drops.equip.normal.boss.grades = [0, 0, 0, 0, 1];
    const n = bossDrop().length; expect(runStats().epics).toEqual({ drops: 2, pity: 0, boss: n });
    save.pity.normal = 9; expect(pityDue()).toBe(false);
    noEpics(); expect(bossDrop().some((id) => E[id].tier === 4)).toBe(false);
  });

  it('the result: a 史诗 clears the count, none adds one; each difficulty on its own', () => {
    fresh(); noEpics();
    onRun(BRASS, 'king'); bossDrop(); toResult();
    expect(save.pity).toEqual({ normal: 0, adventure: 0, king: 1, well: 0 });
    onRun(BRASS, 'king'); bossDrop(); toResult();
    onRun(BRASS, 'normal'); bossDrop(); toResult();
    expect(save.pity).toEqual({ normal: 1, adventure: 0, king: 2, well: 0 });
    onRun(BRASS, 'king'); bossDrop(); toResult(); expect(save.pity.king).toBe(3);
    onRun(BRASS, 'king'); const got = bossDrop(); expect(E[got[0]].tier).toBe(4); toResult(); // the 保底
    expect(save.pity).toEqual({ normal: 1, adventure: 0, king: 0, well: 0 });
    // a 史诗 by luck clears it too
    W.D.drops.equip.normal.boss.grades = [0, 0, 0, 0, 1];
    onRun(BRASS, 'normal'); bossDrop(); toResult(); expect(save.pity.normal).toBe(0);
  });

  it('runs that cannot drop a 史诗, quits and falls do not move the count', () => {
    fresh(); noEpics(); save.pity = { normal: 2, adventure: 2, king: 2, well: 0 };
    onRun(idx('发条矿场'), 'king'); bossDrop(); toResult(); // Lv15: no 史诗 there
    expect(save.pity).toEqual({ normal: 2, adventure: 2, king: 2, well: 0 });
    // a fall
    onRun(BRASS, 'king'); bossDrop(); W.hero!.dead = true; game.overT = 0; tick(STEP);
    expect(game.mode).toBe('over'); expect(save.pity.king).toBe(2);
    // a quit: a new run starts, nothing counted
    onRun(BRASS, 'king'); bossDrop(); onRun(BRASS, 'normal'); expect(save.pity).toEqual({ normal: 2, adventure: 2, king: 2, well: 0 });
    // never in the 修炼场
    game.dojo = {} as typeof game.dojo; expect(epicHere()).toBe(false); endPity(); game.dojo = null;
    expect(save.pity).toEqual({ normal: 2, adventure: 2, king: 2, well: 0 });
  });

  it('the longest stretch without a 史诗 is `pity` runs (no 史诗 in the table but the 保底)', () => {
    fresh(); noEpics();
    for (const [d, p] of [['normal', 5], ['adventure', 4], ['king', 3]] as const) {
      const got: boolean[] = [];
      for (let i = 0; i < 3 * (p + 1); i++) { onRun(BRASS, d); got.push(bossDrop().some((id) => E[id].tier === 4)); toResult(); }
      const want = Array.from({ length: 3 * (p + 1) }, (_, i) => i % (p + 1) === p);
      expect(got, d).toEqual(want);
    }
  });

  it('the save keeps the counts; M4 saves and broken ones read 0; __game.pity sets them', () => {
    save.pity = { normal: 3, adventure: 1, king: 2, well: 0 };
    const back = JSON.parse(JSON.stringify(save));
    Object.assign(save, newSave(), back); fixSave();
    expect(save.pity).toEqual({ normal: 3, adventure: 1, king: 2, well: 0 });
    delete (save as { pity?: unknown }).pity; fixSave();
    expect(save.pity).toEqual({ normal: 0, adventure: 0, king: 0, well: 0 });
    (save as unknown as { pity: unknown }).pity = { normal: -1, adventure: 2.5, king: '3', hell: 4, well: -3 }; fixSave();
    expect(save.pity).toEqual({ normal: 0, adventure: 0, king: 0, well: 0 });
    expect(setPity({ king: 3 })).toEqual({ normal: 0, adventure: 0, king: 3, well: 0 });
    expect(setPity({ normal: 5, adventure: -2 })).toEqual({ normal: 5, adventure: 0, king: 3, well: 0 });
  });

  it('picking the 史诗 up records it in the bag; the boss drop still counts it if it is left on the floor', () => {
    fresh(); noEpics(); onRun(BRASS); save.pity.normal = 5;
    const id = bossDrop()[0];
    pickup(W.items.find((it) => it.v === id && it.k === 'eq')!);
    expect(save.bag.some((b) => b.id === id)).toBe(true);
    expect(runStats().epics.drops).toBe(1);
  });

  it('the line under the 难度 tabs (docs/STORY.md 难度（选地下城）): runs still to go, 下一趟必出 at 0', () => {
    expect(pityLine('normal')).toBe('史诗保底：还差 5 趟');
    save.pity = { normal: 4, adventure: 4, king: 7, well: 0 };
    expect(pityLine('normal')).toBe('史诗保底：还差 1 趟');
    expect(pityLine('adventure')).toBe('史诗保底：下一趟必出');
    expect(pityLine('king')).toBe('史诗保底：下一趟必出');
  });

  it('观星台: taking the staff ends the run too (its first clear is 普通): none adds one, the 保底 gives this branch\'s own and clears it', () => {
    const up = (pity: number): string[] => {
      W.D = clone(DEFAULT_DATA);
      Object.assign(save, newSave(), { cleared: TOP, branch: 'saint', lv: 38, finished: true, started: true });
      Object.assign(save.flags, { awakened: true, invitation: 'cut' }); save.pity.normal = pity;
      for (const k in keys) keys[k] = false;
      fixSeed(129); resetRun(); game.dungeon = TOP; noEpics();
      let ended = 0; hooks.staffDone = () => { ended++; };
      skipToRoom(rooms().length - 1);
      const b = game.boss!, h = W.hero!;
      for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
      h.x = b.x - 150; h.y = b.y; b.pn = 3; b.hp = 1; h.cast++; hitTarget(h, b, { mult: 0.01 }, h.x);
      expect(b.dead).toBe(true);
      const eq = W.items.filter((it) => it.k === 'eq').map((it) => E[it.v]);
      let t = 0; while (t < 10 && !staffOnFloor()) { tick(STEP); t += STEP; }
      const st = staffOnFloor()!; expect(st).toBeTruthy();
      keys[st.x > h.x ? 'ArrowRight' : 'ArrowLeft'] = true;
      for (t = 0; t < 20 && !ended; t += STEP) tick(STEP);
      keys.ArrowRight = false; keys.ArrowLeft = false; hooks.staffDone = () => {};
      expect(ended).toBe(1); expect(save.beat).toBe(true);
      return eq.filter((q) => q.tier === 4).map((q) => `${q.name}:${q.branch}`);
    };
    expect(up(2)).toEqual([]); expect(save.pity.normal).toBe(3);
    const got = up(5);
    expect(got).toHaveLength(1); expect(['千刃:saint', '剑匣:saint']).toContain(got[0]);
    expect(save.pity.normal).toBe(0);
  });
});
