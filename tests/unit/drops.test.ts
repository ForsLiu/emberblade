// BACKLOG 65: the rest of chapter one's equipment, and drops by item level and grade (SPEC M3.5 7., 9.).
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA, SLOTS, type StatKey } from '../../src/logic/data';
import { W, save, newSave, game } from '../../src/logic/state';
import { itemStats } from '../../src/logic/heroStats';
import { dropLoot, pickPiece } from '../../src/logic/loot';
import { makeMon } from '../../src/logic/combat';
import { resetRun, startDojo } from '../../src/logic/flow';
import { fixSeed, random } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import type { MonKind } from '../../src/logic/consts';

const E = DEFAULT_DATA.equipment, G = DEFAULT_DATA.growth, DG = DEFAULT_DATA.dungeons, R = DEFAULT_DATA.drops.equip;
const GRADES = ['普通', '高级', '稀有', '神器', '史诗'];

beforeEach(() => { fixSeed(65); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.dojo = null; game.train = null; });
afterEach(() => { fixSeed(null); game.dojo = null; });

/** The CLASS.md table rows: "| Lv5 | 高级 | 巡夜者长剑 | …" → { lv, tier, names by slot (ring text without its bracket) }. */
function classTable(): { lv: number; tier: number; names: string[]; rings: string[] }[] {
  const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), at = doc.indexOf('### 第一章的装备（M3.5）'), sec = doc.slice(at, doc.indexOf('**材料**', at));
  return sec.split('\n').filter((l) => /^\| Lv\d+ \|/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim())).filter((c) => c.length === 11)
    .map((c) => ({ lv: Number(c[0].slice(2)), tier: GRADES.indexOf(c[1]), names: c.slice(2).map((n) => n.replace(/（.*）$/, '')), rings: c.slice(2).map((n) => /（(.*)）$/.exec(n)?.[1] ?? '') }));
}

describe('chapter one equipment (SPEC M3.5 7., docs/CLASS.md 第一章的装备)', () => {
  it('is the whole table: 118 pieces, each tier and grade has all nine slots, the first ten keep their order', () => {
    expect(E).toHaveLength(118);
    expect(E.slice(0, 10).map((e) => e.name)).toEqual(['守灯人的旧剑', '巡夜者长剑', '星铁大剑', '流星雨', '补丁皮甲', '巡夜者斗篷', '晨曦卫士胸甲', '玛格的灯笼坠', '矿工的幸运币', '星屑戒指']);
    expect(new Set(E.map((e) => e.name)).size).toBe(E.length);
    const ringKey: Record<string, string> = { 冷却缩减: 'cdr', 技能范围: 'range', 持续伤害强化: 'dotUp' };
    const rows = classTable();
    expect(rows).toHaveLength(14);
    for (const r of rows) SLOTS.forEach((s, i) => {
      const n = r.names[i];
      if (!n) { expect(E.some((e) => e.lv === r.lv && e.tier === r.tier && e.slot === s)).toBe(false); return; }
      const e = E.find((q) => q.name === n);
      expect(e, n).toBeDefined();
      expect([e!.slot, e!.lv, e!.tier], n).toEqual([s, r.lv, r.tier]);
      if (s === 'ring') expect(e!.ring, n).toBe(ringKey[r.rings[i]]);
    });
    expect(rows.reduce((t, r) => t + r.names.filter(Boolean).length, 0)).toBe(E.length);
    for (const lv of [5, 10, 15, 20]) for (const tier of [0, 1, 2]) expect(E.filter((e) => e.lv === lv && e.tier === tier).map((e) => e.slot).sort(), `Lv${lv} ${GRADES[tier]}`).toEqual([...SLOTS].sort());
    expect(E.filter((e) => e.tier === 3)).toEqual([]);
    expect(E.filter((e) => e.tier === 4).map((e) => e.name)).toEqual(['流星雨']);
  });

  it('the fixed affixes are SPEC 7.\'s, the same for every piece of a tier and grade; plain has none', () => {
    const want: Record<string, Partial<Record<StatKey, number>>> = { '5-1': { agi: 2 }, '5-2': { str: 2 }, '10-1': { ms: 0.005 }, '10-2': { crit: 0.005 }, '15-1': { mpRegen: 0.3 }, '15-2': { aspd: 0.005 }, '20-1': { cdr: 0.005 }, '20-2': { dotUp: 0.01 } };
    for (const e of E) {
      if (e.name === '流星雨') { expect(e.affix).toEqual({ str: 10, crit: 0.03 }); continue; }
      expect(e.affix, e.name).toEqual(want[`${e.lv}-${e.tier}`]);
    }
  });

  it('a piece\'s stats are its slot formula × its grade, plus the affix', () => {
    for (const e of E) {
      const k = G.grades[e.tier], want: Record<string, number> = {};
      for (const [s, [a, b]] of Object.entries(G.slots[e.slot])) if (e.slot !== 'ring' || s === e.ring) want[s] = (a + b * e.lv) * k;
      for (const [s, v] of Object.entries(e.affix ?? {})) want[s] = (want[s] ?? 0) + v;
      const got = itemStats(e) as Record<string, number>;
      expect(Object.keys(got).sort(), e.name).toEqual(Object.keys(want).sort());
      for (const s in want) expect(Math.abs(got[s] - want[s]), `${e.name} ${s}`).toBeLessThanOrEqual(s === 'patk' || s === 'hp' || s.endsWith('def') || ['str', 'int', 'agi', 'fai', 'mp', 'matk', 'hit', 'evade'].includes(s) ? 0.5 : 0.00051);
    }
  });

  it('the plain, better and rare rows use their CLASS.md descriptions (the M1 ten keep their own)', () => {
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8');
    for (const e of E.slice(10)) { expect(e.desc, e.name).toBeTruthy(); expect(doc.includes(`| ${e.desc} |`), e.name).toBe(true); }
  });
});

