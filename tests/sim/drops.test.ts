// BACKLOG 65: the rest of chapter one's equipment, and drops by item level and grade (SPEC M3.5 7., 9.). BACKLOG 105: chapter
// two's 108 pieces (SPEC M4 3., docs/CLASS.md 第二章的装备) and their drop levels.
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

const E = DEFAULT_DATA.equipment, G = DEFAULT_DATA.growth, DG = DEFAULT_DATA.dungeons, R = DEFAULT_DATA.drops.equip.normal; // 普通's table (SPEC M5 4.: one per difficulty)
const NOGUN = E.filter((q) => q.cls !== 'gunner' && q.cls !== 'mage' && q.cls !== 'assassin' && q.cls !== 'knight' /* 剑盾: shieldYard317.test.ts */); // the 枪手's guns and the 魔法师's 法杖 are counted on their own (BACKLOG 203, gunner203.test.ts; 248, mage248.test.ts)
const GRADES = ['普通', '高级', '稀有', '神器', '史诗'];

beforeEach(() => { fixSeed(65); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.dojo = null; game.train = null; });
afterEach(() => { fixSeed(null); game.dojo = null; });

/** The CLASS.md table rows: "| Lv5 | 高级 | 巡夜者长剑 | …" → { lv, tier, names by slot (ring text without its bracket) }. */
function classTable(head = '### 第一章的装备（M3.5）', until = '**材料**'): { lv: number; tier: number; names: string[]; rings: string[] }[] {
  const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), at = doc.indexOf(head), sec = doc.slice(at, doc.indexOf(until, at));
  expect(at, head).toBeGreaterThan(0);
  return sec.split('\n').filter((l) => /^\| Lv\d+ \|/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim())).filter((c) => c.length === 11)
    .map((c) => ({ lv: Number(c[0].slice(2)), tier: GRADES.indexOf(c[1]), names: c.slice(2).map((n) => n.replace(/（.*）$/, '')), rings: c.slice(2).map((n) => /（(.*)）$/.exec(n)?.[1] ?? '') }));
}

describe('chapter one equipment (SPEC M3.5 7., docs/CLASS.md 第一章的装备)', () => {
  it('is the whole table: 118 pieces, each tier and grade has all nine slots, the first ten keep their order', () => {
    const E = NOGUN.filter((e) => e.lv <= 20 && e.set === undefined); // M5's 神器 (set pieces) come after chapter two (BACKLOG 128)
    expect(E).toHaveLength(118);
    expect(DEFAULT_DATA.equipment.slice(0, 118)).toEqual(E); // chapter two's come after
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
    for (const e of E.slice(0, 118)) {
      if (e.name === '流星雨') { expect(e.affix).toEqual({ str: 10, crit: 0.03 }); continue; }
      expect(e.affix, e.name).toEqual(want[`${e.lv}-${e.tier}`]);
    }
  });

  it('a piece\'s stats are its slot formula × its grade, plus the affix', () => {
    for (const e of E) {
      const k = G.grades[e.tier], want: Record<string, number> = {};
      for (const [s, [a, b]] of Object.entries(G.slots[e.cls === 'mage' && e.slot === 'weapon' ? 'staff' : e.slot])) if (e.slot !== 'ring' || s === e.ring) want[s] = (a + b * e.lv) * k;
      for (const [s, v] of Object.entries(e.affix ?? {})) want[s] = (want[s] ?? 0) + v;
      const got = itemStats(e) as Record<string, number>;
      expect(Object.keys(got).sort(), e.name).toEqual(Object.keys(want).sort());
      for (const s in want) expect(Math.abs(got[s] - want[s]), `${e.name} ${s}`).toBeLessThanOrEqual(s === 'patk' || s === 'hp' || s.endsWith('def') || ['str', 'int', 'agi', 'fai', 'mp', 'matk', 'hit', 'evade'].includes(s) ? 0.5 : 0.00051);
    }
  });

  it('the plain, better and rare rows use their CLASS.md descriptions (the M1 ten keep their own)', () => {
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8');
    for (const e of NOGUN.slice(10)) { expect(e.desc, e.name).toBeTruthy(); expect(doc.includes(`| ${e.desc} |`), e.name).toBe(true); }
  });
});

