// BACKLOG 24: skills unlock by first clears, the star core scene locks the hero ~1.6 s, the skill card and training
// post appear, the first cast of the new skill is slowed, bots only use learned skills.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, inert } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { nextWave, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { hitTarget } from '../../src/logic/combat';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { corePos, knownSkills } from '../../src/logic/absorb';
import type { Mon } from '../../src/logic/types';

function fresh(cleared = 0, dungeon = 0): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  Object.assign(bot, { guard: true, skillRate: 0.05 });
  fixSeed(42); resetRun();
}
const run = (sec: number, each?: () => void): void => { for (let i = 0; i < Math.round(sec * 60); i++) { tick(STEP); each?.(); } };
/** Presses skill `k` with full MP and no cooldown; returns the move the hero is in one step later. */
function cast(k: SkillKey): string | null {
  const h = W.hero!; h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null;
  press(k); tick(STEP); return h.mkey;
}
const hold = (dir: number): void => { keys.ArrowRight = dir > 0; keys.ArrowLeft = dir < 0; };
/** One hit that finishes monster `m` once it can be hit. */
function finish(m: Mon): void {
  for (let i = 0; i < 600 && m.state === 'spawn'; i++) tick(STEP);
  m.hp = 1; expect(hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x)).toBe(true); expect(m.dead).toBe(true);
}
/** Goes to the boss room and knocks the boss out (and the monsters with it, `all`), one hit each. */
function beatBoss(all = true): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  W.hero!.x = b.x - 40; W.hero!.y = b.y;
  finish(b);
  if (all) for (const m of W.ents) if (!m.dead && !inert(m.kind)) finish(m); // not the story props (灰烬林's lock pillar)
  return b;
}
/** What the levels teach by Lv20 whatever the branch (BACKLOG 85): 裂骨斩 at 3, 冰魂阵 at 6, 拔刀术 at 9. */
const LV20 = ['cleave', 'iceCircle', 'draw'];
const dummy = (): Mon | undefined => W.ents.find((e) => e.kind === 'dummy');

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); setBot(false); });

describe('learned skills', () => {
  it('a new save: S and D do nothing (no 冷却中 note), A and F work', () => {
    expect(knownSkills()).toEqual(['rise', 'arc', ...LV20]);
    for (const k of ['meteor', 'spin'] as const) {
      const nums = W.nums.length, mp = W.hero!.mp;
      expect(cast(k)).toBeNull();
      expect(W.nums.length).toBe(nums);
      expect(W.hero!.mp).toBe(mp);
      // still nothing while it would be cooling down
      W.hero!.cds[k] = 5; press(k); tick(STEP); expect(W.hero!.mkey).toBeNull(); expect(W.nums.length).toBe(nums);
    }
    expect(cast('rise')).toBe('rise');
    expect(cast('arc')).toBe('arc');
  });

  it('after the first clear of 黑泥洼 S works; after 旧矿坑 D works too', () => {
    fresh(1);
    expect(knownSkills()).toEqual(['rise', 'meteor', 'arc', ...LV20]);
    expect(cast('meteor')).toBe('meteor');
    expect(cast('spin')).toBeNull();
    fresh(2);
    expect(knownSkills()).toEqual(['rise', 'meteor', 'spin', 'arc', ...LV20]);
    expect(cast('spin')).toBe('spin');
  });

  it('a skill cannot be cancelled into before it is learned either', () => {
    const h = W.hero!;
    expect(cast('rise')).toBe('rise');
    run(0.35); h.mp = h.maxMp; press('meteor'); tick(STEP);
    expect(h.mkey).not.toBe('meteor');
  });
});

