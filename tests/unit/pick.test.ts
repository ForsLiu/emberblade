// BACKLOG 49b: 转职「三位师父」(下). Walking into the 训练场 door with no master yet opens the 拜师 panel (mode 'pick');
// 再试试 steps back; picking (after the confirm, ui/pick.ts) saves the branch, changes the outfit with 0.8 s locked, the
// master and the hero speak, the skill card lists the branch's two skills; trying stops and the door leads to 落星镇. 发条矿场 is locked
// until a master is picked. An old save (all five cleared, no branch) learns the master's skill (BACKLOG 85: the levels teach the basic ones).
import { chargeNow } from '../../src/logic/draw';
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startTrain, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { heroLocked, knows } from '../../src/logic/absorb';
import { lookBranch } from '../../src/logic/branch';
import { masterGate, needsMaster, unlocked } from '../../src/logic/rooms';
import { pickBack, pickMaster, pickSkills, trainData } from '../../src/logic/train';
import { guideKey } from '../../src/logic/town';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

let written: string[] = [], picks = 0, done = 0;
function fresh(cleared = 3, extra: Record<string, unknown> = {}): void {
  W.D = clone(DEFAULT_DATA); game.train = null; // the last test's yard must not put its branch back over the new save
  Object.assign(save, newSave(), { cleared, started: true, lv: 20 }, extra);
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 2, dojo: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  written = []; picks = 0; done = 0;
  hooks.writeSave = () => { written.push(JSON.stringify(save)); };
  hooks.showPick = () => { picks++; }; hooks.trainDone = () => { done++; };
  fixSeed(42); startTrain();
}
const run = (sec: number): void => { for (let t = 0; t < sec; t += STEP) tick(STEP); };
const hero = () => W.hero!;
const master = (who: string): Mon => W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === who)!;
/** Walks right with the real arrow key until the panel opens or the yard ends (at most 30 s). */
function walkIntoDoor(): void {
  keys.ArrowRight = true;
  for (let i = 0; i < 60 * 30 && game.mode === 'play' && game.train; i++) tick(STEP);
  keys.ArrowRight = false;
}
function cast(k: SkillKey): string | null { const h = hero(); h.cds[k] = 0; h.mp = h.maxMp; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press(k); tick(STEP); return h.mkey ?? chargeNow()?.k ?? null; } // 拔刀术 charges first (BACKLOG 87)
const said = (): string[] => game.talk.map((b) => b.key);

beforeEach(() => fresh());

describe('发条矿场 waits for a master', () => {
  it('cleared 灰烬林 with no branch: 发条矿场 cannot be entered; with a branch it can', () => {
    expect(W.D.dungeons[masterGate()].name).toBe('发条矿场');
    Object.assign(save, { cleared: 3, branch: null });
    expect(unlocked(3)).toBe(false); expect(needsMaster(3)).toBe(true);
    expect([0, 1, 2].every(unlocked)).toBe(true);
    save.branch = 'rune'; expect(unlocked(3)).toBe(true); expect(needsMaster(3)).toBe(false);
    save.cleared = 2; expect(unlocked(3)).toBe(false); // not reached yet: the plain lock
  });
  it('the note on it is 先去训练场。 (docs/STORY.md M3 落星镇指路)', () => {
    expect(TXT.trainFirst).toBe('先去训练场。');
  });
});

describe('the 拜师 panel', () => {
  it('walking into the door with no master opens the panel: the run waits, keys are let go, nothing is saved', () => {
    walkIntoDoor();
    expect(game.mode).toBe('pick'); expect(picks).toBe(1); expect(done).toBe(0);
    expect(keys.ArrowRight).toBe(false);
    const x = hero().x; run(1); expect(hero().x).toBe(x); // the run waits
    expect(save.branch).toBeNull();
  });

  it('再试试 closes it: the hero stands left of the door facing the yard, no branch, and can go on trying', () => {
    walkIntoDoor(); pickBack();
    expect(game.mode).toBe('play'); expect(save.branch).toBeNull();
    expect(hero().x).toBe(ROOM.w - 60 - trainData().back); expect(hero().face).toBe(-1);
    run(0.5); expect(game.mode).toBe('play'); expect(picks).toBe(1); // standing there does not reopen it
    const m = master('morgan'); hero().x = m.x + 10; tick(STEP);
    expect(game.train!.near).toBe('morgan'); // trying again
    expect(written.every((s) => JSON.parse(s).branch === null)).toBe(true);
  });

  it('the panel lists what each master teaches now (BACKLOG 85: not 裂骨斩, 冰魂阵, 瞬刃, which the levels teach)', () => {
    expect(pickSkills('blood')).toEqual(['饮血突进']);
    expect(pickSkills('rune')).toEqual(['镇魂斩']);
    expect(pickSkills('saint')).toEqual(['裂空波']);
    expect(save.branch).toBeNull();
  });

  it('nothing to pick outside the panel', () => {
    expect(pickMaster('blood')).toBe(false); expect(save.branch).toBeNull();
  });
});

