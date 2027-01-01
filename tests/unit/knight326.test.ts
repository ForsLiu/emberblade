// BACKLOG 326 (SPEC M11 10., docs/STORY.md 转职「三位师父」（骑士）, 首领对骑士的专属台词): the 骑士's 训练场 is 雷纳德's, 维克多's and 罗兰's: posts that swing an arm in turn and take no HP, posts with three 罪状 against
// them and a full box, 火花 down from the wall; all of it put away on walking off; why they came; 拜师 with each, a name for 火花 before the hero answers; what the bosses say to a 骑士 or to one of the three, and to nobody else.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { CLASSES } from '../../src/logic/classes';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { has } from '../../src/logic/afflict';
import { holyNow } from '../../src/logic/holy';
import { boxNow, countSins } from '../../src/logic/sins';
import { nightOn } from '../../src/logic/night';
import { petNow } from '../../src/logic/pet';
import { heroShape, takeShape } from '../../src/logic/shapes';
import { resetRun, sceneAgain, skipToRoom, startGate, startTrain, tick } from '../../src/logic/flow';
import { bossRoom, rooms } from '../../src/logic/rooms';
import { fixSeed } from '../../src/logic/rng';
import { fixSave } from '../../src/logic/gear';
import { barNow } from '../../src/logic/skillbar';
import { guideKey, talkKey, TALKS } from '../../src/logic/town';
import { startForm } from '../../src/logic/victor';
import { moreLines, petName, STORY, storyLine } from '../../src/logic/story';
import { canPick, masterBranch, myMasters, needsTraining, pickKeys, pickMaster, resultNext, signUp, trainData } from '../../src/logic/train';
import { petAtHome } from '../../src/logic/trainKnight';
import type { Mon } from '../../src/logic/types';

const WHO = [['reynard', 'paladin', 'pray'], ['victor', 'judge', 'avatar'], ['roland', 'dragon', 'shape']] as const, OTHERS = ['swordsman', 'gunner', 'mage', 'assassin'], T = STORY.train;
function fresh(cls = 'knight', o: object = {}): void {
  W.D = clone(DEFAULT_DATA); game.train = null; game.gate = null; Object.assign(save, newSave(cls), { started: true, lv: 13, cleared: 3 }, o); fixSave();
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 2, dojo: null });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, pad: null, buf: null }); fixSeed(42);
}
function yard(o: object = {}, cls = 'knight'): void { fresh(cls, o); startTrain(); }
const run = (s: number, each = (): void => {}): void => { for (let t = 0; t < s; t += STEP) { tick(STEP); each(); } };
const h = () => W.hero!, said = (): string[] => game.talk.map((b) => b.key), seen = (): string[] => save.flags.seen;
const master = (who: string): Mon => W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === who)!, posts = (): Mon[] => W.ents.filter((e) => e.kind === 'post');
function put(x: number, y = 222): void { Object.assign(h(), { x, y, z: 0, vx: 0, face: 1, state: 'idle', move: null, mkey: null }); tick(STEP); }
const by = (who: string, dx = 10, dy = 0): void => put(master(who).x + dx, 222 + dy), away = (): void => put(trainData().start);
const cast = (k: SkillKey): void => { h().cds[k] = 0; Object.assign(h(), { state: 'idle', move: null, mkey: null }); press(k); tick(STEP); };
const turn = (id: 'free' | 'ward' | 'drill'): void => { takeShape(h(), id); tick(STEP); expect(heroShape()).toBe(id); run(0.4); };

beforeEach(() => fresh());
afterEach(() => { game.train = null; game.gate = null; game.mode = 'title'; hooks.trainDone = () => {}; hooks.showPick = () => {}; hooks.namePet = (d) => { d(); }; fixSeed(null); fresh('swordsman'); });

