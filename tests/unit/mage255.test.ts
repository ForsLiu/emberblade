// BACKLOG 255 (SPEC M9 10., docs/STORY.md 转职「三位师父」（魔法师）, 首领对魔法师的专属台词): the 魔法师's 训练场 is 伊莎贝拉's, 卢恩's and
// 赛勒斯's: the same rules as the other two classes', with what a try is given (two posts under 减速, two 火蜥蜴 that hold no MP) put away on
// walking off; why they came is said once their own trick has come off; 拜师 with each; what the bosses say to a 魔法师 or to one
// of the three branches, and to nobody else.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { coreSkill } from '../../src/logic/chapter';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { CLASSES } from '../../src/logic/classes';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { slowLayers } from '../../src/logic/afflict';
import { heldShare, mpCap } from '../../src/logic/bond';
import { booksNow } from '../../src/logic/ledger';
import { spiritsOut } from '../../src/logic/spirits';
import { resetRun, skipToRoom, startTrain, tick } from '../../src/logic/flow';
import { bossRoom, rooms } from '../../src/logic/rooms';
import { fixSeed } from '../../src/logic/rng';
import { fixSave } from '../../src/logic/gear';
import { barNow } from '../../src/logic/skillbar';
import { guideKey, talkKey, TALKS } from '../../src/logic/town';
import { moreLines, STORY, storyLine } from '../../src/logic/story';
import { canPick, masterBranch, myMasters, needsTraining, pickKeys, pickMaster, resultNext, signUp, trainData } from '../../src/logic/train';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const WHO = [['isabella', 'element', 'strike'], ['luen', 'summon', 'trade'], ['cyrus', 'chrono', 'halt']] as const;
function fresh(cls = 'mage', o: object = {}): void {
  W.D = clone(DEFAULT_DATA); game.train = null; Object.assign(save, newSave(cls), { started: true, lv: 13, cleared: 3 }, o); fixSave();
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 2, dojo: null });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, pad: null }); fixSeed(42);
}
function yard(o: object = {}, cls = 'mage'): void { fresh(cls, o); startTrain(); }
const run = (s: number): void => { for (let t = 0; t < s; t += STEP) tick(STEP); };
const h = () => W.hero!, said = (): string[] => game.talk.map((b) => b.key), seen = (): string[] => save.flags.seen;
const master = (who: string): Mon => W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === who)!, posts = (): Mon[] => W.ents.filter((e) => e.kind === 'post');
function by(who: string, dx = 10): void { const m = master(who); Object.assign(h(), { x: m.x + dx, y: m.y, z: 0, face: 1, state: 'idle', move: null, mkey: null }); tick(STEP); }
const away = (): void => { Object.assign(h(), { x: trainData().start, state: 'idle', move: null, mkey: null }); tick(STEP); };
const cast = (k: SkillKey): void => { h().cds[k] = 0; Object.assign(h(), { state: 'idle', move: null, mkey: null, face: 1 }); press(k); tick(STEP); };
const reacts = (): number => { const r = runStats().branch.reacts; return r.steam + r.shatter + r.overload; };

beforeEach(() => fresh());
afterEach(() => { game.train = null; game.mode = 'title'; hooks.trainDone = () => {}; hooks.showPick = () => {}; fixSeed(null); fresh('swordsman'); });

