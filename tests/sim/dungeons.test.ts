// BACKLOG 10: three dungeons with their own monsters, multipliers, bosses and drop tables; they unlock in order.
import { M1_BOSS } from '../unit/m1boss';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { checkData, clone, dataIssues, DEFAULT_DATA, merge, type GameData } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { makeMon } from '../../src/logic/combat';
import { dropTiers, markCleared, monName, unlocked } from '../../src/logic/rooms';
import { dropLoot } from '../../src/logic/loot';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { bot, setBot } from '../../src/logic/bot';
import { runStats } from '../../src/logic/stats';
import { wearBest } from '../../scripts/balance/playthrough';
/** A long pure-compute simulation (no waiting): ~4 s on a GitHub runner, so vitest's 5 s default is too tight when the runner is slow (PR 101's CI). */
const SIM_MS = 20000;

beforeEach(() => {
  fixSeed(11);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
});
afterEach(() => { fixSeed(null); setBot(false); });

/** Starts a run in dungeon `i` the way startGame does (without the DOM). */
const run = (i: number): void => { resetRun(); game.dungeon = i; };
const D = DEFAULT_DATA.dungeons;

describe('the dungeons (SPEC M1 内容, M2 发条矿场 since BACKLOG 33, 黄铜大厅 since BACKLOG 34)', () => {
  it('are 黑泥洼, 旧矿坑, 灰烬林, 发条矿场, 黄铜大厅 with bosses 老霍克, “火桶”巴克, 铁笼匠哈罗德, 大工头, “黄铜亲王”鲍尔, then 王道关 with 雷纳德 (BACKLOG 107), 星塔 with 赛勒斯 (BACKLOG 109) and 审判庭地牢 with 维克多 (BACKLOG 111)', () => {
    expect(D.map((d) => d.name)).toEqual(['黑泥洼', '旧矿坑', '灰烬林', '发条矿场', '黄铜大厅', '王道关', '星塔', '审判庭地牢', '星阶', '观星台', '天洞']); // 天洞 with 你的影子 (BACKLOG 164), 星阶 with 赛琳娜 (BACKLOG 118), 观星台 with 奥古斯丁 (BACKLOG 119)
    expect(D.map((d) => DEFAULT_DATA.bosses[d.boss].name)).toEqual(['老霍克', '“火桶”巴克', '铁笼匠哈罗德', '大工头', '“黄铜亲王”鲍尔', '雷纳德', '赛勒斯', '维克多', '赛琳娜', '奥古斯丁', '你的影子']);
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

  it('carry no monster multiplier any more: monsters follow their level (BACKLOG 64, tests/unit/monlevel.test.ts)', () => {
    for (const d of D) expect('mult' in d).toBe(false);
  });
});

describe('auto-fight', () => {
  // one test a dungeon, the hero going on from one to the next as he came out of it (BACKLOG 294: all eleven in one took 14 to 21 s on a GitHub runner, by the runner)
  let carried: typeof save | null = null;
  it.each(D.map((d, i) => [d.name, i] as const))('%s: cleared from room 1 to the result, and the boss drops two pieces of its item levels', (name, d) => {
    // BACKLOG 120: before each dungeon the hero puts on the best +0 piece per slot its level allows, as a player would (chapter 2's
    // monsters and bosses have 3–5 × the HP now; in the starting gear 王道关 alone took 1060 s and 星阶 1580 s)
    if (d === 0) save.bag = W.D.equipment.map((_, id) => ({ id, lv: 0, fails: 0 })); else { expect(carried, 'the dungeon before it').not.toBeNull(); Object.assign(save, clone(carried)); }
    carried = null; bot.ending = 'cut'; // 天洞 ends by the last blow, not by a door (BACKLOG 166b)
    try {
      wearBest(); run(d); nextWave(); setBot(true);
      for (let i = 0; i < 60 * 900 && game.mode === 'play' && game.staff !== 'done'; i++) tick(STEP);
    } finally { bot.ending = null; }
    // 观星台 (BACKLOG 119): no result screen; the bot walks onto the 摘星杖 and the chapter ends (the UI then plays it)
    if (W.D.dungeons[d].boss === 'augustine') { expect(save.beat, name).toBe(true); expect(game.staff).toBe('done'); } else expect(game.mode, name).toBe('result');
    expect(game.loot.length, name).toBeGreaterThanOrEqual(2);
    for (const id of game.loot) expect(D[d].drops!.tiers).toContain(W.D.equipment[id].lv);
    if (d === D.length - 1) expect(save.cleared).toBe(D.filter((q) => !q.soon).length); // 天洞 is not counted while it is being built (BACKLOG 162)
    carried = clone(save);
  }, SIM_MS);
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

describe('drop tables (BACKLOG 65; the distributions are in tests/sim/drops.test.ts)', () => {
  it('a dungeon without a table drops from every item level', () => {
    delete W.D.dungeons[0].drops; run(0);
    expect(dropTiers()).toEqual([1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50]); // M5.5's Lv45, Lv50 too (BACKLOG 151)
    W.items = [];
    for (let n = 0; n < 40; n++) dropLoot(makeMon('boss', 100, 100));
    const lvs = new Set(W.items.filter((it) => it.k === 'eq').map((it) => W.D.equipment[it.v].lv));
    expect([...lvs].every((lv) => [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50].includes(lv))).toBe(true);
    expect(lvs.size).toBeGreaterThan(2);
  });

  it('a table naming an item level without equipment is rejected with its path', () => {
    const d = clone(DEFAULT_DATA);
    // every item level has equipment since BACKLOG 151: take Lv25's away (王道关 and 星塔 report theirs too)
    d.equipment = d.equipment.filter((q) => q.lv !== 25); d.dungeons[1].drops!.tiers[1] = 25;
    expect(dataIssues(d).filter((m) => m.startsWith('dungeons[1]'))).toEqual(['dungeons[1].drops.tiers[1] 里的档位 Lv25 没有装备（看 equipment 里的 lv）']);
    const bad = merge(clone(DEFAULT_DATA), { dungeons: [{ name: 'x', boss: 'hawk', lv: 0, firstExp: 0, rooms: [[[['slime', 1]]]] }], bosses: { harold: { colors: { body: 'red', light: '#5a6aa8', dark: '#252f52', accent: '#c9a24a' } } } }) as GameData; // a full palette with one bad colour (哈罗德 has none since BACKLOG 30)
    const m = checkData(bad);
    expect(m).toContain('dungeons[0].lv 不能小于 1');
    expect(m).toContain('bosses.harold.colors.body');
    const nb = clone(DEFAULT_DATA); nb.dungeons[2].boss = 'nobody';
    expect(dataIssues(nb)).toEqual(['dungeons[2].boss 里的首领 "nobody" 不存在（看 bosses 里的编号：hawk、buck、harold、foreman、baul、reynard、cyrus、victor、selene、augustine、shadow）']);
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
    for (const [v, want] of [[undefined, 0], [-2, 0], [1.7, 1], [12, 11], ['2', 2], [null, 0]] as [unknown, number][]) {
      Object.assign(save, newSave(), { cleared: v });
      fixSave();
      expect(save.cleared).toBe(want);
    }
  });
});
