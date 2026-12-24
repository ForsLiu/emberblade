// BACKLOG 49: 训练场「三位师父」(上); BACKLOG 89 (SPEC M3.6 5.). After 灰烬林's first clear the result leads to the 训练场,
// not the menu; 乌尔夫, 莫甘 and 凯瑟琳 stand left of a post each; walking near one (110 px) tries that branch: the skill
// the master teaches goes into the bar for a while and casts at any level (cooldown × 0.25, no MP, no HP), the core
// passives work; the first time near they speak, the first cast of their skill beside them makes them say why (once);
// trying 乌尔夫 drops the hero to 45% HP, walking away refills it, clears circles and puts 巨剑 back. Until 拜师 can
// happen the door goes to 落星镇. The branch tried is never written to the save. 玛格's town.masters only until the
// first visit.
import { chargeNow } from '../../src/logic/draw';
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks, writeSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startTrain, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { knows } from '../../src/logic/absorb';
import { branchName, lookBranch, skillSpec } from '../../src/logic/branch';
import { rageTier } from '../../src/logic/blood';
import { circles } from '../../src/logic/rune';
import { heroWeapon } from '../../src/logic/saint';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { guideKey } from '../../src/logic/town';
import { masterBranch, myMasters, needsTraining, trainAfter, trainData, trainNext } from '../../src/logic/train';
import { barNow, tidyLayout } from '../../src/logic/skillbar';
import { STORY } from '../../src/logic/story';
import type { Mon } from '../../src/logic/types';

let written: string[] = [];
function fresh(cleared = 3): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, started: true, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 2, dojo: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  written = []; hooks.writeSave = () => { written.push(JSON.stringify(save)); };
  save.bar = tidyLayout(); // the hero's own bar, laid out as a real save is (fixSave)
  fixSeed(42); startTrain();
  game.talk = []; save.flags.seen = []; // the arrival line (m36.wait) is its own test
}
const run = (sec: number): void => { for (let t = 0; t < sec; t += STEP) tick(STEP); };
const hero = () => W.hero!;
const master = (who: string): Mon => W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === who)!;
const post = (who: string): Mon => { const m = master(who); return W.ents.filter((e) => e.kind === 'post').sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0]; };
/** Stands the hero `dx` px right of master `who`, at the post's depth, facing right; one step to notice. */
function standBy(who: string, dx = 10): void { const h = hero(), m = master(who); h.x = m.x + dx; h.y = post(who).y; h.face = 1; tick(STEP); }
function away(): void { const h = hero(); h.x = trainData().start; tick(STEP); }
/** Presses skill `k` from a standing start (cooldown cleared, MP as it is); returns the move one step later. */
function cast(k: SkillKey): string | null { const h = hero(); h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press(k); tick(STEP); return h.mkey ?? chargeNow()?.k ?? null; } // 拔刀术 charges first (BACKLOG 87)
const said = (): string[] => game.talk.map((b) => b.key);

beforeEach(() => fresh());