describe('the way there', () => {
  it('open: after 灰烬林 the yard, after 黄铜大厅 at Lv 20 the yard and then the gate, at 19 the gate; the guide says so; chapter two next after 拜师 (BACKLOG 261)', () => {
    game.first = true; game.dungeon = 2; expect([needsTraining(), resultNext(), guideKey(save)]).toEqual([true, 'train', 'town.masters']);
    startTrain(); expect(guideKey(save)).toBe('town.d3'); game.train = null;
    for (const [lv, next, key] of [[19, 'gate', 'town.lv'], [20, 'trainGate', 'town.pick']] as const) { fresh('mage', { lv, cleared: 5 }); game.first = true; game.dungeon = 4; expect(resultNext()).toBe(next); save.finished = true; expect(guideKey(save)).toBe(key); }
    save.branch = 'chrono'; expect([needsTraining(), guideKey(save)]).toEqual([false, 'town.ch2']);
  });
  it('伊莎贝拉 left, 卢恩 in the middle, 赛勒斯 right, where the 剑士\'s three stand; coming in, 卢恩 says to wait, 伊莎贝拉 that it is time, each once', () => {
    yard(); expect(Object.keys(myMasters()!.at)).toEqual(['isabella', 'luen', 'cyrus']); const [i, l, c] = Object.values(myMasters()!.at); expect([i[1], l[1], c[1]]).toEqual([222, 222, 222]); expect(c).toEqual(Object.values(CLASSES[0].masters!.at)[2]); expect(c[0] - l[0]).toBeGreaterThanOrEqual((l[0] - i[0]) * 1.3); /* 赛勒斯 a little apart (BACKLOG 272) */ const T = trainData(), on = (w: string): number => (T.own[w]?.[0] ?? T.near); expect(i[0] + on('isabella')).toBeLessThan(l[0] - on('luen')); expect(l[0] + on('luen')).toBeLessThan(c[0] - on('cyrus'));
    for (const [who, b] of WHO) { expect(masterBranch(who)).toBe(b); expect(master(who).w).toBeGreaterThan(10); }
    expect(posts()).toHaveLength(4); expect(new Set(posts().map((e) => e.post!.id)).size).toBe(4); expect(posts().every((e) => slowLayers(e) === 0)).toBe(true); expect(signUp()).toBe(true);
    expect(said()).toEqual(['m9.wait']); expect(game.talk[0].ent).toBe(master('luen')); game.train = null; startTrain(); expect(said()).toEqual([]);
    yard({ lv: 20, cleared: 5 }); expect(said()).toEqual(['m9.ready']); expect(game.talk[0].ent).toBe(master('isabella')); expect([signUp(), canPick()]).toEqual([false, true]);
    for (const c of ['swordsman', 'gunner']) { yard({}, c); expect(posts()).toHaveLength(3); }
  });
  it('皮普 on the one to the right: a 魔法师 with the three in the yard and none picked, once; nobody else', () => {
    fresh('mage', { cleared: 2 }); expect(TALKS['talk.pipCyrus'](save)).toBe(false);
    for (const cleared of [3, 5]) { fresh('mage', { cleared }); expect(talkKey(save)).toBe('talk.pipCyrus'); }
    seen().push('talk.pipCyrus'); expect(talkKey(save)).not.toBe('talk.pipCyrus'); fresh('mage', { cleared: 5, branch: 'summon' }); expect(TALKS['talk.pipCyrus'](save)).toBe(false);
    for (const c of ['swordsman', 'gunner']) { fresh(c, { cleared: 5 }); expect(TALKS['talk.pipCyrus'](save)).toBe(false); }
  });
});

describe('trying one', () => {
  it('each lends only their own skill, free and at a quarter of its cooldown, and speaks once; nothing of it is kept', () => {
    for (const [who, b, k] of WHO) {
      yard(); const own = [...save.bar]; game.talk = []; by(who); expect([game.train!.near, save.branch]).toEqual([who, b]); expect(said()).toEqual([`m9.${who}`]);
      expect(barNow().filter((x) => x && !own.includes(x))).toEqual([k]); expect(save.bar).toEqual(own);
      h().mp = 0; cast(k); expect(h().mkey).toBe(k); expect(h().mp).toBeLessThan(2); expect(h().cds[k]).toBeGreaterThan(0); expect(h().cds[k]).toBeLessThanOrEqual(W.D.skills[k].cd * trainData().cd);
      away(); expect([save.branch, game.train!.near, barNow()]).toEqual([null, null, own]); expect(h().cds[k]).toBe(0); expect(seen().filter((x) => /^m[38]/.test(x))).toEqual([]);
    }
  });
  it('伊莎贝拉: her two posts are cold and stay so; 雷击 sets both off, and then she says why; a moment later they are cold again; walking off, nothing is left on them', () => {
    yard(); game.talk = []; by('isabella'); const two = posts().slice(0, 2), cold = (): boolean[] => posts().map((e) => slowLayers(e) > 0);
    expect(cold()).toEqual([true, true, false, false]); run(8); expect(cold()).toEqual([true, true, false, false]); expect(two.map(slowLayers)).toEqual([1, 1]);
    cast('strike'); expect(seen()).not.toContain('m9.isabella.why'); run(0.4); expect(reacts()).toBe(2); expect(seen()).toContain('m9.isabella.why'); expect(cold().slice(0, 2)).toEqual([false, false]);
    run(1.2); expect(cold()).toEqual([true, true, false, false]); cast('strike'); run(0.5); expect(reacts()).toBeGreaterThan(2); expect(seen().filter((k) => k === 'm9.isabella.why')).toHaveLength(1);
    away(); expect(two.every((e) => !e.fx || Object.keys(e.fx).length === 0)).toBe(true); run(2); expect(cold()).toEqual([false, false, false, false]);
  });
  it('卢恩: two 火蜥蜴 about the hero that hold none of his MP and give no place up; 替身 goes to one, and he says why; gone on walking off', () => {
    yard(); game.talk = []; by('luen'); expect(spiritsOut().map((q) => [q.M.kind, q.bound])).toEqual([['salamander', true], ['salamander', true]]); expect([heldShare(), mpCap(h())]).toEqual([0, h().maxMp]);
    run(20); expect(spiritsOut()).toHaveLength(2); const x = h().x; cast('trade'); run(0.4); expect(runStats().branch.trades).toBe(1); expect(h().x).not.toBe(x); expect(seen()).toContain('m9.luen.why');
    by('luen'); const lent = [...spiritsOut()]; for (let i = 0; i < 7; i++) { h().mp = 9999; cast('salamander'); run(0.6); } expect(spiritsOut()).toHaveLength(8); for (const q of lent) expect(spiritsOut()).toContain(q); expect(heldShare()).toBeCloseTo(0.9, 5);
    away(); expect(spiritsOut()).toHaveLength(0); by('luen'); expect(spiritsOut()).toHaveLength(2); by('cyrus'); expect(spiritsOut()).toHaveLength(0);
    expect(DEFAULT_DATA.skills.salamander.spirit!.hold).toBe(0.15); expect(W.D.skills.salamander.spirit!.hold).toBe(0.15);
  });
  it('赛勒斯: 时停 alone is not enough; a book with something in it, settled, and he says why', () => {
    yard(); game.talk = []; by('cyrus', 20); cast('halt'); run(0.3); expect(booksNow()).toHaveLength(1); run(3.2); expect(booksNow()).toHaveLength(0); expect(seen()).not.toContain('m9.cyrus.why');
    cast('halt'); run(0.4); press('gust'); run(0.5); expect(booksNow()[0].sum).toBeGreaterThan(0); expect(seen()).not.toContain('m9.cyrus.why'); run(3); expect(runStats().branch.settles).toBe(1); expect(seen()).toContain('m9.cyrus.why');
  });
  it('the other classes\' tries are given none of it', () => { for (const c of ['swordsman', 'gunner']) { yard({}, c); for (const w of Object.keys(myMasters()!.at)) { by(w); expect(game.train!.near).toBe(w); expect(spiritsOut()).toHaveLength(0); expect(posts().some((e) => slowLayers(e) > 0)).toBe(false); } } });
});

