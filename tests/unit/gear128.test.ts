// BACKLOG 128 (SPEC M5 3., docs/CLASS.md 装备): the 53 new pieces (44 神器 in ten sets, 9 史诗) as CLASS.md writes them,
// after M4's pieces; set piece counts (only pieces the hero can wear, of their branch) and the 2 / 3 / 5 tiers; a branch's
// own pieces; 跟出来的伤害 (no sword, no 统领 version, no 饮血, no 连斩心得, no interrupt; crits, 增伤, 技能范围, merged
// numbers, counted under the name); the equipment info and the skill info; 一键出售 / 一键分解 and the 神器 confirm; the
// two 落星镇 lines.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SET_SLOTS, type BranchId, type SkillKey, type StatKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setAttrs, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { heroStats, itemStats } from '../../src/logic/heroStats';
import { frenzyOf } from '../../src/logic/frenzy';
import { chainStacks, chainUp } from '../../src/logic/saint';
import { heroUp } from '../../src/logic/damage';
import { wear } from '../../src/logic/gear';
import { canWear } from '../../src/logic/bag';
import { epicNow, epicWorn, fullArmorSet, setBonus, setCd, setCounts, setOn, setsNow, skillCd, tierOf } from '../../src/logic/sets';
import { extraAround, extraBig, extraHit, isExtra } from '../../src/logic/extraHit';
import { cannotWear, epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { breakOne, bulkPick, ALL } from '../../src/logic/shop';
import { awakeInfo } from '../../src/logic/awake';
import { fieldLook } from '../../src/logic/swordField';
import { runStats } from '../../src/logic/stats';
import { dojoStats } from '../../src/logic/dojoStats';
import { skillInfo } from '../../src/logic/skillInfo';
import { STORY } from '../../src/logic/story';
import { fill, TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment, SETS = DEFAULT_DATA.sets;
const hero = () => W.hero!;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
/** Puts `names` in the bag and wears each (the dojo's wear rules: no branch check), returns their bag indices. */
function put(...names: string[]): number[] {
  return names.map((n) => { save.bag.push({ id: id(n), lv: 0, fails: 0, new: false, lock: false }); const i = save.bag.length - 1; save.worn[W.D.equipment[id(n)].slot] = i; return i; });
}
const bagOnly = (name: string): number => { save.bag.push({ id: id(name), lv: 0, fails: 0, new: false, lock: false }); return save.bag.length - 1; };

function fresh(b: BranchId | null = 'saint'): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  hooks.writeSave = () => {};
  fixSeed(128); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

function mon(dx: number, kind: 'skeleton' | 'boss' = 'skeleton'): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
function cast(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.cds[k] = 0; h.mp = h.maxMp;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP);
  expect(h.mkey, k).toBe(k);
  for (let i = 0; i < 400 && h.mkey === k; i++) tick(STEP);
}
const HIT = { mult: 1, knock: 0, stun: 0.1 };

// ---- the data: CLASS.md's tables ----

const CLASS = fs.readFileSync('docs/CLASS.md', 'utf8');
const STAT: Record<string, StatKey> = Object.fromEntries(Object.entries(TXT.statNames).map(([k, v]) => [v, k as StatKey]));
const RING: Record<string, string> = { 冷却缩减: 'cdr', 技能范围: 'range', 持续伤害强化: 'dotUp' };
/** "力量 +20，暴击率 +4%" → { str: 20, crit: 0.04 } (a % stat as a fraction). */
function affix(t: string): Partial<Record<StatKey, number>> {
  return Object.fromEntries(t.split('，').map((p) => { const m = /^(.+?) \+([\d.]+)(%?)$/.exec(p.trim())!; expect(m, p).not.toBeNull(); return [STAT[m[1]], m[3] ? Math.round(Number(m[2]) * 10) / 1000 : Number(m[2])]; }));
}
const cells = (l: string): string[] => l.split('|').slice(1, -1).map((c) => c.trim());
const rowsUnder = (head: string): string[][] => { const at = CLASS.indexOf(head); expect(at, head).toBeGreaterThan(0); const out: string[][] = []; for (const l of CLASS.slice(at).split('\n').slice(1)) { if (!l.startsWith('|')) { if (out.length) break; continue; } out.push(cells(l)); } return out.slice(1); };

describe('the 53 pieces (SPEC M5 3., docs/CLASS.md)', () => {
  const NEW = E.slice(226, 279);
  it('M4\'s 226 pieces keep their places (saves hold indices); the 53 come after: 44 神器 and 9 史诗', () => {
    expect(E.filter((q, i) => q.cls !== 'gunner' && i < 368)).toEqual(E.slice(0, 333)); expect(E.slice(0, 333)).toHaveLength(333); // + M5.5's 54 Lv45, Lv50 pieces after them (BACKLOG 151, drops.test.ts); the 枪手's guns come after all of these (gunner203.test.ts)
    expect(E[3].name).toBe('流星雨'); expect(E[225].name).toBe('阶晶钢戒指');
    expect(E.slice(0, 226).filter((q) => q.tier > 2).map((q) => q.name)).toEqual(['流星雨']);
    expect(NEW.filter((q) => q.tier === 3)).toHaveLength(44);
    expect(NEW.filter((q) => q.tier === 4).map((q) => q.name)).toEqual(['雷鸣', '回旋', '破绽', '饮血者', '饿狼', '镇魂', '不眠', '千刃', '剑匣']);
    expect(new Set(E.map((q) => q.name)).size).toBe(E.length);
  });
  it('流星雨 has its effect and drops by its level now (no `only`)', () => {
    expect(E[3]).toMatchObject({ fx: 'meteorRain', lv: 20, tier: 4, affix: { str: 10, crit: 0.03 } });
    expect(E[3].only).toBeUndefined();
  });
  it('the four common armor sets: names, slots, level, description and affix as CLASS.md 剑士的通用防具套', () => {
    const rows = rowsUnder('| 套装 | 档位 | 上装 | 下装 | 头盔 | 鞋子 | 手套 | 描述 |');
    expect(rows.map((r) => r[0])).toEqual(['巡夜者', '灰烬', '黄铜', '晨曦']);
    const fixed = /固定词条（每件一样）：(.+)。/.exec(CLASS)![1].split('，').map((p) => p.trim());
    for (const r of rows) {
      const sid = Object.keys(SETS).find((k) => SETS[k].name === r[0])!, set = SETS[sid];
      expect(set).toMatchObject({ kind: 'armor', lv: Number(r[1].slice(2)) }); expect(set.branch).toBeUndefined();
      const af = affix(fixed.find((f) => f.startsWith(r[0]))!.slice(r[0].length).trim());
      SET_SLOTS.armor.forEach((slot, i) => expect(E.find((q) => q.name === r[2 + i]), r[2 + i]).toMatchObject({ slot, lv: set.lv, tier: 3, set: sid, desc: r[7], affix: af }));
    }
  });
  it('the six branch sets: names, slots, ring stat, description and affix as each branch\'s 专属装备', () => {
    const BR: Record<string, BranchId> = { 血誓部: 'blood', 狼牙: 'blood', 守墓人: 'rune', 剑冢: 'rune', 剑术院: 'saint', 白冠: 'saint' };
    let n = 0;
    for (let at = CLASS.indexOf('| 套装 | 上装 / 手镯 |'); at > 0; at = CLASS.indexOf('| 套装 | 上装 / 手镯 |', at + 1)) {
      for (const l of CLASS.slice(at).split('\n').slice(2)) {
        if (!l.startsWith('|')) break;
        const r = cells(l), sid = Object.keys(SETS).find((k) => SETS[k].name === r[0])!, set = SETS[sid];
        expect(set, r[0]).toMatchObject({ lv: 40, branch: BR[r[0]] });
        const names = r.slice(1, 6).filter(Boolean), slots = SET_SLOTS[set.kind];
        expect(names).toHaveLength(slots.length);
        names.forEach((nm, i) => {
          const name = nm.replace(/（.*）$/, ''), ring = /（(.*)）$/.exec(nm)?.[1];
          const q = E.find((x) => x.name === name);
          expect(q, name).toMatchObject({ slot: slots[i], lv: 40, tier: 3, set: sid, branch: BR[r[0]], desc: r[6], affix: affix(r[7]) });
          expect(q!.ring, name).toBe(ring ? RING[ring] : undefined);
          n++;
        });
      }
    }
    expect(n).toBe(24);
  });
  it('the nine new 史诗: level, branch, affix and description as CLASS.md', () => {
    const common = rowsUnder('| 名字 | 档位 | 效果 | 固定词条 | 描述 |');
    const own: string[][] = []; for (let at = CLASS.indexOf('| 史诗 | 固定词条 | 描述 |'); at > 0; at = CLASS.indexOf('| 史诗 | 固定词条 | 描述 |', at + 1)) for (const l of CLASS.slice(at).split('\n').slice(2)) { if (!l.startsWith('|')) break; own.push(cells(l)); }
    expect(own).toHaveLength(6);
    for (const r of common.filter((c) => c[0] !== '流星雨')) expect(E.find((q) => q.name === r[0]), r[0]).toMatchObject({ slot: 'weapon', tier: 4, lv: Number(r[1].slice(2)), affix: affix(r[3]), desc: r[4] });
    const BR: Record<string, BranchId> = { 饮血者: 'blood', 饿狼: 'blood', 镇魂: 'rune', 不眠: 'rune', 千刃: 'saint', 剑匣: 'saint' };
    for (const r of own) expect(E.find((q) => q.name === r[0]), r[0]).toMatchObject({ slot: 'weapon', tier: 4, lv: 40, branch: BR[r[0]], affix: affix(r[1]), desc: r[2] });
    for (const q of E.filter((x) => x.tier === 4)) expect(Object.keys(DEFAULT_DATA.epics), q.name).toContain(q.fx);
  });
  it('sets.json: the ten sets, the 枪手\'s own (BACKLOG 221–223) and the 魔法师\'s (266–268) and the 刺客\'s (300–302), the 圣骑士\'s (338), the 惩戒骑士\'s (339), the 龙骑士\'s (340), each with one piece per slot of its kind; every effect id has its words', () => {
    expect(Object.keys(SETS)).toHaveLength(34);
    for (const [k, s] of Object.entries(SETS)) {
      expect(E.filter((q) => q.set === k).map((q) => q.slot).sort(), k).toEqual([...SET_SLOTS[s.kind]].sort());
      expect(Object.keys(TXT.gear.sets[k] ?? {}).sort(), k).toEqual(Object.keys(s.bonus).sort());
    }
    for (const k of Object.keys(DEFAULT_DATA.epics)) expect(TXT.gear.epics[k], k).toBeDefined();
  });
  it('the M5 words are docs/STORY.md\'s, word for word (placeholders aside)', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), at = story.indexOf('## M5 用的文案'), m5 = story.slice(at, story.indexOf('\n## ', at + 5));
    const GUNS = ['siege', 'gunsmith', 'fireTrail', 'pentThunder', 'clockwork', 'keyring', 'queenBee', 'clockHeart', 'frontier', 'gambler', 'sixShot', 'comeBack', 'weatherRoom', 'threeColors', 'threePhase', 'rod', 'covenant', 'tuningFork', 'chorusOrb', 'guideLamp', 'belfry', 'pocketWatch', 'hourglass', 'seashell', 'ravenCoat', 'brokenChain', 'shadowFang', 'darkAlley', 'snakeDoctor', 'fiveFlavors', 'scorpion', 'medicineJar', 'greyWoods', 'bait', 'starChaser', 'castNet', 'matins', 'candlestick', 'daybreak', 'matinBell', 'ironLaw', 'waxSeal', 'condemn', 'emptyBox', 'redScales', 'reins', 'dragonTooth', 'kindling']; // (and the 魔法师's: mage266.test.ts, mage267.test.ts, mage268.test.ts; the 刺客's: raven300.test.ts, venom301.test.ts, hunter302.test.ts; the 圣骑士's: paladin338rules.test.ts) M8's: word for word in gunner221.test.ts to gunner223.test.ts
    const g = TXT.gear, all = [g.setHead, g.setRow, g.fx, g.only, g.cannot, g.off, g.skillSet, g.skillEpic, ...Object.entries(g.sets).filter(([k]) => !GUNS.includes(k)).flatMap(([, t]) => Object.values(t).flat()), ...Object.entries(g.epics).filter(([k]) => !GUNS.includes(k)).flatMap(([, t]) => t), TXT.shop.noEpic, TXT.smash.noEpic, TXT.smash.askSet];
    for (const t of all) for (const f of t.split(/\{[^}]*\}/).map((x) => x.trim()).filter(Boolean)) expect(m5.includes(f), f).toBe(true);
    for (const k of ['shop.set', 'forge.epic']) expect(m5, k).toContain(STORY.lines[k][1]);
    expect(STORY.lines['shop.set'][0]).toBe('tilly'); expect(STORY.lines['forge.epic'][0]).toBe('bruno');
  });
});

