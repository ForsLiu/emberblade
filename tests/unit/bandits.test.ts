// BACKLOG 31: 劫匪喽啰, 火枪劫匪 and 灰狼 — their data, the gunner's aim line (exactly where the bullet hits), the gun butt
// up close instead of backing off, every small monster can be launched by 挑天斩, and living people give up instead of crumbling.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { shotLane } from '../../src/logic/zones';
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

describe('new small monsters: data (BACKLOG 31, SPEC M2 新小怪)', () => {
  it('bandits are living people the size of the docs/ART.md card; wolves are not', () => {
    const M = DEFAULT_DATA.monsters;
    expect([M.bandit.name, M.gunner.name, M.wolf.name]).toEqual(['劫匪喽啰', '火枪劫匪', '灰狼']);
    expect([M.bandit.living, M.gunner.living, M.wolf.living]).toEqual([true, true, undefined]);
    expect([M.bandit.body, M.gunner.body, M.wolf.body]).toEqual([[16, 36], [16, 36], [28, 16]]);
    expect([M.slime.living, M.skeleton.living, M.imp.living]).toEqual([undefined, undefined, undefined]);
  });

  it('body size and knockback / launch multipliers come from data/monsters.json (Q3)', () => {
    for (const [k, M] of Object.entries(DEFAULT_DATA.monsters)) {
      const m = makeMon(k as MonKind, 300, 222);
      expect([k, m.w, m.h, m.km, m.lm]).toEqual([k, M.body[0], M.body[1], M.km, M.lm]);
    }
    W.D.monsters.wolf.body = [40, 20]; W.D.monsters.wolf.lm = 0.5;
    const w = makeMon('wolf', 300, 222); expect([w.w, w.h, w.lm]).toEqual([40, 20, 0.5]);
  });
});

describe('every small monster can be launched by 挑天斩 (SPEC M2: lm > 0)', () => {
  for (const kind of Object.keys(DEFAULT_DATA.monsters) as MonKind[]) {
    it(`${kind}: the hero's real 挑天斩 sends it into the air`, () => {
      const h = W.hero!; h.x = 300; h.y = 222; h.face = 1; h.mp = h.maxMp;
      const m = mon(kind, 300 + 20 + DEFAULT_DATA.monsters[kind as 'slime'].body[0] / 2);
      m.hp = m.maxHp = 1e6;
      press('rise');
      let airborne = false;
      run(0.6, () => (airborne = m.state === 'air' && m.z > 0));
      expect(airborne, kind).toBe(true);
    });
  }
});

describe('火枪劫匪 shot: the aim line is exactly where the bullet hits', () => {
  const S = () => W.D.monsters.gunner.attacks.shot;
  /** A gunner at x 300 facing right takes aim now; the hero stands at (x, y) and does nothing. Returns whether they got hit. */
  function shoot(x: number, y: number): boolean {
    const g = mon('gunner', 300); g.face = 1;
    const h = W.hero!; h.x = x; h.y = y; const hp0 = h.hp;
    go(g, 'aim'); g.cdir = 1;
    run(S().wind + 1);
    return h.hp < hp0;
  }
  const L = () => { const g = makeMon('gunner', 300, 222); g.cdir = 1; return shotLane(g, S()); };

  it('the line runs from the muzzle to the reach, `half` px either side', () => {
    expect(L()).toEqual({ x0: 308, x1: 300 + (S().reach ?? 0), y: 222, depth: S().half });
    expect(S().kind).toBe('line');
    expect(S().wind).toBeGreaterThanOrEqual(0.8); // 远程直线 floor, from the line first drawn to the bullet
  });

  it('inside 0.97 × the line hits, outside 1.03 × misses (above, below, past the end, behind)', () => {
    const half = S().half ?? 0, reach = S().reach ?? 0;
    for (const [x, y, hit] of [
      [400, 222 + half * 0.97, true], [400, 222 - half * 0.97, true], [400, 222 + half * 1.03, false], [400, 222 - half * 1.03, false],
      [300 + reach * 0.97, 222, true], [300 + reach * 1.03, 222, false], [240, 222, false],
    ] as const) {
      resetRun(); game.wave = 99;
      expect(shoot(x, y), `hero at ${x}, ${y}`).toBe(hit);
    }
  });

  it('the line is fixed from the first frame of the aim: it does not follow the hero; the shot comes after the whole aim', () => {
    const g = mon('gunner', 300); g.face = 1; const h = W.hero!; h.x = 420; h.y = 222;
    go(g, 'aim'); g.cdir = 1; const lane0 = shotLane(g, S());
    h.x = 200; h.y = 240; run(0.3);
    expect(shotLane(g, S())).toEqual(lane0);
    expect(W.projs.some((p) => p.k === 'shot')).toBe(false);
    const t = run(1, () => W.projs.some((p) => p.k === 'shot'));
    expect(0.3 + t).toBeGreaterThanOrEqual(S().wind - STEP / 2);
    const p = W.projs.find((q) => q.k === 'shot'); expect(p && p.k === 'shot' && p.lane).toEqual(lane0);
  });

  it('the bullet hits once', () => {
    const h = W.hero!, hp0 = h.hp;
    expect(shoot(380, 222)).toBe(true);
    expect(hp0 - h.hp).toBeLessThan(W.D.monsters.gunner.atk * 1.4 * 1.2); // one hit, not two
    expect(W.projs.some((p) => p.k === 'shot')).toBe(false);
  });

  it('the shot only starts inside the line, so it lines up until the line covers the hero', () => {
    const S0 = S(); expect(S0.depth ?? 0).toBeLessThanOrEqual(S0.half ?? 0);
    for (const dy of [0, 4, 7, 9, 14]) {
      resetRun(); game.wave = 99;
      const g = mon('gunner', 300); g.cd = 0; const h = W.hero!; h.x = 450; h.y = 222 + dy; const hp0 = h.hp;
      run(4);
      expect(h.hp, `dy ${dy}`).toBeLessThan(hp0);
    }
  });

  it('it aims on its own when the hero is in range and lined up', () => {
    const g = mon('gunner', 300); g.cd = 0; const h = W.hero!; h.x = 450; h.y = 224;
    run(0.2);
    expect(g.state).toBe('aim');
  });
});

