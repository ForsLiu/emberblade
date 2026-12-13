// BACKLOG 89 (SPEC M3.6 6.): a branch's passives only take the hero's own branch's skills (and the attack chain and the
// four 通用 skills). Another branch's basic skills are cast as before 转职: no 血怒 (damage, speeds), no 饮血, no circle
// bonus, no 连斩心得. One function (branch.takesPassives) decides; the skill info says so for another branch's skill;
// the passives' info (被动的信息) takes its numbers from data/branches.json. Old saves keep their branch; the master's skill
// waits for Lv 20; the passives work.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { heroUp } from '../../src/logic/damage';
import { heroSpeeds } from '../../src/logic/pace';
import { circles } from '../../src/logic/rune';
import { chainStacks, resetSaint } from '../../src/logic/saint';
import { otherBranchSkill, setBranch, takesPassives } from '../../src/logic/branch';
import { knows, learned } from '../../src/logic/absorb';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { fixSave } from '../../src/logic/gear';
import { branchTally } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(branch: BranchId | null): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  save.bar = ['cleave', 'iceCircle', 'draw', 'rise', 'arc', 'meteor', 'spin', 'drain', 'fireCircle', 'slash', null, null, null, null];
  fixSeed(89); resetRun(); resetSaint(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222;
}
beforeEach(() => { fresh(null); overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
function mon(kind: MonKind, x: number, y = 222): Mon {
  const m = makeMon(kind, x, y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m); return m;
}
function cast(k: SkillKey, steps = 40): void {
  const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1;
  press(k); for (let i = 0; i < steps; i++) tick(STEP);
}
const lowHp = (): void => { const h = hero(); h.hp = Math.round(h.maxHp * 0.2); };

describe('one function decides (branch.takesPassives)', () => {
  it('the attack chain, the 通用 skills and the hero\'s own branch\'s take them; another branch\'s do not', () => {
    fresh('saint');
    for (const k of ['atk1', 'dash', 'air', 'rise', 'arc', 'meteor', 'spin', 'draw', 'slash', 'rift']) expect(takesPassives(k), k).toBe(true);
    for (const k of ['cleave', 'drain', 'iceCircle', 'fireCircle', 'bloodRush', 'requiem']) expect(takesPassives(k), k).toBe(false);
    expect(otherBranchSkill('cleave')).toBe(true); expect(otherBranchSkill('rise')).toBe(false);
    fresh(null); expect(otherBranchSkill('cleave')).toBe(false); // before 转职 nothing is "another branch's"
  });
});

describe('法阵 (灵阵师 only, own skills only)', () => {
  it('剑圣 standing in a 冰魂阵 they laid: no +15%; 灵阵师: +15% on their own and 通用 skills, not on 裂骨斩', () => {
    fresh('saint'); cast('iceCircle'); expect(circles.length).toBe(1); hero().x = circles[0].x;
    expect(heroUp(null, 'rise')).toBe(0); expect(heroUp(null, 'iceCircle')).toBe(0);
    fresh('rune'); cast('iceCircle'); hero().x = circles[0].x;
    const up = W.D.branches.rune.core!.inBuff!;
    for (const k of ['atk1', 'rise', 'iceCircle', 'fireCircle']) expect(heroUp(null, k), k).toBeCloseTo(up, 9);
    for (const k of ['cleave', 'draw', 'slash']) expect(heroUp(null, k), k).toBe(0);
  });
});

describe('血怒 and 饮血 (血刃 only, own skills only)', () => {
  it('灵阵师 at low HP casting 裂骨斩: no 血怒 damage or speed, no 饮血; 血刃: both', () => {
    const R = W.D.branches.blood.core!.rage!;
    fresh('rune'); lowHp();
    expect(heroUp(null, 'cleave')).toBe(0); expect(heroSpeeds('cleave').cspd).toBe(heroSpeeds(null).cspd);
    let m = mon('skeleton', 130); const h = hero(); let hp = h.hp; h.cast++; hitTarget(h, m, { mult: 1 }, h.x, 'cleave', h.cast);
    expect(h.hp).toBe(hp); // no 饮血
    fresh('blood'); lowHp();
    const tier = R.find((r) => r.below === 0.25)!;
    expect(heroUp(null, 'cleave')).toBeCloseTo(tier.dmg - 1, 9);
    expect(heroSpeeds('cleave').cspd - heroSpeeds('iceCircle').cspd).toBeCloseTo(tier.spd, 9);
    expect(heroUp(null, 'iceCircle')).toBe(0); // 冰魂阵 is 灵阵师's: no 血怒 for 血刃 either
    expect(heroUp(null, 'rise')).toBeCloseTo(tier.dmg - 1, 9); // 通用 skills take it
    m = mon('skeleton', 130); const h2 = hero(); hp = h2.hp; h2.cast++; hitTarget(h2, m, { mult: 1 }, h2.x, 'cleave', h2.cast);
    expect(h2.hp).toBeGreaterThan(hp); // 饮血
    const before = h2.hp; h2.cast++; hitTarget(h2, m, { mult: 1 }, h2.x, 'iceCircle', h2.cast);
    expect(h2.hp).toBe(before); // another branch's skill: no 饮血
  });
});

describe('连斩心得 (剑圣 only, own skills only)', () => {
  it('剑圣 casting 裂骨斩 or 冰魂阵 adds no stack and gets no bonus; 拔刀术 adds one', () => {
    fresh('saint'); mon('skeleton', 400);
    cast('rise', 30); expect(chainStacks()).toBe(1);
    cast('cleave', 30); expect(chainStacks()).toBe(1);
    cast('iceCircle', 30); expect(chainStacks()).toBe(1);
    cast('arc', 30); expect(chainStacks()).toBe(2);
    hero().mp = hero().maxMp; hero().cds.draw = 0; hero().state = 'idle'; hero().move = null; hero().mkey = null;
    press('draw'); for (let i = 0; i < 10; i++) tick(STEP);
    expect(chainStacks()).toBe(3);
    expect(heroUp(null, 'cleave')).toBe(0);
    expect(branchTally.maxChain).toBe(3);
  });
});

describe('the skill info and the passive info', () => {
  it('another branch\'s skill for a hero who has changed class says it takes none of their passives', () => {
    fresh('blood');
    expect(skillInfo('iceCircle')!.lines.map((l) => l.text)).toContain(TXT.tip.otherBranch);
    expect(skillInfo('cleave')!.lines.map((l) => l.text)).not.toContain(TXT.tip.otherBranch);
    expect(skillInfo('rise')!.lines.map((l) => l.text)).not.toContain(TXT.tip.otherBranch);
    fresh(null); expect(skillInfo('iceCircle')!.lines.map((l) => l.text)).not.toContain(TXT.tip.otherBranch);
  });
  it('被动的信息: name, 派别 · 被动, the lines with numbers from data/branches.json, the other-branch line last', () => {
    const t = (b: BranchId, n: string) => passiveInfo(b, n)!.lines.map((l) => l.text);
    expect(passiveInfo('blood', '血怒')!.name).toBe('血怒');
    expect(t('blood', '血怒')).toEqual(['血刃 · 被动', '生命低于一半：伤害 +25%。出招快 8%。', '低于四分之一：伤害 +60%。出招快 15%。', '别派的基础技能不吃这个被动。']);
    expect(t('blood', '饮血').slice(1, 3)).toEqual(['技能打中，回这一下伤害的 2%。', '一次施放最多回最大生命的 6%。']);
    expect(t('rune', '法阵')[1]).toBe('站在法阵里，你的伤害 +15%。');
    expect(t('saint', '连斩心得').slice(1, 3)).toEqual(['连着放不同的技能，每层伤害 +8%。', '每层留 8 秒，3 秒不出技能就清零。']);
    expect(t('saint', '兵器精通')).toHaveLength(8);
    // the numbers follow the data
    W.D.branches.blood.core!.rage![0].dmg = 1.3; expect(t('blood', '血怒')[1]).toBe('生命低于一半：伤害 +30%。出招快 8%。');
    expect(passiveInfo('blood', '法阵')).toBeNull();
    for (const b of ['blood', 'rune', 'saint'] as const) for (const n of W.D.branches[b].passives) expect(t(b, n).join('')).not.toMatch(/\{/);
  });
});

describe('old saves and the master\'s skill at Lv 20', () => {
  it('M3.5 血刃 at Lv 13: the branch stays, 暴走 is known but greyed until Lv 20, 血怒 works', () => {
    fresh('blood'); save.lv = 13; save.bar = []; fixSave();
    expect(save.branch).toBe('blood');
    expect(learned('frenzy')).toBe(true); expect(knows('frenzy')).toBe(false);
    expect(save.bar).toContain('frenzy'); // on the bar, greyed
    resetRun(); lowHp(); expect(heroUp(null, 'cleave')).toBeGreaterThan(0);
    const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.mp = h.maxMp; press('frenzy'); tick(STEP);
    expect(h.mkey).toBeNull(); // does not cast below its level
    save.lv = 20; expect(knows('frenzy')).toBe(true);
    for (const k of ['frenzy', 'bloodRush', 'requiem', 'rift'] as SkillKey[]) expect(W.D.skills[k].lv, k).toBe(20);
  });
  it('a 整理 after a change of branch (修炼场 / 转职 share setBranch): the other branch\'s basic skills go to the skill page', () => {
    fresh(null); save.bar = [];
    setBranch('saint');
    expect(save.bar.filter(Boolean)).toEqual(['rise', 'meteor', 'spin', 'arc', 'draw', 'slash', 'swap']); // 换剑 (BACKLOG 92)
  });
});