describe('set piece counts and tiers', () => {
  it('2, 3, 5 pieces for an armor set (2, 3 for an accessory set); 1 piece does nothing', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => tierOf('nightwatch', n))).toEqual([0, 0, 2, 3, 3, 5]);
    expect([0, 1, 2, 3].map((n) => tierOf('whiteCrown', n))).toEqual([0, 0, 2, 3]);
  });
  it('counts what the hero wears; the bonus merges every working count up to the highest', () => {
    put('巡夜者的风帽');
    expect(setOn('nightwatch')).toBe(0); expect(setBonus('nightwatch')).toEqual({});
    put('巡夜者的绑腿');
    expect(setsNow()).toEqual({ nightwatch: { n: 2, on: 2 } }); expect(setBonus('nightwatch')).toEqual({ cd: 0.75 });
    put('巡夜者的夜行靴');
    expect(setBonus('nightwatch')).toEqual({ cd: 0.75, waveRange: 1.5 });
  });
  it('a piece above the hero\'s level does not count', () => {
    setHeroLv(4); put('巡夜者的风帽', '巡夜者的绑腿');
    expect(setCounts().nightwatch).toBeUndefined();
    setHeroLv(5); expect(setCounts().nightwatch).toBe(2);
  });
  it('a branch\'s own pieces count only for that branch; another branch\'s still give their stats', () => {
    put('剑术院的练剑服', '剑术院的长裤');
    expect(setOn('academy')).toBe(2);
    setBranch('blood');
    expect(setOn('academy')).toBe(0);
    // the two pieces' agility still counts in full: with them minus without them = both pieces' agility
    const withThem = heroStats().agi, top = save.worn.top, bottom = save.worn.bottom;
    const want = [top, bottom].reduce((a, i) => a + (itemStats(W.D.equipment[save.bag[i].id]).agi ?? 0), 0);
    expect(want).toBeGreaterThanOrEqual(28); // 14 + 14 fixed, plus their base agility if any
    save.worn.top = -1; save.worn.bottom = -1;
    expect(withThem - heroStats().agi).toBeCloseTo(want, 6);
    save.worn.top = top; save.worn.bottom = bottom;
    const i = save.worn.top, q = W.D.equipment[save.bag[i].id];
    expect(gearInfo(q).off).toBe(TXT.gear.off);
  });
});

