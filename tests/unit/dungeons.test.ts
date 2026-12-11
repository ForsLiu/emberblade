// BACKLOG 10: three dungeons with their own monsters, multipliers, bosses and drop tables; they unlock in order.
import { M1_BOSS } from './m1boss';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { checkData, clone, dataIssues, DEFAULT_DATA, merge, type GameData } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { makeMon } from '../../src/logic/combat';
import { dropLoot } from '../../src/logic/loot';
import { dropPool, markCleared, monMult, monName, unlocked } from '../../src/logic/rooms';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { setBot } from '../../src/logic/bot';
import { runStats } from '../../src/logic/stats';

beforeEach(() => {
  fixSeed(11);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
});
afterEach(() => { fixSeed(null); setBot(false); });

/** Starts a run in dungeon `i` the way startGame does (without the DOM). */
const run = (i: number): void => { resetRun(); game.dungeon = i; };
const names = (ids: number[]): string[] => ids.map((i) => W.D.equipment[i].name);
const D = DEFAULT_DATA.dungeons;

describe('the dungeons (SPEC M1 内容, M2 发条矿场 since BACKLOG 33, 黄铜大厅 since BACKLOG 34)', () => {
  it('are 黑泥洼, 旧矿坑, 灰烬林, 发条矿场, 黄铜大厅 with bosses 老霍克, “火桶”巴克, 铁笼匠哈罗德, 大工头, “黄铜亲王”鲍尔', () => {
    expect(D.map((d) => d.name)).toEqual(['黑泥洼', '旧矿坑', '灰烬林', '发条矿场', '黄铜大厅']);
    expect(D.map((d) => DEFAULT_DATA.bosses[d.boss].name)).toEqual(['老霍克', '“火桶”巴克', '铁笼匠哈罗德', '大工头', '“黄铜亲王”鲍尔']);
    D.forEach((_, i) => { run(i); expect(monName('boss')).toBe(DEFAULT_DATA.bosses[D[i].boss].name); expect(makeMon('boss', 100, 100).bid).toBe(D[i].boss); });
    expect(monName('slime')).toBe('夜泥怪');
  });

  it('use the boss palettes from docs/ART.md', () => {
    const B = DEFAULT_DATA.bosses;
    // all three are drawn from their cards since BACKLOG 28, 29, 30 (the M1 palette is void for them, docs/ART.md); the
    // fixture boss keeps 哈罗德's M1 palette for the M1 drawing (tests/unit/m1boss.ts)
    expect([B.hawk.card, B.hawk.colors]).toEqual([true, undefined]);
    expect([B.buck.card, B.buck.colors]).toEqual([true, undefined]);
    expect([B.harold.card, B.harold.colors]).toEqual([true, undefined]);
    expect([B.foreman.card, B.foreman.colors]).toEqual([true, undefined]);
    expect([B.baul.card, B.baul.colors]).toEqual([true, undefined]);
    expect(M1_BOSS.colors).toEqual({ body: '#3a4a8a', light: '#5a6aa8', dark: '#252f52', accent: '#c9a24a' });
  });

  it('have the waves SPEC M2 lists: 黑泥洼 slimes and skeletons, 旧矿坑 bandits (BACKLOG 31), 灰烬林 grey wolves', () => {
    const kinds = (i: number) => [...new Set(D[i].rooms.flat(2).map(([k]) => k).filter((k) => k !== 'boss'))].sort();
    expect(kinds(0)).toEqual(['skeleton', 'slime']);
    expect(kinds(1)).toEqual(['bandit', 'gunner', 'imp', 'skeleton']);
    expect(kinds(2)).toEqual(['imp', 'skeleton', 'slime', 'wolf']);
    // the SPEC M2 table, room by room
    expect(D[1].rooms).toEqual([
      [[['bandit', 2], ['imp', 1]], [['bandit', 2], ['skeleton', 1]], [['gunner', 1], ['bandit', 2]]],
      [[['bandit', 2], ['gunner', 1]], [['skeleton', 2], ['imp', 2]], [['bandit', 3], ['gunner', 1]]],
      [[['boss', 1], ['bandit', 2]]],
    ]);
    expect(D[2].rooms).toEqual([
      [[['wolf', 3]], [['skeleton', 2], ['imp', 1]], [['wolf', 2], ['slime', 2]]],
      [[['wolf', 3], ['skeleton', 1]], [['imp', 2], ['slime', 2]], [['wolf', 3], ['imp', 1]]],
      [[['boss', 1], ['wolf', 2]]],
    ]);
    expect(D[3].rooms).toEqual([
      [[['clock', 2], ['imp', 1]], [['clock', 3]], [['clock', 2], ['skeleton', 2]]],
      [[['clock', 2], ['imp', 2]], [['golem', 1], ['clock', 1]], [['clock', 3], ['imp', 1]]],
      [[['boss', 1], ['imp', 1]]],
    ]);
    expect(D[4].rooms).toEqual([
      [[['clock', 2], ['gunner', 2]], [['bandit', 3], ['gunner', 1]], [['golem', 1], ['clock', 2]]],
      [[['clock', 3], ['gunner', 1]], [['golem', 1], ['bandit', 2]], [['clock', 2], ['gunner', 2]]],
      [[['boss', 1]]],
    ]);
    expect(D[4].props).toEqual([{ room: 2, kind: 'seat', x: 560, flag: 'sat_down' }]);
  });

  it('get stronger in order: monster HP and attack are multiplied per dungeon; bosses carry their own final numbers (BACKLOG 22)', () => {
    const m = D.map((d) => d.mult!);
    expect(m[0]).toEqual({ hp: 1, atk: 1 });
    for (const k of ['hp', 'atk'] as const) { expect(m[1][k]).toBeGreaterThan(m[0][k]); expect(m[2][k]).toBeGreaterThan(m[1][k]); expect(m[3][k]).toBeGreaterThan(m[2][k]); expect(m[4][k]).toBeGreaterThan(m[3][k]); }
    for (let i = 0; i < D.length; i++) {
      run(i);
      const e = makeMon('slime', 100, 100), M = W.D.monsters.slime;
      expect(e.maxHp).toBe(Math.round(M.hp * m[i].hp)); expect(e.hp).toBe(e.maxHp);
      expect(e.atk).toBe(Math.round(M.atk * m[i].atk));
      const b = makeMon('boss', 100, 100);
      expect([b.maxHp, b.hp, b.atk]).toEqual([W.D.bosses[D[i].boss].hp, W.D.bosses[D[i].boss].hp, W.D.bosses[D[i].boss].atk]);
    }
    // the BACKLOG 38 numbers (reports/15-balance.md); attack still rises dungeon by dungeon
    expect(D.map((d) => [DEFAULT_DATA.bosses[d.boss].hp, DEFAULT_DATA.bosses[d.boss].atk])).toEqual([[5000, 130], [5200, 156], [7000, 189], [4600, 195], [9600, 254]]);
    // A dungeon without `mult` (data editor) uses ×1
    delete W.D.dungeons[1].mult; run(1);
    expect(monMult()).toEqual({ hp: 1, atk: 1 });
  });
});