describe('the way there', () => {
  it('open: after 灰烬林 the yard, after 黄铜大厅 at Lv 20 the yard and then the gate, at 19 the gate; the guide says so; chapter two is still shut after 拜师', () => {
    game.first = true; game.dungeon = 2; expect([needsTraining(), resultNext(), guideKey(save)]).toEqual([true, 'train', 'town.masters']);
    for (const [lv, next, key] of [[19, 'gate', 'town.lv'], [20, 'trainGate', 'town.pick']] as const) { fresh('knight', { lv, cleared: 5 }); game.first = true; game.dungeon = 4; expect(resultNext()).toBe(next); save.finished = true; expect(guideKey(save)).toBe(key); }
    save.branch = 'judge'; expect([needsTraining(), guideKey(save)]).toEqual([false, 'town.done']);
  });
  it('雷纳德 left, 维克多 in the middle, 罗兰 right; coming in, 罗兰 says to wait, 雷纳德 that it is time, each once; the other classes\' yards are as they were', () => {
    yard(); expect(Object.keys(myMasters()!.at)).toEqual(['reynard', 'victor', 'roland']); for (const [who, br] of WHO) expect(masterBranch(who)).toBe(br);
    expect(posts()).toHaveLength(5); expect(posts().every((e) => countSins(e) === 0)).toBe(true); expect(signUp()).toBe(true); expect(said()).toEqual(['m11.wait']); expect(game.talk[0].ent).toBe(master('roland')); game.train = null; startTrain(); expect(said()).toEqual([]);
    yard({ lv: 20, cleared: 5 }); expect(said()).toEqual(['m11.ready']); expect(game.talk[0].ent).toBe(master('reynard')); expect([signUp(), canPick()]).toEqual([false, true]);
    for (const [c, n] of [['swordsman', 3], ['gunner', 3], ['mage', 4], ['assassin', 5]] as const) { yard({}, c); expect(posts()).toHaveLength(n); for (const w of Object.keys(myMasters()!.at)) { by(w); run(1); expect(game.train!.near).toBe(w); expect(posts().some((e) => e.post!.soft || e.state === 'wind' || has(e, 'feeble') || has(e, 'bind'))).toBe(false); } expect(seen().filter((k) => k.startsWith('m11'))).toEqual([]); }
  });
  it('老霍克 on his two lamps: a 骑士 with the three in the yard and none picked, once; nobody else', () => {
    const at = (o: object, c = 'knight'): boolean => { fresh(c, o); save.flags.rescued.hock = true; return TALKS['talk.hockGustav'](save); };
    expect(at({ cleared: 2 })).toBe(false); for (const cleared of [3, 5]) { expect(at({ cleared })).toBe(true); expect(talkKey(save)).toBe('talk.hockGustav'); } seen().push('talk.hockGustav'); expect(talkKey(save)).not.toBe('talk.hockGustav');
    expect(at({ cleared: 5, branch: 'dragon' })).toBe(false); for (const c of OTHERS) expect(at({ cleared: 5 }, c)).toBe(false);
  });
});