describe('a branch\'s own pieces (SPEC M5 3.)', () => {
  it('another branch, or no branch yet: 穿不上 (wear() refuses, no 能穿 mark, the note names the branch)', () => {
    fresh('blood');
    const i = bagOnly('千刃'), q = W.D.equipment[save.bag[i].id];
    expect(wear(i)).toBe(false); expect(canWear(i)).toBe(false);
    expect(cannotWear(q)).toBe(fill(TXT.gear.cannot, { 分支名: '剑圣' }));
    fresh(null); const j = bagOnly('千刃'); expect(wear(j)).toBe(false);
    fresh('saint'); const k = bagOnly('千刃'); expect(cannotWear(W.D.equipment[save.bag[k].id])).toBeNull(); expect(wear(k)).toBe(true);
    expect(epicNow()).toBe('thousand');
  });
  it('a 史诗 of another branch, worn since a test-stage 转职: no effect', () => {
    put('千刃'); expect(epicNow()).toBe('thousand');
    setBranch('rune'); expect(epicNow()).toBeNull();
    setBranch(null); put('雷鸣'); expect(epicNow()).toBe('thunder'); // a common 史诗: anyone
  });
});

describe('跟出来的伤害 (SPEC M5 3.: the common rules)', () => {
  it('a set\'s and a 史诗\'s name are extra; a skill or a move is not', () => {
    for (const n of ['流星雨', '剑冢', '巡夜者', '饮血者']) expect(isExtra(n), n).toBe(true);
    for (const k of ['atk1', 'meteor', 'swordField', '']) expect(isExtra(k), k).toBe(false);
  });
  it('goes through the damage formula; counted under its name (stats().gear, moves, the 修炼场); its numbers merge', () => {
    const m = mon(40), hp0 = m.hp;
    expect(extraHit(m, HIT, hero().x, '流星雨')).toBe(true);
    game.atime += 0.1; extraHit(m, HIT, hero().x, '流星雨');
    const dmg = hp0 - m.hp;
    expect(runStats().gear['流星雨']).toEqual({ n: 2, dmg });
    expect(runStats().moves['流星雨']).toMatchObject({ name: '流星雨', dmg });
    expect(dojoStats().moves['流星雨']).toMatchObject({ hits: 2, dmg });
    const nums = W.nums.filter((n) => n.ref === m && n.kind === 'dmg');
    expect(nums.map((n) => [Number(n.v), n.n])).toEqual([[dmg, 2]]);
  });
  it('can crit', () => {
    const m = mon(40); overrideRandom(() => 0);
    extraHit(m, HIT, hero().x, '回旋');
    expect(W.nums.some((n) => n.ref === m && n.kind === 'crit')).toBe(true);
  });
  it('takes 增伤 like any move (血怒 here)', () => {
    fresh('blood'); const m = mon(40), h = hero();
    h.hp = h.maxHp * 0.1;
    expect(heroUp(m, '饮血者')).toBeGreaterThan(0);
    expect(heroUp(m, '饮血者')).toBe(heroUp(m, 'atk1'));
  });
  it('no 连斩心得 (剑圣): an extra hit adds no stack and takes none; a skill (the control) does', () => {
    const m = mon(40);
    cast('arc'); const n = chainStacks(); expect(n).toBeGreaterThan(0); // the control: a skill stacks it
    expect(heroUp(m, 'arc')).toBeGreaterThan(heroUp(m, '流星雨')); // the arc takes its stacks, the extra hit none
    expect(heroUp(m, '流星雨')).toBe(heroUp(m, 'atk1'));
    extraHit(m, HIT, hero().x, '流星雨'); tick(STEP);
    expect(chainStacks()).toBe(n);
    expect(chainUp('流星雨')).toBe(0);
  });
  it('no 统领 version (统领降临): a skill (the control) brings his echo, an extra hit none', () => {
    fresh('rune'); cast('commander'); expect(awakeInfo()?.id).toBe('commander'); steps(0.3);
    const m = mon(40), lordNums = (): number => W.nums.filter((x) => x.src === 'lord').length;
    W.nums = [];
    for (let i = 0; i < 5; i++) { extraHit(m, HIT, hero().x, '镇魂'); steps(0.3); }
    expect(lordNums()).toBe(0);
    cast('rise'); steps(0.6);
    expect(lordNums()).toBeGreaterThan(0);
  });
  it('no 饮血 (血刃): the HP stays', () => {
    fresh('blood'); const m = mon(40), h = hero(); h.hp = h.maxHp * 0.5; const hp = h.hp;
    extraHit(m, HIT, h.x, '饮血者');
    expect(h.hp).toBe(hp);
  });
  it('no 剑域 sword: a plain hit brings one, an extra hit none', () => {
    cast('swordField'); expect(awakeInfo()?.id).toBe('swordField'); steps(0.3);
    const m = mon(60);
    extraHit(m, HIT, hero().x, '流星雨'); tick(STEP);
    expect(fieldLook().flying).toHaveLength(0);
    const h = hero(); hitTarget(h, m, HIT, h.x, 'atk1', ++h.cast); tick(STEP);
    expect(fieldLook().flying.length).toBeGreaterThan(0); // the control: a plain hit does bring one
  });
  it('interrupts nothing, even heavy', () => {
    const b = mon(40, 'boss'); go(b, 'wind'); b.brkCd = 0; b.jumped = false;
    extraHit(b, { ...HIT, heavy: true }, hero().x, '破绽');
    expect(b.state).toBe('wind');
  });
  it('its reach grows with 技能范围: at 1.2 × the radius, out with none, in with +50%', () => {
    expect(heroStats().range).toBe(0);
    const h = hero(), m = mon(60 * 1.2), hp0 = m.hp;
    expect(extraAround(h.x, h.y, 60, 20, HIT, '回旋')).toEqual([]);
    expect(m.hp).toBe(hp0);
    setAttrs({ range: 0.5 }); expect(extraBig()).toBeCloseTo(1.5, 9);
    expect(extraAround(h.x, h.y, 60, 20, HIT, '回旋')).toEqual([m]);
    expect(m.hp).toBeLessThan(hp0);
  });
});

