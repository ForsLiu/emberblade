// BACKLOG 78 (docs/GROWTH.md 数字的大小): HP and attack numbers × 0.2, straight in the data; multipliers, main stats,
// defense, hit, MP, gold, exp and time untouched. The numbers before the squish are kept here so the balance can be checked
// against them: same level and gear, every hit is 0.2 × what it was, give or take the rounding.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA, SLOTS, type GameData } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { resetRun, startDojo } from '../../src/logic/flow';
import { makeMon } from '../../src/logic/combat';
import { directDmg, heroTerms, monTerms } from '../../src/logic/damage';
import { heroStats } from '../../src/logic/heroStats';
import { wear } from '../../src/logic/gear';
import { overrideRandom } from '../../src/logic/rng';
import type { MonKind } from '../../src/logic/consts';

/** The numbers before BACKLOG 78. */
const BEFORE = {
  monsters: { slime: [340, 42], skeleton: [600, 78], imp: [300, 95], bandit: [520, 70], gunner: [420, 90], wolf: [380, 60], clock: [640, 80], golem: [2400, 110] },
  bosses: { hawk: [3400, 140], buck: [5600, 215], harold: [8800, 255], foreman: [7500, 355], baul: [21000, 545] },
  hp: { base: 1400, perLv: 60, str: 3 },
  slots: { weapon: { patk: [50, 6] }, top: { hp: [30, 12] }, bottom: { hp: [50, 20] }, bracelet: { patk: [10, 1.5], matk: [10, 1.5] } },
  dojo: { hp: 5000, hitBack: 50 },
  aleHurt: 50,
} as const;

/** The game data as it was before the squish. */
function beforeData(): GameData {
  const D = clone(DEFAULT_DATA);
  for (const [k, [hp, atk]] of Object.entries(BEFORE.monsters)) Object.assign(D.monsters[k as 'slime'], { hp, atk });
  for (const [k, [hp, atk]] of Object.entries(BEFORE.bosses)) Object.assign(D.bosses[k], { hp, atk });
  Object.assign(D.growth.derive.hp, BEFORE.hp);
  for (const [slot, f] of Object.entries(BEFORE.slots)) Object.assign(D.growth.slots[slot as 'weapon']!, clone(f));
  return D;
}

const r = (v: number): number => Math.round(v * 0.2);
/** Numbers the balance pass changed after the squish (BACKLOG 73): 巴克 1120 → 1000 so 旧矿坑 clears within 230 s. */
const TUNED: Record<string, { hp?: number }> = { buck: { hp: 1000 } };
beforeEach(() => { overrideRandom(() => 0.99); }); // no crit
afterEach(() => { overrideRandom(null); game.dojo = null; });

describe('the data is × 0.2', () => {
  it('every monster and boss: HP and attack are 0.2 × the old ones, rounded', () => {
    const D = DEFAULT_DATA;
    // the M4 kinds came after the squish, with numbers already on this scale (SPEC M4 敌人总表, BACKLOG 106)
    const M4 = ['bat', 'gargoyle', 'guard', 'construct', 'echo', 'inquisitor', 'wraith', 'beetle', 'inkshade']; // and M6's (BACKLOG 162)
    expect(Object.keys(D.monsters).filter((k) => !M4.includes(k)).sort()).toEqual(Object.keys(BEFORE.monsters).sort());
    expect(Object.keys(D.bosses).filter((k) => !['reynard', 'cyrus', 'victor', 'selene', 'augustine', 'shadow'].includes(k)).sort()).toEqual(Object.keys(BEFORE.bosses).sort()); // 雷纳德 (BACKLOG 107), 赛勒斯 (BACKLOG 109), 维克多 (BACKLOG 111) and 赛琳娜 (BACKLOG 118) came after the squish
    for (const [k, [hp, atk]] of Object.entries(BEFORE.monsters)) expect([D.monsters[k as 'slime'].hp, D.monsters[k as 'slime'].atk], k).toEqual([r(hp), r(atk)]);
    for (const [k, [hp, atk]] of Object.entries(BEFORE.bosses)) expect([D.bosses[k].hp, D.bosses[k].atk], k).toEqual([TUNED[k]?.hp ?? r(hp), r(atk)]);
  });
  it('the hero\'s HP growth, the gear\'s attack and HP, the 修炼场 post and 麦酒: × 0.2 (coefficients to two decimals)', () => {
    const G = DEFAULT_DATA.growth;
    expect(G.derive.hp).toEqual({ base: 280, perLv: 12, str: 0.6 });
    for (const [slot, f] of Object.entries(BEFORE.slots)) for (const [k, ab] of Object.entries(f)) {
      expect((G.slots[slot as 'weapon'] as Record<string, number[]>)[k], `${slot}.${k}`).toEqual((ab as readonly number[]).map((v: number) => +(v * 0.2).toFixed(2)));
    }
    expect([DEFAULT_DATA.dojo.hp, DEFAULT_DATA.dojo.hitBack.atk, DEFAULT_DATA.hero.aleHurt]).toEqual([r(BEFORE.dojo.hp), r(BEFORE.dojo.hitBack), r(BEFORE.aleHurt)]);
  });
  it('untouched: multipliers, main stats, defense, hit, MP, the defense constant', () => {
    const G = DEFAULT_DATA.growth, B = beforeData().growth;
    expect([G.dmg, G.mon, G.derive.mp, G.derive.hit, G.derive.evade, G.cls]).toEqual([B.dmg, B.mon, B.derive.mp, B.derive.hit, B.derive.evade, B.cls]);
    for (const slot of SLOTS) for (const [k, ab] of Object.entries(G.slots[slot] ?? {})) {
      if (!['patk', 'matk', 'hp'].includes(k)) expect(ab, `${slot}.${k}`).toEqual((B.slots[slot] as Record<string, number[]>)[k]);
    }
  });
});

