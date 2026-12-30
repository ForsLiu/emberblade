// BACKLOG 290 (SPEC M10 10., docs/STORY.md 转职「三位师父」（刺客）, 首领对刺客的专属台词): the 刺客's 训练场 is 渡鸦夫人's, 多萝西's and 艾薇's: posts that turn round, posts with three 异常 on, one post that comes
// walking onto two 捕兽夹; all of it put away on walking off; why they came is said once their own trick has come off; 拜师 with each; what the bosses say to a 刺客 or to one of the three, and to nobody else.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { CLASSES } from '../../src/logic/classes';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { has } from '../../src/logic/afflict';
import { behind } from '../../src/logic/back';
import { coat, sortsOn } from '../../src/logic/venom';
import { imprintNow } from '../../src/logic/shade';
import { preyNow } from '../../src/logic/hunt';
import { beltNow } from '../../src/logic/knives';
import { armed, trapsNow } from '../../src/logic/traps';
import { resetRun, skipToRoom, startTrain, tick } from '../../src/logic/flow';
import { bossRoom, rooms } from '../../src/logic/rooms';
import { fixSeed } from '../../src/logic/rng';
import { fixSave } from '../../src/logic/gear';
import { barNow } from '../../src/logic/skillbar';
import { guideKey, talkKey, TALKS } from '../../src/logic/town';
import { moreLines, STORY, storyLine } from '../../src/logic/story';
import { canPick, masterBranch, myMasters, needsTraining, pickKeys, pickMaster, resultNext, signUp, trainData } from '../../src/logic/train';
import { turnWide } from '../../src/logic/trainKnife';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const WHO = [['corva', 'raven', 'imprint'], ['dorothy', 'venom', 'detonate'], ['ivy', 'hunter', 'brand']] as const, OTHERS = ['swordsman', 'gunner', 'mage'], T = STORY.train;
function fresh(cls = 'assassin', o: object = {}): void {
  W.D = clone(DEFAULT_DATA); game.train = null; Object.assign(save, newSave(cls), { started: true, lv: 13, cleared: 3 }, o); fixSave();
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 2, dojo: null });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, pad: null }); fixSeed(42);
}
function yard(o: object = {}, cls = 'assassin'): void { fresh(cls, o); startTrain(); }
const run = (s: number, each = (): void => {}): void => { for (let t = 0; t < s; t += STEP) { tick(STEP); each(); } };
const h = () => W.hero!, said = (): string[] => game.talk.map((b) => b.key), seen = (): string[] => save.flags.seen;
const master = (who: string): Mon => W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === who)!, posts = (): Mon[] => W.ents.filter((e) => e.kind === 'post');
function put(x: number, y = 222): void { Object.assign(h(), { x, y, z: 0, vx: 0, face: 1, state: 'idle', move: null, mkey: null }); tick(STEP); }
const by = (who: string, dx = 10): void => put(master(who).x + dx), away = (): void => put(trainData().start);
const cast = (k: SkillKey): void => { h().cds[k] = 0; Object.assign(h(), { state: 'idle', move: null, mkey: null }); press(k); tick(STEP); };
const b = () => runStats().branch;

beforeEach(() => fresh());
afterEach(() => { game.train = null; game.mode = 'title'; hooks.trainDone = () => {}; hooks.showPick = () => {}; fixSeed(null); fresh('swordsman'); });