describe('skill info and the fight read one cooldown (2026-12-11: the info follows sets)', () => {
  it('巡夜者 2 件: 坠星斩 goes on the same cooldown the info shows, with its line', () => {
    const base = W.D.skills.meteor!.cd;
    expect(skillInfo('meteor')!.cd).toBe(skillCd('meteor', base));
    put('巡夜者的风帽', '巡夜者的绑腿');
    const cd = skillCd('meteor', base);
    expect(setCd('meteor', base)).toBeCloseTo(base * 0.75, 9);
    expect(skillInfo('meteor')!.cd).toBe(cd);
    cast('meteor'); // the cast puts the same number on
    expect(hero().cds.meteor).toBeGreaterThan(cd - 2); // counted down while the move ran
    const t = skillInfo('meteor')!.lines.map((l) => l.text);
    expect(t).toContain(fill(TXT.gear.skillSet, { 套装名: '巡夜者', 件数: 2, 效果: '坠星斩冷却 -25%。' }));
  });
  it('test data: a set with a cooldown in seconds (above 1) sets it; the info and the cast agree', () => {
    W.D.sets.ash.bonus['2'] = { cd: 3 };
    put('灰烬鳞甲', '灰烬裹腿');
    expect(setCd('spin', 7)).toBe(3);
    const want = skillCd('spin', W.D.skills.spin!.cd);
    expect(skillInfo('spin')!.cd).toBe(want);
    const h = hero(); h.cds.spin = 0; press('spin'); for (let i = 0; i < 30 && h.mkey !== 'spin'; i++) tick(STEP);
    expect(h.mkey).toBe('spin'); expect(h.cds.spin).toBeCloseTo(want, 1);
  });
  it('only the highest working count\'s line; a 史诗 that changes the skill adds its own', () => {
    put('巡夜者的风帽', '巡夜者的绑腿', '巡夜者的夜行靴', '巡夜者的提灯手套', '巡夜者的油布大衣');
    expect(gearSkillLines('meteor')).toEqual([fill(TXT.gear.skillSet, { 套装名: '巡夜者', 件数: 5, 效果: setEffect('nightwatch', 5) })]);
    put('雷鸣');
    expect(gearSkillLines('draw')).toEqual([fill(TXT.gear.skillEpic, { 装备名: '雷鸣', 效果: epicEffect('thunder') })]);
    expect(gearSkillLines('arc')).toEqual([]);
  });
});