describe('trying one', () => {
  it('each lends only their own skill, free, and speaks once; nothing of it is kept', () => {
    for (const [who, br, k] of WHO) {
      yard(); const own = [...save.bar]; game.talk = []; by(who, 10, 20); expect([game.train!.near, save.branch]).toEqual([who, br]); expect(said()).toEqual([`m11.${who}`]); expect(barNow().filter((x) => x && !own.includes(x))).toEqual([k]); expect(save.bar).toEqual(own);
      h().mp = 0; if (k === 'pray') inp.held[k] = true; cast(k); run(0.3); expect(k === 'pray' ? h().state === 'charge' : k === 'shape' ? true : nightOn() || h().mkey === k).toBe(true); inp.held[k] = false; run(0.5); expect(h().mp).toBeLessThan(12); // (only what comes back by itself)
      away(); expect([save.branch, game.train!.near, barNow()]).toEqual([null, null, own]); expect([nightOn(), heroShape(), boxNow(), holyNow()]).toEqual([false, null, null, null]); expect(h().cds[k]).toBe(0); expect(seen().filter((x) => /^m(3|36|8|9|10)\./.test(x))).toEqual([]);
    }
  });
  it('雷纳德: one post swings, then the other; a blow takes no HP and puts 祈祷 out all the same; out of reach three beats light all of 圣能 and he says why', () => {
    yard(); game.talk = []; by('reynard', 20); const two = posts().slice(0, 2), when: [number, number][] = []; let t = 0, was = ['', '']; inp.held.pray = true; cast('pray'); let hurt = 0, most = 0, least = h().maxHp, out = false;
    run(8, () => { t += STEP; two.forEach((e, i) => { if (e.state === 'wind' && was[i] !== 'wind') when.push([i, t]); }); was = two.map((e) => e.state); if (h().state === 'hurt') hurt++; const n = holyNow()!.n; if (n < most && h().state === 'hurt') out = true; most = Math.max(most, n); least = Math.min(least, h().hp); });
    expect(when.map((q) => q[0])).toEqual([0, 1, 0, 1]); expect(when[1][1] - when[0][1]).toBeCloseTo(T.strike.every, 0) /* (a blow holds the clock a moment) */; expect(hurt).toBeGreaterThan(0); expect(out).toBe(true); expect(least).toBe(h().maxHp); inp.held.pray = false; run(0.5); save.flags.seen = seen().filter((k) => k !== 'm11.reynard.why'); /* (between two arms there is just time for three) */ away();
    by('reynard', 0); inp.held.pray = true; cast('pray'); run(1.3); expect(seen()).not.toContain('m11.reynard.why'); run(0.6); expect(holyNow()!.n).toBe(3); expect(seen()).toContain('m11.reynard.why'); inp.held.pray = false; run(0.2);
    away(); expect(two.every((e) => !e.post!.soft && e.state === 'idle')).toBe(true); run(4, () => { expect(two.every((e) => e.state === 'idle')).toBe(true); });
  });
  it('雷纳德: on either side of him one is in reach, right beside him none', () => {
    for (const [dx, hit] of [[-40, true], [-20, true], [0, false], [20, true], [40, true]] as const) { yard(); by('reynard', dx); let hurt = false; run(5, () => { hurt ||= h().state === 'hurt'; if (h().state === 'idle') h().x = master('reynard').x + dx; }); expect(hurt, String(dx)).toBe(hit); }
  });
  it('雷纳德: behind the shield an arm is held off like any other, and goes back into the next blow', () => {
    yard(); by('reynard', 20); inp.held.guard = true; let held = false; cast('guard'); run(3, () => { held ||= h().state === 'guard' && posts()[0].state === 'recover'; }); expect(held).toBe(true); expect(h().hp).toBe(h().maxHp); inp.held.guard = false;
  });
  it('维克多: his two have three against them and keep them, the box is full; 化身 at once, and he says why; himself again, the box is full again', () => {
    yard(); game.talk = []; by('victor'); const two = posts().slice(2, 4), n = (): number[] => posts().map(countSins); expect(n()).toEqual([0, 0, 3, 3, 0]); expect(boxNow()!.full).toBe(true); let least = 3; run(9, () => { least = Math.min(least, ...n().slice(2, 4)); }); expect(least).toBe(3); expect(seen()).not.toContain('m11.victor.why');
    cast('avatar'); run(0.6); expect(nightOn()).toBe(true); expect(seen()).toContain('m11.victor.why'); run(14); expect(nightOn()).toBe(false); expect(boxNow()!.full).toBe(true); expect(two.every((e) => e.x === e.post!.hx)).toBe(true); away(); expect(n()).toEqual([0, 0, 0, 0, 0]); run(1); expect(n()).toEqual([0, 0, 0, 0, 0]);
  });
  it('罗兰: she sits on the wall, comes down to the hero and goes back; in all three shapes, and he says why', () => {
    yard(); game.talk = []; const home = petAtHome()!; expect(home).toMatchObject({ sits: true, x: T.pet.wall, y: ROOM.top }); by('reynard'); run(0.5); expect(petAtHome()!.sits).toBe(true);
    by('roland', -20); expect(petAtHome()).toBeNull(); const q = petNow()!; expect(Math.hypot(q.x - home.x, q.z - home.z)).toBeLessThan(40); run(0.12); expect(Math.hypot(petNow()!.x - h().x, petNow()!.z - 38)).toBeGreaterThan(35); /* (in no hurry) */ run(1); expect(Math.abs(petNow()!.x - h().x)).toBeLessThan(40);
    turn('ward'); expect(seen()).not.toContain('m11.roland.why'); turn('free'); turn('ward'); expect(seen()).not.toContain('m11.roland.why'); turn('drill'); expect(seen()).toContain('m11.roland.why');
    away(); expect(petAtHome()!.sits).toBe(false); run(T.pet.fly + 0.1); expect(petAtHome()).toEqual(home); by('roland'); expect(heroShape()).toBe('free');
  });
  it('from one straight to the next: what was the first\'s is gone', () => { yard(); by('victor'); cast('avatar'); run(0.6); by('roland'); expect([nightOn(), boxNow(), heroShape()]).toEqual([false, null, 'free']); expect(posts().every((e) => countSins(e) === 0)).toBe(true); by('reynard'); expect([heroShape(), holyNow()!.n]).toEqual([null, 0]); expect(petAtHome()).not.toBeNull(); });
});

