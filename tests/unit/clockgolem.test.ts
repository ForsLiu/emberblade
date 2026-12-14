// BACKLOG 32: 失控发条兵 (two-hit drill, gears when broken) and the elite 星骸魔像 (super armor only in its wind-up and attack,
// interrupted by a heavy hit on the armored wind-up, launchable otherwise; the thrown rock's landing circle is where it hits).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, dataIssues } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { breakable, go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { blastZone, inEllipse } from '../../src/logic/zones';
import { drillHits, slamCrack } from '../../src/logic/clockGolem';
import type { Mon } from '../../src/logic/types';

beforeEach(() => {
  fixSeed(7);
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands: these tests are about the hit itself (dodging: dodge.test.ts, BACKLOG 69)
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, bot: false });
  for (const k in inp.held) inp.held[k] = false;
  resetRun(); game.wave = 99; // no waves: only the monsters a test adds
});
afterEach(() => { fixSeed(null); });

function run(sec: number, done: () => boolean = () => false): number { let t = 0; for (; t < sec && !done(); t += STEP) tick(STEP); return t; }
function mon(kind: MonKind, x: number, y = 222): Mon { const m = makeMon(kind, x, y); m.state = 'idle'; m.inv = 0; m.cd = 99; W.ents.push(m); return m; }
const LIGHT = { mult: 1, knock: 60, stun: 0.3 }, LIFT = { mult: 1, knock: 60, lift: 200, stun: 0.3 }, HEAVY = { mult: 1, knock: 60, stun: 0.3, heavy: true };

describe('data (BACKLOG 32, SPEC M2 新小怪)', () => {
  it('names and bodies from docs/ART.md; the golem is the M2 elite, armored in its wind-up and attack', () => {
    const M = DEFAULT_DATA.monsters;
    expect([M.clock.name, M.golem.name]).toEqual(['失控发条兵', '星骸魔像']);
    expect([M.clock.body, M.golem.body]).toEqual([[18, 30], [32, 48]]);
    expect(Object.entries(M).filter(([, m]) => m.elite).map(([k]) => k)).toEqual(['golem', 'wraith']); // 夜魇 (BACKLOG 110): mobs6.test.ts
    expect(M.golem.armor).toEqual(['wind', 'act']);
    expect([M.golem.brkStun, M.golem.brkCd, M.golem.lm]).toEqual([0.6, 4, 0.6]);
    expect(M.clock.armor).toBeUndefined();
  });

  it('an elite without a wind-up in its armor, or without interrupt numbers, is reported', () => {
    const d = clone(DEFAULT_DATA);
    d.monsters.golem.armor = ['act']; delete d.monsters.golem.brkCd;
    expect(dataIssues(d)).toEqual(['monsters.golem.armor 精英要在前摇（"wind"）有霸体', 'monsters.golem.brkCd 精英要写打断硬直和打断冷却']);
  });
});

describe('失控发条兵', () => {
  it('drills twice per attack: two separate hits on the hero', () => {
    expect(drillHits()).toBe(2);
    const h = W.hero!; h.x = 300; h.y = 222; h.maxHp = h.hp = 1e5;
    const c = mon('clock', 330); c.cd = 0; c.face = -1;
    const nums = () => W.nums.filter((n) => n.kind === 'hurt').length;
    run(0.05); expect(c.state).toBe('wind');
    run(3, () => c.state === 'recover');
    expect(nums()).toBe(2);
  });

  it('a hero just outside the drill box is not hit', () => {
    const h = W.hero!, A = W.D.monsters.clock.attacks.drill;
    const c = mon('clock', 300); c.face = 1; h.x = 300 + A.box![1] + h.w / 2 + 2; h.y = 222; const hp0 = h.hp;
    go(c, 'wind'); run(2, () => { h.x = 300 + A.box![1] + h.w / 2 + 2; return c.state === 'recover'; });
    expect(h.hp).toBe(hp0);
  });

  it('when broken it scatters brass gears and steam, not embers', () => {
    const c = mon('clock', 400); W.parts = [];
    hitTarget(W.hero!, c, { mult: 1e6 }, 380);
    run(2, () => !!c.remove);
    expect(c.remove).toBe(true);
    const cols = new Set(W.parts.map((p) => p.col));
    expect(cols.has('#b8893a') || cols.has('#8a6a32')).toBe(true);
    expect(W.parts.some((p) => p.t === 'ember')).toBe(false);
  });
});