describe('the equipment info (docs/STORY.md 装备信息, docs/ART.md)', () => {
  it('a 神器: 套装：{name}（worn/all）, then a line per count, the working ones lit', () => {
    put('巡夜者的风帽', '巡夜者的绑腿', '巡夜者的夜行靴');
    const g = gearInfo(W.D.equipment[id('巡夜者的风帽')]);
    expect(g.lines.map((l) => [l.text, l.on])).toEqual([
      ['套装：巡夜者（3/5）', true],
      ['2 件：坠星斩冷却 -25%。', true],
      ['3 件：坠星斩的冲击波射程 +50%。', true],
      ['5 件：坠星斩落地后，可以再按两次。每按一次，追加一圈冲击环。', false],
    ]);
    expect(g.lines[0].mark).toBe(SETS.nightwatch.mark); expect(g.only).toBeNull(); expect(g.off).toBeNull();
  });
  it('the numbers come from the data: 血誓部, 狼牙, 守墓人, 剑冢, 剑术院, 白冠, and the 史诗', () => {
    expect(setEffect('bloodOath', 2)).toBe('暴走冷却 11 秒，暴走时能再开。');
    expect(setEffect('bloodOath', 3)).toBe(`暴走时再开，多叠一层。每层效果 +20%，各留 ${Number((frenzyOf(DEFAULT_DATA.skills.frenzy)!.time * 1.2).toFixed(1))} 秒。`); // one layer at the hero's 信仰 (BACKLOG 135: the fight's time)
    expect(setEffect('wolfFang', 2)).toBe(`链着时，每秒从每个敌人抽 ${Math.round(heroStats().hp * 0.01)} 血。`);
    expect(setEffect('wolfFang', 3)).toBe('鲜血链接一次连 3 个。只连一个时，转走 60%。');
    expect(setEffect('gravekeeper', 3)).toBe('法阵范围 +30%，留 14 秒。');
    expect(setEffect('swordTomb', 2)).toBe('重劈和剑术的最后一下，多一道亡灵斩击。镇魂斩冷却 -30%。');
    expect(setEffect('swordTomb', 3)).toBe('降灵不再给增益。每吸一个阵，下一个剑术 +190%。'); // next 0.4 → 0.6 (BACKLOG 145) → 2.0 (158) → 1.9 (170, Q165)
    expect(setEffect('academy', 2)).toBe('拔刀术蓄满快 40%。');
    expect(setEffect('whiteCrown', 2)).toBe('换剑没有冷却。换剑后的第一招快 50%。');
    expect(setEffect('whiteCrown', 3)).toBe('换剑后，上一把的特色再留 5 秒。');
    expect(epicEffect('meteorRain')).toBe('技能收招时，身前落下 5 把星光剑。');
    expect(epicEffect('flaw')).toBe('普攻伤害 -30%。打断成功时，那个敌人挨一记重创。身边炸开一圈冲击波。');
    expect(epicEffect('swordCase')).toBe('换剑后的第一招，带一把飞剑。剑域里带 3 把。');
  });
  it('a 史诗: 特效：…; a branch\'s own: {分支名}专属 in its colour', () => {
    const g = gearInfo(W.D.equipment[id('千刃')]);
    expect(g.lines).toEqual([{ text: '特效：所有剑光都分成三道。', on: true, star: true }]);
    expect(g.only).toEqual({ text: '剑圣专属', col: W.D.branches.saint.col });
    expect(gearInfo(W.D.equipment[id('流星雨')]).only).toBeNull();
  });
});