describe('the 训练场 comes after 灰烬林', () => {
  it('灰烬林 (whose boss is train.after) cleared with no branch: the result leads to the 训练场, not the menu', () => {
    expect(W.D.dungeons[trainAfter()].boss).toBe('harold');
    Object.assign(save, { cleared: 3, branch: null }); game.dungeon = 2; game.first = true;
    expect(trainNext()).toBe(true);
    game.first = false; expect(trainNext()).toBe(false); // a replay of 灰烬林: the menu (the 落星镇 button leads there, SPEC M3.6 5.)
    game.first = true;
    game.dungeon = 1; expect(trainNext()).toBe(false); // another dungeon's result: the menu
    game.dungeon = 2; save.branch = 'blood'; expect(trainNext()).toBe(false); // a master picked: the menu
    save.branch = null; save.cleared = 2; expect(needsTraining()).toBe(false);
    save.cleared = 5; save.finished = true; expect(needsTraining()).toBe(true); // an old save that finished the chapter
  });

  it('town.masters only until the first visit; town.d3 after 灰烬林; town.pick / town.lv after 黄铜大厅 with no master (SPEC M3.6 5.)', () => {
    Object.assign(save, { cleared: 3, branch: null, lv: 9 }); expect(guideKey(save)).toBe('town.masters');
    save.flags.seen = ['m36.wait']; expect(guideKey(save)).toBe('town.d3'); // been there once: the next step
    save.cleared = 4; expect(guideKey(save)).toBe('town.d4');
    Object.assign(save, { cleared: 5, finished: true, lv: 19 }); expect(guideKey(save)).toBe('town.lv'); // before town.done
    save.lv = 20; expect(guideKey(save)).toBe('town.pick');
    save.flags.seen = []; expect(guideKey(save)).toBe('town.pick'); // before town.masters too
    save.branch = 'rune'; expect(guideKey(save)).toBe('town.ch2'); // 王道关 next (BACKLOG 107)
    Object.assign(save, { cleared: 2, finished: false, branch: null }); expect(guideKey(save)).not.toBe('town.masters');
    for (const k of ['town.pick', 'town.lv']) expect(STORY.lines[k]?.[0], k).toBe('mag');
  });

  it('arriving before 拜师 can happen, 凯瑟琳 says m36.wait (once) and the board stands by the door; at Lv 20 after 黄铜大厅, 乌尔夫 says m36.ready', () => {
    game.train = null; startTrain();
    expect(said()).toEqual(['m36.wait']); expect(game.talk[0].ent).toBe(master('katherine'));
    expect(game.train!.then).toBe('town');
    game.train = null; startTrain(); expect(said()).toEqual([]); // once
    Object.assign(save, { cleared: 5, lv: 20 }); game.train = null; startTrain('gate');
    expect(said()).toEqual(['m36.ready']); expect(game.talk[0].ent).toBe(master('ulf')); expect(game.train!.then).toBe('gate');
  });

  it('is a room with no monsters, no clock, no auto-fight; three masters left of three posts, banner 训练场', () => {
    expect(game.train).toBeTruthy(); expect(game.cleared).toBe(true); expect(game.banner?.text).toBe('训练场');
    const T = trainData(), M = myMasters()!;
    expect(Object.keys(M.at)).toEqual(['ulf', 'morgan', 'katherine']);
    for (const [who, [x, y]] of Object.entries(M.at)) {
      expect([master(who).x, master(who).y]).toEqual([x, y]);
      expect(post(who).x).toBe(x + T.post);
      expect(W.D.branches[masterBranch(who)!].master).toBe(who);
    }
    expect(['ulf', 'morgan', 'katherine'].map(masterBranch)).toEqual(['blood', 'rune', 'saint']);
    // the zones do not touch: walking from one master to the next leaves the first before reaching the second
    const xs = Object.values(M.at).map(([x]) => x);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(2 * T.near);
    run(3);
    expect(W.ents.filter((e) => e.kind !== 'prop' && e.kind !== 'post')).toEqual([]);
    expect(game.stats.t).toBe(0);
    expect(hero().x).toBe(T.start);
  });

  it('masters have a body size in props.people and are in people.json', () => {
    for (const who of Object.keys(myMasters()!.at)) expect(W.D.props.people[who], who).toBeTruthy();
  });
});