describe('auto-fight', () => {
  it('clears every dungeon from room 1 to the result, and the boss drops from its table', () => {
    for (let d = 0; d < D.length; d++) {
      run(d); nextWave(); setBot(true);
      for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) tick(STEP);
      expect(game.mode, D[d].name).toBe('result');
      expect(names(game.loot)).toEqual(expect.arrayContaining([expect.toBeOneOf(D[d].drops!.boss)]));
    }
    expect(save.cleared).toBe(D.length);
  });
});

describe('replays', () => {
  it('a fixed seed replays a run exactly, whatever the clocks say when it starts (BACKLOG 15)', () => {
    fixSeed(4242);
    const once = (time: number, lastNote: number) => {
      // menus and the last run leave the real-time clock and the note throttle (冷却中 / 魔力不足) somewhere
      Object.assign(game, { time, lastNote, atime: time });
      Object.assign(save, newSave()); run(0); nextWave(); setBot(true);
      for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) tick(STEP);
      setBot(false);
      return { mode: game.mode, stats: runStats() };
    };
    const a = once(0, 0);
    expect(a.mode).toBe('result');
    for (const [t, n] of [[90.17, 87.78], [3, 0], [4321.1, 4300]]) expect(once(t, n), `time ${t}, lastNote ${n}`).toEqual(a);
  });
});