describe('火枪劫匪 up close: no backing off, the gun butt instead', () => {
  for (const d of [12, 30, 50]) it(`hero ${d} px away: it stays or steps in and drives the stock forward`, () => {
    const h = W.hero!; h.x = 400; h.y = 222; const hp0 = h.hp;
    const g = mon('gunner', 400 + d); g.cd = 0;
    let butt = false, aimed = false, farthest = d; // from where the hero stood (the butt knocks the hero back)
    for (let i = 0; i < 2 * 60; i++) {
      tick(STEP);
      butt ||= g.state === 'butt'; aimed ||= g.state === 'aim';
      farthest = Math.max(farthest, Math.abs(g.x - 400));
    }
    expect({ butt, aimed }).toEqual({ butt: true, aimed: false });
    expect(farthest).toBeLessThanOrEqual(d + 1);
    expect(h.hp).toBeLessThan(hp0);
  });
});

describe('灰狼 pounce', () => {
  it('a pack of three each throw themselves at the hero and hit', () => {
    const h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const ws = [mon('wolf', 420, 210), mon('wolf', 440, 222), mon('wolf', 180, 236)];
    for (const w of ws) w.cd = 0;
    const lunged = new Set<Mon>(), taken0 = game.stats.dmgTaken;
    for (let i = 0; i < 6 * 60; i++) { tick(STEP); for (const w of ws) if (w.state === 'lunge') lunged.add(w); }
    expect(lunged.size).toBe(3);
    expect(game.stats.dmgTaken).toBeGreaterThan(taken0);
  });
});

describe('living people give up (docs/ART.md 认输)', () => {
  it('a bandit at 0 HP lands, kneels for yieldKneel s, then is gone in gray-brown dust; it still drops gold; no embers', () => {
    const h = W.hero!; h.x = 300; h.y = 222;
    const b = mon('bandit', 330); b.hp = 1; W.items = []; W.parts = [];
    hitTarget(h, b, { mult: 1, knock: 80, stun: 0.3 }, h.x);
    expect([b.dead, b.state]).toEqual([true, 'dead']);
    expect(W.items.some((it) => it.k === 'gold')).toBe(true);
    // in the air it is not kneeling yet
    tick(STEP); expect(b.end).toBe('');
    run(2, () => b.end === 'yield');
    expect(b.end).toBe('yield'); expect(b.z).toBe(0);
    // kneeling: not a foe any more, hits pass through, it does not hold up the room
    expect(hitTarget(h, b, { mult: 1 }, h.x)).toBe(false);
    expect(W.ents.some((e) => !e.dead && e.team === 1)).toBe(false);
    W.parts = [];
    const t = run(2, () => !W.ents.includes(b));
    expect(t).toBeGreaterThanOrEqual(W.D.props.yieldKneel - STEP * 2);
    expect(t).toBeLessThan(W.D.props.yieldKneel + 0.1);
    expect(W.parts.filter((p) => p.t === 'ember')).toEqual([]);
    expect(W.parts.filter((p) => p.t === 'dust').length).toBeGreaterThan(10);
  });

  it('the gunner gives up the same way; a wolf (not living) crumbles into embers as before', () => {
    const h = W.hero!; h.x = 300; h.y = 222;
    const gn = mon('gunner', 330), w = mon('wolf', 280); gn.hp = 1; w.hp = 1;
    hitTarget(h, gn, { mult: 1 }, h.x); hitTarget(h, w, { mult: 1 }, h.x + 100);
    run(1.2);
    expect(gn.end).toBe('yield');
    expect(w.end).toBe('');
    expect(W.ents.includes(w)).toBe(false);
  });

  it('a room with only kneeling bandits left moves on to the next wave', () => {
    resetRun(); // real waves: 黑泥洼's first room, swapped for one bandit
    W.D.dungeons[0].rooms[0] = [[['bandit', 1]], [['slime', 1]]];
    resetRun(); game.god = true;
    run(1.5, () => W.ents.some((e) => e.kind === 'bandit'));
    const b = W.ents.find((e) => e.kind === 'bandit')!; b.state = 'idle'; b.inv = 0; b.hp = 1;
    hitTarget(W.hero!, b, { mult: 1 }, W.hero!.x);
    run(2.5, () => W.ents.some((e) => e.kind === 'slime'));
    expect(W.ents.some((e) => e.kind === 'slime')).toBe(true);
  });
});
