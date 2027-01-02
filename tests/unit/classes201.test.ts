// BACKLOG 201 (SPEC M8 2.): what used to assume the 剑士 goes by class. The 枪手 is an empty shell (no skills, not open),
// and a class that only exists here (海盗, its own moves, skills, branch, weapon, master) walks through learning, 整理,
// drops, the 训练场 and 你的影子 without an error and without a thing of the 剑士's.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { BRANCH_IDS, clone, dataIssues, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { CLASSES, classIssues, type ClassInfo } from '../../src/logic/classes';
import { heroMoves, myBranches, TRAITS } from '../../src/logic/heroClass';
import { game, newSave, save, W } from '../../src/logic/state';
import { bossDown, learned, learnedSkills } from '../../src/logic/absorb';
import { fixBranch, setBranch } from '../../src/logic/branch';
import { coreSkill } from '../../src/logic/chapter';
import { endDojo, setClass } from '../../src/logic/dojo';
import { makeMon } from '../../src/logic/combat';
import { fixSave, wear } from '../../src/logic/gear';
import { classStats, heroStats } from '../../src/logic/heroStats';
import { inp, press } from '../../src/logic/input';
import { levelSkills } from '../../src/logic/learn';
import { pickPiece } from '../../src/logic/loot';
import { epicRun } from '../../src/logic/pity';
import { makeRng } from '../../src/logic/rng';
import { setCd, setSpec, skillBonus } from '../../src/logic/sets';
import { pickCopies } from '../../src/logic/shadowCopy';
import { tidyLayout } from '../../src/logic/skillbar';
import { moveName } from '../../src/logic/stats';
import { PEOPLE, STORY } from '../../src/logic/story';
import { changeBranch, masterBranch, needsTraining, pickKeys, pickMaster, pickWaits, resultNext, trainData } from '../../src/logic/train';
import { guideKey } from '../../src/logic/town';
import { startDojo, startTrain, tick } from '../../src/logic/flow';
import { wellChest, wellDrops, wellEpicCan, wellLevel } from '../../src/logic/wellGen';

const E = DEFAULT_DATA.equipment as Equip[], SWORD = 'swordsman', WEAPONS = E.filter((q) => q.slot === 'weapon');
const wearing = (b: { id: number }): Equip => W.D.equipment[b.id];
function fresh(cls = SWORD, o: object = {}): void { endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(cls), { started: true }, o); fixSave(); }
const run = (s: number): void => { for (let i = 0; i < s / STEP; i++) tick(STEP); };

beforeEach(() => fresh());
afterEach(() => { endDojo(); if (game.train) { game.train = null; } game.mode = 'title'; Object.assign(inp, { ax: 0, ay: 0, buf: null }); });