describe('drop tables', () => {
  it('every dungeon has its own; 守灯人的旧剑 is in none, and the boss tables get better in order', () => {
    const tiers = (ns: string[]) => ns.map((n) => W.D.equipment.find((e) => e.name === n)!.tier);
    for (const d of D) {
      expect(d.drops!.mob.length).toBeGreaterThan(0); expect(d.drops!.boss.length).toBeGreaterThan(0);
      expect([...d.drops!.mob, ...d.drops!.boss]).not.toContain('守灯人的旧剑');
    }
    expect(D[0].drops).not.toEqual(D[1].drops); expect(D[1].drops).not.toEqual(D[2].drops);
    expect(Math.max(...tiers(D[0].drops!.boss))).toBeLessThan(Math.min(...tiers(D[1].drops!.boss)));
    expect(D[2].drops!.boss).toContain('流星雨');
  });

  it('monsters drop only from the mob table and the boss always drops one piece from the boss table', () => {
    W.D.drops.equip = 1; W.D.drops.hpPotion = 0; W.D.drops.mpPotion = 0;
    for (let i = 0; i < D.length; i++) {
      run(i); W.items = [];
      for (let n = 0; n < 40; n++) dropLoot(makeMon('skeleton', 100, 100));
      const mob = W.items.filter((it) => it.k === 'eq').map((it) => it.v);
      expect(mob.length).toBe(40);
      expect(new Set(names(mob))).toEqual(new Set(D[i].drops!.mob));
      W.items = [];
      for (let n = 0; n < 40; n++) dropLoot(makeMon('boss', 100, 100));
      const boss = W.items.filter((it) => it.k === 'eq').map((it) => it.v);
      expect(boss.length).toBe(40);
      expect(new Set(names(boss))).toEqual(new Set(D[i].drops!.boss));
    }
  });

  it('a dungeon without a table drops from every piece', () => {
    delete W.D.dungeons[0].drops; run(0);
    expect(dropPool('boss')).toEqual(W.D.equipment.map((_, i) => i));
  });

  it('a table naming equipment that does not exist is rejected with its path', () => {
    const d = clone(DEFAULT_DATA);
    d.dungeons[1].drops!.boss[2] = '月光剑';
    expect(dataIssues(d)).toEqual(['dungeons[1].drops.boss[2] 里的装备 "月光剑" 不存在（看 equipment 里的 name）']);
    const bad = merge(clone(DEFAULT_DATA), { dungeons: [{ name: 'x', boss: 'hawk', lv: 1, firstExp: 0, rooms: [[[['slime', 1]]]], mult: { hp: 0, atk: 1 } }], bosses: { harold: { colors: { body: 'red', light: '#5a6aa8', dark: '#252f52', accent: '#c9a24a' } } } }) as GameData; // a full palette with one bad colour (哈罗德 has none since BACKLOG 30)
    const m = checkData(bad);
    expect(m).toContain('dungeons[0].mult.hp 不能小于 0.1');
    expect(m).toContain('bosses.harold.colors.body');
    const nb = clone(DEFAULT_DATA); nb.dungeons[2].boss = 'nobody';
    expect(dataIssues(nb)).toEqual(['dungeons[2].boss 里的首领 "nobody" 不存在（看 bosses 里的编号：hawk、buck、harold、foreman、baul）']);
  });
});

describe('unlocking in order', () => {
  it('a new save opens only the first dungeon; clearing one opens the next; replays do not go backwards', () => {
    save.lv = W.D.growth.maxLv; // the level lock aside (BACKLOG 61, tests/unit/level.test.ts)
    expect([0, 1, 2].map(unlocked)).toEqual([true, false, false]);
    run(0); markCleared();
    expect(save.cleared).toBe(1);
    expect([0, 1, 2].map(unlocked)).toEqual([true, true, false]);
    run(1); markCleared(); run(0); markCleared();
    expect(save.cleared).toBe(2);
    run(2); markCleared(); markCleared();
    expect(save.cleared).toBe(3);
    expect([0, 1, 2].map(unlocked)).toEqual([true, true, true]);
  });

  it('walking out of the boss room records the clear (dying does not)', () => {
    run(0); skipToRoom(2); setBot(true);
    for (let i = 0; i < 60 * 300 && game.mode === 'play'; i++) tick(STEP);
    expect(game.mode).toBe('result');
    expect(save.cleared).toBe(1);
    run(1); nextWave(); W.hero!.hp = 0; W.hero!.dead = true; game.overT = 0.01;
    for (let i = 0; i < 5 && game.mode === 'play'; i++) tick(STEP);
    expect(game.mode).toBe('over');
    expect(save.cleared).toBe(1);
  });

  it('fixSave repairs the progress of old or broken saves', () => {
    for (const [v, want] of [[undefined, 0], [-2, 0], [1.7, 1], [9, 5], ['2', 2], [null, 0]] as [unknown, number][]) {
      Object.assign(save, newSave(), { cleared: v });
      fixSave();
      expect(save.cleared).toBe(want);
    }
  });
});