describe('absorbing the star core (first clear)', () => {
  it('locks the hero about 1.6 s once the boss-down slow-mo ends, then the card, the post and the skill', () => {
    const h = W.hero!; beatBoss();
    expect(game.absorb?.on).toBe(false);
    hold(1); run(0.1); hold(0); h.x = Math.min(h.x, 300);
    // the boss-down slow-mo first; the hero can still walk
    const x0 = h.x; hold(1); run(0.5); expect(h.x).toBeGreaterThan(x0);
    let locked = 0, seenCore = false;
    for (let i = 0; i < 600 && !game.card; i++) {
      tick(STEP);
      if (game.absorb?.on) { hold(1); locked++; const x = h.x; expect(corePos()).not.toBeNull(); seenCore = true; tick(STEP); i++; if (game.absorb?.on) { locked++; expect(h.x).toBe(x); } }
    }
    hold(0);
    expect(seenCore).toBe(true);
    expect(game.card?.key).toBe('meteor');
    expect(locked / 60).toBeGreaterThan(1.5);
    const s = runStats();
    expect(s.maxLock).toBeGreaterThan(1.55);
    expect(s.maxLock).toBeLessThanOrEqual(1.7);
    expect(s.maxLock).toBeLessThanOrEqual(3);
    expect(knownSkills()).toContain('meteor');
    expect(dummy()).toBeDefined();
    // the card fades after about 3 s and the hero moves meanwhile
    const x1 = h.x; hold(-1); run(1); hold(0); expect(h.x).toBeLessThan(x1); expect(game.card).not.toBeNull();
    run(2.1); expect(game.card).toBeNull();
  });

  it('the core flies out of the weak spot, circles the hero and ends in the chest', () => {
    const h = W.hero!, b = beatBoss();
    for (let i = 0; i < 600 && !game.absorb?.on; i++) tick(STEP);
    const A = W.D.absorb, first = corePos()!, weakX = b.x + b.face * W.D.bosses.hawk.weak[0];
    expect(Math.abs(first.x - weakX)).toBeLessThan(6);
    let minD = Infinity, maxD = 0, angles = new Set<number>();
    for (let t = 0; game.absorb?.on; t += STEP) {
      const p = corePos()!, d = Math.hypot(p.x - h.x, (p.y - h.y) / 0.4);
      if (t > A.fly + 0.02 && t < A.fly + A.orbit - 0.02) { minD = Math.min(minD, d); maxD = Math.max(maxD, d); angles.add(Math.round(Math.atan2((p.y - h.y) / 0.4, p.x - h.x) * 2)); }
      if (game.absorb.t > A.lock - STEP * 1.5) expect(Math.abs(p.x - h.x)).toBeLessThan(5);
      tick(STEP);
    }
    expect(minD).toBeGreaterThan(A.orbitR - 1); expect(maxD).toBeLessThan(A.orbitR + 1);
    expect(angles.size).toBeGreaterThanOrEqual(12); // went all the way round
  });

  it('the training post takes 100 hits and stays; it never attacks and does not keep the room from clearing', () => {
    const h = W.hero!; beatBoss();
    for (let i = 0; i < 600 && !dummy(); i++) tick(STEP);
    const d = dummy()!, hp = h.hp, gold = save.gold, nums = W.nums.length;
    for (let i = 0; i < 100; i++) { expect(hitTarget(h, d, { mult: 3, heavy: true, lift: 300 }, h.x)).toBe(true); tick(STEP); }
    expect(W.nums.length).toBeGreaterThan(nums);
    h.x = d.x - 20; h.y = d.y; run(8);
    expect(dummy()).toBe(d);
    expect(d.dead).toBeFalsy();
    expect(d.hp).toBe(d.maxHp);
    expect([d.x, d.state, d.z]).toEqual([d.x, 'idle', 0]);
    expect(h.hp).toBe(hp);
    expect(save.gold).toBe(gold);
    expect(game.doorOpen).toBe(true);
    expect(runStats().dmgDealt).toBeLessThan(W.D.bosses.hawk.hp + 1); // hits on the post are not counted
  });

  it('the first cast of the new skill plays at 0.4 speed for the whole move, the second does not', () => {
    beatBoss();
    for (let i = 0; i < 600 && !game.card; i++) tick(STEP);
    const ticksOf = (): number => { expect(cast('meteor')).toBe('meteor'); let n = 1; while (W.hero!.mkey === 'meteor' && n < 1000) { tick(STEP); n++; } return n; };
    const first = ticksOf(), second = ticksOf(), dur = W.D.skills.meteor.dur;
    expect(second / 60).toBeCloseTo(dur, 0);
    expect(first / second).toBeGreaterThan(2.2);
    expect(first / second).toBeLessThan(2.8);
  });

  it('a repeat clear has no scene: no lock, no card, no post', () => {
    fresh(1); beatBoss(); run(5);
    expect(game.absorb).toBeNull(); expect(game.card).toBeNull(); expect(dummy()).toBeUndefined();
    expect(runStats().maxLock).toBe(0);
  });

  it('with monsters still up after the boss falls, the scene waits until they are down', () => {
    beatBoss(false); run(3);
    const left = W.ents.filter((e) => !e.dead);
    expect(left.length).toBeGreaterThan(0);
    expect(game.absorb?.on).toBe(false); expect(runStats().maxLock).toBe(0);
    for (const m of left) finish(m);
    run(5); // since BACKLOG 28 the core also waits for 老霍克's lines and the hero's reply
    expect(game.card?.key).toBe('meteor');
  });

  it('旧矿坑 teaches 旋刃; 灰烬林 teaches 夺血 (BACKLOG 88)', () => {
    fresh(1, 1); beatBoss(); run(12); // 巴克 yields, runs out of the room, then the core flies (BACKLOG 29)
    expect(game.card?.key).toBe('spin'); expect(knownSkills()).toEqual(['rise', 'meteor', 'spin', 'arc', ...LV20]);
    fresh(2, 2); beatBoss(); for (let i = 0; i < 16 * 60 && game.card?.key !== 'drain'; i++) tick(STEP);
    expect(game.card?.key).toBe('drain'); expect(knownSkills()).toContain('drain');
  });
});

describe('bots only press learned skills', () => {
  for (const style of ['fast', 'walk'] as const) it(`${style} bot never casts 坠星斩 or 旋刃 on a new save`, () => {
    Object.assign(bot, { skillRate: 0.5 }); nextWave(); setBot(true, style);
    run(40);
    const m = runStats().moves;
    expect((m.rise?.uses ?? 0) + (m.arc?.uses ?? 0)).toBeGreaterThan(0);
    expect(m.meteor?.uses ?? 0).toBe(0); expect(m.spin?.uses ?? 0).toBe(0);
  });
});
