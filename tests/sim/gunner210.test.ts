// BACKLOG 210 (SPEC M8 9., docs/STORY.md 转职「三位师父」（枪手）, 首领对枪手的专属台词): the 枪手's 训练场 is 奥托's, 吉莉's and
// 杰西's: the same rules as the 剑士's with their own people, lines and what a try is given (heat, two 炮台, 燃烧弹), put away on
// walking off; 拜师 with each; what the bosses say to a 枪手, or to one of the three branches, and to nobody else.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { CLASSES } from '../../src/logic/classes';
import { heroAmmo } from '../../src/logic/ammo';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { heatNow, setHeat } from '../../src/logic/heat';
import { inp, press } from '../../src/logic/input';
import { machinesOut } from '../../src/logic/machines';
import { magSize } from '../../src/logic/gunner';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { resetRun, skipToRoom, startTrain, tick } from '../../src/logic/flow';
import { bossRoom, rooms } from '../../src/logic/rooms';
import { fixSeed } from '../../src/logic/rng';
import { fixSave } from '../../src/logic/gear';
import { barNow } from '../../src/logic/skillbar';
import { guideKey, TALKS } from '../../src/logic/town';
import { lookBranch } from '../../src/logic/branch';
import { moreLines, STORY, storyIssues, PEOPLE, storyLine } from '../../src/logic/story';
import { canPick, masterBranch, myMasters, needsTraining, pickKeys, pickMaster, resultNext, signUp, trainData } from '../../src/logic/train';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const WHO = [['otto', 'cannon', 'vent'], ['gilly', 'clock', 'rally'], ['jesse', 'pistol', 'ammo']] as const;
function fresh(cls = 'gunner', o: object = {}): void {
  W.D = clone(DEFAULT_DATA); game.train = null; Object.assign(save, newSave(cls), { started: true, lv: 13, cleared: 3 }, o); fixSave();
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 2, dojo: null });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, pad: null }); fixSeed(42);
}
function yard(o: object = {}, cls = 'gunner'): void { fresh(cls, o); startTrain(); }
const run = (s: number): void => { for (let t = 0; t < s; t += STEP) tick(STEP); };
const h = () => W.hero!, said = (): string[] => game.talk.map((b) => b.key), seen = (): string[] => save.flags.seen;
const master = (who: string): Mon => W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === who)!;
/** Beside `who`, hands free. */
function by(who: string, dx = 10): void { const m = master(who); Object.assign(h(), { x: m.x + dx, y: m.y, z: 0, face: 1, state: 'idle', move: null, mkey: null }); tick(STEP); }
const away = (): void => { Object.assign(h(), { x: trainData().start, state: 'idle', move: null, mkey: null }); tick(STEP); };
const cast = (k: SkillKey): void => { h().cds[k] = 0; Object.assign(h(), { state: 'idle', move: null, mkey: null, face: 1 }); press(k); tick(STEP); };

beforeEach(() => fresh());
afterEach(() => { game.train = null; game.mode = 'title'; hooks.trainDone = () => {}; hooks.showPick = () => {}; fixSeed(null); fresh('swordsman'); });

describe('the way there', () => {
  it('open for the 枪手: after 灰烬林 the yard, after 黄铜大厅 at Lv 20 the yard and then the gate, at 19 the gate; the guide says so', () => {
    game.first = true; game.dungeon = 2; expect([needsTraining(), resultNext(), guideKey(save)]).toEqual([true, 'train', 'town.masters']);
    startTrain(); expect(guideKey(save)).toBe('town.d3'); game.train = null;
    for (const [lv, next, key] of [[19, 'gate', 'town.lv'], [20, 'trainGate', 'town.pick']] as const) { fresh('gunner', { lv, cleared: 5 }); game.first = true; game.dungeon = 4; expect([resultNext(), guideKey(save)]).toEqual([next, 'town.gate']); save.finished = true; expect(guideKey(save)).toBe(key); }
  });
  it('奥托 left, 吉莉 in the middle, 杰西 right, where the 剑士\'s three stand; coming in, 吉莉 says to wait, 奥托 that it is time, each once', () => {
    yard(); expect(Object.keys(myMasters()!.at)).toEqual(['otto', 'gilly', 'jesse']); expect(Object.values(myMasters()!.at)).toEqual(Object.values(CLASSES[0].masters!.at));
    for (const [who, b] of WHO) { expect(masterBranch(who)).toBe(b); expect(master(who).w).toBeGreaterThan(10); }
    expect(W.ents.filter((e) => e.kind === 'post')).toHaveLength(3); expect(signUp()).toBe(true);
    expect(said()).toEqual(['m8.wait']); expect(game.talk[0].ent).toBe(master('gilly')); game.train = null; startTrain(); expect(said()).toEqual([]);
    yard({ lv: 20, cleared: 5 }); expect(said()).toEqual(['m8.ready']); expect(game.talk[0].ent).toBe(master('otto')); expect([signUp(), canPick()]).toEqual([false, true]);
  });
});

