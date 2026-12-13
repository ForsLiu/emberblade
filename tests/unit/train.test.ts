// BACKLOG 49: 训练场「三位师父」(上). After 灰烬林's first clear the result leads to the 训练场, not the menu; 乌尔夫, 莫甘 and
// 凯瑟琳 stand left of a post each; walking near one (110 px) tries that branch: Q and W cast (cooldown × 0.25, no MP, no
// HP), the core passives work; the first time near they speak, the first trial hit on a post makes them say why (once);
// trying 乌尔夫 drops the hero to 45% HP, walking away refills it, clears circles and puts 大剑 back. The door goes to
// 落星镇. The branch tried is never written to the save. 玛格's town.masters comes before every other guide line.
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
import { heroBlade } from '../../src/logic/saint';
import { guideKey } from '../../src/logic/town';
import { masterBranch, needsTraining, trainAfter, trainData, trainNext } from '../../src/logic/train';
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
  fixSeed(42); startTrain();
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
    Object.assign(save, { cleared: 3, branch: null }); game.dungeon = 2;
    expect(trainNext()).toBe(true);
    game.dungeon = 1; expect(trainNext()).toBe(false); // another dungeon's result: the menu
    game.dungeon = 2; save.branch = 'blood'; expect(trainNext()).toBe(false); // a master picked: the menu
    save.branch = null; save.cleared = 2; expect(needsTraining()).toBe(false);
    save.cleared = 5; save.finished = true; expect(needsTraining()).toBe(true); // an old save that finished the chapter
  });

  it('town.masters comes before every other guide line until a master is picked', () => {
    Object.assign(save, { cleared: 3, branch: null }); expect(guideKey(save)).toBe('town.masters');
    Object.assign(save, { cleared: 5, finished: true }); expect(guideKey(save)).toBe('town.masters');
    save.branch = 'rune'; expect(guideKey(save)).toBe('town.done');
    Object.assign(save, { cleared: 2, finished: false, branch: null }); expect(guideKey(save)).not.toBe('town.masters');
  });

  it('is a room with no monsters, no clock, no auto-fight; three masters left of three posts, banner 训练场', () => {
    expect(game.train).toBeTruthy(); expect(game.cleared).toBe(true); expect(game.banner?.text).toBe('训练场');
    const T = trainData();
    expect(Object.keys(T.masters)).toEqual(['ulf', 'morgan', 'katherine']);
    for (const [who, [x, y]] of Object.entries(T.masters)) {
      expect([master(who).x, master(who).y]).toEqual([x, y]);
      expect(post(who).x).toBe(x + T.post);
      expect(W.D.branches[masterBranch(who)!].master).toBe(who);
    }
    expect(['ulf', 'morgan', 'katherine'].map(masterBranch)).toEqual(['blood', 'rune', 'saint']);
    // the zones do not touch: walking from one master to the next leaves the first before reaching the second
    const xs = Object.values(T.masters).map(([x]) => x);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(2 * T.near);
    run(3);
    expect(W.ents.filter((e) => e.kind !== 'prop' && e.kind !== 'post')).toEqual([]);
    expect(game.stats.t).toBe(0);
    expect(hero().x).toBe(T.start);
  });

  it('masters have a body size in props.people and are in people.json', () => {
    for (const who of Object.keys(trainData().masters)) expect(W.D.props.people[who], who).toBeTruthy();
  });
});