describe('chapter two equipment (SPEC M4 3., docs/CLASS.md 第二章的装备)', () => {
  const E2 = E.slice(118, 226); // M5's 神器 and 史诗 come after (BACKLOG 128)
  const ringKey: Record<string, string> = { 冷却缩减: 'cdr', 技能范围: 'range', 持续伤害强化: 'dotUp' };

  it('is the whole table: 108 pieces, Lv25–40 plain, better and rare, nine slots each, names and rings as CLASS', () => {
    expect(E2).toHaveLength(108);
    expect(new Set(E.map((e) => e.name)).size).toBe(E.length);
    const rows = classTable('### 第二章的装备（M4）', '### 套装和专属特效');
    expect(rows).toHaveLength(12);
    for (const r of rows) SLOTS.forEach((s, i) => {
      const e = E2.find((q) => q.name === r.names[i]);
      expect(e, r.names[i]).toBeDefined();
      expect([e!.slot, e!.lv, e!.tier], r.names[i]).toEqual([s, r.lv, r.tier]);
      expect(e!.ring, r.names[i]).toBe(s === 'ring' ? ringKey[r.rings[i]] : undefined);
    });
    for (const lv of [25, 30, 35, 40]) for (const tier of [0, 1, 2]) expect(E2.filter((e) => e.lv === lv && e.tier === tier).map((e) => e.slot).sort(), `Lv${lv} ${GRADES[tier]}`).toEqual([...SLOTS].sort());
    expect(E2.filter((e) => e.tier > 2)).toEqual([]); // no 神器, no new 史诗 here (M5 puts them after, BACKLOG 128)
    expect(NOGUN.filter((e) => e.lv > 20 && e.lv <= 40 && e.tier <= 2)).toEqual(E2); // Lv45, Lv50 are M5.5's (BACKLOG 151, below)
    expect(E2.some((e) => e.only !== undefined)).toBe(false);
  });

  it('each row uses its CLASS.md description', () => {
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), at = doc.indexOf('### 第二章的装备（M4）'), sec = doc.slice(at, doc.indexOf('### 套装和专属特效', at));
    for (const e of E2) {
      const row = sec.split('\n').find((l) => l.startsWith(`| Lv${e.lv} | ${GRADES[e.tier]} | `) && l.split('|').length === 5);
      expect(row, e.name).toBe(`| Lv${e.lv} | ${GRADES[e.tier]} | ${e.desc} |`);
    }
  });

  it('the fixed affixes are SPEC M4 3.\'s, the same for every piece of a tier and grade; plain has none', () => {
    const want: Record<string, Partial<Record<StatKey, number>>> = { '25-1': { str: 4 }, '25-2': { range: 0.01 }, '30-1': { cspd: 0.005 }, '30-2': { critDmg: 0.03 }, '35-1': { fai: 4 }, '35-2': { aspd: 0.01 }, '40-1': { ms: 0.01 }, '40-2': { cdr: 0.01 } };
    for (const e of E2) expect(e.affix, e.name).toEqual(want[`${e.lv}-${e.tier}`]);
  });

  it('a higher tier gives more: Lv35 稀有 beats Lv20 稀有 in every base stat of every slot', () => {
    for (const slot of SLOTS) {
      const a = E.find((e) => e.lv === 20 && e.tier === 2 && e.slot === slot)!, b = E.find((e) => e.lv === 35 && e.tier === 2 && e.slot === slot)!;
      const sa = itemStats({ ...a, affix: undefined, ring: b.ring }) as Record<string, number>, sb = itemStats({ ...b, affix: undefined }) as Record<string, number>;
      expect(Object.keys(sb).length, slot).toBeGreaterThan(0);
      for (const k in sb) expect(sb[k], `${slot} ${k}`).toBeGreaterThan(sa[k]);
    }
  });
});

/** Grade weights after "no tier has it: one grade lower". */
function folded(grades: number[], tiers: number[], where: string): number[] {
  const out = [0, 0, 0, 0, 0];
  grades.forEach((w, g) => { let h = g; while (h > 0 && !E.some((e) => tiers.includes(e.lv) && e.tier === h && (e.only ?? where) === where && !e.branch)) h--; out[h] += w; });
  const sum = out.reduce((a, b) => a + b, 0);
  return out.map((w) => w / sum);
}