describe('trying one', () => {
  it('each lends only their own skill, free and at a quarter of its cooldown, speaks once, and says why on its first cast; nothing of it is kept', () => {
    for (const [who, b, k] of WHO) {
      yard(); const own = [...save.bar]; game.talk = []; by(who);
      expect([game.train!.near, save.branch, lookBranch()]).toEqual([who, b, null]); expect(said()).toEqual([`m8.${who}`]);
      expect(barNow().filter((x) => x && !own.includes(x))).toEqual([k]); expect(save.bar).toEqual(own);
      h().mp = 0; cast(k); run(0.05); expect(seen()).toContain(`m8.${who}.why`); expect(h().mp).toBeLessThan(2);
      if (k === 'ammo') { expect(swapOpen()).toBe(true); pickWeapon('glue'); } expect(h().cds[k]).toBeGreaterThan(0); expect(h().cds[k]).toBeLessThanOrEqual(W.D.skills[k].cd * trainData().cd);
      run(1.2); cast(k); run(0.1); expect(seen().filter((x) => x === `m8.${who}.why`)).toHaveLength(1);
      away(); expect([save.branch, game.train!.near, barNow()]).toEqual([null, null, own]); expect(h().cds[k]).toBe(0);
      expect(seen().filter((x) => x.startsWith('m3'))).toEqual([]);
    }
  });
  it('奥托: hot at once and kept so until the first 排热冲击, which goes off at 80; then the heat is the hero\'s own; walking up again it is there again', () => {
    yard(); by('otto'); expect(heatNow()!.v).toBe(80); run(4); expect(heatNow()!.v).toBe(80);
    cast('vent'); run(0.4); expect(runStats().branch.ventHeat).toBeCloseTo(80, 0); expect(heatNow()!.v).toBe(0); run(2); expect(heatNow()!.v).toBe(0);
    away(); expect(heatNow()).toBeNull(); by('otto'); expect(heatNow()!.v).toBe(80);
    setHeat(95); cast('bigShot'); run(0.4); expect(heatNow()!.lock).toBeGreaterThan(0); run(1); expect(heatNow()!.v).toBeLessThan(80); // 过热 is not held up
  });
  it('吉莉: two 炮台 there, their spring standing still; rolling past winds them and costs them nothing; 齐射 sends them at the post; gone on walking off', () => {
    yard(); by('gilly'); const all = machinesOut(); expect(all.map((q) => q.M.kind)).toEqual(['turret', 'turret']); expect(all.map((q) => q.face)).toEqual([1, 1]);
    run(20); expect(machinesOut()).toHaveLength(2); expect(all.every((q) => q.left === q.life)).toBe(true);
    for (let i = 0; i < 2; i++) { Object.assign(h(), { x: all[0].x - 15, y: all[0].y, state: 'idle', move: null, mkey: null }); h().cds.roll = 0; press('roll'); run(0.3); expect(runStats().branch.winds).toBeGreaterThan(i); expect(all[0].quick).toBeGreaterThan(0); run(3); }
    expect(all.every((q) => q.left === q.life && !q.loose && q.life === q.M.life)).toBe(true);
    by('gilly'); const was = runStats().branch.machineDmg; cast('rally'); run(1); expect(runStats().branch.machineDmg).toBeGreaterThan(was);
    away(); expect(machinesOut()).toHaveLength(0); by('gilly'); expect(machinesOut()).toHaveLength(2); by('jesse'); expect(machinesOut()).toHaveLength(0);
  });
  it('杰西: 燃烧弹 in, twelve in the 弹巢; what was picked is gone on walking off, and so are the six more', () => {
    yard(); by('jesse'); expect([heroAmmo(), magSize()]).toEqual(['fire', 12]); cast('ammo'); pickWeapon('bounce'); expect(heroAmmo()).toBe('bounce');
    away(); expect([heroAmmo(), magSize()]).toEqual([null, 6]); by('jesse'); expect(heroAmmo()).toBe('fire');
  });
  it('the 剑士\'s try is given none of it', () => { yard({}, 'swordsman'); for (const w of ['ulf', 'morgan', 'katherine']) { by(w); expect(game.train!.near).toBe(w); expect([heatNow(), machinesOut().length, game.train!.hot]).toEqual([null, 0, false]); } });
});