describe('拜师', () => {
  it('each teaches one skill and says their word, then the hero; with 罗兰 a name for her comes in between; saved; the door leads on', () => {
    for (const [who, br, k] of WHO) {
      yard({ lv: 20, cleared: 5 }); by(who); expect(pickKeys(br).map((x) => x.k)).toEqual([k]); game.talk = []; game.mode = 'pick'; expect(pickMaster('blood')).toBe(false); expect(pickMaster(br)).toBe(true); let asked = 0, done: (() => void) | null = null; hooks.namePet = (d) => { asked++; done = d; };
      const full = boxNow()?.full; expect([save.branch, game.card?.keys]).toEqual([br, [k]]); expect(save.bar).toContain(k); expect(said()).toEqual(br === 'dragon' ? ['m11.pick.roland'] : [`m11.pick.${who}`, 'm3.reply']); let to = ''; hooks.trainDone = (t) => { to = t; };
      inp.pad = { x: 1, y: 0, run: true }; run(12); // straight to the door
      if (br === 'dragon') { expect([asked, game.mode, to]).toEqual([1, 'pick', '']); expect(seen()).not.toContain('m3.reply'); expect(petAtHome()).toBeNull(); save.pet = '小红'; done!(); expect([game.mode, said()]).toEqual(['play', ['m3.reply']]); inp.pad = { x: 1, y: 0, run: true }; run(8); expect(petName()).toBe('小红'); }
      else { expect(asked).toBe(0); if (br === 'judge') expect(full).toBe(true); }
      inp.pad = null; expect(to).toBe('town'); expect(save.branch).toBe(br); expect(seen().filter((x) => /^m(3|36|8|9|10)\./.test(x))).toEqual(['m3.reply']);
    }
  });
  it('no name given: 火花; what 罗兰 says afterwards to nobody: a yard come into again after 拜师 has no panel', () => { fresh('knight', { lv: 20, cleared: 5, branch: 'dragon' }); let asked = 0; hooks.namePet = () => { asked++; }; startTrain(); run(2); expect([asked, petName(), petAtHome()]).toEqual([0, '火花', null]); });
});

describe('started over', () => {
  it('镇门 before 雷纳德 got his word in: he says it the next time', () => {
    fresh('knight', { lv: 20, cleared: 5, branch: 'paladin' }); startGate(); const up = (): void => { Object.assign(h(), { x: STORY.gate.pole.x - 60, y: 216 }); tick(STEP); }; up(); expect(said()).toContain('gate.shield'); expect(sceneAgain()).toBe(true); expect(said()).toEqual(['gate.reynard']); up(); expect(said()).toContain('gate.shield');
  });
  it('the yard before she had her name: the panel comes all the same, then the answer; nothing to start over elsewhere', () => {
    yard({ lv: 20, cleared: 5 }); game.talk = []; game.mode = 'pick'; pickMaster('dragon'); run(0.5); let asked = 0; hooks.namePet = (d) => { asked++; d(); }; sceneAgain(); expect(asked).toBe(0); run(1); expect(asked).toBe(1); expect(said()).toEqual(['m3.reply']); run(6); sceneAgain(); run(1); expect(asked).toBe(1); game.train = null; expect(sceneAgain()).toBe(false);
  });
  it('at the door she is not named yet: he stays', () => { yard({ lv: 20, cleared: 5 }); game.talk = []; game.mode = 'pick'; pickMaster('dragon'); let to = '', ok = false; hooks.trainDone = (t) => { to = t; }; hooks.namePet = () => { ok = true; }; game.talk = []; game.train!.lock = 0; Object.assign(h(), { x: ROOM.w - 50 }); tick(STEP); expect([ok, to]).toEqual([true, '']); });
});