describe('picking a master', () => {
  it('saves the branch, locks the hero for 0.8 s (maxLock ≤ 1), the master and the hero speak, the card lists the master\'s skill', () => {
    walkIntoDoor();
    expect(pickMaster('blood')).toBe(true);
    expect(save.branch).toBe('blood'); expect(JSON.parse(written[written.length - 1]).branch).toBe('blood');
    expect(lookBranch()).toBe('blood'); // the outfit changes now
    expect(game.mode).toBe('play'); expect(heroLocked()).toBe(true);
    expect(said()).toEqual(['m3.pick.ulf', 'm3.reply']);
    expect(game.card?.keys).toEqual(['bloodRush']);
    expect(save.fresh).toEqual(['bloodRush']); // a new skill: first cast slowed, a post after each clear until cast (BACKLOG 85)
    expect(runStats().learned.map((l) => [l.k, l.how])).toEqual([['bloodRush', 'master']]);
    const x = hero().x; keys.ArrowLeft = true; run(0.7); keys.ArrowLeft = false;
    expect(hero().x).toBe(x); // cannot move during the change of outfit
    run(0.2); expect(heroLocked()).toBe(false);
    expect(runStats().maxLock).toBeGreaterThan(0.7); expect(runStats().maxLock).toBeLessThanOrEqual(1);
    expect(knows('cleave')).toBe(true); expect(knows('bloodRush')).toBe(true);
    expect(cast('cleave')).toBe('cleave');
  });

  it('after picking nobody else can be tried, and the door leads to 落星镇 with the branch kept', () => {
    walkIntoDoor(); pickMaster('saint'); run(1);
    const m = master('ulf'); hero().x = m.x + 10; tick(STEP);
    expect(game.train!.near).toBeNull(); expect(save.branch).toBe('saint');
    walkIntoDoor();
    expect(done).toBe(1); expect(picks).toBe(1);
    expect(save.flags.seen).toContain('m3.reply'); expect(game.train).toBeNull(); expect(save.branch).toBe('saint');
    expect(guideKey(save)).toBe('town.d3'); // 玛格: the mine
  });

  it('walking straight into the door after picking waits there until 乌尔夫 and the hero have both spoken', () => {
    walkIntoDoor(); pickMaster('blood');
    let saw = false;
    keys.ArrowRight = true;
    for (let i = 0; i < 60 * 30 && game.train; i++) { tick(STEP); if (game.talk[0]?.key === 'm3.reply') saw = true; }
    keys.ArrowRight = false;
    expect(saw).toBe(true); expect(done).toBe(1);
  });

  it('every pick line is in story.json and said by its master; m3.reply by the hero', () => {
    for (const b of ['blood', 'rune', 'saint'] as const) {
      fresh(); walkIntoDoor(); pickMaster(b);
      const who = W.D.branches[b].master;
      expect(game.talk[0].key).toBe(`m3.pick.${who}`); expect(game.talk[0].who).toBe(who);
      expect(game.talk[1].who).toBe('hero');
    }
  });

  it('picking while trying another master gives the picked branch, not the tried one', () => {
    const m = master('ulf'); hero().x = m.x + 10; tick(STEP); expect(save.branch).toBe('blood');
    game.mode = 'pick'; // the panel opened (e.g. by a test) while still near 乌尔夫
    pickMaster('rune');
    expect(save.branch).toBe('rune'); expect(game.train!.near).toBeNull(); expect(hero().hp).toBe(hero().maxHp);
  });

  it('an old save (all five cleared, no branch) learns the master\'s skill; the other branches\' are off the bar and do not cast', () => {
    fresh(5, { finished: true });
    walkIntoDoor(); pickMaster('blood'); run(1);
    expect(game.card?.keys).toEqual(['bloodRush']);
    for (const k of ['requiem', 'rift']) { expect(knows(k)).toBe(false); expect(cast(k)).toBeNull(); }
    for (const k of ['iceCircle', 'draw']) { expect(knows(k)).toBe(true); expect(cast(k)).toBeNull(); } // the levels taught them; not on the bar
    expect(cast('bloodRush')).toBe('bloodRush');
    // the skill bar is laid out again (整理, BACKLOG 83): the four common skills, then the branch's three (夺血 since BACKLOG 88)
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'bloodRush', ...Array(7).fill(null)]);
  });
});