describe('糖摊, 分解 and the two 落星镇 lines', () => {
  it('一键出售 / 一键分解 leave 神器 and 史诗; one 神器 at a time asks 这是神器。真拆？', () => {
    const a = bagOnly('巡夜者的风帽'), e = bagOnly('雷鸣'), p = bagOnly('白钢头盔');
    const picked = bulkPick(ALL);
    expect(picked).toContain(p); expect(picked).not.toContain(a); expect(picked).not.toContain(e);
    expect(breakOne(a)).toBe('ask'); expect(breakOne(e)).toBe('ask');
    expect(breakOne(a, true)).toBe(true);
  });
  it('shop.set: a whole armor set (five counting pieces); forge.epic: a 史诗 in hand', () => {
    expect(fullArmorSet()).toBe(false); expect(epicWorn()).toBe(false);
    put('巡夜者的风帽', '巡夜者的绑腿', '巡夜者的夜行靴', '巡夜者的提灯手套');
    expect(fullArmorSet()).toBe(false);
    put('巡夜者的油布大衣'); expect(fullArmorSet()).toBe(true);
    put('雷鸣'); expect(epicWorn()).toBe(true);
    fresh('blood'); put('狼牙手串', '头狼的牙坠', '狼牙骨戒'); expect(fullArmorSet()).toBe(false); // an accessory set is not armor
  });
});