describe('拜师', () => {
  it('each teaches one skill and says their word, the hero the same as ever; saved, on the bar, in `fresh`; the door leads on', () => {
    for (const [who, b, k] of WHO) {
      yard({ lv: 20, cleared: 5 }); by(who); expect(pickKeys(b).map((x) => x.k)).toEqual([k]); game.talk = []; game.mode = 'pick'; expect(pickMaster('blood')).toBe(false); expect(pickMaster(b)).toBe(true);
      expect(save.branch).toBe(b); expect(said()).toEqual([`m9.pick.${who}`, 'm3.reply']); expect(save.bar).toContain(k); expect(save.fresh).toContain(k); expect(game.card?.keys).toEqual([k]); expect(spiritsOut()).toHaveLength(0); expect(posts().some((e) => slowLayers(e) > 0)).toBe(false);
      let to = ''; hooks.trainDone = (t) => { to = t; }; run(12); inp.pad = { x: 1, y: 0, run: true }; run(8); inp.pad = null; expect(to).toBe('town'); expect(save.branch).toBe(b); expect(seen().filter((x) => /^m(3|36|8)\./.test(x))).toEqual(['m3.reply']);
    }
  });
  it('the 剑士 and the 枪手 hear none of the m9.*', () => { for (const [c, b] of [['swordsman', 'rune'], ['gunner', 'clock']] as const) { yard({ lv: 20, cleared: 5 }, c); for (const w of Object.keys(myMasters()!.at)) by(w); game.mode = 'pick'; pickMaster(b); expect(seen().filter((k) => k.startsWith('m9'))).toEqual([]); } });
});

