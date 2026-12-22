// BACKLOG 108 (SPEC M4 4., docs/ART.md 小怪的招式): 星塔傀儡 and 时之残影 — their data, the construct's slow magic orb and
// brass fist, the echo's 倒放 (the same box struck a second time `again` s later, only inside the warning left on the floor).
// Categories, wind-up minimums, `noretreat` and the 挑天斩 launch cover them through the shared tests (attacks.test.ts,
// noretreat.test.ts, bandits.test.ts), which walk every kind in data/monsters.json.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { boxLane, orbPath } from '../../src/logic/zones';
import { rewindPose } from '../../src/logic/mobs5';
import { afflict, clockK } from '../../src/logic/afflict';
import type { Mon, OrbProj, RewindProj } from '../../src/logic/types';

beforeEach(() => {
  fixSeed(11);
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands (dodging: dodge.test.ts)
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, bot: false });
  for (const k in inp.held) inp.held[k] = false;
  resetRun(); game.wave = 99; // no waves: only the monsters a test adds
});
afterEach(() => { fixSeed(null); });

function run(sec: number, done: () => boolean = () => false): number { let t = 0; for (; t < sec && !done(); t += STEP) tick(STEP); return t; }
function mon(kind: MonKind, x: number, y = 222): Mon { const m = makeMon(kind, x, y); m.state = 'idle'; m.inv = 0; m.cd = 99; W.ents.push(m); return m; }
/** Holds the hero still at (x, y, z) every step. */
const pin = (x: number, y: number, z = 0) => () => { const h = W.hero!; h.x = x; h.y = y; h.z = z; h.vx = 0; h.vy = 0; if (z) h.vz = 0; return false; };

describe('data (SPEC M4 敌人总表, docs/ART.md 小怪)', () => {
  it('names, sizes; ordinary monsters: no super armor, all can be launched', () => {
    const M = DEFAULT_DATA.monsters;
    expect([M.construct.name, M.echo.name]).toEqual(['星塔傀儡', '时之残影']);
    expect([M.construct.body, M.echo.body]).toEqual([[20, 40], [16, 38]]);
    expect([M.construct.hp, M.construct.atk, M.construct.speed, M.echo.hp, M.echo.atk, M.echo.speed]).toEqual([450, 15, 36, 290, 16, 52]); // attack: BACKLOG 170
    for (const k of ['construct', 'echo'] as const) {
      expect(M[k].armor, k).toBeUndefined(); expect(M[k].elite, k).toBeUndefined(); expect(M[k].living, k).toBeUndefined(); expect(M[k].lm, k).toBeGreaterThan(0);
    }
  });

  it('the moves from the table: a slow magic orb, a brass fist, a two-part rewind 0.5 s apart', () => {
    const C = DEFAULT_DATA.monsters.construct.attacks, E = DEFAULT_DATA.monsters.echo.attacks;
    expect([C.orb.kind, C.punch.kind, E.rewind.kind]).toEqual(['projectile', 'melee', 'melee']);
    expect([C.orb.mag, C.orb.wind, C.orb.speed, C.orb.reach, C.orb.radius]).toEqual([true, 0.6, 160, 320, 8]);
    expect([C.orb.hit.mult, C.orb.hit.knock, C.punch.wind, C.punch.reach, C.punch.hit.mult, C.punch.hit.knock]).toEqual([0.9, 100, 0.45, 40, 1.0, 110]);
    expect([E.rewind.wind, E.rewind.again, E.rewind.reach, E.rewind.depth, E.rewind.hit.mult, E.rewind.hit.knock]).toEqual([0.5, 0.5, 44, 12, 0.8, 60]);
    // the box reaches no farther than the table's range
    expect(E.rewind.box![1]).toBe(E.rewind.reach); expect(C.punch.box![1]).toBe(C.punch.reach);
  });
});

