// BACKLOG 47 (SPEC M3 6.): 灵阵师 — circles (no cap since BACKLOG 81, each goes when its 10 s are up; 起阵 on landing; their ailment
// every 0.5 s; ×1.15 damage while the hero stands in any of them, not stacking), no 剑灵附体 any more (BACKLOG 91),
// 冰魂阵 (a slow layer per tick, five freeze: BACKLOG 86, tests/unit/ailments86.test.ts) and 镇魂斩 (blows up every circle; an enemy in two takes two).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf, moveArmor } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { has } from '../../src/logic/afflict';
import { heroStats } from '../../src/logic/heroStats';
import { mainK } from '../../src/logic/damage';
/** Attack × main-stat bonus now (BACKLOG 63). */
const am = (): number => heroStats().patk * mainK(heroStats().str);

import { circleHud, circles, runeUp } from '../../src/logic/rune';
import { branchPick } from '../../src/logic/branchBot';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(branch: 'rune' | 'blood' | null = 'rune'): void {
  W.D = clone(DEFAULT_DATA);
  // BACKLOG 91: 莫甘 teaches 降灵 now and 镇魂斩 comes from 王道关 (修炼场 only); these tests lend it back to 莫甘 to test it
  W.D.skills.requiem.from = { master: 'morgan' };
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(47); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const C = () => ({ ...W.D.circles, inBuff: W.D.branches.rune.core!.inBuff! });
function mon(kind: MonKind, x: number, y = 222): Mon {
  // no defense (BACKLOG 64 gives monsters their level's): the tests compare skill multipliers
  const m = makeMon(kind, x, y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m); return m;
}
/** Presses skill `k` from a standing start (full MP, no cooldown) and plays the move out. */
function cast(k: SkillKey, steps = 40): void {
  const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1;
  press(k); for (let i = 0; i < steps; i++) tick(STEP);
}
/** One hero hit on `m` as move `key`; returns the damage. */
function strike(m: Mon, key: string, mult = 1): number { const h = hero(), hp = m.hp; h.cast++; hitTarget(h, m, { mult }, h.x, key, h.cast); return hp - m.hp; }

describe('法阵', () => {
  it('冰魂阵 lays a circle 50 px in front; with no cooldown 8 in a row all stay, each going 10 s after it was laid (BACKLOG 81)', () => {
    const h = hero(), xs: number[] = [], laid: number[] = []; h.inv = 99;
    let n = 0; const step = (k: number) => { for (let i = 0; i < k; i++) { tick(STEP); n++; } };
    for (let i = 0; i < 8; i++) {
      h.x = 100 + i * 60; xs.push(h.x + C().ahead);
      h.mp = h.maxMp; h.cds.iceCircle = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press('iceCircle');
      const before = circles.length; while (circles.length === before) step(1);
      laid.push(n); step(30);
    }
    expect(circles.length).toBe(8);
    expect(circles.map((c) => c.x)).toEqual(xs);
    expect(circles.every((c) => c.kind === 'ice' && c.rx === 46 && c.ry === 16)).toBe(true);
    expect(circleHud()).toEqual({ rings: 6, more: 8 });
    expect(runStats().branch.circles).toBe(8);
    expect(runStats().moves.iceCircle.name).toBe('冰魂阵');
    // each one goes on its own, 10 s after it was laid, oldest first
    const gone: number[] = [];
    while (circles.length) { const b = circles.length; step(1); if (circles.length < b) gone.push(n); }
    const lived = gone.map((g, i) => g - laid[i]); // in steps, counting the step it was laid on
    expect(new Set(lived).size).toBe(1); expect(Math.abs(lived[0] - C().life / STEP)).toBeLessThanOrEqual(1);
    expect(circleHud()).toEqual({ rings: 0, more: 0 });
  });

  it('the HUD count is the number of circles on the ground', () => {
    const h = hero(); h.inv = 99;
    for (let i = 0; i < 3; i++) { h.x = 100 + i * 80; cast('iceCircle'); expect(circleHud()).toEqual({ rings: circles.length, more: 0 }); }
    expect(circles.length).toBe(3);
    fresh('blood'); expect(circleHud()).toEqual({ rings: 0, more: 0 });
  });

  it('起阵 strikes and launches an enemy standing in it; a circle lasts 10 s and goes', () => {
    const m = mon('slime', 150); hero().inv = 99;
    cast('iceCircle', 12);
    expect(m.hp).toBeLessThan(m.maxHp);
    expect(m.state).toBe('air');
    for (let i = 0; i < 60 * 9.5; i++) tick(STEP);
    expect(circles.length).toBe(1);
    for (let i = 0; i < 60; i++) tick(STEP);
    expect(circles.length).toBe(0);
  });

  it('standing in a circle: ×1.15 damage; in two overlapping circles still ×1.15', () => {
    const h = hero(), m = mon('slime', 300);
    const out = strike(m, 'atk1', 20); expect(1 + runeUp()).toBe(1);
    cast('iceCircle'); h.x = circles[0].x; expect(1 + runeUp()).toBeCloseTo(1.15, 9);
    const one = strike(m, 'atk1', 20);
    h.x = 100; cast('iceCircle'); h.x = circles[0].x + 10; expect(circles.length).toBe(2);
    expect(1 + runeUp()).toBeCloseTo(1.15, 9);
    const two = strike(m, 'atk1', 20);
    expect(one / out).toBeCloseTo(1.15, 2); expect(two).toBe(one);
    // another branch never gets it
    fresh('blood'); expect(1 + runeUp()).toBe(1);
  });

  it('冰魂阵 slows the enemies inside every 0.5 s; a small monster freezes, a boss never does', () => {
    overrideRandom(null); fixSeed(4747);
    const run = (kind: MonKind): { slow: boolean; froze: boolean } => {
      fresh(); fixSeed(4747); hero().inv = 99; hero().x = 60;
      cast('iceCircle', 12); const c = circles[0];
      const m = mon(kind, c.x, c.y); if (kind === 'boss') { m.state = 'idle'; m.z = 0; }
      let slow = false, froze = false;
      for (let i = 0; i < 60 * 9; i++) { m.x = c.x; m.y = c.y; m.vx = 0; m.vy = 0; tick(STEP); if (has(m, 'slow')) slow = true; if (has(m, 'freeze')) froze = true; }
      return { slow, froze };
    };
    expect(run('slime')).toEqual({ slow: true, froze: true });
    expect(run('boss')).toEqual({ slow: true, froze: false });
  });
});

describe('镇魂斩', () => {
  it('blows up every circle: an enemy in two circles takes two blasts, then no circle is left', () => {
    const h = hero(); h.inv = 99;
    cast('iceCircle'); cast('iceCircle'); // two circles on the same spot
    h.x = 100 + C().ahead + 300; cast('iceCircle'); // a third one far away
    const both = mon('slime', 150), alone = mon('slime', h.x + C().ahead);
    expect(circles.length).toBe(3);
    h.x = 600; h.y = 222; // the sword reaches neither; the hero stands in no circle
    const a = both.hp, b = alone.hp;
    cast('requiem');
    const blast = Math.round(am() * W.D.skills.requiem.detonate!.mult!);
    expect(a - both.hp).toBe(2 * blast);
    expect(b - alone.hp).toBe(blast);
    expect(circles.length).toBe(0);
    expect(runStats().branch.detonated).toBe(1);
    expect(runStats().moves.requiem.name).toBe('镇魂斩');
  });

  it('an enemy standing in 3 circles takes 3 blasts', () => {
    const h = hero(); h.inv = 99;
    cast('iceCircle'); cast('iceCircle'); cast('iceCircle'); // three circles on the same spot
    const m = mon('slime', 150); expect(circles.length).toBe(3);
    h.x = 600; h.y = 222; const a = m.hp;
    cast('requiem');
    expect(a - m.hp).toBe(3 * Math.round(am() * W.D.skills.requiem.detonate!.mult!));
    expect(circles.length).toBe(0);
  });

  it('with no circle out it is just a sword stroke (no detonation counted)', () => {
    const m = mon('slime', 140); hero().inv = 99;
    cast('requiem');
    expect(m.hp).toBeLessThan(m.maxHp);
    expect(runStats().branch.detonated).toBe(0);
  });
});

describe('剑灵附体 is gone (BACKLOG 91, SPEC M3.6 8.: M5 makes it a set bonus)', () => {
  it('a 灵阵师 重劈 adds no ghost slash: no `ghost` move, only the chain own hits', () => {
    mon('slime', 140); hero().inv = 99; inp.held.atk = true; for (let i = 0; i < 90; i++) tick(STEP); inp.held.atk = false; for (let i = 0; i < 30; i++) tick(STEP);
    const s = runStats();
    expect(s.moves.atk3?.uses).toBeGreaterThan(0);
    expect(s.moves.ghost).toBeUndefined(); expect('ghostHits' in s.branch).toBe(false);
    expect(JSON.stringify(W.D.branches)).not.toContain('ghost');
  });
});

describe('霸体 windows', () => {
  for (const k of ['iceCircle', 'requiem'] as const) it(`${k}: statusOf follows its armor window`, () => {
    const sk = W.D.skills[k], h = hero(); h.inv = 0; game.god = true;
    h.mp = h.maxMp; h.cds[k] = 0; h.face = 1; press(k); tick(STEP);
    let inside = 0, outside = 0;
    for (let i = 0; i < 60 && h.mkey === k; i++) {
      const want = moveArmor(sk.armor, h.mt) ? 'armor' : null;
      expect(statusOf(h), `${k} at ${h.mt.toFixed(3)}`).toBe(want);
      if (want) inside++; else outside++;
      tick(STEP);
    }
    expect(outside).toBeGreaterThan(0);
    expect(inside > 0).toBe(sk.armor !== false);
  });
});

describe('霸体 windows: a hit inside and outside (BACKLOG 59)', () => {
  for (const k of ['iceCircle', 'requiem'] as const) it(`${k}: a plain monster hit gives what statusOf says — no stagger in 霸体, a stagger outside it`, () => {
    const sk = W.D.skills[k], h = hero(), foe = { team: 1, atk: 10 }; game.god = true;
    // a landed hit can leave a hit-stop running: wait for the new cast to start
    const start = (): void => { cast(k, 0); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP); expect(h.mkey).toBe(k); };
    const hitNow = (): void => {
      h.inv = 0; const s = statusOf(h), landed = hitTarget(foe, h, { mult: 1, stun: 0.3 }, h.x - 10);
      if (s === 'inv') expect(landed, `${k} at ${h.mt.toFixed(3)}`).toBe(false);
      else { expect(landed).toBe(true); expect(h.state, `${k} at ${h.mt.toFixed(3)} (${s})`).toBe(s === 'armor' ? 'move' : 'hurt'); }
    };
    const a = sk.armor === false ? null : (sk.armor as [number, number]);
    if (a) { start(); while (h.mt < (a[0] + a[1]) / 2) tick(STEP); expect(statusOf(h)).toBe('armor'); hitNow(); }
    start(); if (a) while (h.mkey === k && moveArmor(sk.armor, h.mt)) tick(STEP);
    expect(h.mkey, `${k} still going after its 霸体`).toBe(k); expect(statusOf(h)).toBeNull(); hitNow();
  });
});