describe('trying a master', () => {
  it('near nobody: no master skill; near a master: their branch and skill; walking away takes them away again', () => {
    expect(save.branch).toBeNull(); expect(knows('bloodRush')).toBe(false); expect(cast('bloodRush')).toBeNull();
    expect(knows('cleave')).toBe(true); // BACKLOG 85: the level taught it, whatever the branch
    standBy('ulf');
    expect(game.train!.near).toBe('ulf'); expect(save.branch).toBe('blood');
    expect(knows('cleave')).toBe(true); expect(knows('bloodRush')).toBe(true);
    for (const k of ['requiem', 'rift'] as SkillKey[]) expect(knows(k), k).toBe(false); // the other masters'
    for (const k of ['iceCircle', 'draw'] as SkillKey[]) expect(cast(k), k).toBeNull(); // the levels' for other branches: off the lent bar
    away();
    expect(game.train!.near).toBeNull(); expect(save.branch).toBeNull(); expect(knows('bloodRush')).toBe(false);
    standBy('katherine', -100); expect(save.branch).toBe('saint'); // within 110 px on the left side too
    standBy('katherine', -115); expect(save.branch).toBeNull();
  });

  it('trying a master lends skills, not looks: the outfit and the HUD name stay the hero\'s own (剑士) (review 49)', () => {
    standBy('morgan');
    expect(save.branch).toBe('rune');
    expect(lookBranch()).toBeNull();
    expect(branchName()).toBe('剑士');
  });

  it('trial skills cost no MP and no HP, and their cooldown is × 0.25', () => {
    standBy('ulf');
    const h = hero(), hp = h.hp; h.mp = 0;
    expect(cast('cleave')).toBe('cleave');
    expect(h.mp).toBeLessThan(1); expect(h.hp).toBe(hp); // MP only regenerates
    expect(h.cds.cleave).toBeCloseTo(skillSpec('cleave')!.cd * 0.25, 6);
    run(1); standBy('morgan'); h.mp = 0;
    expect(cast('requiem')).toBe('requiem'); expect(h.cds.requiem).toBeCloseTo(skillSpec('requiem')!.cd * 0.25, 6);
    // base skills cost as usual
    h.mp = h.maxMp; h.state = 'idle'; h.move = null; h.mkey = null; run(1);
    const mp = h.mp; expect(cast('rise')).toBe('rise'); expect(h.mp).toBe(mp - skillSpec('rise')!.mp); expect(h.cds.rise).toBe(skillSpec('rise')!.cd);
  });

  it('trying 乌尔夫 drops the hero to 45% HP (血怒 shows); walking away fills it up again', () => {
    const h = hero();
    standBy('ulf');
    expect(h.hp).toBe(Math.round(h.maxHp * 0.45)); expect(rageTier()).toBe(1);
    away();
    expect(h.hp).toBe(h.maxHp); expect(rageTier()).toBe(0);
    standBy('morgan'); expect(h.hp).toBe(h.maxHp);
  });

  it('the first time near a master they speak once; the first trial hit on their post, why they came (once)', () => {
    standBy('ulf');
    expect(said()).toEqual(['m3.ulf']);
    expect(game.talk[0].ent).toBe(master('ulf'));
    run(4); away(); standBy('ulf');
    expect(said()).not.toContain('m3.ulf'); // only the first time
    cast('cleave'); run(1);
    expect(save.flags.seen).toContain('m3.ulf.why');
    expect(said().filter((k) => k === 'm3.ulf.why').length).toBeLessThanOrEqual(1);
    run(6); cast('cleave'); run(1);
    expect(said()).not.toContain('m3.ulf.why'); // once
    // a base skill on the post says nothing
    standBy('katherine'); run(5); cast('rise'); run(1);
    expect(said()).not.toContain('m3.katherine.why');
    cast('rift'); run(1.5);
    expect(save.flags.seen).toContain('m3.katherine.why');
  });

  it('a line dropped on walking away before it showed is not seen: it comes up next time (playtest 49)', () => {
    standBy('ulf'); cast('cleave'); run(0.5); // m3.ulf still up, m3.ulf.why queued behind it
    expect(said()).toEqual(['m3.ulf', 'm3.ulf.why']);
    Object.assign(hero(), { state: 'idle', move: null, mkey: null }); away(); // a move in progress keeps the trial going
    expect(save.flags.seen).not.toContain('m3.ulf.why');
    standBy('ulf'); cast('cleave'); run(0.5);
    expect(said()).toContain('m3.ulf.why');
  });

  it('莫甘\'s circles go when walking away; 凯瑟琳\'s 瞬刃 leaves 弯刀 in hand, walking away puts 大剑 back', () => {
    standBy('morgan'); cast('iceCircle'); run(0.6);
    expect(circles.length).toBe(1);
    away(); expect(circles.length).toBe(0);
    standBy('katherine', -100); cast('draw'); run(0.6); // 瞬刃 dashes 120 px: from the master's left it stays near her
    expect(heroBlade()).toBe('弯刀'); expect(game.train!.near).toBe('katherine');
    away(); expect(heroBlade()).toBe('大剑');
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
    let done = 0; hooks.trainDone = () => { done++; };
    game.train = null; save.branch = 'saint'; startTrain();
    standBy('katherine');
    const h = hero(); keys.ArrowRight = true;
    for (let i = 0; i < 60 * 30 && !done; i++) tick(STEP);
    keys.ArrowRight = false;
    expect(done).toBe(1); expect(game.train).toBeNull(); expect(save.branch).toBe('saint');
    expect(h.x).toBeGreaterThan(900);
    hooks.trainDone = () => {};
  });

  it('every master line the 训练场 uses is in story.json', () => {
    for (const who of Object.keys(trainData().masters)) for (const k of [`m3.${who}`, `m3.${who}.why`]) expect(STORY.lines[k]?.[0], k).toBe(who);
    expect(STORY.lines['town.masters'][0]).toBe('mag');
  });
});