describe('what the bosses say to a 骑士', () => {
  function enters(boss: string, cls: string, branch: BranchId | null): string[] { const i = W.D.dungeons.findIndex((d) => d.boss === boss); fresh(cls, { lv: 40, branch, cleared: i }); game.dungeon = i; resetRun(); skipToRoom(rooms().length - 1); expect(bossRoom()).toBe(true); return said(); }
  it('coming in, right behind the line it answers; only to whom it is meant', () => {
    const d6: Record<string, string[]> = { paladin: ['d6.paladin', 'd6.paladinReply'], judge: ['d6.shield'], dragon: ['d6.shield'] }, d8 = (b: string): string[] => (b === 'judge' ? ['d8.judge', 'd8.judgeReply'] : ['d8.shield', 'd8.shieldReply']);
    for (const br of ['paladin', 'judge', 'dragon'] as const) {
      expect(enters('reynard', 'knight', br)).toEqual(['d6.block', 'd6.reply', ...d6[br]]); expect(enters('cyrus', 'knight', br)).toEqual(['d7.engine', 'd7.shield', 'd7.shieldReply']); expect(game.talk.slice(-2).map((x) => x.ent.kind)).toEqual(['boss', 'hero']);
      expect(enters('victor', 'knight', br)).toEqual(['d8.rule', ...d8(br)]); game.talk = []; startForm(game.boss!); expect(game.talk.map((b) => b.text)).toEqual([br === 'judge' ? '罪匣满了。你的呢？' : '罪匣满了。']); expect(enters('augustine', 'knight', br)).toEqual(['d10.kept', 'd10.look', 'd10.shield']);
    }
    fresh('knight', { lv: 40, branch: 'paladin' }); expect(storyLine('d10.cut')).toEqual({ who: 'augustine', text: '请帖撞断了，你还是来了。' }); expect(storyLine('talk.invite')).toEqual({ who: 'toby', text: '请帖你给撞了？上头写了管饭没有？' });
  });
  it('鲍尔, struck: behind d5.fight or d5.again; 莉拉 does not tell a 骑士 to come closer', () => {
    for (const sat of [false, true]) { enters('baul', 'knight', null); save.flags.sat_down = sat; const e = game.boss!; Object.assign(h(), { x: e.x - 30, y: e.y, face: 1 }); press('atk'); for (let i = 0; i < 90 && e.state === 'seated'; i++) tick(STEP); expect(said()).toEqual([sat ? 'd5.again' : 'd5.fight', 'd5.shield', 'd5.shieldReply']); }
    const i = W.D.dungeons.findIndex((d) => d.boss === 'foreman'); fresh('knight', { lv: 40, cleared: i }); seen().push('d4.help'); game.dungeon = i; resetRun(); skipToRoom(rooms().length - 1); expect(said()).toEqual(['d4.help']);
  });
  it('赛琳娜, lit: a 龙骑士 is asked after 罗兰\'s dragon', () => {
    for (const br of ['dragon', 'judge'] as const) {
      enters('selene', 'knight', br); const e = game.boss!; run(3); game.talk = []; Object.assign(e, { hp: 1, state: 'idle', inv: 0, z: 0 }); game.god = true; for (let i = 0; i < 60 * 20 && !said().includes('d9.reply'); i++) { if (!e.dead) { Object.assign(h(), { x: e.x - 24 * e.face, y: e.y, face: e.face }); if (h().state === 'idle') press('atk'); } tick(STEP); }
      expect(said().slice(-1)).toEqual([br === 'dragon' ? 'd9.dragonReply' : 'd9.reply']); game.god = false;
    }
  });
  it('镇门: 雷纳德 to one he taught, right behind the letter; the hero answers after that; nobody else hears it', () => {
    const gate = (cls: string, br: BranchId): void => { fresh(cls, { lv: 20, cleared: 5, branch: br }); startGate(); game.talk = []; Object.assign(h(), { x: STORY.gate.pole.x - 60, y: 216 }); tick(STEP); };
    gate('knight', 'paladin'); expect(said().slice(0, 2)).toEqual(['gate.letter', 'gate.shield']); expect((game.talk[1].ent as Mon).prop?.who).toBe('reynard'); W.ents.find((e) => e.prop?.kind === 'pole')!.state = 'broken'; tick(STEP); expect(said().slice(0, 3)).toEqual(['gate.letter', 'gate.shield', 'gate.cut']); expect(said().at(-1)).toBe('gate.bye');
    for (const [c, br] of [['knight', 'judge'], ['knight', 'dragon'], ['swordsman', 'blood'], ['mage', 'chrono']] as const) { gate(c, br); expect(said()).not.toContain('gate.shield'); expect(said()[0]).toBe('gate.letter'); }
  });
  it('every new line has its place; no other class hears one', () => {
    const mine = ['knight', ...CLASSES[4].branches] as string[], lines = STORY.more.filter((m) => mine.includes(m.for)).flatMap((m) => m.lines); expect(new Set(lines).size).toBe(15);
    for (const q of CLASSES.slice(0, 4)) for (const br of q.branches) { fresh(q.id, { branch: br }); expect(storyLine('d8.full')!.text).toBe('罪匣满了。'); for (const m of STORY.more) for (const a of m.after) for (const k of moreLines(a)) expect(lines).not.toContain(k); }
  });
});