describe('trying a master', () => {
  it('near nobody: no master skill; near a master: their branch and skill, put in the first empty slot for a while, at any level; walking away takes them away again', () => {
    save.lv = 9; hero(); // trying comes long before Lv 20 (SPEC M3.6 5.)
    expect(save.branch).toBeNull(); expect(knows('frenzy')).toBe(false); expect(cast('frenzy')).toBeNull();
    expect(knows('cleave')).toBe(true); // BACKLOG 85: the level taught it, whatever the branch
    const own = [...save.bar], empty = own.indexOf(null);
    standBy('ulf');
    expect(game.train!.near).toBe('ulf'); expect(save.branch).toBe('blood');
    expect(knows('cleave')).toBe(true); expect(knows('frenzy')).toBe(true);
    expect(barNow()[empty]).toBe('frenzy'); expect(barNow().filter((_k, i) => i !== empty)).toEqual(own.filter((_k, i) => i !== empty));
    expect(save.bar).toEqual(own); // the hero's own layout is untouched
    for (const k of ['possess', 'swap'] as SkillKey[]) expect(knows(k), k).toBe(false); // the other masters'
    expect(cast('iceCircle')).toBe('iceCircle'); expect(barNow()).toContain('draw'); // the hero's own bar: still there
    Object.assign(hero(), { state: 'idle', move: null, mkey: null }); away();
    expect(game.train!.near).toBeNull(); expect(save.branch).toBeNull(); expect(knows('frenzy')).toBe(false);
    expect(barNow()).toEqual(own);
    // a full bar: the lent skill sits over Alt for a while
    save.bar = own.map((k, i) => k ?? (['rise', 'arc', 'cleave', 'iceCircle', 'draw', 'meteor', 'spin'] as SkillKey[])[i % 7]);
    save.bar = save.bar.map((k, i, a) => (a.indexOf(k) === i ? k : null)); while (save.bar.includes(null)) save.bar[save.bar.indexOf(null)] = 'meteor';
    standBy('morgan'); expect(barNow()[13]).toBe('possess'); away(); expect(barNow()[13]).toBe(save.bar[13]);
    standBy('katherine', -100); expect(save.branch).toBe('saint'); // within 110 px on the left side too
    standBy('katherine', -115); expect(save.branch).toBeNull();
  });

  it('trying a master lends skills, not looks: the outfit and the HUD name stay the hero\'s own (剑士) (review 49)', () => {
    standBy('morgan');
    expect(save.branch).toBe('rune');
    expect(lookBranch()).toBeNull();
    expect(branchName()).toBe('剑士');
  });

  it('the skill a master lends costs no MP and no HP, and its cooldown is × 0.25; every other skill costs as usual', () => {
    standBy('ulf');
    const h = hero(), hp = h.hp; h.mp = 0;
    expect(cast('frenzy')).toBe('frenzy');
    expect(h.mp).toBeLessThan(1); expect(h.hp).toBe(hp); // MP only regenerates
    expect(h.cds.frenzy).toBeCloseTo(skillSpec('frenzy')!.cd * 0.25, 6);
    // 降灵 (BACKLOG 91) takes a circle in: one is laid first (冰魂阵 costs as usual), then 降灵 is free
    run(1); standBy('morgan'); h.mp = h.maxMp; cast('iceCircle'); run(0.5); h.mp = 0;
    expect(cast('possess')).toBe('possess'); expect(h.cds.possess).toBeCloseTo(skillSpec('possess')!.cd * 0.25, 6);
    // base skills and the basic branch skills cost as usual (SPEC M3.6 5.: only the master's skill is lent)
    for (const k of ['rise', 'iceCircle'] as SkillKey[]) {
      h.mp = h.maxMp; h.state = 'idle'; h.move = null; h.mkey = null; run(1);
      const mp = h.mp; expect(cast(k)).toBe(k); expect(h.mp).toBe(mp - skillSpec(k)!.mp); expect(h.cds[k]).toBe(skillSpec(k)!.cd);
    }
  });

  it('trying 乌尔夫 drops the hero to 45% HP (血怒 shows); walking away fills it up again', () => {
    const h = hero();
    standBy('ulf');
    expect(h.hp).toBe(Math.round(h.maxHp * 0.45)); expect(rageTier()).toBe(1);
    away();
    expect(h.hp).toBe(h.maxHp); expect(rageTier()).toBe(0);
    standBy('morgan'); expect(h.hp).toBe(h.maxHp);
  });

  it('the first time near a master they speak once; the first time their own skill is cast beside them, why they came (once)', () => {
    standBy('ulf');
    expect(said()).toEqual(['m3.ulf']);
    expect(game.talk[0].ent).toBe(master('ulf'));
    run(4); away(); standBy('ulf');
    expect(said()).not.toContain('m3.ulf'); // only the first time
    cast('cleave'); run(1); expect(said()).not.toContain('m3.ulf.why'); // not their skill (SPEC M3.6 5.)
    cast('frenzy'); run(0.1);
    expect(save.flags.seen).toContain('m3.ulf.why'); // on the cast, whether it hits the post or not
    expect(said().filter((k) => k === 'm3.ulf.why').length).toBeLessThanOrEqual(1);
    run(6); cast('frenzy'); run(1);
    expect(said()).not.toContain('m3.ulf.why'); // once
    // a base skill says nothing
    standBy('katherine'); run(5); cast('rise'); run(1);
    expect(said()).not.toContain('m3.katherine.why');
    cast('swap'); expect(swapOpen()).toBe(true); run(0.1); // 换剑 hits nothing: the panel opening is the cast (BACKLOG 92)
    expect(save.flags.seen).toContain('m3.katherine.why');
  });

  it('a line dropped on walking away before it showed is not seen: it comes up next time (playtest 49); why they came is kept (BACKLOG 89)', () => {
    game.train = null; save.flags.seen = []; startTrain(); // m36.wait up first
    standBy('ulf'); expect(said()).toEqual(['m36.wait', 'm3.ulf']); // 乌尔夫's line queued behind it
    away(); expect(said()).toEqual(['m36.wait']); expect(save.flags.seen).not.toContain('m3.ulf');
    standBy('ulf'); expect(said()).toContain('m3.ulf'); // comes up again
    cast('frenzy'); run(0.05); expect(said()).toContain('m3.ulf.why');
    // walking away right after the cast (BACKLOG 89: 饮血突进 carried the hero off): the line answering it still comes
    Object.assign(hero(), { state: 'idle', move: null, mkey: null }); away();
    expect(said()).toContain('m3.ulf.why'); expect(save.flags.seen).toContain('m3.ulf.why');
  });

  it('莫甘\'s circles go when walking away; 凯瑟琳\'s 换剑 puts 光剑 in hand, walking away puts 巨剑 back', () => {
    standBy('morgan'); cast('iceCircle'); run(0.6);
    expect(circles.length).toBe(1);
    away(); expect(circles.length).toBe(0);
    standBy('katherine'); cast('swap'); pickWeapon('light'); run(0.6); // 换剑 (BACKLOG 92)
    expect(heroWeapon()).toBe('light'); expect(game.train!.near).toBe('katherine');
    away(); expect(heroWeapon()).toBeNull(); standBy('katherine'); expect(heroWeapon()).toBe('great');
  });

  it('the branch tried is never written to the save', () => {
    standBy('ulf'); cast('cleave'); run(1);
    written = [];
    writeSave(); // the hook gets the save with the branch the hero came in with
    expect(JSON.parse(written[0]).branch).toBeNull();
    expect(save.branch).toBe('blood'); // still trying in memory
  });

  // BACKLOG 49b: with no master yet the door opens the 拜师 panel instead (pick.test.ts); with one it leads out
  it('walking into the door on the right with a master picked ends the 训练场 (back to 落星镇)', () => {
    let done = 0; hooks.trainDone = (then) => { done++; expect(then).toBe('town'); };
    game.train = null; save.branch = 'saint'; startTrain();
    standBy('katherine');
    const h = hero(); keys.ArrowRight = true;
    for (let i = 0; i < 60 * 30 && !done; i++) tick(STEP);
    keys.ArrowRight = false;
    expect(done).toBe(1); expect(game.train).toBeNull(); expect(save.branch).toBe('saint');
    expect(h.x).toBeGreaterThan(900);
    hooks.trainDone = () => {};
  });

  it('before 拜师 can happen (Lv 20 and 黄铜大厅 cleared) the door just leads back to 落星镇: no 拜师 panel, nothing picked', () => {
    for (const [cleared, lv] of [[3, 20], [5, 19]]) {
      let to: string | null = null; hooks.trainDone = (then) => { to = then; };
      let panel = 0; hooks.showPick = () => { panel++; };
      Object.assign(save, { cleared, lv }); game.train = null; startTrain();
      expect(game.train!.then).toBe('town');
      const h = hero(); h.x = 1040 - 70; keys.ArrowRight = true;
      for (let i = 0; i < 60 * 5 && !to; i++) tick(STEP);
      keys.ArrowRight = false;
      expect(to).toBe('town'); expect(panel).toBe(0); expect(game.mode).toBe('play'); expect(save.branch).toBeNull(); expect(game.train).toBeNull();
    }
    hooks.trainDone = () => {}; hooks.showPick = () => {};
  });

  it('every master line the 训练场 uses is in story.json', () => {
    for (const who of Object.keys(myMasters()!.at)) for (const k of [`m3.${who}`, `m3.${who}.why`]) expect(STORY.lines[k]?.[0], k).toBe(who);
    expect(STORY.lines['town.masters'][0]).toBe('mag');
  });
});
