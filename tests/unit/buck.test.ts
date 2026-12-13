// BACKLOG 29: “火桶”巴克. The `lob` executor (kegs thrown at once, their blast circles drawn from the moment they leave the
// hand, hits exactly inside them); 火桶落地 is the shock ring with a jump; on a first clear he kneels and yields (d2.yield),
// then runs out of the room to the right (d2.flee) with the hero free to move, and only then does the star core (旋刃)
// fly in; a replay is a star shade.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { storyLine } from '../../src/logic/story';
import { corePos } from '../../src/logic/absorb';
import { blastZone, inEllipse, ringZone } from '../../src/logic/zones';
import type { BombProj, Mon } from '../../src/logic/types';

function fresh(cleared = 0, dungeon = 1): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(42); resetRun();
}
/** Steps up to `sec` s, calling `each` after every step; returns the time stepped (up to and including the step where `each` said stop). */
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const BUCK = () => W.D.bosses.buck.attacks;
const kegs = (): BombProj[] => W.projs.filter((p): p is BombProj => p.k === 'bomb');

/** 巴克 standing at (x, y), idle, cooldown held; the room's waves are done. */
function buck(x = 560, y = 222): Mon {
  resetRun(); game.wave = 99;
  const b = makeMon('boss', x, y, 'buck'); b.state = 'idle'; b.inv = 0; b.cd = 99; W.ents.push(b); game.boss = b; return b;
}
function start(b: Mon, mv: string, rage = false): void { b.phase = rage ? 2 : 1; go(b, 'wind'); b.mv = mv; }

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); });

