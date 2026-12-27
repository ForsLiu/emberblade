// BACKLOG 247 (SPEC M9 5.): 擦过去 through each kind of enemy attack there is, by the enemy's own code (近身, 投射物, 落点, 冲撞, 光束,
// 冲击环): the crystal is full, nothing is lost; stood still, it hurts. And both bots play the 魔法师. The rest: tests/unit/mage247.test.ts.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { crystalNow } from '../../src/logic/crystal';
import { endDojo, setAttrs, setClass, setHeroLv, addPost, clearPosts } from '../../src/logic/dojo';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import type { Mon } from '../../src/logic/types';

const h = () => W.hero!, step = (n = 1): void => { for (let i = 0; i < n; i++) tick(STEP); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(20); setAttrs({ matk: 100 }); clearPosts(); overrideRandom(() => 0.5); step(2); Object.assign(h(), { x: 420, y: 222, face: 1 });
});
afterEach(() => { setBot(false); endDojo(); overrideRandom(null); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

/** Boss `bid` winding up move `mv` `dx` px in front of the hero, in their row. */
function boss(bid: string, mv: string, dx: number): Mon {
  const e = makeMon('boss', h().x + dx, h().y, bid); e.foe = { act: true, repeat: mv } as Mon['foe']; e.state = 'idle'; e.cd = 0; e.inv = 0; W.ents.push(e); return e;
}
/** Plays the attack: standing still, or rolling `lead` s before it would land (found by standing first). HP lost, and the game time it landed at. */
function play(set: () => Mon | null, rollAt: number | null): { lost: number; at: number; grazes: number; lit: number } {
  W.ents = W.ents.filter((e) => e.kind === 'dummy'); W.projs = []; Object.assign(h(), { x: 420, y: 222, z: 0, face: 1, state: 'idle', stun: 0, inv: 0, hp: h().maxHp, vx: 0, vy: 0, backCd: 0, move: null, mkey: null }); inp.buf = null;
  const g0 = runStats().branch.grazes, hp = h().hp, t0 = game.atime; set(); let at = -1;
  for (let i = 0; i < 240 && at < 0; i++) { if (rollAt !== null && game.atime - t0 >= rollAt - 1e-9 && h().mkey !== 'roll' && inp.buf !== 'roll' && h().backCd <= 0) press('roll'); step(); if (h().hp < hp || runStats().branch.grazes > g0) at = game.atime - t0; }
  step(20); return { lost: hp - h().hp, at, grazes: runStats().branch.grazes - g0, lit: crystalNow()!.lit };
}
const mob = (kind: Mon['kind'], dx: number, mv = '') => (): Mon => { const e = makeMon(kind, h().x + dx, h().y); go(e, 'idle'); e.inv = 0; e.cd = 0; if (mv) e.mv = mv; W.ents.push(e); return e; };
const KINDS: [string, () => Mon | null][] = [
  ['近身 (骷髅兵)', mob('skeleton', 30)],
  ['投射物 (火枪劫匪)', mob('gunner', 150)],
  ['投射物 (赛勒斯的星弹)', () => boss('cyrus', 'orb', 160)],
  ['落点 (炸弹小鬼)', mob('imp', 130)],
  ['落点 (哈罗德的铁栏)', () => boss('harold', 'bars', 120)],
  ['冲撞 (雷纳德)', () => boss('reynard', 'charge', 150)],
  ['光束 (哈罗德的调音光束)', () => boss('harold', 'beam', 150)],
  ['冲击环 (哈罗德的共鸣环)', () => boss('harold', 'ring', 90)],
];
describe('擦过去, each kind of attack', () => {
  it.each(KINDS)('%s: hit standing, gone through with a 前滚翻 as it lands', (_n, set) => {
    const still = play(set, null); expect(still.lost).toBeGreaterThan(0); expect(still.lit).toBe(0);
    // a roll moves the hero: somewhere in the last tenths before it lands there is a moment that takes them through it
    const tries = [0.02, 0.05, 0.08, 0.11, 0.14, 0.17, 0.2].map((q) => play(set, Math.max(0, still.at - q))), hit = tries.filter((r) => r.grazes > 0);
    expect(hit.length).toBeGreaterThan(0); expect(hit[0]).toMatchObject({ lost: 0, grazes: 1, lit: 3 });
  });
  it('too early, and out of the way: nothing', () => {
    const at = play(KINDS[0][1], null).at, r = play(KINDS[0][1], at - 0.45); expect(r.grazes).toBe(0);
  });
});

describe('the bots', () => {
  /** A run of a Lv20 魔法师 with a 法杖 (none in the data until BACKLOG 248), its first room emptied. */
  function run(seed: number): void {
    endDojo(); W.D = clone(DEFAULT_DATA); overrideRandom(null); W.D.equipment.push({ name: 'x', slot: 'weapon', cls: 'mage', lv: 20, tier: 2, desc: '' } as (typeof W.D.equipment)[number]);
    Object.assign(save, newSave('mage'), { started: true, lv: 20 }); save.bag[0].id = W.D.equipment.length - 1; fixSave(); fixSeed(seed); resetRun(); bot.guard = true; W.ents = [];
  }
  const foes = (...xs: number[]): void => { for (const x of xs) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 2e5; go(m, 'idle'); W.ents.push(m); } };
  it.each(['walk', 'fast'] as const)('%s: 普攻 and 气浪 on a pack, the crystal full again and again, some of it paid for', (style) => {
    run(4); foes(430, 470, 520); setBot(true, style); step(60 * 40); const s = runStats(), uses = (k: string): number => s.moves[k]?.uses ?? 0;
    for (const k of ['atk1', 'atk2', 'atk3', 'gust']) expect(uses(k), k).toBeGreaterThan(0); expect(s.branch.crystals).toBeGreaterThan(3); expect(s.branch.freeCasts).toBeGreaterThan(2); expect(s.dmgDealt).toBeGreaterThan(1000);
    if (style === 'walk') { let n = s.branch.grazes; for (const seed of [5, 6]) { run(seed); foes(430, 470, 520); setBot(true, style); step(60 * 40); n += runStats().branch.grazes; } expect(n / 3).toBeGreaterThan(3); /* over three runs: one alone has 2 to 7, by luck (BACKLOG 250) */ expect(s.branch.still / s.branch.fightT).toBeLessThan(0.5); } // no turret
  });
  it('walking, before a boss: through its blows, and a heavy one of its own when the weak spot is lit', () => {
    run(5); const e = makeMon('boss', 560, 222, 'hawk'); e.state = 'idle'; e.inv = 0; e.hp = e.maxHp = 2e6; e.lv = 1; W.ents.push(e); game.boss = e; setBot(true, 'walk'); step(60 * 60);
    const s = runStats(); expect(s.branch.grazes).toBeGreaterThan(2); expect(s.bossInterrupts).toBeGreaterThan(0); expect(s.moves.atk3.uses).toBeGreaterThan(3);
  });
  it('the sequence bot of the 修炼场 gets through 普攻, 杖扫, 坠地 and the two skills', () => {
    addPost({ size: 'mob', hp: null }); startRun({ seq: ['atk', 'atk', 'atk', 'gust', 'dash', 'air', 'blink', 'back'], seconds: 20 }); step(60 * 22);
    for (const k of ['atk1', 'atk3', 'gust', 'dash', 'air', 'blink', 'back']) expect(runStats().moves[k]?.uses ?? 0, k).toBeGreaterThan(1);
  });
});