describe('星骸魔像: elite super armor (SPEC M2 精英)', () => {
  it('the status is readable: armored in the wind-up and the attack, not when idle, walking or recovering', () => {
    const g = mon('golem', 400);
    const at = (s: string) => { g.state = s; return statusOf(g); };
    expect([at('idle'), at('walk'), at('wind'), at('act'), at('recover'), at('interrupted')]).toEqual([null, null, 'armor', 'armor', null, null]);
  });

  it('in its wind-up a light hit does not stagger or launch it: the move goes on', () => {
    const g = mon('golem', 400); go(g, 'wind'); g.mv = 'slam'; g.st = 0.1;
    const hp0 = g.hp;
    hitTarget(W.hero!, g, LIGHT, 380); hitTarget(W.hero!, g, LIFT, 380);
    expect(g.hp).toBeLessThan(hp0);
    expect([g.state, g.z, g.vz]).toEqual(['wind', 0, 0]);
  });

  it('a heavy hit interrupts the armored wind-up: 打断！, brkStun s of hit-stun, then brkCd s before the next interrupt', () => {
    const M = W.D.monsters.golem, g = mon('golem', 400); go(g, 'wind'); g.mv = 'rock';
    expect(breakable(g)).toBe(true);
    hitTarget(W.hero!, g, HEAVY, 380);
    expect(g.state).toBe('interrupted');
    expect(g.brkCd).toBe(M.brkCd);
    expect(W.nums.some((n) => n.kind === 'brk')).toBe(true);
    expect(W.projs.some((p) => p.k === 'bomb')).toBe(false); // no rock was thrown
    const t = run(2, () => g.state !== 'interrupted');
    expect(t).toBeGreaterThanOrEqual((M.brkStun ?? 0) - STEP);
    expect(t).toBeLessThan((M.brkStun ?? 0) + 0.14 + 0.05); // plus the interrupt's own hit-stop (0.14 s)
    // within the cooldown a heavy hit on the next wind-up does not interrupt: the armor holds
    go(g, 'wind'); g.mv = 'slam'; expect(breakable(g)).toBe(false);
    hitTarget(W.hero!, g, HEAVY, 380); expect(g.state).toBe('wind');
    g.brkCd = 0; go(g, 'wind'); hitTarget(W.hero!, g, HEAVY, 380); expect(g.state).toBe('interrupted');
  });

  it('a 挑天斩 pressed 0.2 s into either wind-up still interrupts it (BACKLOG 32 试玩: the window is not frame-tight)', () => {
    for (const mv of ['slam', 'rock']) {
      resetRun(); game.wave = 99;
      const h = W.hero!; h.x = 300; h.y = 222; h.face = 1; h.mp = h.maxMp;
      const g = mon('golem', 330); g.hp = g.maxHp = 1e6; g.face = -1; go(g, 'wind'); g.mv = mv;
      run(0.2);
      press('rise');
      run(1, () => g.state !== 'wind');
      expect(g.state, mv).toBe('interrupted');
    }
  });

  it('the attack frames cannot be interrupted; a heavy hit only damages', () => {
    const g = mon('golem', 400); go(g, 'act'); g.mv = 'slam';
    expect(breakable(g)).toBe(false);
    hitTarget(W.hero!, g, HEAVY, 380);
    expect(g.state).toBe('act');
  });

  it('the real combo: the two light hits do not stop its wind-up, the heavy third hit interrupts it', () => {
    const h = W.hero!; h.x = 300; h.y = 222; h.face = 1;
    const g = mon('golem', 330); g.hp = g.maxHp = 1e6; g.face = -1; go(g, 'wind'); g.mv = 'slam';
    const states: string[] = [];
    for (let i = 0; i < 3 && g.state !== 'interrupted'; i++) {
      press('atk');
      run(0.3, () => { if (g.state === 'wind') g.st = 0; return g.state === 'interrupted'; }); // hold the wind-up open
      states.push(`${h.mkey}:${g.state}`);
    }
    expect(states[0]).toBe('atk1:wind');
    expect(g.state).toBe('interrupted');
    expect(h.mkey).toBe('atk3');
  });

  it('out of armor (idle) it can be launched (lm 0.6), and 挑天斩 lifts it less than a skeleton', () => {
    const g = mon('golem', 400), s = mon('skeleton', 600);
    hitTarget(W.hero!, g, LIFT, 380); hitTarget(W.hero!, s, LIFT, 580);
    expect([g.state, s.state]).toEqual(['air', 'air']);
    expect(g.vz).toBeLessThan(s.vz);
  });
});