describe('drops by item level and grade (SPEC M3.5 9.)', () => {
  it('each dungeon drops only its own levels, the grades match the weights within 3 points, a 史诗 only from a boss, never a branch\'s own', () => {
    expect(DG.map((d) => d.drops!.tiers)).toEqual([[1, 5], [5, 10], [10], [15], [20], [20, 25], [25, 30], [30, 35], [35, 40], [40], [40, 45]]); // 天洞 (BACKLOG 162), 王道关 (BACKLOG 107), 星塔 (BACKLOG 109), 审判庭地牢 (BACKLOG 111), 星阶 (BACKLOG 118), 观星台 (BACKLOG 119)
    for (const d of DG) for (const who of ['mob', 'elite', 'boss'] as const) {
      const n = 2000, got = [0, 0, 0, 0, 0], tiers = d.drops!.tiers;
      for (let i = 0; i < n; i++) {
        const id = pickPiece(E, tiers, R[who].grades, random, d.name);
        expect(tiers).toContain(E[id].lv);
        got[E[id].tier]++;
        if (E[id].tier === 4) expect(who).toBe('boss');
        if (E[id].name === '流星雨') expect(tiers).toContain(20); // M5: 流星雨 drops by its level (黄铜大厅, 王道关; BACKLOG 128)
        expect(E[id].branch).toBeUndefined(); // no branch: none of a branch's own (SPEC M5 4.)
      }
      const want = folded(R[who].grades, tiers, d.name);
      got.forEach((c, g) => expect(Math.abs(c / n - want[g]), `${d.name} ${who} ${GRADES[g]}`).toBeLessThan(0.03));
    }
  });

  it('chapter two (GROWTH 装备掉落): only its levels; the 史诗 of those levels (M5, BACKLOG 128), 流星雨 in 王道关 too', () => {
    const ch2: [string, number[]][] = [['王道关', [20, 25]], ['星塔', [25, 30]], ['审判庭地牢', [30, 35]], ['星阶', [35, 40]], ['观星台', [40]]];
    for (const [name, tiers] of ch2) {
      const got = new Set<string>();
      for (let i = 0; i < 3000; i++) {
        const e = E[pickPiece(E, tiers, R.boss.grades, random, name)];
        expect(tiers, name).toContain(e.lv); expect(e.tier === 4 ? !!e.fx : e.tier <= 3, e.name).toBe(true); // M5: 神器 too
        if (e.tier <= 2) got.add(`${e.lv}-${e.tier}`);
      }
      expect(got.size, name).toBe(tiers.length * 2); // the boss: better and rare of each level
    }
    // M5 (CLASS.md 剑士的史诗武器): 流星雨 drops wherever Lv20 drops, 黄铜大厅 and 王道关 alike
    const epic = (where?: string): boolean => Array.from({ length: 400 }, () => E[pickPiece(E, [20], [0, 0, 0, 0, 1], random, where)].name).every((n) => n === '流星雨');
    expect(epic('黄铜大厅')).toBe(true);
    expect(epic('王道关')).toBe(true);
    expect(epic()).toBe(true);
    // every `only` names a dungeon in the data
    for (const e of E) if (e.only !== undefined) expect(DG.map((d) => d.name), e.name).toContain(e.only);
  });

  it('the weights are SPEC M5 4.\'s (M3.5 9.\'s table plus 神器 for 普通): a normal monster 12%, an elite 60%, a boss always two', () => {
    // M5 changed the table (SPEC M5 数据改动 drops.json): one per difficulty, 神器 in every one, 王者's boss drops three
    // M5.5 (SPEC M5.5 数据改动 drops.json) adds the 百星井 tables `dig` and `digDeep` next to these three; checked in well147.test
    const { normal, adventure, king } = DEFAULT_DATA.drops.equip;
    expect({ normal, adventure, king }).toEqual({
      normal: { mob: { chance: 0.12, grades: [70, 27, 3, 0, 0] }, elite: { chance: 0.6, grades: [30, 50, 15, 5, 0] }, boss: { count: 2, grades: [0, 45, 35, 17, 3] } },
      adventure: { mob: { chance: 0.15, grades: [55, 35, 9, 1, 0] }, elite: { chance: 0.7, grades: [15, 45, 30, 9, 1] }, boss: { count: 2, grades: [0, 30, 40, 25, 5] } },
      king: { mob: { chance: 0.18, grades: [40, 40, 17, 3, 0] }, elite: { chance: 0.8, grades: [5, 35, 40, 18, 2] }, boss: { count: 3, grades: [0, 15, 40, 39, 6] } } });
  });

  it('黑泥洼: Lv1 has only plain pieces, so a better or rare grade comes from Lv5; every slot comes up', () => {
    const slots = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const e = E[pickPiece(E, [1, 5], [0, 1, 1, 0, 0], random)];
      expect(e.lv).toBe(5); slots.add(e.slot);
    }
    expect(slots.size).toBe(9);
    // no tier has the grade: falls one grade lower (Lv15 has no 史诗 and no 神器: a rare; Lv10 has 灰烬, BACKLOG 128)
    expect(E[pickPiece(E, [15], [0, 0, 0, 0, 1], random)].tier).toBe(2);
    expect(E[pickPiece(E, [10], [0, 0, 0, 0, 1], random)].tier).toBe(3);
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
    W.D.drops.equip.normal.mob.chance = 1;
    startDojo('town'); W.items = [];
    for (let i = 0; i < 20; i++) { dropLoot(makeMon('slime', 100, 100)); dropLoot(makeMon('boss', 100, 100)); }
    expect(W.items).toEqual([]);
  });
});
