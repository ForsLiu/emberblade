// BACKLOG 19 / docs/PILLARS.md 怪物和首领的设计规则: every monster attack has a category and a wind-up no shorter than the
// table in PILLARS.md, in the data and in play; the warning drawn on the ground is exactly the area that hits.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { ATTACK_CATS, clone, DEFAULT_DATA, GameDataSchema, type Attack, type AttackCat } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { warnings, type Warn } from '../../src/logic/warnings';
import type { Mon } from '../../src/logic/types';

/** The PILLARS.md table row each category stands for. */
const ROW: Record<AttackCat, string> = { melee: '近身单体', meleeWide: '近身大范围', projectile: '远程投射物', line: '远程直线', landing: '远程落点', screen: '全屏或接近全屏' };

/** Minimum wind-up per category, read from the table in docs/PILLARS.md so the two can never drift apart. */
function minimums(): Record<AttackCat, number> {
  const md = readFileSync(new URL('../../docs/PILLARS.md', import.meta.url), 'utf8');
  const out = {} as Record<AttackCat, number>;
  for (const c of ATTACK_CATS) {
    const line = md.split('\n').find((l) => l.startsWith('| ' + ROW[c]));
    const m = line?.match(/(\d+(?:\.\d+)?) 秒/);
    if (!m) throw new Error(`docs/PILLARS.md 下限表里没有“${ROW[c]}”这一行`);
    out[c] = Number(m[1]);
  }
  return out;
}
const MIN = minimums();
const D = GameDataSchema.parse(DEFAULT_DATA);
const ALL: [string, Attack][] = Object.entries(D.monsters).flatMap(([k, m]) => Object.entries(m.attacks as Record<string, Attack>).map(([a, v]) => [`${k}.${a}`, v] as [string, Attack]));

beforeEach(() => {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, bot: false });
  for (const k in inp.held) inp.held[k] = false;
});
afterEach(() => { fixSeed(null); });

describe('wind-up minimums in the data (docs/PILLARS.md 下限表)', () => {
  it('reads all six rows of the table', () => {
    expect(MIN).toEqual({ melee: 0.35, meleeWide: 0.6, projectile: 0.5, line: 0.8, landing: 0.9, screen: 1.2 });
  });
  it('every monster has at least one attack and every attack has a category', () => {
    for (const m of Object.values(D.monsters)) expect(Object.keys(m.attacks).length).toBeGreaterThan(0);
    for (const [name, a] of ALL) expect(ATTACK_CATS, name).toContain(a.cat);
  });
  it('no wind-up, in rage or not, is shorter than its category allows', () => {
    for (const [name, a] of ALL) {
      // landing attacks count from raising the bomb to the blast (BACKLOG 18: 从抬手到爆炸)
      const fuse = a.cat === 'landing' ? (a as Attack & { fuse: number }).fuse : 0;
      for (const w of [a.wind, a.windRage ?? a.wind]) expect(w + fuse, name).toBeGreaterThanOrEqual(MIN[a.cat]);
    }
  });
  it('a thrown bomb is in the air at least as long as a landing attack needs, since it blasts the spot it lands on', () => {
    expect(D.monsters.imp.attacks.throw.flight).toBeGreaterThanOrEqual(MIN.landing);
  });
  it('a broken wind-up fails the data check (the test is not toothless)', () => {
    const bad = clone(DEFAULT_DATA); (bad.monsters.boss.attacks.charge as { cat?: string }).cat = 'fast';
    expect(GameDataSchema.safeParse(bad).success).toBe(false);
  });
});

/** Sets up one monster next to an idle hero who cannot die, already in `state` (a wind-up). */
function setup(kind: Mon['kind'], dx: number, state: string, rage = false): Mon {
  fixSeed(3); resetRun();
  const h = W.hero!; h.x = 520; h.y = 222; h.inv = 0;
  const m = makeMon(kind, h.x - dx, h.y); m.inv = 0; m.face = 1; m.cdir = 1; m.cd = 99; if (rage) { m.phase = 2; m.hp = m.maxHp * 0.3; }
  go(m, state); W.ents.push(m); game.wave = 99;
  return m;
}
/** Seconds until the hero first takes damage (or `limit`). */
function timeToHit(limit = 4): number {
  const d0 = game.stats.dmgTaken;
  for (let t = 0; t < limit; t += STEP) { tick(STEP); if (game.stats.dmgTaken > d0) return t + STEP; }
  return Infinity;
}