/** The 枪手's skills so far, in data order. */
const WAND = ['gust', 'blink', 'starcall', 'ray', 'gravity', 'slit', 'fireball', 'icicle', 'strike', 'iceWall', 'stormCloud', 'fireRain', 'cycle', 'salamander', 'iceWolf', 'trade', 'thunderbird', 'stoneGolem', 'chord', 'resonate', 'halt', 'portal', 'turnBack', 'drift', 'corridor'];
/** The 刺客's (BACKLOG 282, 284, 285). */ const KNIFE = ['sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'imprint', 'linkChain', 'decoy', 'shadowKill', 'twinShade', 'detonate', 'acid', 'numbDart', 'rend', 'nest', 'brand', 'fang', 'beartrap', 'sand', 'arrowRain', 'blastTrap', 'campfire', 'fullDraw', 'hunt'];
const GUN = ['kick', 'scatter', 'grenade', 'fanfire', 'spinKick', 'hover', 'bigShot', 'windup', 'flamer', 'turret'], LENT = ['vent', 'rally', 'ammo'], CH2 = ['gatling', 'mortar', 'starCannon', 'bees', 'ironGuard', 'overload', 'gunDance', 'twinRun', 'deadeye'], WOKE = ['exosuit', 'muster', 'twinChamber']; // (`WOKE`: a 觉醒技, BACKLOG 217; `LENT`: a master's, BACKLOG 207–209; `CH2`: a chapter two core's, by branch, BACKLOG 214–216)

describe('the data says whose it is', () => {
  it('every skill but 格挡 and the 枪手\'s and 魔法师\'s own, is the 剑士\'s, every weapon is somebody\'s; each class that has numbers or can be picked has growth', () => {
    expect(Object.entries(DEFAULT_DATA.skills).filter(([, s]) => s.cls !== SWORD).map(([k]) => k)).toEqual(['guard', 'bash' /* BACKLOG 316 */, 'maul', 'swath', 'lightHammer', 'revive' /* 318 */, 'pray' /* 321 */, 'aegis', 'sanctum', 'lightRush' /* 330 */, 'altar' /* 335 */, 'sunder', 'chains', 'burnSin', 'dread', 'verdict' /* 331 */, 'avatar' /* 323 */, 'sentence' /* 336 */, 'shape' /* 324 */, 'dragonBreath', 'dragonRush' /* 319 */, 'wingForm' /* 332 */, 'mountForm' /* 333 */, 'dragonMight' /* 334 */, 'oneBody' /* 337 */, ...GUN, ...LENT, ...CH2, ...WOKE, ...WAND, ...KNIFE]); // the 枪手's from BACKLOG 202 on, the 魔法师's from 247
    for (const k of KNIFE) expect(DEFAULT_DATA.skills[k].cls, k).toBe('assassin'); for (const k of WAND) expect(DEFAULT_DATA.skills[k].cls, k).toBe('mage'); expect(DEFAULT_DATA.skills.guard.cls).toBeUndefined(); for (const k of [...GUN, ...LENT, ...CH2, ...WOKE]) expect(DEFAULT_DATA.skills[k].cls, k).toBe('gunner');
    expect(WEAPONS.filter((q) => q.cls !== SWORD && q.cls !== 'gunner' && q.cls !== 'mage' && q.cls !== 'assassin' && q.cls !== 'knight')).toEqual([]); expect(E.some((q) => q.slot !== 'weapon' && q.cls)).toBe(false);
    for (const c of CLASSES) if (c.open) { expect(DEFAULT_DATA.growth.cls[c.id], c.id).toBeTruthy(); expect(Object.keys(DEFAULT_DATA.growth.cls[c.id].branch), c.id).toEqual(c.branches); } // (a branch without growth would quietly get none)
    expect(CLASSES.flatMap((c) => c.branches)).toEqual([...BRANCH_IDS]);
    expect(Object.keys(DEFAULT_DATA.bosses.shadow.copyDefault!)).toEqual(CLASSES.flatMap((c) => c.branches).filter((b) => b !== 'paladin' && b !== 'judge' && b !== 'dragon' /* BACKLOG 342 */)); // the 枪手's three: BACKLOG 225, the 魔法师's: 270, the 刺客's: 304
    const G = DEFAULT_DATA.growth.cls.gunner;
    expect([G.base, G.perLv]).toEqual([{ str: 14, int: 10, agi: 20, fai: 8 }, { str: 2, int: 1, agi: 4, fai: 1 }]); // SPEC M8 数据改动
  });
  it('wrong data is told', () => {
    const bad = (f: (d: typeof DEFAULT_DATA) => void): string => { const d = clone(DEFAULT_DATA); f(d); return dataIssues(d).join('\n'); };
    expect(bad((d) => { d.skills.rise.cls = 'pirate'; })).toMatch(/skills\.rise\.cls .*不存在/);
    expect(bad((d) => { d.skills.cleave.cls = 'gunner'; })).toMatch(/skills\.cleave\.cls .*没有分支 blood/);
    expect(bad((d) => { d.bosses.hawk.skill = { pirate: 'meteor' }; })).toMatch(/hawk\.skill\.pirate 不是职业，也不是分支/);
    expect(bad((d) => { d.bosses.hawk.skill = { gunner: 'meteor' }; })).toMatch(/hawk\.skill\.gunner .*不是这个职业的/);
    expect(bad((d) => { delete (d.bosses.reynard.skill as Record<string, string>).rune; })).toMatch(/reynard\.skill 少了分支 rune/);
    expect(bad((d) => { d.equipment[0].cls = 'pirate'; })).toMatch(/equipment\[0\]\.cls 只有武器写 cls/);
    expect(bad((d) => { d.sets.nightwatch.byCls = { gunner: { skill: 'meteor', bonus: d.sets.nightwatch.bonus } }; })).toMatch(/nightwatch\.byCls\.gunner\.skill .*不是这个职业的/);
    expect(bad((d) => { d.sets.nightwatch.byCls = { swordsman: { skill: 'meteor', bonus: { 2: {} } } }; })).toMatch(/nightwatch\.byCls\.swordsman\.bonus 要按件数写/);
    expect(bad((d) => { delete d.sets.brass.byCls!.knight.move; })).toMatch(/brass\.byCls\.knight .*正好写一个/); expect(bad((d) => { d.sets.brass.byCls!.knight.skill = 'bash'; })).toMatch(/正好写一个/); // (冲锋 is no skill, BACKLOG 327)
    const c = clone(CLASSES), S = c[0];
    expect(classIssues(c)).toEqual([]);
    expect(classIssues([S, { ...c[1], branches: ['blood'] }]).join()).toMatch(/一个分支只能属于一个职业/);
    expect(classIssues([{ ...S, weapon: undefined }]).join()).toMatch(/weapon/);
    expect(classIssues([{ ...S, masters: { ...S.masters!, at: { nobody: [1, 2] }, wait: 'm99' } }]).join()).toMatch(/nobody 不在 people.*m3\.nobody.*m99/);
  });
  it('no second place in src/ falls back on the 剑士 or 血刃', () => {
    const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${d}/${f.name}`) : [`${d}/${f.name}`]));
    for (const f of files('src')) { const t = fs.readFileSync(f, 'utf8'); expect(/['"]swordsman['"]|\?\? ['"](blood|rune|saint)['"]/.exec(t)?.[0], f).toBeUndefined(); }
  });
});

describe('the 剑士 stays as it was', () => {
  it('the same seed gives the same pieces and takes as many random numbers with other classes\' weapons in the table', () => {
    const was = E.filter((q) => q.cls !== 'gunner'), more = [...E, ...WEAPONS.filter((q) => q.cls === SWORD).map((q) => ({ ...q, name: q.name + '杖', cls: 'mage' }))], own = (n: string): boolean => n === '流星雨';
    for (const [tiers, up] of [[[1, 5], 0], [[20], 0.5], [[35, 40], 0.3]] as const) for (const b of [null, 'rune'] as const) {
      const a = makeRng(7), c = makeRng(7);
      for (let i = 0; i < 500; i++) expect(pickPiece(more, tiers, [3, 3, 2, 1, 1], c, undefined, b, { up, own, cls: SWORD })).toBe(pickPiece(was, tiers, [3, 3, 2, 1, 1], a, undefined, b, { up, own }));
      expect(c()).toBe(a());
    }
  });
  it('a branch only counts for the class that has it', () => {
    expect(fixBranch('rune')).toBe('rune'); expect(fixBranch('rune', 'gunner')).toBeNull();
    fresh('gunner', { branch: 'blood' }); expect(save.branch).toBeNull();
  });
});

describe('the 枪手, with the skills it has so far (BACKLOG 202, 204)', () => {
  it('knows, is taught and is given nothing of the 剑士\'s; what is not made is passed over', () => {
    fresh('gunner', { lv: 50, cleared: 5, finished: true, bar: [...Array<null>(12).fill(null), 'rise', 'meteor'], fresh: ['rise'] });
    expect(learnedSkills()).toEqual(GUN); expect(tidyLayout().filter(Boolean)).toEqual(GUN);
    expect(save.bar.every((k) => k === null)).toBe(true); expect(save.fresh).toEqual([]);
    for (let l = 1; l <= 50; l++) expect(levelSkills(l)).toEqual({ 3: ['bigShot'], 6: ['windup'], 9: ['spinKick'] }[l] ?? []);
    for (const [k, B] of Object.entries(W.D.bosses)) expect(coreSkill(B, save.branch), k).toBe({ hawk: 'grenade', buck: 'fanfire', harold: 'flamer', foreman: 'turret', baul: 'hover' }[k] ?? null);
    save.uses = { rise: 9 }; expect(pickCopies(W.D.bosses.shadow)).toEqual(['bigShot', 'flamer', 'kick']); // BACKLOG 225: their own, none of the 剑士's
    expect([myBranches(), needsTraining(), pickWaits()]).toEqual([['cannon', 'clock', 'pistol'], true, true]); // BACKLOG 207–209: three branches; 210: their masters
    expect(guideKey(save)).toBe('town.pick');
    save.flags.awakened = true; expect(learnedSkills()).toEqual(['guard', ...GUN]); // everyone's
    game.dungeon = 2; game.first = true; save.cleared = 3; save.finished = false; expect(resultNext()).toBe('train');
  });
  it('only its own weapons drop, its own 史诗 too (BACKLOG 212); what is not made yet is passed over, nothing throws', () => {
    const r = makeRng(3);
    for (let i = 0; i < 300; i++) { const id = pickPiece(E, [5, 20], [1, 1, 1, 1, 1], r, undefined, null, { up: 0.5, cls: 'gunner' }); expect(id).toBeGreaterThanOrEqual(0); expect([undefined, 'gunner']).toContain(E[id].cls); expect(E[id].branch).toBeUndefined(); }
    expect(epicRun(E, [20], null, undefined, 'gunner')).toBe(true); expect(epicRun(E, [20], null, undefined, SWORD)).toBe(true);
    const L = wellLevel('rogue', 5, 40, W.D); expect(wellEpicCan(L, E, null, 'gunner')).toBe(true); expect(wellEpicCan(L, E, null, SWORD)).toBe(true);
    for (let i = 0; i < 100; i++) for (const id of [...wellDrops(L, 'boss', r, W.D, null, undefined, true, 'gunner'), wellChest(L, 3, r, W.D, null, undefined, 'gunner')]) { expect([undefined, 'gunner']).toContain(E[id].cls); expect(E[id].branch).toBeUndefined(); }
  });
  it('the 修炼场 puts it on the save copy: its own numbers, no 剑士 skill even with 学会全部技能; leaving brings the 剑士 back', () => {
    fresh(SWORD, { lv: 20, branch: 'blood' }); startDojo('title', true);
    expect(setClass('nobody')).toBe(SWORD); const G = W.D.growth.cls, own = G.knight; delete G.knight; expect(setClass('knight')).toBe(SWORD); G.knight = own; // (no numbers: as the 骑士 was before BACKLOG 315)
    expect(setClass('gunner')).toBe('gunner'); expect(save.branch).toBeNull();
    expect(heroStats().agi).toBeGreaterThanOrEqual(20 + 4 * 19); expect(classStats(20, 'gunner', null)).toEqual({ str: 52, int: 29, agi: 96, fai: 27 });
    expect(learnedSkills()).toEqual(['guard', ...GUN]); expect(save.bar.filter(Boolean)).toEqual(['guard', ...GUN]);
    press('atk'); run(1); expect(W.hero!.dead).toBeFalsy();
    endDojo(); expect([save.cls, save.branch]).toEqual([SWORD, 'blood']); expect(setClass('gunner')).toBe(SWORD); // only in there
  });
});

describe('a class only the test has', () => {
  const HOOK = 'hook' as BranchId, WEAPON = E.length;
  const PIRATE: ClassInfo = { id: 'pirate', name: '海盗', line: '-', open: true, branches: [HOOK], weapon: WEAPON, masters: { at: { boss: [300, 222] }, keys: 'mp', wait: 'mp.wait', ready: 'mp.ready' } };
  const LINES = ['mp.boss', 'mp.boss.why', 'mp.pick.boss', 'mp.wait', 'mp.ready'];
  function pirate(o: object = {}): void {
    fresh();
    const D = W.D as unknown as Record<string, Record<string, unknown>> & typeof W.D, S = D.skills;
    const skill = (from: string, x: { id: string; [k: string]: unknown }): void => { Object.assign(S, { [x.id]: { ...clone(S[from] as object), cls: 'pirate', school: 'common', ...x } }); };
    skill('rise', { id: 'pBoot', name: '靴' }); skill('cleave', { id: 'pLevel', name: '级', from: { level: 3 }, lv: 3 });
    skill('meteor', { id: 'pCore', name: '核' }); skill('rise', { id: 'pHook', name: '钩', school: HOOK, from: { master: 'boss' }, lv: 20 });
    skill('rise', { id: 'pDeep', name: '深', school: HOOK, from: { core: 'reynard' }, lv: 20 });
    D.skillbar.order = [...D.skillbar.order, 'pBoot', 'pLevel', 'pCore', 'pHook', 'pDeep'];
    (D.moves as unknown as Record<string, unknown>).pirate = { atk1: { ...clone(D.moves.atk1), name: '弯刀', dur: 0.5 } };
    (D.branches as Record<string, unknown>).hook = { ...clone(D.branches.blood), name: '铁钩', master: 'boss', sig: 'pHook', passives: [], core: {} };
    Object.assign(D.bosses.hawk.skill as object, { pirate: 'pCore' }); Object.assign(D.bosses.reynard.skill as object, { hook: 'pDeep' });
    D.growth.cls.pirate = { base: { str: 1, int: 2, agi: 3, fai: 4 }, perLv: { str: 0, int: 0, agi: 0, fai: 0 }, branch: {} };
    D.equipment.push({ ...clone(E[0]), name: '锈弯刀', cls: 'pirate' }, { ...clone(E.find((q) => q.fx === 'meteorRain')!), name: '潮', cls: 'pirate' });
    D.sets.nightwatch.byCls = { pirate: { skill: 'pBoot', bonus: { ...D.sets.nightwatch.bonus, 2: { cd: 0.5 } } } };
    D.props.people.boss = [20, 40];
    Object.assign(save, newSave('pirate'), { started: true }, o); fixSave();
  }
  beforeEach(() => { CLASSES.push(PIRATE); TRAITS.pirate = { ...TRAITS[SWORD] }; for (const k of LINES) STORY.lines[k] = ['boss', k]; PEOPLE.boss = { name: '船长' }; });
  afterEach(() => { CLASSES.splice(CLASSES.indexOf(PIRATE), 1); delete TRAITS.pirate; for (const k of LINES) delete STORY.lines[k]; delete PEOPLE.boss; fresh(); });

  it('starts with its own weapon, moves and numbers', () => {
    pirate(); expect(wearing(save.bag[save.worn.weapon]).name).toBe('锈弯刀'); expect(classStats(1, 'pirate', null).fai).toBe(4);
    expect(heroMoves().atk1.name).toBe('弯刀'); expect(moveName('atk1')).toBe('弯刀'); expect(heroMoves().roll).toBe(W.D.moves.roll);
    startDojo('title'); press('atk'); run(0.1); expect([W.hero!.mkey, W.hero!.move?.dur]).toEqual(['atk1', 0.5]);
    endDojo(); save.bag = []; fixSave(); expect(wearing(save.bag[save.worn.weapon]).name).toBe('锈弯刀'); // a save with no weapon left
    save.bag = [{ id: 0, lv: 0, fails: 0 }]; save.worn = { ...save.worn, weapon: -1 }; fixSave(); expect(wearing(save.bag[save.worn.weapon]).name).toBe('锈弯刀'); // nor the 剑士's sword in its place
    save.bag.push({ id: 0, lv: 0, fails: 0 }); expect(wear(save.bag.length - 1)).toBe(false); // the 剑士's sword
  });
  it('learns and lays out its own skills only, by start, level, star core, master and chapter 2 core', () => {
    pirate(); expect(learnedSkills()).toEqual(['pBoot']); expect(levelSkills(3)).toEqual(['pLevel']);
    pirate({ lv: 20, cleared: 6 }); expect(learnedSkills()).toEqual(['pBoot', 'pLevel', 'pCore']);
    setBranch(HOOK); expect(learnedSkills()).toEqual(['pBoot', 'pLevel', 'pCore', 'pHook', 'pDeep']);
    expect(tidyLayout().filter(Boolean)).toEqual(['pBoot', 'pLevel', 'pCore', 'pHook', 'pDeep']);
    Object.assign(save, newSave(), { lv: 50, cleared: 10, branch: 'blood' }); expect(learnedSkills().some((k) => k.startsWith('p') && k !== 'possess' && k !== 'plagueCircle')).toBe(false); // nor the other way round
  });
  it('a star core flies to it only with a skill of its own', () => {
    pirate(); game.dungeon = 0; game.dojo = null; game.absorb = null; bossDown(makeMon('boss', 300, 220, 'hawk')); expect((game.absorb as { key: string } | null)?.key).toBe('pCore');
    game.absorb = null; game.dungeon = 1; save.cleared = 1; bossDown(makeMon('boss', 300, 220, 'buck')); expect(game.absorb).toBeNull();
  });
  it('gets its own weapons and everyone\'s armor; a 通用 set changes its own skill', () => {
    pirate(); const got = new Set<string>(), r = makeRng(5);
    for (let i = 0; i < 2000; i++) { const id = pickPiece(W.D.equipment, [1, 20], [1, 0, 0, 0, 1], r); if (W.D.equipment[id].slot === 'weapon') got.add(W.D.equipment[id].name); }
    expect([...got].sort()).toEqual(['潮', '锈弯刀']);
    for (const q of W.D.equipment.filter((x) => x.set === 'nightwatch').slice(0, 2)) { save.bag.push({ id: W.D.equipment.indexOf(q), lv: 0, fails: 0 }); save.lv = 5; expect(wear(save.bag.length - 1)).toBe(true); }
    expect([setSpec('nightwatch')!.skill, setCd('pBoot', 10), setCd('meteor', 10)]).toEqual(['pBoot', 5, 10]); expect(skillBonus('pBoot')).toEqual({ cd: 0.5 });
    save.cls = SWORD; expect([setCd('pBoot', 10), setCd('meteor', 10)]).toEqual([10, 7.5]);
  });
  it('the 训练场 has its own master, who speaks the class\'s lines; picking and 转职 take only its branches', () => {
    pirate({ lv: 20, cleared: 5, finished: true }); save.flags.rescued = {};
    expect([needsTraining(), pickWaits(), guideKey(save), masterBranch('boss'), masterBranch('ulf')]).toEqual([true, true, 'town.pick', HOOK, null]);
    startTrain(); game.mode = 'play';
    expect(W.ents.filter((e) => e.prop?.kind === 'master').map((e) => e.prop!.who)).toEqual(['boss']); expect(save.flags.seen).toContain('mp.ready');
    W.hero!.x = 300; W.hero!.y = 222; tick(STEP); expect([save.branch, game.train!.near]).toEqual([HOOK, 'boss']); expect(learned('pHook')).toBe(true); expect(save.flags.seen).toContain('mp.boss');
    W.hero!.x = trainData().start; tick(STEP); expect(save.branch).toBeNull();
    expect(pickKeys(HOOK).map((x) => x.k)).toEqual(['pHook']);
    game.mode = 'pick'; expect(pickMaster('blood')).toBe(false); expect(pickMaster(HOOK)).toBe(true); expect(save.branch).toBe(HOOK);
    expect(save.flags.seen.filter((k) => /^m(3|36)\./.test(k))).toEqual(['m3.reply']); expect(save.flags.seen).toContain('mp.pick.boss');
    game.train = null; W.D.hero.test = true; expect(changeBranch('rune')).toBe(false); expect(changeBranch(null)).toBe(true);
  });
  it('你的影子 takes what it can of this class, never the 剑士\'s, and stands there with none', () => {
    pirate({ uses: { rise: 50, pBoot: 3 } }); const B = W.D.bosses.shadow;
    expect(pickCopies(B)).toEqual([]);
    B.copies!.pBoot = clone(B.copies!.rise); expect(pickCopies(B)).toEqual(['pBoot']);
    save.branch = HOOK; expect(pickCopies(B)).toEqual(['pBoot']); expect(makeMon('boss', 300, 220, 'shadow').copies).toEqual(['pBoot']);
  });
});
