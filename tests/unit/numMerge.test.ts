// BACKLOG 126 (SPEC M5 1e, docs/ART.md 合并的数字): a many-hit source's hits on one enemy within view.json `mergeGap`
// s become one number with "×{次数}" (the sum; a crit among them: drawn as a crit); 0.3 s apart are two; another source
// or the hero's own moves keep their own numbers. stats() and the 修炼场 stats still count each hit. The three 觉醒技's
// skill info gets the lines docs/STORY.md M5 技能信息·觉醒技补的几行 asks for.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { addNum } from '../../src/logic/fx';
import { mergedFrom, mergeInto } from '../../src/logic/numMerge';
import { runStats } from '../../src/logic/stats';
import { dojoStats } from '../../src/logic/dojoStats';
import { skillInfo } from '../../src/logic/skillInfo';
import { fill, TXT } from '../../src/logic/text';
import type { Mon, Num } from '../../src/logic/types';

const GAP = DEFAULT_DATA.view.mergeGap;
const hero = () => W.hero!;

function fresh(): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  hooks.writeSave = () => {};
  fixSeed(126); startDojo('town', true); setBranch('saint');
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

function mon(dx: number): Mon {
  const h = hero(), m = makeMon('skeleton', h.x + dx, h.y);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const on = (m: object): Num[] => W.nums.filter((n) => n.ref === m && (n.kind === 'dmg' || n.kind === 'crit'));
/** A hit with no hit-stop (so game time runs on), as `key` would land it. */
const hit = (m: Mon, key = 'atk1'): boolean => { const h = hero(); return hitTarget(h, m, { mult: 1, knock: 0, stun: 0, stop: 0 }, h.x, key, ++h.cast); };

describe('合并的数字: the merge (docs/ART.md)', () => {
  it(`the same source on the same enemy within ${GAP} s: one number, the sum, the count`, () => {
    const m = mon(40);
    mergedFrom('field', () => { addNum(m, 10, 'dmg'); game.atime += 0.1; addNum(m, 20, 'dmg'); game.atime += 0.2; addNum(m, 5, 'dmg'); });
    expect(on(m).map((n) => [n.v, n.n])).toEqual([['35', 3]]); // each 0.25 s from the last one
  });
  it('0.3 s apart: two numbers', () => {
    const m = mon(40);
    mergedFrom('field', () => { addNum(m, 10, 'dmg'); game.atime += 0.3; addNum(m, 20, 'dmg'); });
    expect(on(m).map((n) => n.v)).toEqual(['10', '20']);
  });
  it('another source, or another enemy: their own numbers', () => {
    const a = mon(40), b = mon(60);
    mergedFrom('field', () => addNum(a, 10, 'dmg')); mergedFrom('lord', () => addNum(a, 7, 'dmg')); mergedFrom('field', () => addNum(b, 3, 'dmg'));
    mergedFrom('field', () => addNum(a, 1, 'dmg'));
    expect(on(a).map((n) => [n.v, n.src])).toEqual([['11', 'field'], ['7', 'lord']]);
    expect(on(b).map((n) => n.v)).toEqual(['3']);
  });
  it('one crit among them: the whole number is a crit', () => {
    const m = mon(40);
    mergedFrom('knight', () => { addNum(m, 10, 'dmg'); addNum(m, 30, 'crit'); addNum(m, 10, 'dmg'); });
    expect(on(m).map((n) => [n.v, n.kind, n.n])).toEqual([['50', 'crit', 3]]);
  });
  it('the hero\'s own moves (no source): a number a hit', () => {
    const m = mon(40); addNum(m, 10, 'dmg'); addNum(m, 10, 'dmg');
    expect(on(m).length).toBe(2); expect(on(m).every((n) => n.n === undefined)).toBe(true);
  });
  it('damage over time, 百分比掉血, 代价 and words do not merge', () => {
    const m = mon(40);
    mergedFrom('field', () => { for (const k of ['bleed', 'pct', 'transfer', 'bleed', 'pct', 'transfer'] as const) addNum(m, 4, k); addNum(m, '格挡！', 'guard'); });
    expect(W.nums.filter((n) => n.ref === m).length).toBe(7);
  });
  it('a merge pops it again and keeps it up; the pure function leaves a stale one alone', () => {
    const nums: Num[] = [{ x: 0, y: 0, z: 0, v: '5', kind: 'dmg', t: 0.6, ref: W, src: 's', n: 1, at: 1 }];
    expect(mergeInto(nums, W, 4, 'dmg', 's', 1 + GAP + 0.01, GAP)).toBe(false);
    expect(mergeInto(nums, W, 4, 'dmg', 's', 1 + GAP, GAP)).toBe(true);
    expect(nums[0]).toMatchObject({ v: '9', n: 2, t: 0.3, pop: 0.3, at: 1 + GAP });
  });
});

describe('合并的数字: real hits', () => {
  it('hits from a source: one number; stats() still counts every hit', () => {
    const m = mon(40), hp0 = m.hp;
    for (let i = 0; i < 5; i++) { mergedFrom('field', () => hit(m, 'swordField')); tick(STEP); }
    const n = on(m); expect(n.length).toBe(1); expect(n[0].n).toBe(5);
    expect(Number(n[0].v)).toBe(hp0 - m.hp);
    expect(runStats().moves.swordField?.dmg).toBe(hp0 - m.hp);
    expect(dojoStats().moves.swordField).toMatchObject({ hits: 5, dmg: hp0 - m.hp }); // the 修炼场 stats: hit by hit
  });
  it('the hero\'s own skill: each hit its own number', () => {
    const m = mon(40); for (let i = 0; i < 3; i++) { hit(m, 'atk1'); tick(STEP); }
    expect(on(m).length).toBe(3);
  });
  it('剑域\'s swords, the 统领\'s 魂爆 and the knights each merge under their own source', async () => {
    const { SRC: F } = await import('../../src/logic/swordField'), { SRC: L } = await import('../../src/logic/commander'), { SRC: K } = await import('../../src/logic/knight');
    expect(new Set([F, L, K]).size).toBe(3);
  });
});

describe('觉醒技的技能信息补齐 (docs/STORY.md M5 技能信息·觉醒技补的几行)', () => {
  const lines = (k: string, b: 'blood' | 'rune' | 'saint'): string[] => { setBranch(b); setHeroSw({ learnAll: true }); return skillInfo(k)!.lines.map((l) => l.text); };
  it('血星: the 完美格挡 share, 不触发饮血, 解放的霸体', () => {
    const t = lines('bloodStar', 'blood'), T = TXT.tip;
    for (const l of [T.starGuard, T.starNoLeech, T.unleashArmor]) expect(t).toContain(l);
    expect(T.starGuard).toBe('完美格挡挡下的伤害，一半攒进血星。');
  });
  it('统领降临: his 回敬, 解放的霸体', () => {
    const t = lines('commander', 'rune'), T = TXT.tip;
    expect(t).toContain('完美格挡时，他替你回敬一剑。'); expect(t).toContain('解放的霸体：整个动作');
    expect(t).toContain(T.lordRiposte);
  });
  it('剑域: the 完美格挡 volley and the four weapons\' swords, 解放的霸体', () => {
    const t = lines('swordField', 'saint'), F = DEFAULT_DATA.skills.swordField!.awaken!.field!;
    for (const l of [fill(TXT.tip.fieldGuard, { 个数: F.guardVolley }), '巨剑的飞剑算重击。', '太刀的飞剑暴击时，敌人流血。', `光剑的飞剑另带当前生命 ${F.swords.light.pct! * 100}% 的掉血。`, '解放的霸体：整个动作']) expect(t).toContain(l);
    expect(t).toContain('完美格挡时，射出 2 把飞剑。');
  });
  it('the data the words stand for: 一半 is 0.5; every 解放\'s 霸体 is the whole move', () => {
    expect(DEFAULT_DATA.skills.bloodStar!.awaken!.star!.guardShare).toBe(0.5);
    for (const k of ['bloodStar', 'commander', 'swordField']) { const u = DEFAULT_DATA.skills[k]!.unleash!; expect(u.armor, k).toEqual([0, u.dur]); }
  });
});