/** Grade weights after "no tier has it: one grade lower". */
function folded(grades: number[], tiers: number[]): number[] {
  const out = [0, 0, 0, 0, 0];
  grades.forEach((w, g) => { let h = g; while (h > 0 && !E.some((e) => tiers.includes(e.lv) && e.tier === h)) h--; out[h] += w; });
  const sum = out.reduce((a, b) => a + b, 0);
  return out.map((w) => w / sum);
}

describe('drops by item level and grade (SPEC M3.5 9.)', () => {
  it('each dungeon drops only its own levels, the grades match the weights within 3 points, 流星雨 only in 黄铜大厅', () => {
    expect(DG.map((d) => d.drops!.tiers)).toEqual([[1, 5], [5, 10], [10], [15], [20]]);
    for (const d of DG) for (const who of ['mob', 'elite', 'boss'] as const) {
      const n = 2000, got = [0, 0, 0, 0, 0], tiers = d.drops!.tiers;
      for (let i = 0; i < n; i++) {
        const id = pickPiece(E, tiers, R[who].grades, random);
        expect(tiers).toContain(E[id].lv);
        got[E[id].tier]++;
        if (E[id].name === '流星雨') { expect(d.name).toBe('黄铜大厅'); expect(who).toBe('boss'); }
      }
      const want = folded(R[who].grades, tiers);
      got.forEach((c, g) => expect(Math.abs(c / n - want[g]), `${d.name} ${who} ${GRADES[g]}`).toBeLessThan(0.03));
    }
  });

  it('the weights are SPEC 9.\'s: a normal monster 12%, an elite 60%, a boss always two', () => {
    expect(R).toEqual({ mob: { chance: 0.12, grades: [70, 27, 3, 0, 0] }, elite: { chance: 0.6, grades: [30, 55, 15, 0, 0] }, boss: { count: 2, grades: [0, 55, 42, 0, 3] } });
  });

  it('黑泥洼: Lv1 has only plain pieces, so a better or rare grade comes from Lv5; every slot comes up', () => {
    const slots = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const e = E[pickPiece(E, [1, 5], [0, 1, 1, 0, 0], random)];
      expect(e.lv).toBe(5); slots.add(e.slot);
    }
    expect(slots.size).toBe(9);
    // no tier has the grade: falls one grade lower (an epic outside 黄铜大厅 is a rare)
    expect(E[pickPiece(E, [10], [0, 0, 0, 0, 1], random)].tier).toBe(2);
    expect(pickPiece([], [10], [1, 0, 0, 0, 0], random)).toBe(-1);
  });

  it('dropLoot: a boss always drops two, an elite and a normal monster by their chance; stats().drops counts level and grade', () => {
    W.D.drops.hpPotion = 0; W.D.drops.mpPotion = 0;
    const count = (kind: MonKind, n: number): number => { W.items = []; for (let i = 0; i < n; i++) dropLoot(makeMon(kind, 100, 100)); return W.items.filter((it) => it.k === 'eq').length; };
    resetRun(); game.dungeon = 3;
    expect(count('boss', 10)).toBe(20);
    const elite = count('golem', 2000), mob = count('clock', 2000);
    expect(Math.abs(elite / 2000 - 0.6)).toBeLessThan(0.03);
    expect(Math.abs(mob / 2000 - 0.12)).toBeLessThan(0.03);
    const s = runStats().drops;
    expect(Object.keys(s).every((k) => /^Lv15 (普通|高级|稀有)$/.test(k)), JSON.stringify(s)).toBe(true);
    expect(Object.values(s).reduce((a, b) => a + b, 0)).toBe(20 + elite + mob);
  });

  it('nothing drops in the 修炼场', () => {
    W.D.drops.equip.mob.chance = 1;
    startDojo('town'); W.items = [];
    for (let i = 0; i < 20; i++) { dropLoot(makeMon('slime', 100, 100)); dropLoot(makeMon('boss', 100, 100)); }
    expect(W.items).toEqual([]);
  });
});