describe('lob: thrown kegs', () => {
  it('nothing is in the air or on the ground during the aim; at release every circle is drawn where its keg lands, `spread` apart around the hero', () => {
    for (const [mv, rage] of [['keg', false], ['keg', true], ['kegs3', true]] as const) {
      const A = BUCK()[mv], b = buck(), h = W.hero!; h.x = 300; h.y = 222; game.god = true;
      start(b, mv, rage);
      const wind = rage ? A.rageWind ?? A.wind : A.wind;
      const tAim = run(3, () => kegs().length > 0);
      expect(tAim, `${mv} rage=${rage}: aim before release`).toBeGreaterThanOrEqual(wind - STEP / 2);
      expect(tAim).toBeGreaterThanOrEqual(0.5);
      const ks = kegs();
      expect(ks.length).toBe(A.count);
      expect(ks.every((k) => k.keg && k.tag === `buck.${mv}`)).toBe(true);
      const xs = ks.map((k) => k.tx).sort((a, c) => a - c);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(A.spread!, 6);
      const mid = (xs[0] + xs[xs.length - 1]) / 2;
      expect(Math.abs(mid - h.x)).toBeLessThanOrEqual(A.jitter![0] + 1e-6);
      // release to blast is at least the PILLARS 远程落点 minimum (the circle shows all that time)
      const tFly = run(3, () => kegs().length === 0);
      expect(tFly).toBeGreaterThanOrEqual(0.9 - STEP / 2);
      expect(A.delay).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('hits inside the drawn circle (0.97), misses just outside (1.03), across and along, and a jump clears it', () => {
    for (const mv of ['keg', 'kegs3'] as const) {
      const A = BUCK()[mv];
      for (const [ox, oy, z, hit] of [[0.97, 0, 0, true], [1.03, 0, 0, false], [-0.97, 0, 0, true], [-1.03, 0, 0, false], [0, 0.97, 0, true], [0, 1.03, 0, false], [0, -0.97, 0, true], [0, -1.03, 0, false], [0, 0, (A.top ?? 0) + 1, false]] as const) {
        const b = buck(), h = W.hero!; h.x = 300; h.y = 222; start(b, mv, true);
        run(2, () => kegs().length > 0);
        const k = kegs()[kegs().length - 1], Z = blastZone(k.tx, k.ty, A);
        expect([Z.rx, Z.ry]).toEqual([A.radius, A.hitDepth]);
        const hx = Z.x + ox * Z.rx, hy = Z.y + oy * Z.ry, hp0 = h.hp;
        expect(inEllipse(Z, hx, hy)).toBe(Math.abs(ox) < 1 && Math.abs(oy) < 1);
        run(2, () => { h.x = hx; h.y = hy; h.z = z; h.vz = 0; h.vx = 0; h.vy = 0; return kegs().length === 0; });
        expect(h.hp < hp0, `${mv} at (${ox}, ${oy}), z ${z}`).toBe(hit);
      }
    }
  });

  it('连环火桶: the gap between two circles is safe, and a hit counts under the move', () => {
    const A = BUCK().kegs3, b = buck(), h = W.hero!; h.x = 300; h.y = 222; start(b, 'kegs3', true);
    run(2, () => kegs().length > 0);
    const xs = kegs().map((k) => k.tx).sort((a, c) => a - c), y = kegs()[0].ty, hp0 = h.hp;
    expect(A.spread! - 2 * A.radius!).toBeGreaterThan(h.w); // room to stand between
    run(2, () => { h.x = (xs[0] + xs[1]) / 2; h.y = y; h.vx = 0; h.vy = 0; return kegs().length === 0; });
    expect(h.hp).toBe(hp0);
    const b2 = buck(); h.x = 300; h.y = 222; start(b2, 'kegs3', true);
    run(2, () => kegs().length > 0);
    const k = kegs()[1];
    run(2, () => { h.x = k.tx; h.y = k.ty; h.vx = 0; h.vy = 0; return kegs().length === 0; });
    expect(runStats().bossMoves['buck.kegs3']?.hits).toBe(1);
  });

  it('火桶落地 is the shock ring with a jump: in reach (0.97) hit, just out (1.03) not, a jump clears it', () => {
    const A = BUCK().bigkeg;
    for (const [sr, z, hit] of [[0.97, 0, true], [1.03, 0, false], [-0.97, 0, true], [0.5, 40, false]] as const) {
      const b = buck(), h = W.hero!; start(b, 'bigkeg');
      const R = ringZone(b.x, b.y, A), hx = R.x + sr * R.rx, hp0 = h.hp; let jumped = false;
      run(4, () => { h.x = hx; h.y = b.y; h.z = z; h.vz = 0; h.vx = 0; h.vy = 0; jumped ||= b.z > 0; return b.state === 'recover' && !W.projs.some((p) => p.k === 'ring'); });
      expect(jumped).toBe(true);
      expect(h.hp < hp0, `ring at ${sr}, z ${z}`).toBe(hit);
    }
  });
});

/** Boss room of 旧矿坑, 巴克 knocked out with one hit, the rest of the room too. */
function beatBuck(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  for (const m of W.ents) {
    for (let i = 0; i < 600 && m.state === 'spawn'; i++) tick(STEP);
    if (m === b) { W.hero!.x = b.x - 40; W.hero!.y = b.y; }
    m.hp = 1; hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x);
  }
  expect(b.dead).toBe(true);
  return b;
}

describe('巴克: first clear, he yields and runs off', () => {
  it('kneels and says d2.yield, then runs right saying d2.flee, gone out of the room; only then the star core (旋刃)', () => {
    fresh(1, 1);
    const b = beatBuck(), said: string[] = [];
    expect(b.end).toBe('yield');
    // the core was knocked out of the keg's hoop: it lies on the floor where he fell, waiting
    expect(game.absorb).toMatchObject({ key: 'spin', on: false, rest: true });
    const p0 = corePos()!; expect(p0.z).toBeLessThan(10);
    let fleeAt = -1, goneAt = -1, coreAt = -1, t = 0, lastX = b.x;
    run(16, () => {
      t += STEP;
      const q = game.talk[0]; if (q && said[said.length - 1] !== q.key) { said.push(q.key); expect(q.ent).toBe(b); }
      if (fleeAt < 0 && b.end === 'flee') fleeAt = t;
      if (b.end === 'flee') { expect(b.x).toBeGreaterThanOrEqual(lastX); lastX = b.x; } // only towards the exit on the right
      if (goneAt < 0 && !W.ents.includes(b)) goneAt = t;
      if (coreAt < 0 && game.absorb?.on) coreAt = t;
    });
    expect(said.filter((k) => k !== 'd2.buck')).toEqual(['d2.yield', 'd2.flee']);
    expect(fleeAt).toBeGreaterThanOrEqual(W.D.props.yieldKneel);
    expect(goneAt).toBeGreaterThan(fleeAt);
    expect(b.x).toBeGreaterThan(ROOM.w);
    expect(coreAt).toBeGreaterThanOrEqual(goneAt); // the core waits until he is gone
    expect(game.card?.key ?? game.learned).toBe('spin');
    expect(save.flags.rescued.buck).toBeUndefined(); // he is not lit up: nobody rescued, nothing counted as lit
    expect(runStats().lit).toBe(0);
  });

  it('kegs still in the air when he falls go out: a won fight never ends with the hero hurt by them (playtest 29)', () => {
    const b = buck(), h = W.hero!; h.x = 300; h.y = 222; start(b, 'kegs3', true);
    run(2, () => kegs().length > 0);
    expect(kegs().length).toBe(3);
    const k = kegs()[1];
    b.hp = 1; hitTarget(h, b, { mult: 1 }, h.x);
    expect(b.dead).toBe(true);
    const hp1 = h.hp; // the kill's EXP can level up and refill HP to a higher maximum (BACKLOG 63): kegs must not take any of it
    run(2, () => { h.x = k.tx; h.y = k.ty; h.vx = 0; h.vy = 0; });
    expect(kegs().length).toBe(0);
    expect(h.hp).toBe(hp1);
  });

  it('he yields and leaves only after his HP is 0', () => {
    fresh(1, 1); skipToRoom(rooms().length - 1);
    const b = game.boss!; game.god = true;
    run(30, () => { if (b.end === 'flee' || b.end === 'yield') expect(b.hp).toBeLessThanOrEqual(0); });
    expect(b.dead).toBeFalsy();
  });

  it('the hero can move all through the yield and the run-off; the only lock is the star core (maxLock)', () => {
    fresh(1, 1); beatBuck();
    const h = W.hero!; let moved = 0, locked = 0, before = 0;
    run(16, () => {
      const x = h.x; keys.ArrowLeft = h.x > 200; keys.ArrowRight = h.x <= 200; tick(0);
      if (game.absorb?.on) locked++; else { if (h.x !== x || h.state === 'walk') moved++; if (!game.card) before++; }
    });
    keys.ArrowLeft = false; keys.ArrowRight = false;
    expect(moved).toBeGreaterThan(5 * 60); // seconds of free movement while he yields and runs off
    expect(locked / 60).toBeLessThanOrEqual(W.D.absorb.lock + 0.05);
    expect(runStats().maxLock).toBeGreaterThan(W.D.absorb.lock - 0.1);
    expect(runStats().maxLock).toBeLessThanOrEqual(W.D.absorb.lock + 0.1);
    expect(before).toBeGreaterThan(0);
  });

  it('his lines are in story.json, said by him', () => {
    const B = DEFAULT_DATA.bosses.buck;
    expect([B.enter, B.endLines, B.fleeLines]).toEqual(['d2.buck', ['d2.yield'], ['d2.flee']]);
    for (const k of ['d2.buck', 'd2.yield', 'd2.flee']) expect(storyLine(k)?.who, k).toBe('buck');
  });
});

describe('巴克: replay', () => {
  it('is a star shade that shatters: no lines, no run-off, no core', () => {
    fresh(2, 1);
    const b = beatBuck();
    expect([b.shade, b.end]).toEqual([true, 'shatter']);
    run(3);
    expect(W.ents.includes(b)).toBe(false);
    expect(game.talk.length).toBe(0);
    expect(game.absorb).toBeNull();
  });
});