describe('the auto-fight rules', () => {
  it('lays a circle at a target in reach while there is room; 镇魂斩 when two circles hold enemies or three are out', () => {
    const h = hero(); h.face = 1;
    expect(branchPick(h)).toBeNull(); // nobody in front
    mon('slime', 160); expect(branchPick(h)).toBe('iceCircle');
    cast('iceCircle'); expect(circles.length).toBe(1);
    h.cds.iceCircle = 0; h.x = 100; expect(branchPick(h)).toBe('fireCircle'); // one circle, fewer than the bot's own number (`bot.circles`); the circle skills take turns (BACKLOG 86)
    h.x = 300; cast('iceCircle'); mon('slime', 350); h.x = 100; // two circles with an enemy each
    expect(branchPick(h)).toBe('requiem');
    h.cds.requiem = 5; h.cds.iceCircle = 0; expect(branchPick(h)).toBe('fireCircle');
    h.cds.fireCircle = 5; expect(branchPick(h)).toBe('iceCircle');
    // before 转职 the level teaches 冰魂阵 and it is laid at a target in reach (BACKLOG 85); 镇魂斩 is the master's: never
    fresh(null); mon('slime', 160); const h0 = hero(); h0.face = 1; h0.cds.cleave = 5; expect(branchPick(h0)).toBe('iceCircle');
    cast('iceCircle'); h0.x = 300; cast('iceCircle'); mon('slime', 350); h0.x = 100; h0.cds.iceCircle = 5; h0.cds.draw = 5; h0.cds.fireCircle = 5;
    expect(branchPick(h0)).toBeNull();
  });
});
