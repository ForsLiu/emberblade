// BACKLOG 151 (SPEC M5.5 5., docs/CLASS.md 百星井的装备（M5.5）): the 54 Lv45 and Lv50 pieces after M5's, their drops (the
// well's item levels only, never a dungeon before 终幕) and the EXP after Lv40 (growth.json `exp.late`).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA, SLOTS, type StatKey } from '../../src/logic/data';
import { W, save, newSave, game } from '../../src/logic/state';
import { dropLoot, dungeonTop } from '../../src/logic/loot';
import { makeMon } from '../../src/logic/combat';
import { resetRun } from '../../src/logic/flow';
import { fixSeed, makeRng } from '../../src/logic/rng';
import { killExp, need, gainExp } from '../../src/logic/level';
import { wellLevel, wellPick } from '../../src/logic/wellGen';

const E = DEFAULT_DATA.equipment, GRADES = ['普通', '高级', '稀有'];
const RING: Record<string, string> = { 冷却缩减: 'cdr', 技能范围: 'range', 持续伤害强化: 'dotUp' };
const NOGUN = E.filter((q, i) => q.cls !== 'gunner' && i < 368); // the 枪手's guns, and what came after them (their branches' own, BACKLOG 221), are counted on their own (BACKLOG 203, gunner203.test.ts)
const M55 = NOGUN.slice(279);

beforeEach(() => { fixSeed(151); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.dojo = null; game.train = null; });
afterEach(() => { fixSeed(null); game.well = null; });

describe('the 54 pieces (docs/CLASS.md 百星井的装备)', () => {
  const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), at = doc.indexOf('### 百星井的装备（M5.5）'), sec = doc.slice(at, doc.indexOf('### 强化', at));
  const rows = sec.split('\n').map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));

  it('come after M5\'s 279 (saves hold indices): names, slots, levels, grades and rings as the CLASS table', () => {
    expect(at).toBeGreaterThan(0);
    expect(NOGUN).toHaveLength(279 + 54); expect(E.slice(0, 279 + 54)).toEqual(NOGUN);
    expect([E[3].name, E[225].name, E[278].name]).toEqual(['流星雨', '阶晶钢戒指', '剑匣']);
    expect(E.slice(0, 279).every((q) => q.lv <= 40)).toBe(true);
    // every one of M5's 279 at its old index (saves hold indices): the names in order, hashed (BACKLOG 159)
    expect(createHash('sha256').update(E.slice(0, 279).map((q) => q.name).join('|')).digest('hex').slice(0, 16)).toBe('39e01527861d22eb');
    const names = rows.filter((c) => c.length === 11 && /^Lv\d+$/.test(c[0]));
    expect(names).toHaveLength(6);
    const want = names.flatMap((c) => SLOTS.map((slot, i) => {
      const m = /^(.*)（(.*)）$/.exec(c[2 + i]);
      return { name: m ? m[1] : c[2 + i], slot, lv: Number(c[0].slice(2)), tier: GRADES.indexOf(c[1]), ring: m ? RING[m[2]] : undefined };
    }));
    expect(M55.map((q) => ({ name: q.name, slot: q.slot, lv: q.lv, tier: q.tier, ring: q.ring }))).toEqual(want);
    expect(new Set(E.map((q) => q.name)).size).toBe(E.length);
    expect(M55.some((q) => q.set || q.fx || q.branch || q.only)).toBe(false); // no 神器, 史诗 or branch's own at these levels
  });

  it('each row uses its CLASS description; the fixed affixes are SPEC M5.5 5.\'s (plain none)', () => {
    for (const q of M55) expect(rows.some((c) => c.length === 3 && c[0] === `Lv${q.lv}` && c[1] === GRADES[q.tier] && c[2] === q.desc), q.name).toBe(true);
    const want: Record<string, Partial<Record<StatKey, number>> | undefined> = { '45-0': undefined, '45-1': { agi: 5 }, '45-2': { critDmg: 0.04 }, '50-0': undefined, '50-1': { str: 6 }, '50-2': { range: 0.02 } };
    for (const q of M55) expect(q.affix, q.name).toEqual(want[`${q.lv}-${q.tier}`]);
  });

  it('every item level of `well.deep.tiers` has 普通, 高级 and 稀有 in all nine slots (Q152 第 6 条)', () => {
    for (const [, lv] of DEFAULT_DATA.well.deep.tiers) for (const t of [0, 1, 2]) expect(NOGUN.filter((q) => q.lv === lv && q.tier === t).map((q) => q.slot).sort(), `Lv${lv} ${GRADES[t]}`).toEqual([...SLOTS].sort());
  });
});