describe('wind-ups in play are at least as long as the data says', () => {
  const cases: [string, Mon['kind'], number, string, number, boolean][] = [
    ['slime bite', 'slime', 20, 'wind', MIN.melee, false],
    ['skeleton slash', 'skeleton', 30, 'wind', MIN.melee, false],
    ['imp smash (raise to blast)', 'imp', 20, 'smash', MIN.landing, false],
    ['boss swing', 'boss', 50, 'swingW', MIN.meleeWide, false],
    ['boss swing in rage', 'boss', 50, 'swingW', MIN.meleeWide, true],
    ['boss charge', 'boss', 60, 'chargeW', MIN.line, false],
    ['boss charge in rage', 'boss', 60, 'chargeW', MIN.line, true],
    ['boss stomp ring', 'boss', 12, 'stompW', MIN.screen, false],
    ['boss stomp ring in rage', 'boss', 12, 'stompW', MIN.screen, true],
  ];
  for (const [name, kind, dx, state, min, rage] of cases) it(`${name}: ≥ ${min} s from the wind-up to the hit`, () => {
    setup(kind, dx, state, rage);
    const t = timeToHit();
    expect(t, name).toBeLessThan(Infinity);
    expect(t, name).toBeGreaterThanOrEqual(min - 1e-9);
  });
  it('imp throw: aims ≥ 0.5 s, then the bomb flies ≥ 0.9 s before it blasts', () => {
    setup('imp', 120, 'throw');
    let t = 0; while (!W.projs.some((p) => p.k === 'bomb')) { tick(STEP); t += STEP; }
    expect(t).toBeGreaterThanOrEqual(MIN.projectile - 1e-9);
    // the throw's own tick already moved the bomb once
    let f = STEP; while (W.projs.some((p) => p.k === 'bomb')) { tick(STEP); f += STEP; }
    expect(f).toBeGreaterThanOrEqual(MIN.landing - 1e-9);
  });
});

/** Runs until no projectile is left and the monster is back out of its attack; true if the hero took damage. */
function hitDuring(m: Mon, limit = 4): boolean {
  const d0 = game.stats.dmgTaken;
  for (let t = 0; t < limit; t += STEP) { tick(STEP); if (game.stats.dmgTaken > d0) return true; if (!W.projs.length && (m.state === 'recover' || m.state === 'idle')) break; }
  return false;
}
/** Runs until a warning of `kind` has shown and gone; returns the last one drawn. */
function lastWarning(kind: Warn['kind'], limit = 3): Warn {
  let last: Warn | undefined;
  for (let t = 0; t < limit; t += STEP) { const w = warnings().find((x) => x.kind === kind); if (w) last = w; else if (last) return last; tick(STEP); }
  throw new Error('no ' + kind + ' warning');
}

