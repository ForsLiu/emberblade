// BACKLOG 49b: 转职「三位师父」(下); BACKLOG 89 (SPEC M3.6 5.): 拜师 needs Lv 20 and 黄铜大厅 cleared. Then walking into the
// 训练场 door with no master yet opens the 拜师 panel (mode 'pick'); 再试试 steps back; picking (after the confirm,
// ui/pick.ts) saves the branch, tidies the skill bar, changes the outfit with 0.8 s locked, the master and the hero speak,
// the skill card lists the master's skill; trying stops and the door leads on: to the gate scene after 黄铜大厅's first
// clear, else to 落星镇. 发条矿场 only looks at the level. An old save (all five cleared, no branch) picks the same way.
import { chargeNow } from '../../src/logic/draw';
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, skipToRoom, skipToWave, startTrain, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { heroLocked, knows } from '../../src/logic/absorb';
import { lookBranch } from '../../src/logic/branch';
import { rooms, unlocked } from '../../src/logic/rooms';
import { need } from '../../src/logic/level';
import { canPick, pickBack, pickMaster, pickSkills, resultNext, trainData } from '../../src/logic/train';
import { guideKey } from '../../src/logic/town';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

let written: string[] = [], picks = 0, done = 0, to: string[] = [];
function fresh(cleared = 5, extra: Record<string, unknown> = {}, then: 'town' | 'gate' = 'town'): void {
  W.D = clone(DEFAULT_DATA); game.train = null; // the last test's yard must not put its branch back over the new save
  Object.assign(save, newSave(), { cleared, started: true, lv: 20 }, extra);
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 2, dojo: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  written = []; picks = 0; done = 0; to = [];
  hooks.writeSave = () => { written.push(JSON.stringify(save)); };
  hooks.showPick = () => { picks++; }; hooks.trainDone = (t) => { done++; to.push(t); };
  fixSeed(42); startTrain(then);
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

describe('发条矿场 only looks at the level (SPEC M3.6 5.)', () => {
  it('cleared 灰烬林 with no branch: 发条矿场 opens at Lv 13, not before', () => {
    expect(W.D.dungeons[3].name).toBe('发条矿场'); expect(W.D.dungeons[3].lv).toBe(13);
    Object.assign(save, { cleared: 3, branch: null, lv: 13 });
    expect(unlocked(3)).toBe(true); expect([0, 1, 2].every(unlocked)).toBe(true);
    save.lv = 12; expect(unlocked(3)).toBe(false);
    save.lv = 13; save.cleared = 2; expect(unlocked(3)).toBe(false); // not reached yet: the plain lock
    expect((TXT as Record<string, unknown>).trainFirst).toBeUndefined(); // 先去训练场。 is gone
  });
});

describe('when 拜师 can happen (SPEC M3.6 5.)', () => {
  it('Lv 20 and 黄铜大厅 (train.pick.after) cleared, no branch yet', () => {
    expect(W.D.dungeons.findIndex((d) => d.boss === trainData().pick.after)).toBe(4); expect(trainData().pick.lv).toBe(20);
    Object.assign(save, { cleared: 5, lv: 20, branch: null }); expect(canPick()).toBe(true);
    save.lv = 19; expect(canPick()).toBe(false);
    Object.assign(save, { cleared: 4, lv: 25 }); expect(canPick()).toBe(false);
    Object.assign(save, { cleared: 5, branch: 'blood' }); expect(canPick()).toBe(false);
  });
  it('黄铜大厅 at Lv 20: 训练场 → 拜师 → the door leads to the gate scene', () => {
    fresh(5, {}, 'gate'); walkIntoDoor(); expect(picks).toBe(1);
    pickMaster('rune'); run(6); walkIntoDoor();
    expect(to).toEqual(['gate']); expect(save.branch).toBe('rune');
  });
  it('from 落星镇 later: 拜师 → the door leads back to 落星镇', () => {
    fresh(5, { finished: true }); walkIntoDoor(); pickMaster('blood'); run(6); walkIntoDoor();
    expect(to).toEqual(['town']);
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

  it('the panel lists what each master teaches now (BACKLOG 85: not 裂骨斩, 冰魂阵, 拔刀术, which the levels teach)', () => {
    expect(pickSkills('blood')).toEqual(['暴走']);
    expect(pickSkills('rune')).toEqual(['降灵']); // BACKLOG 91
    expect(pickSkills('saint')).toEqual(['换剑']); // BACKLOG 92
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
    expect(game.card?.keys).toEqual(['frenzy']);
    expect(save.fresh).toEqual(['frenzy']); // a new skill: first cast slowed, a post after each clear until cast (BACKLOG 85)
    expect(runStats().learned.map((l) => [l.k, l.how])).toEqual([['frenzy', 'master']]);
    const x = hero().x; keys.ArrowLeft = true; run(0.7); keys.ArrowLeft = false;
    expect(hero().x).toBe(x); // cannot move during the change of outfit
    run(0.2); expect(heroLocked()).toBe(false);
    expect(runStats().maxLock).toBeGreaterThan(0.7); expect(runStats().maxLock).toBeLessThanOrEqual(1);
    expect(knows('cleave')).toBe(true); expect(knows('frenzy')).toBe(true);
    expect(cast('cleave')).toBe('cleave');
  });

  it('after picking nobody else can be tried, and the door leads to 落星镇 with the branch kept', () => {
    walkIntoDoor(); pickMaster('saint'); run(1);
    const m = master('ulf'); hero().x = m.x + 10; tick(STEP);
    expect(game.train!.near).toBeNull(); expect(save.branch).toBe('saint');
    walkIntoDoor();
    expect(done).toBe(1); expect(picks).toBe(1);
    expect(save.flags.seen).toContain('m3.reply'); expect(game.train).toBeNull(); expect(save.branch).toBe('saint');
    expect(guideKey(save)).toBe('town.gate'); // 玛格: the next step (the gate, BACKLOG 231), no more 拜师 lines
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

  it('picking while trying another master gives the picked branch, not the tried one; the masters\' lines still up go (Q62)', () => {
    const m = master('ulf'); hero().x = m.x + 10; tick(STEP); expect(save.branch).toBe('blood');
    expect(said()).toContain('m3.ulf');
    game.mode = 'pick'; // the panel opened (e.g. by a test) while still near 乌尔夫
    pickMaster('rune');
    expect(save.branch).toBe('rune'); expect(game.train!.near).toBeNull(); expect(hero().hp).toBe(hero().maxHp);
    expect(said()).toEqual(['m3.pick.morgan', 'm3.reply']); // 乌尔夫's line and 乌尔夫's arrival line went
  });

  it('an old save (all five cleared, no branch) learns the master\'s skill; the other branches\' are off the bar and do not cast', () => {
    fresh(5, { finished: true }); save.bar = []; // never laid out: the 整理 decides
    walkIntoDoor(); pickMaster('blood'); run(1);
    expect(game.card?.keys).toEqual(['frenzy']);
    for (const k of ['requiem', 'rift']) { expect(knows(k)).toBe(false); expect(cast(k)).toBeNull(); }
    for (const k of ['iceCircle', 'draw']) { expect(knows(k)).toBe(true); expect(cast(k)).toBeNull(); } // the levels taught them; not on the bar
    expect(cast('frenzy')).toBe('frenzy');
    // the skill bar is laid out again (整理, BACKLOG 83): the four common skills, then the branch's three (夺血 since BACKLOG 88)
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'frenzy', ...Array(7).fill(null)]);
  });
});

describe('黄铜大厅\'s first clear: where the result leads (SPEC M3.6 5., BACKLOG 100)', () => {
  /**
   * Plays dungeon `d` (default 黄铜大厅; cleared up to it, no branch) at Lv `lv` with `exp` to its result: the last room
   * emptied, walked into its door.
   */
  function clearBrass(lv: number, exp: number, extra: Record<string, unknown> = {}, d = 4): void {
    W.D = clone(DEFAULT_DATA); game.train = null;
    Object.assign(save, newSave(), { cleared: d, started: true, lv, exp, branch: null }, extra);
    Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: d, dojo: null });
    hooks.writeSave = () => {}; hooks.showResult = () => {};
    fixSeed(100); resetRun(); skipToRoom(rooms().length - 1);
    W.ents = []; game.boss = null; skipToWave(99);
    const h = hero(); for (let i = 0; i < 60 * 20 && game.mode === 'play'; i++) { h.x = ROOM.w - 40; tick(STEP); }
    expect(game.mode).toBe('result');
  }
  const F = (): number => DEFAULT_DATA.dungeons[4].firstExp;

  it('the first clear\'s EXP reaching Lv 20: 训练场 then 镇门 (trainGate); staying at Lv 19: straight to 镇门', () => {
    expect(DEFAULT_DATA.dungeons[4].boss).toBe(trainData().pick.after);
    expect([need(18) <= F(), need(18) + need(19) > F()]).toEqual([true, true]); // Lv 18 with no EXP comes to 19 and stays there (BACKLOG 232: the first clear is worth a little more than Lv 19 needs)
    clearBrass(19, Math.max(0, need(19) - F()));
    expect([save.lv, game.first, save.cleared]).toEqual([20, true, 5]);
    expect(canPick()).toBe(true); expect(resultNext()).toBe('trainGate');
    clearBrass(18, 0);
    expect([save.lv, game.first, save.cleared]).toEqual([19, true, 5]);
    expect(canPick()).toBe(false); expect(resultNext()).toBe('gate');
  });

  it('Lv 19 later: the chapter done, a replay at Lv 20 leads to 落星镇, whose 训练场 then picks; a branch already: 落星镇', () => {
    clearBrass(20, 0, { cleared: 5, finished: true }); // a replay after the gate scene and the credits
    expect(game.first).toBe(false); expect(resultNext()).toBe('town');
    expect(canPick()).toBe(true); // 落星镇's 训练场 (pickWaits): 拜师 from there
    fresh(5, { finished: true }); walkIntoDoor(); expect(picks).toBe(1); pickMaster('saint'); run(6); walkIntoDoor();
    expect(to).toEqual(['town']); expect(save.branch).toBe('saint');
    // an M3.5 save that picked its master long ago (a branch, all five cleared) never comes back here
    clearBrass(20, 0, { cleared: 4, branch: 'blood' });
    expect(game.first).toBe(true); expect(canPick()).toBe(false); expect(resultNext()).toBe('gate');
  });

  it('灰烬林\'s first clear with no branch: the 训练场 (whatever the level); a replay: 落星镇', () => {
    clearBrass(9, 0, {}, 2); expect(game.first).toBe(true); expect(resultNext()).toBe('train');
    clearBrass(25, 0, { cleared: 3 }, 2); expect(game.first).toBe(false); expect(resultNext()).toBe('town');
    clearBrass(9, 0, { branch: 'rune' }, 2); expect(resultNext()).toBe('town'); // a master picked (an M3.5 save): no 训练场
    clearBrass(13, 0, {}, 3); expect(resultNext()).toBe('town'); // 发条矿场: 落星镇
  });
});