describe('拜师', () => {
  it('each teaches one skill and says their word, the hero the same as ever; saved, on the bar, in `fresh`; the door leads on', () => {
    for (const [who, b, k] of WHO) {
      yard({ lv: 20, cleared: 5 }); expect(pickKeys(b).map((x) => x.k)).toEqual([k]);
      expect(pickMaster(b)).toBe(false); game.mode = 'pick'; expect(pickMaster('blood')).toBe(false); expect(pickMaster(b)).toBe(true);
      expect([save.branch, lookBranch()]).toEqual([b, b]); expect(said()).toEqual([`m8.pick.${who}`, 'm3.reply']); expect(save.bar).toContain(k); expect(save.fresh).toContain(k);
      expect(game.card?.keys).toEqual([k]); expect(heatNow()?.v ?? 0).toBe(0); expect(machinesOut()).toHaveLength(0);
      let to = ''; hooks.trainDone = (t) => { to = t; }; run(12); inp.pad = { x: 1, y: 0, run: true }; run(8); inp.pad = null; expect(to).toBe('town'); expect(save.branch).toBe(b);
      expect(seen().filter((x) => /^m(3|36)\./.test(x))).toEqual(['m3.reply']);
    }
  });
  it('the 剑士 hears none of the m8.*', () => { yard({ lv: 20, cleared: 5 }, 'swordsman'); for (const w of ['ulf', 'morgan', 'katherine']) by(w); game.mode = 'pick'; pickMaster('rune'); expect(seen().filter((k) => k.startsWith('m8'))).toEqual([]); });
});