describe('the ground warning is exactly the area that hits (docs/PILLARS.md 预警画出来的范围，就是实际的判定范围)', () => {
  it('bomb blast: hit inside the marker, missed outside (slammed and thrown bombs)', () => {
    let checked = 0;
    for (const dx of [-36, -31, -29, -20, -10, 0, 10, 20, 29, 31, 36]) for (const dy of [-16, -13, -7, 0, 7, 13, 16]) {
      for (const how of ['smash', 'throw'] as const) {
        const m = setup('imp', how === 'smash' ? 30 : 140, how);
        const h = W.hero!; let w: Warn | undefined;
        while (!w) { tick(STEP); w = warnings().find((x) => x.kind === 'blast'); }
        if (w.kind !== 'blast') throw new Error();
        const sx = w.x + dx, sy = w.y + dy, e = ((sx - w.x) / w.rx) ** 2 + ((sy - w.y) / w.ry) ** 2;
        if (Math.abs(e - 1) < 0.08) continue; // on the outline itself
        h.x = sx; h.y = sy; h.vx = 0; h.vy = 0;
        if (sy < 186 || sy > 258) continue; // outside the walkable band
        expect(hitDuring(m), `${how} ${dx},${dy}`).toBe(e < 1);
        expect(W.projs.length).toBe(0);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('boss charge: hit when the hero overlaps the aim line, missed outside it', () => {
    let checked = 0;
    for (const off of [-30, -10, 5, 40, 120, 200, 280, 310, 330, 360]) for (const dy of [-24, -19, -17, -8, 0, 8, 17, 19, 24]) {
      const m = setup('boss', 0, 'chargeW'); const h = W.hero!; h.x = m.x + 400; // pull the aim to the right during the wind-up
      const w = lastWarning('lane'); if (w.kind !== 'lane') throw new Error();
      expect(m.state).toBe('charge');
      h.x = m.x + off; h.y = m.y + dy; h.vx = 0; h.vy = 0;
      if (h.y < 186 || h.y > 258) continue;
      const lo = h.x - h.w / 2, hi = h.x + h.w / 2;
      if (Math.abs(hi - w.x0) < 1.5 || Math.abs(lo - w.x1) < 1.5 || Math.abs(Math.abs(dy) - w.depth) < 1.5) continue; // on the line's edge
      const inside = hi >= w.x0 && lo <= w.x1 && Math.abs(dy) <= w.depth;
      expect(hitDuring(m), `off ${off} dy ${dy} lane ${w.x0.toFixed(1)}–${w.x1.toFixed(1)}`).toBe(inside);
      checked++;
    }
    expect(checked).toBeGreaterThan(40);
  });

  it('imp smash: the slam spot is marked from the first wind-up frame, ≥ 0.9 s before the blast, and stays put', () => {
    const m = setup('imp', 20, 'smash'); const h = W.hero!;
    tick(STEP);
    const w = warnings().find((x) => x.kind === 'blast'); if (!w || w.kind !== 'blast') throw new Error('no slam mark');
    h.x = m.x - 40; // the hero steps behind the imp: the marked spot does not follow
    let t = STEP, last: Warn = w;
    while (warnings().length) { const now = warnings()[0]; expect([now.kind, now.kind === 'blast' && now.x]).toEqual(['blast', w.x]); last = now; tick(STEP); t += STEP; }
    expect(last.k).toBeCloseTo(1, 1);
    expect(t).toBeGreaterThanOrEqual(MIN.landing - 1e-9);
  });

  it('the shock ring reaches exactly the warned distance along the floor', () => {
    const R = W.D.monsters.boss.attacks.stomp.ring;
    for (const [d, hit] of [[R.max + R.width - 1, true], [R.max + R.width + 1, false]] as const) {
      const m = setup('boss', 0, 'stompW'); const h = W.hero!; h.x = m.x + 300;
      const w = lastWarning('ring'); if (w.kind !== 'ring') throw new Error();
      h.x = w.x + d; h.y = w.y;
      expect(hitDuring(m), `at ${d}`).toBe(hit);
    }
  });

  it('the charge lane stops short of the wall exactly where the charge stops', () => {
    const m = setup('boss', 0, 'chargeW'); m.x = 900; const h = W.hero!; h.x = 1020;
    const w = lastWarning('lane'); if (w.kind !== 'lane') throw new Error();
    while (m.state === 'charge') tick(STEP);
    const C = W.D.monsters.boss.attacks.charge;
    expect(m.x).toBeCloseTo(w.x1 - C.box[1], 3);
  });

  it('boss shock ring: hits a grounded hero anywhere inside the warning, never outside', () => {
    let checked = 0;
    for (const dx of [-230, -212, -206, -150, -60, -20, 20, 60, 150, 206, 212, 230]) for (const dy of [-34, -20, 0, 20, 34]) {
      const m = setup('boss', 0, 'stompW'); const h = W.hero!; h.x = m.x + 300;
      const w = lastWarning('ring'); if (w.kind !== 'ring') throw new Error();
      expect(W.projs.some((p) => p.k === 'ring' && p.x === w.x && p.y === w.y)).toBe(true);
      h.x = w.x + dx; h.y = w.y + dy; h.vx = 0; h.vy = 0;
      if (h.y < 186 || h.y > 258 || h.x < 14 || h.x > 1026) continue;
      const e = Math.hypot(dx / w.rx, dy / w.ry);
      if (Math.abs(e - 1) < 0.03) continue;
      expect(hitDuring(m), `${dx},${dy}`).toBe(e < 1);
      checked++;
    }
    expect(checked).toBeGreaterThan(30);
  });

  it('boss shock ring: a hero in the air when it passes is not hit (the dodge stays)', () => {
    const m = setup('boss', 0, 'stompW'); const h = W.hero!; h.x = m.x + 300;
    lastWarning('ring'); h.x = m.x + 100; h.y = m.y;
    const d0 = game.stats.dmgTaken;
    while (W.projs.length) { h.z = 12; h.vz = 0; tick(STEP); }
    expect(game.stats.dmgTaken).toBe(d0);
  });
});