/** The hero at `lv` wearing a whole set of `tier` gear of level `glv` (the old sword stays if no weapon fits). */
function dress(D: GameData, lv: number, glv: number, tier: number): void {
  W.D = clone(D); Object.assign(save, newSave(), { lv, cleared: 5 }); game.dungeon = 0; resetRun();
  for (const slot of SLOTS) {
    const i = W.D.equipment.findIndex((e) => e.slot === slot && e.lv === glv && e.tier === tier);
    if (i >= 0) { save.bag.push({ id: i, lv: 0, fails: 0 }); wear(save.bag.length - 1); }
  }
}
/** A monster of `kind` at the hero's level (made in the 修炼场). */
function foe(kind: MonKind) { startDojo('town'); const m = makeMon(kind, 300, 224); game.dojo = null; return m; }

/** Hero hit on a same-level `kind` (multiplier `mult`), that monster's hit on the hero, the hero's HP and attack, with data `D`. */
function hits(D: GameData, lv: number, glv: number, tier: number, kind: MonKind, mult: number): [number, number, number, number] {
  dress(D, lv, glv, tier); const m = foe(kind), s = heroStats();
  return [directDmg(heroTerms(m, mult, 'atk1')), directDmg(monTerms(m, 1)), s.hp, s.patk];
}

/** Within 1 point or 2 % of `want`. */
const near = (got: number, want: number): boolean => Math.abs(got - want) <= Math.max(1, 0.02 * want);
/** Each piece's stat is rounded to a whole number (heroStats.itemStats): that rounding is the only drift allowed. */
const pieces = (slots: string[]): number => slots.filter((s) => SLOTS.includes(s as 'weapon') && save.worn[s as 'weapon'] >= 0).length;

describe('same level and gear: every hit is 0.2 × what it was', () => {
  const sets: [number, number, number][] = [[1, 1, 0], [5, 5, 1], [10, 10, 1], [15, 15, 2], [20, 20, 2]];
  it('the hero\'s attack and max HP: 0.2 × as before, off only by each piece\'s rounding', () => {
    for (const [lv, glv, tier] of sets) {
      const [, , hpB, atkB] = hits(beforeData(), lv, glv, tier, 'slime', 1), [, , hpA, atkA] = hits(DEFAULT_DATA, lv, glv, tier, 'slime', 1);
      expect(Math.abs(atkA - atkB * 0.2), `Lv${lv} attack ${atkA} vs ${atkB}`).toBeLessThanOrEqual(0.5 * pieces(['weapon', 'bracelet']));
      expect(Math.abs(hpA - hpB * 0.2), `Lv${lv} HP ${hpA} vs ${hpB}`).toBeLessThanOrEqual(0.5 * pieces(['top', 'bottom']) + 0.6);
    }
  });
  it('hero on a same-level monster: normal attack and a 3.4 × skill, within 1 point or 2 % (after the attack\'s rounding)', () => {
    // the hero's attack itself is 0.2 × give or take each piece's rounding (the test above): Lv1 13 vs 13.6, Lv5 高级 22 vs 22.6 (QUESTIONS)
    for (const [lv, glv, tier] of sets) for (const kind of Object.keys(BEFORE.monsters) as MonKind[]) for (const mult of [1, 3.4]) {
      const [b, , , atkB] = hits(beforeData(), lv, glv, tier, kind, mult), [a, , , atkA] = hits(DEFAULT_DATA, lv, glv, tier, kind, mult);
      expect(near(a, b * (atkA / atkB)), `Lv${lv} ${kind} ×${mult}: ${a} vs ${b} × ${(atkA / atkB).toFixed(3)}`).toBe(true);
      if (lv >= 10) expect(near(a, b * 0.2), `Lv${lv} ${kind} ×${mult}: ${a} vs ${b} × 0.2`).toBe(true); // only Lv1 and Lv5 drift past it (Q71)
    }
  });
  it('a monster on the hero: 0.2 × as before, within 1 point or 2 %', () => {
    for (const [lv, glv, tier] of sets) for (const kind of Object.keys(BEFORE.monsters) as MonKind[]) {
      const [, b] = hits(beforeData(), lv, glv, tier, kind, 1), [, a] = hits(DEFAULT_DATA, lv, glv, tier, kind, 1);
      expect(near(a, b * 0.2), `Lv${lv} ${kind}: ${a} vs ${b} × 0.2`).toBe(true);
    }
  });
});

describe('docs/GROWTH.md anchors (约)', () => {
  it('Lv1, Lv10, Lv20: hero HP about 320 / 550 / 800 and the first normal attack about 12 / 44 / 95 on a same-level monster', () => {
    // the hero wears that level's gear: Lv1 普通; Lv10 稀有, the weapon +2; Lv20 稀有, the weapon +5. "About" is within 10 %
    const rows: [number, number, number, number, number, number][] = [[1, 0, 0, 320, 12, 0], [10, 2, 2, 550, 44, 0], [20, 2, 5, 800, 95, 0]];
    for (const [lv, tier, enh, hp, hit] of rows) {
      dress(DEFAULT_DATA, lv, lv, tier); save.bag[save.worn.weapon].lv = enh;
      const m = foe('slime'), got = [heroStats().hp, directDmg(heroTerms(m, W.D.moves.atk1.hits![0].mult ?? 1, 'atk1'))];
      expect(Math.abs(got[0] - hp) / hp, `Lv${lv} HP ${got[0]}`).toBeLessThan(0.1);
      expect(Math.abs(got[1] - hit) / hit, `Lv${lv} hit ${got[1]}`).toBeLessThan(0.1);
    }
  });
});