const OWN = ['d5.gun', 'd5.gunReply', 'd6.gun', 'd7.clock', 'd7.clockReply', 'd8.cannon', 'd8.cannonReply', 'd9.pistol', 'd10.gun'];
describe('what the bosses say to a 枪手', () => {
  /** The boss of dungeon `boss` comes in on a first clear, for this hero: the keys queued. */
  function enters(boss: string, cls: string, branch: BranchId | null): string[] {
    const i = W.D.dungeons.findIndex((d) => d.boss === boss); fresh(cls, { lv: 40, branch, cleared: i }); game.dungeon = i; resetRun(); skipToRoom(rooms().length - 1); expect(bossRoom()).toBe(true); return said();
  }
  it('coming in, right behind the line it answers: 王道关, 星塔, 审判庭地牢, 观星台; only to whom it is meant', () => {
    for (const [boss, all, own, whose] of [
      ['reynard', ['d6.block', 'd6.reply'], ['d6.gun'], 'gunner'], ['cyrus', ['d7.engine'], ['d7.clock', 'd7.clockReply'], 'clock'],
      ['victor', ['d8.rule'], ['d8.cannon', 'd8.cannonReply'], 'cannon'], ['augustine', ['d10.kept', 'd10.look'], ['d10.gun'], 'gunner'],
    ] as const) for (const [cls, b] of [['gunner', 'cannon'], ['gunner', 'clock'], ['gunner', 'pistol'], ['swordsman', 'blood']] as const) {
      expect(enters(boss, cls, b), `${boss} ${b}`).toEqual(whose === cls || whose === b ? [...all, ...own] : all);
      if (whose === b) expect(game.talk.slice(-2).map((x) => x.ent.kind)).toEqual(['boss', 'hero']);
    }
  });
  it('鲍尔, struck: behind d5.fight or d5.again, once, with a branch or none; nothing on a replay', () => {
    for (const sat of [false, true]) for (const cls of ['gunner', 'swordsman']) {
      enters('baul', cls, null); save.flags.sat_down = sat; const b = game.boss!; expect(b.state).toBe('seated');
      Object.assign(h(), { x: b.x - 30, y: b.y, face: 1 }); press('atk'); for (let i = 0; i < 90 && b.state === 'seated'; i++) tick(STEP);
      const first = sat ? 'd5.again' : 'd5.fight'; expect(said()).toEqual(cls === 'gunner' ? [first, 'd5.gun', 'd5.gunReply'] : [first]);
      if (cls === 'gunner') { expect(game.talk.map((x) => x.ent.kind)).toEqual(['boss', 'boss', 'hero']); expect(seen()).toContain('d5.gunReply'); }
    }
    enters('baul', 'gunner', null); fresh('gunner', { lv: 40, cleared: 6 }); game.dungeon = 4; resetRun(); skipToRoom(rooms().length - 1); expect(game.boss!.state).not.toBe('seated'); expect(said()).toEqual([]);
  });
  it('赛琳娜, lit: 双枪客 hears her last word before the room lets go', () => {
    for (const b of ['pistol', 'cannon'] as const) {
      enters('selene', 'gunner', b); const e = game.boss!; run(3); Object.assign(e, { hp: 1, state: 'idle', inv: 0, z: 0 }); game.god = true;
      for (let i = 0; i < 60 * 20 && !seen().includes('d9.pistol') && !said().includes('d9.reply'); i++) { if (!e.dead) { Object.assign(h(), { x: e.x - 24 * e.face, y: e.y, face: e.face }); if (h().state === 'idle') press('atk'); } tick(STEP); }
      expect(said().slice(-2)).toEqual(b === 'pistol' ? ['d9.reply', 'd9.pistol'] : ['d9.lit', 'd9.reply']);
      if (b === 'pistol') { expect(game.talk.at(-1)!.ent).toBe(e); for (let i = 0; i < 60 * 15 && said().includes('d9.pistol'); i++) { expect(game.doorOpen).toBe(false); tick(STEP); } expect(said()).not.toContain('d9.pistol'); }
      game.god = false;
    }
  });
  it('every line is some class\'s or branch\'s, every one has its place, and wrong data is told', () => {
    expect(STORY.more.filter((m) => ['gunner', ...CLASSES[1].branches].includes(m.for)).flatMap((m) => m.lines)).toEqual(OWN); const ids = CLASSES.flatMap((c) => [c.id, ...c.branches]); for (const m of STORY.more) expect(ids).toContain(m.for);
    fresh('swordsman', { branch: 'saint' }); for (const m of STORY.more) for (const k of m.after) expect(moreLines(k)).toEqual([]);
    expect(storyIssues(STORY, PEOPLE)).toEqual([]);
    expect(storyIssues({ ...STORY, more: [{ after: ['d5.x'], for: 'gunner', lines: ['d5.gun'] }], byCls: { gunner: { 'talk.invite': 'nope' } } }, PEOPLE).join()).toMatch(/nope.*d5\.x/);
  });
});

it('托比 on the invitation: 砍 to the 剑士, 打 to the 枪手 (docs/STORY.md 默认主角是剑士的句子, chapter one\'s)', () => {
  fresh('gunner', { branch: 'cannon' }); save.flags.invitation = 'cut'; expect(TALKS['talk.invite'](save)).toBe(true); expect(storyLine('talk.invite')).toEqual({ who: 'toby', text: '请帖你给打了？上头写了管饭没有？' });
  fresh('swordsman'); expect(storyLine('talk.invite')!.text).toBe('请帖你给砍了？上头写了管饭没有？');
});
