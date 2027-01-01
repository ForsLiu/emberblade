// BACKLOG 63: main and result stats from one function (heroStats), the nine slots' data, and old saves moving over.
import fs from 'node:fs';
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA, SLOTS, STAT_KEYS } from '../../src/logic/data';
import { W, save, newSave, game } from '../../src/logic/state';
import { fixSave, wear } from '../../src/logic/gear';
import { heroStats, itemStats, classStats, newlyWearable, type Stats } from '../../src/logic/heroStats';
import { gainExp, need } from '../../src/logic/level';
import { mainK } from '../../src/logic/damage';
import { resetRun } from '../../src/logic/flow';
import { setBranch } from '../../src/logic/branch';

const E = DEFAULT_DATA.equipment;
const NOGUN = E.filter((q) => q.cls !== 'gunner' && q.cls !== 'mage' && q.cls !== 'assassin' && q.cls !== 'knight' /* 剑盾: shieldYard317.test.ts */); // the 枪手's guns and the 魔法师's 法杖 are counted on their own (BACKLOG 203, gunner203.test.ts; 248, mage248.test.ts), so are the 匕首 (283, knives283.test.ts)
const id = (name: string): number => { const i = E.findIndex((e) => e.name === name); if (i < 0) throw new Error(name); return i; };
const own = (name: string, lv = 0): number => save.bag.push({ id: id(name), lv, fails: 0 }) - 1;
const LV1 = ['守灯人的旧剑', '补丁皮甲', '补丁皮裤', '旧毡帽', '旧皮靴', '粗布手套', '麻绳手环', '玛格的灯笼坠', '铜指环'];

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.dojo = null; game.train = null; });

describe('equipment data (SPEC M3.5 7., M4 3.)', () => {
  it('the first ten keep their order and names; every piece is in docs/CLASS.md 第一章、第二章的装备', () => {
    expect(E.slice(0, 10).map((e) => e.name)).toEqual(['守灯人的旧剑', '巡夜者长剑', '星铁大剑', '流星雨', '补丁皮甲', '巡夜者斗篷', '晨曦卫士胸甲', '玛格的灯笼坠', '矿工的幸运币', '星屑戒指']);
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), at = doc.indexOf('### 第一章的装备（M3.5）'), sec = doc.slice(at, doc.indexOf('\n## ', at));
    expect(at).toBeGreaterThan(0);
    // M5's 神器 and 史诗 (BACKLOG 128): the branches' own are in their 专属装备, so anywhere in CLASS.md
    for (const e of E) expect((e.set || e.fx ? doc : sec).includes(e.name), e.name).toBe(true);
  });
  it('slots, levels and grades as the table: Lv1 has all nine slots, plain', () => {
    expect(SLOTS.map((s) => NOGUN.filter((e) => e.lv === 1 && e.slot === s).map((e) => e.name))).toEqual(LV1.map((n) => [n]));
    for (const e of E) { expect(SLOTS).toContain(e.slot); expect([1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50]).toContain(e.lv); expect(e.tier).toBeGreaterThanOrEqual(0); expect(e.tier).toBeLessThanOrEqual(4); }
    expect(E.filter((e) => e.lv === 1).every((e) => e.tier === 0)).toBe(true);
    expect([E[id('玛格的灯笼坠')].slot, E[id('矿工的幸运币')].slot, E[id('星屑戒指')].slot]).toEqual(['necklace', 'bracelet', 'ring']);
    expect([E[id('星屑戒指')].ring, E[id('铜指环')].ring]).toEqual(['range', 'cdr']);
  });
  it('a piece gives its slot formula × grade, plus its affix; a ring only its own stat', () => {
    // 巡夜者长剑: Lv5 高级 — attack (10 + 1.2 × 5) × 1.15 = 18.4 → 18, strength (2 + 0.8 × 5) × 1.15 = 6.9 → 7, agility +2
    expect(itemStats(E[id('巡夜者长剑')])).toEqual({ patk: 18, str: 7, agi: 2 });
    // 星屑戒指: Lv10 稀有 range (0.03 + 0.003 × 10) × 1.3 = 7.8%, crit +0.5%
    expect(itemStats(E[id('星屑戒指')])).toEqual({ range: 0.078, crit: 0.005 });
    expect(itemStats(E[id('铜指环')])).toEqual({ cdr: 0.022 });
    expect(itemStats(E[id('旧毡帽')])).toEqual({ pdef: 16, mdef: 10, str: 3, int: 3, mp: 26, mpRegen: 0.55 });
  });
});