describe('星塔傀儡 (a slow orb from afar, the brass fist up close)', () => {
  const O = () => W.D.monsters.construct.attacks.orb;

  it('from afar it lines up and aims (direction locked); the orb leaves only after the whole wind-up', () => {
    const h = W.hero!; h.x = 300; h.y = 222;
    const c = mon('construct', 500); c.cd = 0; tick(STEP);
    expect([c.state, c.mv, c.cdir]).toEqual(['aim', 'orb', -1]);
    const t = run(2, () => W.projs.some((p) => p.k === 'orb'));
    expect(t + STEP).toBeGreaterThanOrEqual(O().wind - STEP / 2);
    const p = W.projs.find((q) => q.k === 'orb') as OrbProj;
    expect(p.vx).toBe(-160);
    expect(Math.abs(p.x - orbPath(c, O()).from)).toBeLessThanOrEqual(160 * STEP + 1e-6); // it may have flown one step
  });

  it('the orb flies slowly (160 px/s), hits once as a magic hit, and stops at its reach', () => {
    W.D.growth.slots.weapon.pdef = [1e6, 0]; // a wall of physical defense: a magic hit goes straight through
    const h = W.hero!; h.x = 250; h.y = 222; h.state = 'idle'; const hp0 = h.hp;
    const c = mon('construct', 500); c.cdir = -1; c.face = -1; go(c, 'aim'); c.mv = 'orb';
    const t = run(4, () => h.hp < hp0 || pin(250, 222)());
    expect(h.hp).toBeLessThan(hp0);
    // from the crystal (490) to touching the hero's body (250 + radius + w/2): about 1.4 s of flight after the wind-up
    const fly = (490 - (250 + 8 + h.w / 2)) / 160;
    expect(t).toBeGreaterThan(O().wind + fly - 0.1); expect(t).toBeLessThan(O().wind + fly + 0.1);
    expect(W.projs.some((p) => p.k === 'orb')).toBe(false);
    // magic: the physical defense does not touch it
    expect(hp0 - h.hp).toBe(Math.round(O().hit.mult! * c.atk));
  });

  it('the orb flies along its row: a hero `radius` px off it is missed (step aside to dodge); past the end it is gone', () => {
    for (const [x, y, hit] of [[300, 222 + 8 * 0.97, true], [300, 222 + 8 * 1.03, false], [300, 222 - 8 * 1.03, false], [150, 222, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!; h.x = x; h.y = y; const hp0 = h.hp;
      const c = mon('construct', 500); c.cdir = -1; c.face = -1; go(c, 'aim'); c.mv = 'orb';
      run(O().wind + 3, () => { pin(x, y)(); return h.hp < hp0; });
      expect(h.hp < hp0, `hero at ${x}, ${y}`).toBe(hit);
    }
  });

  it('a jump over it clears the orb', () => {
    const h = W.hero!; const hp0 = h.hp;
    const c = mon('construct', 500); c.cdir = -1; c.face = -1; go(c, 'aim'); c.mv = 'orb';
    run(O().wind + 3, pin(300, 222, (O().top ?? 0) + 2));
    expect(h.hp).toBe(hp0);
  });

  it('up close it punches with the brass fist (never backing off); just past the fist it steps in', () => {
    const h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const a = mon('construct', 330); a.cd = 0; tick(STEP);
    expect([a.state, a.mv]).toEqual(['wind', 'punch']);
    resetRun(); game.wave = 99; game.god = true; W.hero!.x = 300; W.hero!.y = 222;
    const b = mon('construct', 350); b.cd = 0;
    let punched = false, x0 = b.x;
    for (let i = 0; i < 3 * 60 && !punched; i++) { tick(STEP); punched = b.state === 'punch'; expect(b.x).toBeLessThanOrEqual(x0 + 1e-9); x0 = b.x; }
    expect(punched).toBe(true);
  });
});

describe('时之残影 倒放: the same spot struck again, only inside the warning', () => {
  const A = () => W.D.monsters.echo.attacks.rewind;
  /** An echo at x 300 facing right starts the staff now. */
  function start(x = 300): Mon { const m = mon('echo', x); m.face = 1; go(m, 'wind'); return m; }

  it('the first strike leaves its box on the floor; the second comes `again` s later from the same box, for the echo', () => {
    const h = W.hero!; game.god = true;
    const m = start();
    run(1, () => W.projs.some((p) => p.k === 'rewind'));
    const p = W.projs.find((q) => q.k === 'rewind') as RewindProj;
    expect(p.lane).toEqual(boxLane({ x: 300, y: 222, face: 1 }, A().box!));
    expect(p.lane).toEqual({ x0: 300, x1: 344, y: 222, depth: 12 });
    expect([p.T, p.owner]).toEqual([A().again, m]);
    // the warning stays all the way to the second strike
    const t = run(1, () => !W.projs.includes(p));
    expect(t).toBeGreaterThanOrEqual(A().again! - STEP * 1.5); expect(t).toBeLessThanOrEqual(A().again! + STEP * 1.5);
    void h;
  });

  it('second strike: inside 0.97 × the warning it hits, outside 1.03 × it misses (across, past the end, behind); a jump over clears it', () => {
    const L = boxLane({ x: 300, y: 222, face: 1 }, A().box!), len = L.x1 - L.x0, mid = (L.x0 + L.x1) / 2;
    for (const [x, y, z, hit] of [
      [mid, 222 + L.depth * 0.97, 0, true], [mid, 222 - L.depth * 0.97, 0, true], [mid, 222 + L.depth * 1.03, 0, false], [mid, 222 - L.depth * 1.03, 0, false],
      [L.x0 + len * 0.97, 222, 0, true], [L.x0 + len * 1.03, 222, 0, false], [L.x0 - len * 0.03, 222, 0, false],
      [mid, 222, A().box![4] + 4, false],
    ] as const) {
      resetRun(); game.wave = 99;
      start();
      // the hero steps in only after the first strike: what lands now is the second
      run(1, () => W.projs.some((p) => p.k === 'rewind'));
      const h = W.hero!, hp0 = h.hp;
      run(A().again! + 0.1, pin(x, y, z));
      expect(h.hp < hp0, `hero at ${x}, ${y}, z ${z}`).toBe(hit);
    }
  });

  it('standing in it, both strikes land; the warning does not follow the echo when it is knocked away', () => {
    const h = W.hero!; h.x = 320; h.y = 222; const hp0 = h.hp, hits: number[] = [];
    const m = start(); m.hp = m.maxHp = 1e6;
    let last = h.hp, knocked = false;
    for (let i = 0; i < 90; i++) {
      pin(320, 222)(); tick(STEP); if (h.hp < last) hits.push(i); last = h.hp;
      // knocked back right after the first strike
      if (W.projs.some((p) => p.k === 'rewind') && !knocked) { knocked = true; hitTarget(h, m, { mult: 0, knock: 300, stun: 0.3 }, h.x + 100); }
    }
    expect(hits.length).toBe(2);
    // `again` s of game time apart, plus the first hit's hit-stop (time stands still)
    expect((hits[1] - hits[0]) * STEP).toBeGreaterThanOrEqual(A().again! - STEP / 2); expect((hits[1] - hits[0]) * STEP).toBeLessThan(A().again! + 0.15);
    expect(m.x).toBeLessThan(300);
    expect(h.hp).toBeLessThan(hp0);
  });

  it('the staff comes down on the frame the second strike lands, slowed or not (one clock: rewindPose)', () => {
    for (const slow of [false, true]) {
      resetRun(); game.wave = 99;
      const h = W.hero!; game.god = true;
      const m = start(); m.hp = m.maxHp = 1e6;
      run(1, () => W.projs.some((p) => p.k === 'rewind'));
      if (slow) for (let i = 0; i < 4; i++) afflict(m, 'slow', 'Q');
      if (slow) expect(clockK(m)).toBeLessThan(0.8);
      void h;
      const poses: string[] = [];
      for (let i = 0; i < 60 && W.projs.some((p) => p.k === 'rewind'); i++) { tick(STEP); const p = rewindPose(m); poses.push(p ? ('back' in p ? 'back' : 'strike') : 'none'); }
      // reverse playback all the way, then the strike pose on the very frame the warning is gone (the second strike)
      expect(poses.slice(0, -1).every((p) => p === 'back'), `slow ${slow}`).toBe(true);
      expect(poses.at(-1), `slow ${slow}`).toBe('strike');
    }
  });

  it('killed before the second strike, the warning goes with it and nothing lands', () => {
    const h = W.hero!; const m = start();
    run(1, () => W.projs.some((p) => p.k === 'rewind'));
    m.hp = 1; hitTarget(h, m, { mult: 1 }, 400);
    expect(m.dead).toBe(true);
    const hp0 = h.hp;
    run(A().again! + 0.2, pin(320, 222));
    expect(h.hp).toBe(hp0);
    expect(W.projs.some((p) => p.k === 'rewind')).toBe(false);
  });

  it('it walks up and starts the staff on its own', () => {
    const h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const e = mon('echo', 400); e.cd = 0;
    let wound = false; for (let i = 0; i < 4 * 60 && !wound; i++) { tick(STEP); wound = e.state === 'wind'; }
    expect(wound).toBe(true);
    expect(e.face).toBe(-1);
  });
});
