// BACKLOG 87 (SPEC M3.6 4.): 拔刀术 — held it charges (施放速度 fills it sooner), let go it dashes and the enemies passed
// through split open; the multiplier and the dash grow linearly with the charge; full plus 0.6 s lets go by itself; no 霸体
// or 无敌 while charging and a hit breaks it (the sheath is emptied); invincible 0.02–0.16 s after the release. 剑气斩 — a
// narrow wave that flies farther than 弧光斩 and is gone at the first enemy; pressed while charging it goes into the sheath
// (paid, cooling down) and flies out after the cut, one every 0.06 s. 瞬刃 is gone from data/.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { heroStats } from '../../src/logic/heroStats';
import { mainK } from '../../src/logic/damage';
import { chargeNow, fullTime, holdMax } from '../../src/logic/draw';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { branchPick } from '../../src/logic/branchBot';
import { setAttrs } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import type { Mon, WaveProj } from '../../src/logic/types';

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch: null, cleared: 5, lv: 20 });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(87); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222; W.hero!.inv = 0;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const SK = () => W.D.skills;
const C = () => SK().draw.charge!;
/** Attack × main-stat bonus now: a plain hit's damage per multiplier (no defense, no crit, no branch). */
const am = (): number => heroStats().patk * mainK(heroStats().str);
function mon(x: number, y = 222): Mon {
  const m = makeMon('slime', x, y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m); return m;
}
const ready = (): void => { const h = hero(); h.mp = h.maxMp; for (const k in h.cds) (h.cds as Record<string, number>)[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; };
/** Holds 拔刀术 down for `frames` frames of charging, then lets go (0: a tap). Returns once the release has started. */
function hold(frames: number, during?: (i: number) => void): void {
  ready(); inp.held.draw = true; press('draw'); tick(STEP);
  expect(hero().state).toBe('charge');
  for (let i = 0; i < frames; i++) { during?.(i); tick(STEP); }
  inp.held.draw = false;
  for (let i = 0; i < 3 && hero().mkey !== 'draw'; i++) tick(STEP);
}
/** The dash length and the cut's multiplier on an enemy passed through, for a charge of `frames` frames. */
function shot(frames: number): { dist: number; mult: number } {
  fresh(); const m = mon(130); const x0 = hero().x;
  hold(frames);
  for (let i = 0; i < 60; i++) tick(STEP);
  return { dist: hero().x - x0, mult: (m.maxHp - m.hp) / am() };
}
const waves = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave');

describe('拔刀术: the charge', () => {
  it('no charge, half and full: the multiplier and the dash grow linearly (2.6 → 5.2, 90 → 200 px)', () => {
    const none = shot(0), half = shot(30), full = shot(60);
    expect(none.mult).toBeCloseTo(C().mult[0], 1); expect(half.mult).toBeCloseTo((C().mult[0] + C().mult[1]) / 2, 1); expect(full.mult).toBeCloseTo(C().mult[1], 1);
    // the lunge and the glide after it cover the data's length within 5 px (whole frames)
    for (const [s, k] of [[none, 0], [half, 0.5], [full, 1]] as const) expect(Math.abs(s.dist - (C().dist![0] + (C().dist![1] - C().dist![0]) * k)), `charge ${k}`).toBeLessThanOrEqual(5);
    expect(half.dist - none.dist).toBeCloseTo((full.dist - none.dist) / 2, -0.5);
    expect(runStats().branch.draws.n).toBe(1);
  });

  it('full, it lets go by itself 0.6 s later; cast speed +100 % fills it in 0.5 s', () => {
    const lets = (): number => {
      ready(); inp.held.draw = true; press('draw'); tick(STEP);
      let n = 0; while (hero().state === 'charge' && n < 600) { tick(STEP); n++; }
      expect(hero().mkey).toBe('draw'); inp.held.draw = false; return n * STEP;
    };
    expect(lets()).toBeCloseTo(C().full + C().over, 1);
    startDojo('town', true); for (const e of W.ents) e.remove = true; W.ents = []; setAttrs({ cspd: 1 });
    expect(fullTime(C())).toBeCloseTo(0.5, 5); expect(holdMax(C())).toBeCloseTo(1.1, 5);
    expect(lets()).toBeCloseTo(1.1, 1);
  });

  it('turns with the arrows but does not walk; no 霸体, no 无敌 while charging', () => {
    ready(); inp.held.draw = true; press('draw'); tick(STEP);
    const x0 = hero().x; keys.ArrowLeft = true; for (let i = 0; i < 10; i++) tick(STEP);
    expect(hero().face).toBe(-1); expect(hero().x).toBe(x0); expect(statusOf(hero())).toBeNull();
    expect(chargeNow()!.p).toBeCloseTo(10 / 60 / fullTime(C()), 3);
    keys.ArrowLeft = false; inp.held.draw = false;
  });

  it('a hit while charging breaks it: no cut, the sheath is emptied, the cooldown runs', () => {
    const m = mon(160);
    ready(); inp.held.draw = true; press('draw'); tick(STEP);
    inp.buf = null; press('slash'); tick(STEP); press('slash'); tick(STEP);
    expect(chargeNow()!.stored).toBe(1); // 剑气斩 cools down after the first
    expect(hitTarget({ team: 1, atk: 10 }, hero(), { mult: 1, stun: 0.3 }, hero().x - 10)).toBe(true);
    expect(hero().state).toBe('hurt');
    for (let i = 0; i < 90; i++) tick(STEP);
    inp.held.draw = false;
    expect(chargeNow()).toBeNull(); expect(waves().length).toBe(0); expect(m.hp).toBe(m.maxHp);
    expect(hero().cds.draw).toBeGreaterThan(0);
  });
});

describe('拔刀术: the release', () => {
  it('the enemies the dash passed through split open 0.26 s in; one beyond does not', () => {
    const a = mon(150), far = mon(320);
    hold(0); tick(STEP); expect(a.hp).toBe(a.maxHp);
    for (let i = 0; i < 30; i++) tick(STEP);
    expect(a.hp).toBeLessThan(a.maxHp); expect(far.hp).toBe(far.maxHp);
    expect(runStats().moves.draw.name).toBe('拔刀术');
  });

  it('invincible 0.02–0.16 s after the release: a hit then misses and statusOf says so; after, it lands', () => {
    const h = hero(), foe = { team: 1, atk: 10 }, R = SK().draw.release!;
    hold(20);
    while (h.mt < (R.inv![0] + R.inv![1]) / 2) tick(STEP);
    expect(statusOf(h)).toBe('inv'); h.inv = Math.max(h.inv, 0.001);
    expect(hitTarget(foe, h, { mult: 1, stun: 0.3 }, h.x - 10)).toBe(false);
    while (h.mkey === 'draw' && h.mt <= R.inv![1] + 0.04) tick(STEP);
    expect(h.mkey).toBe('draw'); expect(statusOf(h)).toBeNull();
    expect(hitTarget(foe, h, { mult: 1, stun: 0.3 }, h.x - 10)).toBe(true); expect(h.state).toBe('hurt');
  });
});

describe('剑气斩', () => {
  it('hits only the first enemy and flies farther than 弧光斩', () => {
    expect(SK().slash.wave!.range).toBeGreaterThan(SK().arc.wave!.range);
    const a = mon(200), b = mon(230);
    ready(); press('slash'); for (let i = 0; i < 60; i++) tick(STEP);
    expect(a.maxHp - a.hp).toBe(Math.round(am() * SK().slash.wave!.mult!)); expect(b.hp).toBe(b.maxHp);
    // alone, it reaches farther than 弧光斩 can
    fresh(); const c = mon(100 + 16 + SK().arc.wave!.range + 70);
    ready(); press('arc'); for (let i = 0; i < 120; i++) tick(STEP); expect(c.hp).toBe(c.maxHp);
    ready(); press('slash'); for (let i = 0; i < 120; i++) tick(STEP); expect(c.hp).toBeLessThan(c.maxHp);
  });

  it('pressed 3 times while charging (no cooldown): 3 go into the sheath, 3 fly after the cut, each at 剑气斩\'s damage', () => {
    const m = mon(520), mp0 = hero().maxMp;
    hold(40, (i) => { if (i % 10 === 5 && i < 30) { hero().cds.slash = 0; press('slash'); } });
    expect(runStats().branch.stored).toBe(3);
    expect(hero().mp).toBeLessThanOrEqual(mp0 - 3 * SK().slash.mp - SK().draw.mp + heroStats().mpRegen * 45 * STEP);
    let seen = 0; for (let i = 0; i < 60; i++) { tick(STEP); seen = Math.max(seen, waves().length); }
    expect(seen).toBeGreaterThanOrEqual(2); // in flight together, 0.06 s apart
    for (let i = 0; i < 60; i++) tick(STEP);
    expect(m.maxHp - m.hp).toBe(3 * Math.round(am() * SK().slash.wave!.mult!));
    expect(runStats().moves.slash.uses).toBe(3);
  });

  it('cooling down, a press while charging stores nothing', () => {
    ready(); hero().cds.slash = 3; inp.held.draw = true; press('draw'); tick(STEP);
    hero().cds.slash = 3; press('slash'); tick(STEP);
    expect(chargeNow()!.stored).toBe(0); inp.held.draw = false;
  });
});

describe('skill info and the bots', () => {
  it('拔刀术 writes the hold, the damage by charge and the invincibility after the release; 剑气斩 its rules', () => {
    const d = skillInfo('draw')!, t = d.lines.map((l) => l.text);
    expect(t).toContain('蓄力：按住最长 1.6 秒，松手出刀。');
    expect(t.some((x) => x.startsWith('伤害：260%–520%（'))).toBe(true);
    expect(t).toContain('无敌：出刀后 0.02–0.16 秒');
    expect(t).toContain('蓄得越久，越疼、冲得越远。'); expect(t).toContain('蓄力时按剑气斩，把剑光压进鞘里。');
    expect(d.inv).toEqual([0.02, 0.16]);
    const s = skillInfo('slash')!.lines.map((l) => l.text);
    expect(s).toContain('打中第一个敌人就散。'); expect(s).toContain('拔刀术蓄力时按它，压进鞘里。');
  });

  it('the bot charges 拔刀术 until the dash just passes the target (20 px more); 剑气斩 at 120–420 px in its line', () => {
    const h = hero(); h.face = 1; const m = mon(100 + 150);
    for (const k of ['slash'] as const) h.cds[k] = 9;
    expect(branchPick(h)).toBe('draw');
    press('draw'); tick(STEP); expect(h.state).toBe('charge');
    let n = 0; while (h.state === 'charge' && n < 200) { tick(STEP); n++; }
    // 150 + 20 px of dash: (170 − 90) / 110 of the charge
    expect(n * STEP).toBeCloseTo(((150 + 20 - C().dist![0]) / (C().dist![1] - C().dist![0])) * C().full, 1);
    for (let i = 0; i < 40; i++) tick(STEP);
    expect(h.x - 100).toBeGreaterThan(150);
    fresh(); const h2 = hero(); h2.face = 1; h2.cds.draw = 9; mon(100 + 300);
    expect(branchPick(h2)).toBe('slash');
    expect(m).toBeTruthy();
  });

  it('the 修炼场 sequence bot holds `draw:0.5` for half a second before letting go', () => {
    startDojo('town', true); let out: unknown = null;
    startRun({ seq: ['draw:0.5', 'wait:1'], seconds: 6 }, (r) => { out = r; });
    for (let i = 0; i < 6 * 4 * 60 && !out; i++) tick(STEP);
    const d = runStats().branch.draws; expect(d.n).toBeGreaterThanOrEqual(1); expect(d.avg).toBeCloseTo(0.5, 1);
  });

  it('data/ has no 瞬刃', () => {
    for (const f of fs.readdirSync('data')) if (f.endsWith('.json')) expect(fs.readFileSync(`data/${f}`, 'utf8').includes('瞬刃'), f).toBe(false);
  });
});