describe('their drops', () => {
  it('from a dungeon up to the Lv45 of 终幕 (BACKLOG 167): 观星台 on 王者 (高一档 25 %) gives some, the cap is the highest dungeon level', () => {
    expect(dungeonTop(DEFAULT_DATA)).toBe(45);
    const top = DEFAULT_DATA.dungeons.findIndex((d) => d.name === '观星台'); expect(top).toBeGreaterThanOrEqual(0);
    resetRun(); game.dungeon = top; game.diff = 'king';
    W.items = []; for (let i = 0; i < 400; i++) dropLoot(makeMon('boss', 100, 100));
    const lvs = W.items.filter((it) => it.k === 'eq').map((it) => W.D.equipment[it.v].lv);
    expect(lvs.length).toBeGreaterThan(1000); expect([...new Set(lvs)].sort()).toEqual([40, 45]); expect(lvs.filter((l) => l === 45).length / lvs.length).toBeLessThan(0.3);
  });

  it('from the well by the floor\'s item levels: 捞星 Lv45 from floor 4, Lv50 from floor 8; 巡井 at Lv43 to 45', () => {
    const D = DEFAULT_DATA, r = makeRng(151), grades = [1, 1, 1, 0, 0];
    for (const [d, lv] of [[1, 40], [4, 45], [8, 50]]) {
      const L = wellLevel('dig', d, 40, D); expect(L.tiers).toEqual([lv]);
      const got = new Set<number>(); for (let i = 0; i < 300; i++) got.add(E[wellPick(E, L.tiers, grades, r, null, { up: L.tierUp })].lv);
      expect([...got].sort(), `第 ${d} 层`).toEqual(d === 1 ? [40, 45] : d === 4 ? [45, 50] : [50]); // 高一档 by its chance
    }
    const R = wellLevel('rogue', 1, 43, D); expect(R.tiers).toEqual([45]);
    for (let i = 0; i < 100; i++) expect(E[wellPick(E, R.tiers, grades, r, null, { up: R.tierUp })].lv).toBe(45);
  });
});

describe('EXP after Lv40 (growth.json exp.late)', () => {
  const curve = (L: number): number => { const [a, b, c] = DEFAULT_DATA.growth.exp.need; return Math.round(a + b * L + c * L * L); };
  it('Lv1–39 each the same as before; from Lv40 × 10, half as much more by Lv50 (BACKLOG 170)', () => {
    expect(DEFAULT_DATA.growth.exp.late).toEqual({ from: 40, mul: 10, per: 0.05 });
    for (let L = 1; L < 40; L++) expect(need(L), `Lv${L}`).toBe(curve(L));
    expect([need(39), need(40), need(49)]).toEqual([8624, 90000, 14.5 * (200 + 60 * 49 + 4 * 49 * 49)]);
    for (let L = 40; L < 50; L++) expect(need(L), `Lv${L}`).toBe(Math.round(curve(L) * 10 * (1 + 0.05 * (L - 40))));
  });
  it('the level-up uses it: Lv39 → 40 on the old amount, Lv40 needs ten times', () => {
    save.lv = 39; save.exp = 0; gainExp(need(39), 'first'); expect([save.lv, save.exp]).toEqual([40, 0]);
    gainExp(curve(40), 'first'); expect(save.lv).toBe(40);
    gainExp(need(40) - curve(40), 'first'); expect([save.lv, save.exp]).toEqual([41, 0]);
  });
  it('a monster\'s EXP stays on the curve itself (BACKLOG 158): `late` slows the level-up and does not cancel out', () => {
    const X = DEFAULT_DATA.growth.exp;
    for (const lv of [38, 39, 40, 45, 50]) expect(killExp(lv, 'mob', lv), `Lv${lv}`).toBe(Math.round(curve(lv) / X.mobDiv));
    expect(need(45) / killExp(45, 'mob', 45)).toBeGreaterThan(X.mobDiv * X.late.mul * 0.99);
  });
});