describe('the way there', () => {
  it('open: after 灰烬林 the yard, after 黄铜大厅 at Lv 20 the yard and then the gate, at 19 the gate; the guide says so; chapter two next after 拜师 (BACKLOG 296)', () => {
    game.first = true; game.dungeon = 2; expect([needsTraining(), resultNext(), guideKey(save)]).toEqual([true, 'train', 'town.masters']);
    for (const [lv, next, key] of [[19, 'gate', 'town.lv'], [20, 'trainGate', 'town.pick']] as const) { fresh('assassin', { lv, cleared: 5 }); game.first = true; game.dungeon = 4; expect(resultNext()).toBe(next); save.finished = true; expect(guideKey(save)).toBe(key); }
    save.branch = 'venom'; expect([needsTraining(), guideKey(save)]).toEqual([false, 'town.ch2']);
  });
  it('渡鸦夫人 left, 多萝西 in the middle, 艾薇 right, where the 剑士\'s three stand; coming in, 艾薇 says to wait, 多萝西 that it is time, each once', () => {
    yard(); expect(Object.keys(myMasters()!.at)).toEqual(['corva', 'dorothy', 'ivy']); expect(Object.values(myMasters()!.at)).toEqual(Object.values(CLASSES[0].masters!.at));
    for (const [who, br] of WHO) { expect(masterBranch(who)).toBe(br); expect(master(who).w).toBeGreaterThan(10); }
    expect(posts()).toHaveLength(5); expect(new Set(posts().map((e) => e.post!.id)).size).toBe(5); expect(posts().every((e) => sortsOn(e).length === 0)).toBe(true); expect(trapsNow()).toHaveLength(0); expect(signUp()).toBe(true);
    expect(said()).toEqual(['m10.wait']); expect(game.talk[0].ent).toBe(master('ivy')); game.train = null; startTrain(); expect(said()).toEqual([]);
    yard({ lv: 20, cleared: 5 }); expect(said()).toEqual(['m10.ready']); expect(game.talk[0].ent).toBe(master('dorothy')); expect([signUp(), canPick()]).toEqual([false, true]);
    for (const [c, n] of [['swordsman', 3], ['gunner', 3], ['mage', 4]] as const) { yard({}, c); expect(posts()).toHaveLength(n); expect(posts().every((e) => e.post!.hp === null)).toBe(true); }
  });
  it('蒂莉 on the one in the beak: a 刺客 with the three in the yard and none picked, once; nobody else', () => {
    fresh('assassin', { cleared: 2 }); expect(TALKS['talk.tillyDorothy'](save)).toBe(false);
    for (const cleared of [3, 5]) { fresh('assassin', { cleared }); save.flags.rescued.tilly = true; expect(talkKey(save)).toBe('talk.tillyDorothy'); }
    seen().push('talk.tillyDorothy'); expect(talkKey(save)).not.toBe('talk.tillyDorothy'); fresh('assassin', { cleared: 5, branch: 'raven' }); expect(TALKS['talk.tillyDorothy'](save)).toBe(false);
    for (const c of OTHERS) { fresh(c, { cleared: 5 }); expect(TALKS['talk.tillyDorothy'](save)).toBe(false); }
  });
});

