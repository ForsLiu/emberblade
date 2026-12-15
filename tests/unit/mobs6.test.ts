// BACKLOG 110 (SPEC M4 4., docs/ART.md 小怪的招式): 审判官 and the elite 夜魇 — their data, the chain's aim band and drag
// (hit movement, nothing locked), the mace up close, the inquisitor giving up, the wraith's elite rules (armored wind-ups
// and claw swing, a light hit does not stop it, a heavy one interrupts, launchable out of armor) and its ink pool.
// Categories, wind-up minimums, `noretreat` and the 挑天斩 launch cover them through the shared tests (attacks.test.ts,
// noretreat.test.ts, bandits.test.ts), which walk every kind in data/monsters.json.
import { startGuard } from '../../src/logic/guard';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { breakable, go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { blastZone, inEllipse, shotLane } from '../../src/logic/zones';
import type { BombProj, ChainProj, Mon } from '../../src/logic/types';

beforeEach(() => {
  fixSeed(5);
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
const LIGHT = { mult: 1, knock: 60, stun: 0.3 }, LIFT = { mult: 1, knock: 60, lift: 200, stun: 0.3 }, HEAVY = { mult: 1, knock: 60, stun: 0.3, heavy: true };

describe('data (SPEC M4 敌人总表, docs/ART.md 小怪)', () => {
  it('names, sizes, numbers; the inquisitor is a living person, the wraith an elite armored in its wind-up and swing', () => {
    const M = DEFAULT_DATA.monsters;
    expect([M.inquisitor.name, M.wraith.name]).toEqual(['审判官', '夜魇']);
    expect([M.inquisitor.body, M.wraith.body]).toEqual([[16, 40], [30, 44]]);
    expect([M.inquisitor.hp, M.inquisitor.atk, M.inquisitor.speed, M.wraith.hp, M.wraith.atk, M.wraith.speed]).toEqual([110, 18, 42, 520, 24, 34]);
    expect([M.inquisitor.living, M.inquisitor.elite, M.inquisitor.armor]).toEqual([true, undefined, undefined]);
    expect([M.wraith.elite, M.wraith.armor, M.wraith.brkStun, M.wraith.brkCd, M.wraith.living]).toEqual([true, ['wind', 'act'], 0.6, 4, undefined]);
    expect(M.wraith.lm).toBeGreaterThan(0);
  });

  it('the moves from the table', () => {
    const I = DEFAULT_DATA.monsters.inquisitor.attacks, X = DEFAULT_DATA.monsters.wraith.attacks;
    expect([I.chain.kind, I.mace.kind, X.claw.kind, X.pool.kind]).toEqual(['line', 'melee', 'sweep', 'area']);
    expect([I.chain.wind, I.chain.reach, I.chain.half, I.chain.pull, I.chain.hit.mult, I.chain.hit.knock]).toEqual([0.85, 150, 5, 60, 0.8, 0]);
    expect([I.mace.wind, I.mace.reach, I.mace.depth, I.mace.hit.mult, I.mace.hit.knock]).toEqual([0.45, 38, 12, 1.0, 120]);
    expect([X.claw.wind, X.claw.reach, X.claw.depth, X.claw.hit.mult, X.claw.hit.knock]).toEqual([0.7, 64, 20, 1.2, 150]);
    expect([X.pool.wind, X.pool.delay, X.pool.radius, X.pool.hit.mult, X.pool.hit.knock]).toEqual([0.6, 0.9, 30, 1.0, 100]);
    expect(I.mace.box![1]).toBe(I.mace.reach); expect(X.claw.box![1]).toBe(X.claw.reach);
  });
});

describe('审判官: the chain (aim band from the first frame, a hit drags the hero in), the mace up close', () => {
  const C = () => W.D.monsters.inquisitor.attacks.chain;
  /** An inquisitor at x 300 facing right, starting the chain now. */
  function start(x = 300): Mon { const m = mon('inquisitor', x); m.face = 1; m.cdir = 1; go(m, 'aim'); m.mv = 'chain'; return m; }

  it('from afar it lines up and swings the chain (direction locked); the chain flies only after the whole wind-up', () => {
    const h = W.hero!; h.x = 300; h.y = 222;
    const m = mon('inquisitor', 420); m.cd = 0; tick(STEP);
    expect([m.state, m.mv, m.cdir]).toEqual(['aim', 'chain', -1]);
    const t = run(2, () => W.projs.some((p) => p.k === 'chain'));
    expect(t + STEP).toBeGreaterThanOrEqual(C().wind - STEP / 2);
  });

  it('the band is the strip the chain covers: inside 0.97 × it is hit, outside 1.03 × (across, past the end) it is not', () => {
    const L = shotLane({ x: 300, y: 222, w: 16, cdir: 1 } as Mon, C()), len = L.x1 - L.x0, mid = (L.x0 + L.x1) / 2;
    expect([L.x0, L.x1, L.depth]).toEqual([308, 450, 5]);
    for (const [x, y, hit] of [
      [mid, 222 + L.depth * 0.97, true], [mid, 222 - L.depth * 0.97, true], [mid, 222 + L.depth * 1.03, false], [mid, 222 - L.depth * 1.03, false],
      [L.x0 + len * 0.97, 222, true], [L.x0 + len * 1.03, 222, false], [250, 222, false],
    ] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, hp0 = h.hp; h.x = x; h.y = y;
      start();
      run(C().wind + 0.6, () => { if (!W.projs.some((p) => p.k === 'chain' && (p as ChainProj).drag > 0)) pin(x, y)(); return h.hp < hp0; });
      expect(h.hp < hp0, `hero at ${x}, ${y}`).toBe(hit);
    }
  });
  it('a hit drags the hero `pull` px toward it, as a hit (nothing locked: the stagger is the hit\'s own); the band was drawn from the start', () => {
    const h = W.hero!; h.x = 430; h.y = 222; const hp0 = h.hp;
    start();
    run(C().wind + 0.5, () => { if (!W.projs.some((p) => p.k === 'chain' && (p as ChainProj).hitHero)) pin(430, 222)(); return h.hp < hp0; });
    expect(h.hp).toBeLessThan(hp0);
    const x0 = h.x; expect(x0).toBeCloseTo(430, 0);
    expect([h.state, h.stun]).toEqual(['hurt', C().hit.stun]);
    run(0.3, () => !W.projs.some((p) => p.k === 'chain'));
    expect(W.projs.some((p) => p.k === 'chain')).toBe(false);
    expect(x0 - h.x).toBeCloseTo(C().pull!, 0);
    // the drag is over inside the hit's own stagger, and the hero is free again when that ends
    expect(h.state).toBe('hurt');
    run(1, () => h.state !== 'hurt');
    expect(h.state).not.toBe('hurt');
    expect(runStats().maxLock).toBe(0);
  });

  it('格挡 held (BACKLOG 112): a chain from in front is blocked (20 %, guard.held), not a drag: the hero slides back', () => {
    const h = W.hero!; h.x = 430; h.y = 222; h.face = -1;
    startGuard(h); h.st = 0.5; inp.held.guard = true;
    start();
    run(C().wind + 0.5, () => runStats().guard.held > 0 || (h.state === 'guard' ? (h.st = Math.max(h.st, 0.5), false) : false));
    expect(runStats().guard.held).toBe(1);
    run(0.4, () => !W.projs.some((p) => p.k === 'chain'));
    expect(h.x).toBeGreaterThanOrEqual(430); expect(h.state).toBe('guard');
    inp.held.guard = false;
  });

  it('never dragged past the front of its body: a hero closer than `pull` ends up touching it', () => {
    const h = W.hero!; const hp0 = h.hp;
    start();
    const x = 340; run(C().wind + 0.5, () => { if (!W.projs.some((p) => p.k === 'chain' && (p as ChainProj).hitHero)) pin(x, 222)(); return h.hp < hp0; });
    expect(h.hp).toBeLessThan(hp0);
    run(0.3, () => !W.projs.some((p) => p.k === 'chain'));
    expect(h.x).toBeCloseTo(300 + 8 + h.w / 2, 5);
  });

  it('a hero already closer than touching (inside the band, by its body) is not dragged in at all', () => {
    for (const x of [310, 312]) {
      resetRun(); game.wave = 99;
      const h = W.hero!, hp0 = h.hp;
      start();
      run(C().wind + 0.5, () => { if (!W.projs.some((p) => p.k === 'chain' && (p as ChainProj).hitHero)) pin(x, 222)(); return h.hp < hp0; });
      expect(h.hp, `${x}`).toBeLessThan(hp0);
      run(0.3, () => !W.projs.some((p) => p.k === 'chain'));
      expect(h.x, `${x}`).toBeGreaterThanOrEqual(x - 1e-6);
    }
  });

  it('a dodged chain or one on an invincible hero drags nothing', () => {
    for (const how of ['dodge', 'inv'] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, x = 430, hp0 = h.hp;
      if (how === 'dodge') { W.D.growth.dodge.min = 0; W.D.growth.dodge.max = 0; } // every hit misses
      start();
      run(C().wind, pin(x, 222));
      run(0.5, () => { if (how === 'inv') h.inv = 1; return false; });
      expect([h.x, h.hp], how).toEqual([x, hp0]);
      expect(W.projs.some((p) => p.k === 'chain'), how).toBe(false);
    }
  });

  it('up close it brings the mace down (never backing off); just past the mace it steps in', () => {
    const h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const a = mon('inquisitor', 330); a.cd = 0; tick(STEP);
    expect([a.state, a.mv]).toEqual(['wind', 'mace']);
    resetRun(); game.wave = 99; game.god = true; W.hero!.x = 300; W.hero!.y = 222;
    const b = mon('inquisitor', 345); b.cd = 0;
    let swung = false, x0 = b.x;
    for (let i = 0; i < 3 * 60 && !swung; i++) { tick(STEP); swung = b.state === 'mace'; expect(b.x).toBeLessThanOrEqual(x0 + 1e-9); x0 = b.x; }
    expect(swung).toBe(true);
  });

  it('the mace hits in front inside its box and knocks the hero back', () => {
    const h = W.hero!; h.x = 330; h.y = 222; const hp0 = h.hp;
    const m = mon('inquisitor', 300); m.face = 1; go(m, 'wind'); m.mv = 'mace';
    run(1, () => h.hp < hp0 || pin(330, 222)() );
    expect(h.hp).toBeLessThan(hp0);
  });

  it('审判官认输后消失: at 0 HP it kneels for yieldKneel s, then goes in dust; the chain in flight goes with it', () => {
    const h = W.hero!; h.x = 300; h.y = 222;
    const m = start(500); m.face = -1; m.cdir = -1;
    run(C().wind + STEP * 2, () => W.projs.some((p) => p.k === 'chain'));
    m.hp = 1; hitTarget(h, m, { mult: 1, knock: 80, stun: 0.3 }, h.x);
    expect([m.dead, m.state]).toEqual([true, 'dead']);
    run(0.3); // past the hit-stop
    expect(W.projs.some((p) => p.k === 'chain')).toBe(false);
    run(2, () => m.end === 'yield');
    expect(m.end).toBe('yield');
    const t = run(2, () => !W.ents.includes(m));
    expect(W.ents.includes(m)).toBe(false);
    expect(t).toBeGreaterThanOrEqual(W.D.props.yieldKneel - STEP * 2);
  });
});

describe('夜魇 (elite): armor, interrupts, launch', () => {
  it('armored in both wind-ups and the claw swing; not when idle, walking or recovering', () => {
    const w = mon('wraith', 400);
    const at = (s: string) => { w.state = s; return statusOf(w); };
    expect([at('idle'), at('walk'), at('wind'), at('act'), at('recover'), at('interrupted')]).toEqual([null, null, 'armor', 'armor', null, null]);
  });

  it('a light hit in its wind-up does not stagger or launch it; a heavy one interrupts it (no pool is marked), then brkCd s of armor', () => {
    for (const mv of ['claw', 'pool']) {
      resetRun(); game.wave = 99;
      const M = W.D.monsters.wraith, w = mon('wraith', 400); go(w, 'wind'); w.mv = mv; w.st = 0.1;
      const hp0 = w.hp;
      hitTarget(W.hero!, w, LIGHT, 380); hitTarget(W.hero!, w, LIFT, 380);
      expect(w.hp).toBeLessThan(hp0);
      expect([w.state, w.z, w.vz], mv).toEqual(['wind', 0, 0]);
      expect(breakable(w)).toBe(true);
      hitTarget(W.hero!, w, HEAVY, 380);
      expect(w.state, mv).toBe('interrupted');
      expect(w.brkCd).toBe(M.brkCd);
      run(1);
      expect(W.projs.some((p) => p.k === 'bomb'), mv).toBe(false);
      go(w, 'wind'); w.mv = mv; expect(breakable(w)).toBe(false);
      hitTarget(W.hero!, w, HEAVY, 380); expect(w.state).toBe('wind');
    }
  });

  it('the claw swing cannot be interrupted; out of armor it can be launched, less than a skeleton', () => {
    const w = mon('wraith', 400); go(w, 'act'); w.mv = 'claw';
    expect(breakable(w)).toBe(false);
    hitTarget(W.hero!, w, HEAVY, 380); expect(w.state).toBe('act');
    resetRun(); game.wave = 99;
    const a = mon('wraith', 400), s = mon('skeleton', 600);
    hitTarget(W.hero!, a, LIFT, 380); hitTarget(W.hero!, s, LIFT, 580);
    expect([a.state, s.state]).toEqual(['air', 'air']);
    expect(a.vz).toBeLessThan(s.vz);
  });
});

describe('夜魇 attacks: shadow claws and the ink pool', () => {
  const P = () => W.D.monsters.wraith.attacks.pool;

  it('close up it sweeps its claws; farther off its eye narrows for the ink pool', () => {
    const h = W.hero!; h.x = 300; h.y = 222;
    const a = mon('wraith', 350); a.cd = 0; tick(STEP);
    expect([a.state, a.mv]).toEqual(['wind', 'claw']);
    const b = mon('wraith', 450); b.cd = 0; tick(STEP);
    expect([b.state, b.mv]).toEqual(['wind', 'pool']);
  });

  it('the claws hit in front and launch the hero', () => {
    const h = W.hero!; h.x = 350; h.y = 222; const hp0 = h.hp;
    const w = mon('wraith', 300); w.face = 1; go(w, 'wind'); w.mv = 'claw';
    run(1.2, () => w.state === 'recover');
    expect(h.hp).toBeLessThan(hp0);
    expect(h.z > 0 || h.state === 'air' || h.vz > 0).toBe(true);
  });

  it('the pool is marked under the hero at the end of the wind-up (armored, then recovering out of armor) and wells up `delay` s later', () => {
    const h = W.hero!; h.x = 450; h.y = 230; game.god = true;
    const w = mon('wraith', 300); w.face = 1; go(w, 'wind'); w.mv = 'pool';
    const t = run(2, () => W.projs.some((p) => p.k === 'bomb'));
    expect(t).toBeGreaterThanOrEqual(P().wind - STEP); expect(t).toBeLessThanOrEqual(P().wind + STEP * 1.5);
    const p = W.projs.find((q) => q.k === 'bomb') as BombProj;
    expect([p.pool, p.tx, p.ty, p.T]).toEqual([true, 450, 230, P().delay]);
    expect(w.state).toBe('recover'); expect(statusOf(w)).toBeNull();
    const t2 = run(2, () => !W.projs.includes(p));
    expect(t2).toBeGreaterThanOrEqual(P().delay! - STEP * 1.5); expect(t2).toBeLessThanOrEqual(P().delay! + STEP * 1.5);
  });

  it('pool: inside 0.97 × the marked circle it hits, outside 1.03 × it misses, a jump clears it', () => {
    for (const [ox, oy, z, inside] of [[0.97, 0, 0, true], [1.03, 0, 0, false], [-0.97, 0, 0, true], [-1.03, 0, 0, false], [0, 0.97, 0, true], [0, 1.03, 0, false], [0, -0.97, 0, true], [0, -1.03, 0, false], [0, 0, 30, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!; h.x = 450; h.y = 222;
      const w = mon('wraith', 300); w.face = 1; go(w, 'wind'); w.mv = 'pool';
      run(2, () => { pin(450, 222)(); return W.projs.some((p) => p.k === 'bomb'); });
      const p = W.projs.find((q) => q.k === 'bomb') as BombProj;
      const zn = blastZone(p.tx, p.ty, P());
      expect([zn.rx, zn.ry]).toEqual([P().radius, P().hitDepth]);
      const hx = zn.x + ox * zn.rx, hy = zn.y + oy * zn.ry;
      expect(inEllipse(zn, hx, hy)).toBe(inside || (ox === 0 && oy === 0));
      const hp0 = h.hp;
      run(P().delay! + 0.1, pin(hx, hy, z));
      expect(h.hp < hp0, `${ox}, ${oy}, z ${z}`).toBe(inside);
    }
  });
});