describe('what the bosses say to a 魔法师', () => {
  function enters(boss: string, cls: string, branch: BranchId | null): string[] {
    const i = W.D.dungeons.findIndex((d) => d.boss === boss); fresh(cls, { lv: 40, branch, cleared: i }); game.dungeon = i; resetRun(); skipToRoom(rooms().length - 1); expect(bossRoom()).toBe(true); return said();
  }
  it('coming in, right behind the line it answers; only to whom it is meant', () => {
    const own: Record<string, string[]> = { element: ['d7.element', 'd7.elementReply'], summon: ['d7.summon', 'd7.summonReply'], chrono: ['d7.chrono', 'd7.chronoReply'] };
    for (const [cls, b] of [['mage', 'element'], ['mage', 'summon'], ['mage', 'chrono'], ['swordsman', 'blood']] as const) {
      const m = cls === 'mage', only = (...k: string[]): string[] => (m ? k : []);
      expect(enters('reynard', cls, b)).toEqual(['d6.block', 'd6.reply', ...only('d6.wand')]); expect(enters('cyrus', cls, b)).toEqual(['d7.engine', ...(own[b] ?? [])]);
      if (m) expect(game.talk.slice(-2).map((x) => x.ent.kind)).toEqual(['boss', 'hero']);
      expect(enters('victor', cls, b)).toEqual(['d8.rule', ...only('d8.wand', 'd8.wandReply')]); expect(enters('augustine', cls, b)).toEqual(['d10.kept', 'd10.look', ...only('d10.wand')]);
    }
  });
  it('鲍尔, struck: behind d5.fight or d5.again; 莉拉 tells a 魔法师 to come closer the second time, as she does a 枪手', () => {
    for (const sat of [false, true]) {
      enters('baul', 'mage', null); save.flags.sat_down = sat; const b = game.boss!; Object.assign(h(), { x: b.x - 30, y: b.y, face: 1 }); press('atk'); for (let i = 0; i < 90 && b.state === 'seated'; i++) tick(STEP);
      expect(said()).toEqual([sat ? 'd5.again' : 'd5.fight', 'd5.wand', 'd5.wandReply']);
    }
    expect(enters('foreman', 'mage', null)).toEqual(['d4.help']); for (const [c, k] of [['mage', 'd4.gun'], ['gunner', 'd4.gun'], ['swordsman', 'd4.help']] as const) { const i = W.D.dungeons.findIndex((d) => d.boss === 'foreman'); fresh(c, { lv: 40, cleared: i }); seen().push('d4.help'); game.dungeon = i; resetRun(); skipToRoom(rooms().length - 1); expect(said(), c).toEqual([k]); }
  });
  /** `boss` beaten by hand on a first clear. */
  function beat(boss: string, b: BranchId, till: () => boolean): Mon { enters(boss, 'mage', b); const e = game.boss!; run(3); game.talk = []; Object.assign(e, { hp: 1, state: 'idle', inv: 0, z: 0 }); game.god = true; for (let i = 0; i < 60 * 20 && !till(); i++) { if (!e.dead) { Object.assign(h(), { x: e.x - 24 * e.face, y: e.y, face: e.face }); if (h().state === 'idle') press('atk'); } tick(STEP); } return e; }
  it('赛勒斯, beaten by his own pupil, has one more word, and the star core waits for it', () => {
    for (const b of ['chrono', 'element'] as const) {
      const e = beat('cyrus', b, () => said().includes('d7.reply')); expect(e.end).toBe('sit'); expect(said()).toEqual(['d7.yield', 'd7.reply', ...(b === 'chrono' ? ['d7.chronoAfter'] : [])]); expect(game.talk.at(-1)!.ent.kind).toBe(b === 'chrono' ? 'boss' : 'hero');
      let i = 0; for (; i < 60 * 15 && said().length; i++) { expect(game.absorb, b).not.toBeNull(); expect(game.absorb!.on, b).toBe(false); tick(STEP); }
      expect(said()).toEqual([]); for (let k = 0; k < 30 && !game.absorb?.on; k++) tick(STEP); expect(game.absorb?.on, b).toBe(true); expect(coreSkill(W.D.bosses.cyrus, b, 'mage')).toBe(b === 'chrono' ? 'turnBack' : 'stormCloud'); game.god = false; // BACKLOG 261
    }
  });
  it('赛琳娜, lit: a 召唤师 hears of the small ones', () => { for (const b of ['summon', 'chrono'] as const) { beat('selene', b, () => said().includes('d9.reply')); expect(said().slice(-1)).toEqual([b === 'summon' ? 'd9.summon' : 'd9.reply']); game.god = false; } });
  it('every new line has its place; no other class hears one', () => {
    const mine = ['mage', ...CLASSES[2].branches] as string[], lines = STORY.more.filter((m) => mine.includes(m.for)).flatMap((m) => m.lines);
    expect(new Set(lines).size).toBe(14); for (const [c, bs] of CLASSES.slice(0, 2).map((q) => [q.id, q.branches] as const)) for (const b of bs) { fresh(c, { branch: b }); for (const m of STORY.more) for (const a of m.after) for (const k of moreLines(a)) expect(lines).not.toContain(k); }
    fresh('mage', { branch: 'element' }); save.flags.invitation = 'cut'; expect(storyLine('talk.invite')).toEqual({ who: 'toby', text: '请帖你给炸了？上头写了管饭没有？' });
  });
});