describe('星骸魔像 attacks', () => {
  it('close up it slams; farther off it throws a rock; both wind-ups meet the PILLARS floor', () => {
    const h = W.hero!; h.x = 300; h.y = 222;
    const A = W.D.monsters.golem.attacks;
    const g = mon('golem', 350); g.cd = 0; tick(STEP);
    expect([g.state, g.mv]).toEqual(['wind', 'slam']);
    const r = mon('golem', 450); r.cd = 0; tick(STEP);
    expect([r.state, r.mv]).toEqual(['wind', 'rock']);
    expect(A.slam.wind).toBeGreaterThanOrEqual(0.6);
    expect(A.rock.wind).toBeGreaterThanOrEqual(0.5);
    expect(A.rock.delay).toBeGreaterThanOrEqual(0.9);
  });

  it('the slam hits a hero in front inside its box and launches them', () => {
    const h = W.hero!; h.x = 340; h.y = 222; const hp0 = h.hp;
    const g = mon('golem', 300); g.face = 1; go(g, 'wind'); g.mv = 'slam';
    run(1.2, () => g.state === 'recover');
    expect(h.hp).toBeLessThan(hp0);
    expect(h.z > 0 || h.state === 'air' || h.vz > 0).toBe(true);
  });

  it('the slam draws a floor crack over its whole attack box, from the landing of the fist to the end of the recovery', () => {
    const B = W.D.monsters.golem.attacks.slam.box!;
    for (const face of [1, -1]) {
      const g = mon('golem', 400); g.face = face; go(g, 'wind'); g.mv = 'slam';
      expect(slamCrack(g)).toBeNull();
      run(1, () => g.hitDone);
      const c = slamCrack(g)!;
      expect([Math.min(c.x0, c.x1), Math.max(c.x0, c.x1)]).toEqual(face > 0 ? [400 + B[0], 400 + B[1]] : [400 - B[1], 400 - B[0]]);
      run(2, () => g.state === 'recover'); expect(slamCrack(g)).not.toBeNull();
      run(2, () => g.state === 'idle'); expect(slamCrack(g)).toBeNull();
      W.ents = [];
    }
  });

  it('rock: the landing circle is drawn from release; inside 0.97 × it hits, outside 1.03 × it misses, a jump clears it', () => {
    const A = W.D.monsters.golem.attacks.rock;
    for (const [ox, oy, z, inside] of [[0.97, 0, 0, true], [1.03, 0, 0, false], [-0.97, 0, 0, true], [-1.03, 0, 0, false], [0, 0.97, 0, true], [0, 1.03, 0, false], [0, -0.97, 0, true], [0, -1.03, 0, false], [0, 0, 40, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!; h.x = 500; h.y = 222;
      const g = mon('golem', 340); g.face = 1; go(g, 'wind'); g.mv = 'rock';
      run(A.wind + 0.05, () => W.projs.some((p) => p.k === 'bomb'));
      const p = W.projs.find((q) => q.k === 'bomb'); if (!p || p.k !== 'bomb') throw new Error('no rock');
      expect(p.rock).toBe(true);
      expect(p.T).toBe(A.delay);
      const zn = blastZone(p.tx, p.ty, A);
      expect([zn.rx, zn.ry]).toEqual([A.radius, A.hitDepth]);
      const hx = zn.x + ox * zn.rx, hy = zn.y + oy * zn.ry;
      expect(inEllipse(zn, hx, hy)).toBe(z > 0 || inside);
      const hp0 = h.hp;
      run(2, () => { h.x = hx; h.y = hy; h.z = z; h.vz = 0; h.vx = 0; h.vy = 0; return !W.projs.some((q) => q.k === 'bomb'); });
      expect(h.hp < hp0, `rock at (${ox}, ${oy}, z ${z})`).toBe(inside);
    }
  });
});