describe('trying one', () => {
  it('each lends only their own skill, free and at a quarter of its cooldown, and speaks once; nothing of it is kept', () => {
    for (const [who, br, k] of WHO) {
      yard(); const own = [...save.bar]; game.talk = []; by(who); expect([game.train!.near, save.branch]).toEqual([who, br]); expect(said()).toEqual([`m10.${who}`]);
      expect(barNow().filter((x) => x && !own.includes(x))).toEqual([k]); expect(save.bar).toEqual(own);
      h().mp = 0; cast(k); expect(h().mkey).toBe(k); expect(h().mp).toBeLessThan(2); if (k === 'imprint') { run(0.5); cast(k); run(0.2); } /* only the jump back has a cooldown */ expect(h().cds[k]).toBeGreaterThan(0); expect(h().cds[k]).toBeLessThanOrEqual(W.D.skills[k].cd * trainData().cd);
      away(); expect([save.branch, game.train!.near, barNow()]).toEqual([null, null, own]); expect(h().cds[k]).toBe(0); expect(seen().filter((x) => /^m[389]/.test(x))).toEqual([]);
    }
  });
  it('渡鸦夫人: her posts turn round to the hero, a moment late; a jump back to the 影印, not the leaving of one, and she says why; behind one it is a 背刺', () => {
    yard(); game.talk = []; by('corva'); const two = posts().slice(0, 2), [p, q] = two; expect(two.map((e) => e.face)).toEqual([-1, -1]);
    put(q.x + 40, p.y); expect(game.train!.near).toBe('corva'); expect(behind(p, h())).toBe(true); run(T.turn.lag - 0.15); expect(two.map((e) => e.face)).toEqual([-1, -1]); expect(turnWide(p)).toBeLessThan(0.7); run(0.2); expect(two.map((e) => e.face)).toEqual([1, 1]); run(0.4); expect(turnWide(p)).toBe(1); expect(behind(p, h())).toBe(false);
    put(p.x - 30, p.y); run(0.3); expect(p.face).toBe(1); expect(b().backHits).toBe(0); press('atk'); run(0.2); expect(b().backHits).toBeGreaterThan(0);
    run(2); put(p.x - 40, p.y); cast('imprint'); run(0.4); expect(imprintNow()).not.toBeNull(); expect(seen()).not.toContain('m10.corva.why'); put(q.x + 30, p.y); cast('imprint'); run(0.4); expect(b().jumps).toBe(1); expect(seen()).toContain('m10.corva.why');
    away(); expect(imprintNow()).toBeNull(); expect(two.map((e) => e.face)).toEqual([-1, -1]); put(p.x + 200, p.y); run(2); expect(two.map((e) => e.face)).toEqual([-1, -1]);
  });
  it('多萝西: her two have three of the five on and keep them; a 引爆 takes all three off both, and she says why; a moment later they are ill again; walking off, nothing is left on them', () => {
    yard(); game.talk = []; by('dorothy'); const two = posts().slice(2, 4), ill = (): number[] => posts().map((e) => sortsOn(e).length); expect(ill()).toEqual([0, 0, 3, 3, 0]);
    let least = 3; run(9, () => { least = Math.min(least, ...ill().slice(2, 4)); }); expect(least).toBe(3); expect(two.every((e) => ['poison', 'blind', 'burn'].every((k) => has(e, k as 'burn')) && !has(e, 'break'))).toBe(true); expect(seen()).not.toContain('m10.dorothy.why');
    cast('detonate'); expect(seen()).not.toContain('m10.dorothy.why'); run(0.5); expect([b().detonates, b().snapped, b().kinds]).toEqual([1, 2, 6]); expect(seen()).toContain('m10.dorothy.why'); expect(ill()).toEqual([0, 0, 0, 0, 0]); run(1); expect(ill()).toEqual([0, 0, 3, 3, 0]);
    coat(two[0], 4, 'atk1'); expect(two[0].coat).toBeDefined(); away(); expect(two.every((e) => !e.coat && Object.keys(e.fx ?? {}).length === 0)).toBe(true); run(2); expect(ill()).toEqual([0, 0, 0, 0, 0]);
  });
  it('艾薇: two 捕兽夹 out, her one post comes walking over them, back home and again; marked, it treads on one and she says why; fallen, it is up again at home', () => {
    yard(); game.talk = []; const p = posts()[4], m = master('ivy'); run(4); expect(p.x).toBe(m.x + T.prey.at); expect(trapsNow()).toHaveLength(0);
    by('ivy', -60); expect(trapsNow().filter(armed)).toHaveLength(2); let least = p.x; run(14, () => { least = Math.min(least, p.x); }); expect(b().traps).toBeGreaterThanOrEqual(3); expect(least).toBeCloseTo(m.x + T.prey.to, 0); expect(seen()).not.toContain('m10.ivy.why'); expect(p.dead).toBe(false);
    // marked at home
    away(); expect(trapsNow()).toHaveLength(0); expect(p.x).toBe(m.x + T.prey.at); run(3); expect(p.x).toBe(m.x + T.prey.at);
    by('ivy', -20); cast('brand'); run(0.5); expect(preyNow()?.m).toBe(p); expect(seen()).not.toContain('m10.ivy.why'); run(4); expect(seen()).toContain('m10.ivy.why');
    p.hp = 1; cast('brand'); let fell = false; run(2, () => { fell ||= !!p.dead; }); expect(fell).toBe(true); expect([p.dead, p.hp]).toEqual([false, p.maxHp]); run(3); expect(p.x).toBeLessThan(m.x + T.prey.at);
    away(); expect([preyNow(), trapsNow().length, p.x]).toEqual([null, 0, m.x + T.prey.at]);
  });
  it('from one straight to the next: what was the first\'s is gone; the belt is full, the quiver 艾薇\'s only', () => {
    yard(); by('corva'); h().face = 1; expect(beltNow()!.n).toBe(6); cast('imprint'); run(0.3); by('dorothy'); expect(imprintNow()).toBeNull(); by('ivy'); expect(beltNow()).toMatchObject({ left: 10, n: 10 }); expect(posts().slice(0, 4).every((e) => sortsOn(e).length === 0)).toBe(true); away(); expect(beltNow()).toMatchObject({ left: 6, n: 6 });
  });
  it('the other classes\' tries are given none of it', () => { for (const c of OTHERS) { yard({}, c); for (const w of Object.keys(myMasters()!.at)) { by(w); run(1.5); expect(game.train!.near).toBe(w); expect(trapsNow()).toHaveLength(0); expect(posts().some((e) => has(e, 'poison') || has(e, 'blind'))).toBe(false); } } });
});

describe('拜师', () => {
  it('each teaches one skill and says their word, the hero the same as ever; saved, on the bar, in `fresh`; the door leads on', () => {
    for (const [who, br, k] of WHO) {
      yard({ lv: 20, cleared: 5 }); by(who); expect(pickKeys(br).map((x) => x.k)).toEqual([k]); game.talk = []; game.mode = 'pick'; expect(pickMaster('blood')).toBe(false); expect(pickMaster(br)).toBe(true);
      expect(save.branch).toBe(br); expect(said()).toEqual([`m10.pick.${who}`, 'm3.reply']); expect(save.bar).toContain(k); expect(save.fresh).toContain(k); expect(game.card?.keys).toEqual([k]); expect(trapsNow()).toHaveLength(0); expect(posts().some((e) => sortsOn(e).length > 0)).toBe(false);
      let to = ''; hooks.trainDone = (t) => { to = t; }; run(12); inp.pad = { x: 1, y: 0, run: true }; run(8); inp.pad = null; expect(to).toBe('town'); expect(save.branch).toBe(br); expect(seen().filter((x) => /^m(3|36|8|9)\./.test(x))).toEqual(['m3.reply']);
    }
  });
  it('the other three hear none of the m10.*', () => { for (const [c, br] of [['swordsman', 'rune'], ['gunner', 'clock'], ['mage', 'summon']] as const) { yard({ lv: 20, cleared: 5 }, c); for (const w of Object.keys(myMasters()!.at)) by(w); game.mode = 'pick'; pickMaster(br); expect(seen().filter((k) => k.startsWith('m10'))).toEqual([]); } });
});

