// BACKLOG 102 (SPEC M4 1., docs/STORY.md 技能栏上的简称): the skill bar, the touch keys and the skill page write a skill's
// `abbr` (剑气斩 “气斩”, 饮血突进 “突进”), else the first two characters of its name. In the 训练场 the page of touch keys
// holding the skill the master being tried lends (null when nobody is tried).
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { barName, skillIds } from '../../src/logic/branch';
import { barNow } from '../../src/logic/skillbar';
import { startTrain, tick } from '../../src/logic/flow';
import { STEP } from '../../src/logic/consts';
import { trialPage } from '../../src/logic/train';
import { fixSeed } from '../../src/logic/rng';

describe('barName', () => {
  beforeEach(() => { W.D = clone(DEFAULT_DATA); });
  it('slash and bloodRush use their abbr, every other skill the first two characters', () => {
    expect(barName('slash')).toBe('气斩');
    expect(barName('bloodRush')).toBe('突进'); expect([barName('gravity'), barName('slit'), barName('salamander'), barName('stoneGolem'), barName('chord'), barName('cycle'), barName('resonate'), barName('corridor')]).toEqual(['引力', '切割', '蜥蜴', '石像', '绷断', '轮转', '核心', '回廊']); // BACKLOG 249, 250, 260, 262, 263
    expect(barName('hookChain')).toBe('钩子'); /* BACKLOG 284 */ expect(barName('beartrap')).toBe('夹子'); /* 285 */ expect(barName('decoy')).toBe('分身'); /* 294 */ expect(['acid', 'numbDart', 'rend'].map((k) => barName(k as never))).toEqual(['酸液', '麻痹', '撕裂']); /* 295 */ expect(['blastTrap', 'campfire', 'fullDraw'].map((k) => barName(k as never))).toEqual(['陷阱', '营火', '蓄力']); /* 296 */ expect(barName('spinKick')).toBe('踢射'); // BACKLOG 204
    expect([barName('flamer'), barName('turret')]).toEqual(['喷火', '炮台']); // BACKLOG 205
    expect(barName('gatling')).toBe('机枪'); expect(barName('twinRun')).toBe('连射'); // BACKLOG 214, 216
    expect(barName('exosuit')).toBe('重装'); expect(barName('muster')).toBe('动员'); expect(barName('twinChamber')).toBe('弹舱'); // BACKLOG 217, 219, 220
    expect(barName('lightHammer')).toBe('光锤'); /* BACKLOG 318 */ expect(barName('chains')).toBe('锁链'); /* 319 */ expect([barName('aegis'), barName('lightRush')]).toEqual(['护盾', '光冲']); // 330
    for (const k of skillIds()) if (!['lightHammer', 'chains', 'aegis', 'lightRush' /* 330 */, 'slash', 'spinKick', 'bloodRush', 'flamer', 'turret', 'gatling', 'twinRun', 'exosuit', 'muster', 'twinChamber', 'gravity', 'slit', 'salamander', 'stoneGolem', 'chord', 'cycle', 'resonate', 'corridor', 'hookChain', 'beartrap', 'blastTrap', 'decoy'].includes(k)) expect(barName(k), k).toBe(String(W.D.skills[k].name).slice(0, 2));
  });
  it('no short name reads “剑气” (the old name of 弧光斩)', () => {
    for (const k of skillIds()) expect(barName(k), k).not.toBe('剑气');
  });
});

describe('trialPage', () => {
  beforeEach(() => {
    W.D = clone(DEFAULT_DATA); game.train = null;
    Object.assign(save, newSave(), { cleared: 3, started: true, lv: 13, branch: null });
    hooks.writeSave = () => {}; fixSeed(1); startTrain('town');
  });
  it('null with no master tried; the page of the lent skill while one is', () => {
    expect(trialPage()).toBeNull();
    const m = W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === 'katherine')!, h = W.hero!;
    h.x = m.x + 10; h.y = m.y + 20; for (let i = 0; i < 5; i++) tick(STEP);
    expect(game.train!.near).toBe('katherine');
    const lent = barNow().find((k) => !!k && 'master' in W.D.skills[k as SkillKey].from);
    expect(lent).toBeTruthy();
    const page = W.D.skillbar.pages.findIndex((p) => p.includes(barNow().indexOf(lent!)));
    expect(page).toBeGreaterThanOrEqual(0); expect(trialPage()).toBe(page);
    h.x = 60; for (let i = 0; i < 5; i++) tick(STEP);
    expect(game.train!.near).toBeNull(); expect(trialPage()).toBeNull();
  });
});