describe('heroStats (SPEC M3.5 2.)', () => {
  it('Lv1, only 守灯人的旧剑: physical attack 11, main bonus about 1.09, HP about 294', () => {
    const s = heroStats();
    expect(s.patk).toBe(11); expect(s.str).toBe(23); // 20 + the sword's 3
    expect(mainK(s.str)).toBeCloseTo(1.092, 9);
    expect(s.hp).toBe(294); // 280 + 0.6 × 23 = 293.8 (BACKLOG 78)
    expect([s.mp, s.mpRegen, s.crit, s.critDmg, s.hit, s.evade].map((v) => +v.toFixed(9))).toEqual([420, 9, 0.036, 1.5, 3.6, 3.6]);
    expect([s.matk, s.pdef, s.mdef, s.aspd, s.cspd, s.ms, s.range, s.cdr, s.dotUp]).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('Lv10 血刃, all nine Lv1 pieces, the sword +5: every stat by the formula', () => {
    save.lv = 10; setBranch('blood');
    for (const n of LV1.slice(1)) wear(own(n));
    save.bag[0].lv = 5;
    const s = heroStats();
    const want: Stats = {
      str: 65 + 12, int: 17 + 9, agi: 30, fai: 17, // class 20+4×9+1×9 / 8+9 / 12+18 / 8+9; gear str 3+1+3+5, int 1+3+5
      patk: 11 * 1.35 + 2, matk: 2, hp: Math.round(280 + 108 + 0.6 * 77 + 8 + 14), mp: 400 + 72 + 2.5 * 26 + 26, mpRegen: 9 + 1.35 + 0.55,
      pdef: 26 + 16 + 16 + 7 + 7, mdef: 16 + 10 + 10 + 5 + 5, hit: 0.3 * 30 + 5, evade: 0.3 * 30 + 5,
      crit: 0.03 + 0.0005 * 30 + 0.011, critDmg: 1.5 + 0.055, aspd: 0.021, cspd: 0.021, ms: 0.031, range: 0, cdr: 0.022, dotUp: 0,
    };
    for (const k of STAT_KEYS) expect(s[k], k).toBeCloseTo(want[k], 9);
  });

  it('changing one piece changes only what it brings (旧皮靴: move speed, defenses, evade)', () => {
    const a = heroStats(); wear(own('旧皮靴')); const b = heroStats();
    expect(STAT_KEYS.filter((k) => a[k] !== b[k]).sort()).toEqual(['evade', 'mdef', 'ms', 'pdef']);
    expect(b.evade - a.evade).toBe(5);
  });

  it('enhancing scales the weapon\'s slot attack only, not an attack affix', () => {
    W.D.equipment.push({ name: 't', slot: 'weapon', lv: 1, tier: 0, affix: { patk: 10 } });
    save.bag.push({ id: W.D.equipment.length - 1, lv: 5, fails: 0 }); save.worn.weapon = 1;
    expect(heroStats().patk).toBeCloseTo(11 * 1.35 + 10, 9);
  });

  it('two ring-type cooldown cuts multiply: 1 − (1 − 0.2)² = 36%', () => {
    W.D.equipment.push({ name: 't', slot: 'bracelet', lv: 1, tier: 0, affix: { cdr: 0.2 } });
    W.D.growth.slots.ring = { cdr: [0.2, 0] };
    wear(own('铜指环')); save.bag.push({ id: W.D.equipment.length - 1, lv: 0, fails: 0 }); wear(save.bag.length - 1);
    expect(heroStats().cdr).toBeCloseTo(0.36, 9);
  });

  it('after the class change the branches differ as the growth table: 血刃 strength, 灵阵师 faith, 剑圣 agility', () => {
    const at = (b: 'blood' | 'rune' | 'saint' | null) => classStats(20, 'swordsman', b);
    expect(at(null)).toEqual({ str: 96, int: 27, agi: 50, fai: 27 });
    expect(at('blood')).toEqual({ str: 115, int: 27, agi: 50, fai: 27 });
    expect(at('rune')).toEqual({ str: 96, int: 27, agi: 50, fai: 65 });
    expect(at('saint')).toEqual({ str: 96, int: 27, agi: 88, fai: 27 });
    save.lv = 20; const base = heroStats(); setBranch('blood');
    expect(heroStats().str - base.str).toBe(19); expect(heroStats().hp - base.hp).toBe(Math.round(280 + 12 * 19 + 0.6 * 118) - Math.round(280 + 12 * 19 + 0.6 * 99)); // strength +19 → HP +11.4, each side rounded
  });

  it('a level up brings the new level\'s HP and MP, filled', () => {
    resetRun(); const h = W.hero!; h.hp = 10;
    gainExp(need(1), 'kill');
    expect(save.lv).toBe(2);
    expect([h.maxHp, h.hp]).toEqual([308, 308]); // 280 + 12 per level + 0.6 × (23 + 4) = 308.2
    expect(h.maxMp).toBe(heroStats().mp);
  });

  it('有能穿的装备了。 after a level up only when a bag piece now fits that did not before', () => {
    resetRun(); own('补丁皮甲'); save.lv = 4;
    gainExp(need(4), 'kill');
    expect(game.msgs.map((m) => m.text)).not.toContain('有能穿的装备了。');
    const i = own('巡夜者斗篷'); save.lv = 4; save.exp = 0;
    expect(newlyWearable(4, 5)).toEqual([i]);
    gainExp(need(4), 'kill');
    expect(game.msgs.map((m) => m.text)).toContain('有能穿的装备了。');
  });
});

describe('old saves move to nine slots (SPEC M3.5 13.)', () => {
  const load = (s: object): void => { Object.assign(save, newSave(), s); fixSave(); };
  it('three first clears, all three old slots worn, ten pieces with enhances: Lv13, the right slots, same indices', () => {
    const bag = E.slice(0, 10).map((_, i) => ({ id: i, lv: i === 1 ? 4 : i === 2 ? 2 : 0, fails: i === 1 ? 1 : 0 }));
    const old = { bag, worn: { weapon: 1, armor: 5, trinket: 9 }, cleared: 3, lv: undefined, exp: undefined, branch: 'blood' };
    load(old);
    expect([save.lv, save.exp]).toEqual([13, 0]);
    expect(save.bag).toEqual(bag.map((b) => ({ ...b, new: false, lock: false }))); // BACKLOG 66: old pieces are not 新 and not locked
    expect(save.worn).toEqual({ weapon: 1, top: 5, bottom: -1, head: -1, shoes: -1, gloves: -1, bracelet: -1, necklace: -1, ring: 9 });
    load({ ...old, worn: { weapon: 0, armor: 4, trinket: 7 } }); expect(save.worn.necklace).toBe(7);
    load({ ...old, worn: { weapon: 0, armor: -1, trinket: 8 } }); expect([save.worn.bracelet, save.worn.top]).toEqual([8, -1]);
  });
  it('a Lv13 save wearing 流星雨 (Lv20) keeps it on; taken off, it cannot go back on', () => {
    load({ bag: [{ id: 0, lv: 0 }, { id: 3, lv: 2 }], worn: { weapon: 1, armor: -1, trinket: -1 }, cleared: 3, lv: undefined });
    expect(save.lv).toBe(13); expect(save.worn.weapon).toBe(1);
    expect(heroStats().str).toBeGreaterThan(classStats(13, 'swordsman', null).str + 10); // 流星雨's strength counts while worn
    wear(0); expect(wear(1)).toBe(false); expect(save.worn.weapon).toBe(0);
  });
});