describe('what the bosses say to a 刺客', () => {
  function enters(boss: string, cls: string, branch: BranchId | null): string[] {
    const i = W.D.dungeons.findIndex((d) => d.boss === boss); fresh(cls, { lv: 40, branch, cleared: i }); game.dungeon = i; resetRun(); skipToRoom(rooms().length - 1); expect(bossRoom()).toBe(true); return said();
  }
  it('coming in, right behind the line it answers; only to whom it is meant', () => {
    const own: Record<string, string[]> = { raven: ['d7.raven', 'd7.ravenReply'], venom: ['d7.venom', 'd7.venomReply'] };
    for (const [cls, br] of [['assassin', 'raven'], ['assassin', 'venom'], ['assassin', 'hunter'], ['swordsman', 'blood']] as const) {
      const a = cls === 'assassin', only = (...k: string[]): string[] => (a ? k : []);
      expect(enters('reynard', cls, br)).toEqual(['d6.block', 'd6.reply', ...only('d6.knife')]); expect(enters('cyrus', cls, br)).toEqual(['d7.engine', ...(own[br] ?? [])]);
      if (own[br]) expect(game.talk.slice(-2).map((x) => x.ent.kind)).toEqual(['boss', 'hero']);
      expect(enters('victor', cls, br)).toEqual(['d8.rule', ...only('d8.knife', 'd8.knifeReply')]); expect(enters('augustine', cls, br)).toEqual(['d10.kept', 'd10.look', ...only('d10.knife')]);
    }
    fresh('assassin', { lv: 40, branch: 'raven' }); save.flags.invitation = 'cut'; expect(storyLine('d10.cut')).toEqual({ who: 'augustine', text: '请帖划破了，你还是来了。' }); expect(storyLine('talk.invite')).toEqual({ who: 'toby', text: '请帖你给划了？上头写了管饭没有？' });
  });
  it('鲍尔, struck: behind d5.fight or d5.again; 莉拉 does not tell a 刺客 to come closer', () => {
    for (const sat of [false, true]) {
      enters('baul', 'assassin', null); save.flags.sat_down = sat; const e = game.boss!; Object.assign(h(), { x: e.x - 30, y: e.y, face: 1 }); press('atk'); for (let i = 0; i < 90 && e.state === 'seated'; i++) tick(STEP);
      expect(said()).toEqual([sat ? 'd5.again' : 'd5.fight', 'd5.knife', 'd5.knifeReply']);
    }
    const i = W.D.dungeons.findIndex((d) => d.boss === 'foreman'); fresh('assassin', { lv: 40, cleared: i }); seen().push('d4.help'); game.dungeon = i; resetRun(); skipToRoom(rooms().length - 1); expect(said()).toEqual(['d4.help']);
  });
  it('赛琳娜, lit: a 猎人 is asked about the traps on her stairs, and answers', () => {
    for (const br of ['hunter', 'raven'] as const) {
      enters('selene', 'assassin', br); const e = game.boss!; run(3); game.talk = []; Object.assign(e, { hp: 1, state: 'idle', inv: 0, z: 0 }); game.god = true; for (let i = 0; i < 60 * 20 && !said().includes('d9.reply'); i++) { if (!e.dead) { Object.assign(h(), { x: e.x - 24 * e.face, y: e.y, face: e.face }); if (h().state === 'idle') press('atk'); } tick(STEP); }
      expect(said().slice(-1)).toEqual([br === 'hunter' ? 'd9.hunterReply' : 'd9.reply']); game.god = false;
    }
  });
  it('every new line has its place; no other class hears one', () => {
    const mine = ['assassin', ...CLASSES[3].branches] as string[], lines = STORY.more.filter((m) => mine.includes(m.for)).flatMap((m) => m.lines);
    expect(new Set(lines).size).toBe(13); /* 天洞's hole.raven: BACKLOG 304 */ for (const [c, bs] of CLASSES.slice(0, 3).map((q) => [q.id, q.branches] as const)) for (const br of bs) { fresh(c, { branch: br }); for (const m of STORY.more) for (const a of m.after) for (const k of moreLines(a)) expect(lines).not.toContain(k); }
  });
});
