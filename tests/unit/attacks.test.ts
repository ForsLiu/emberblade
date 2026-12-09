// BACKLOG 19: every monster attack lives in data/monsters.json with its category; wind-ups meet the docs/PILLARS.md
// minimum table; the ground warnings (logic/zones.ts, drawn by render/warnings.ts) are exactly where the attacks hit.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { G, STEP } from '../../src/logic/consts';
import { ATTACK_KINDS, clone, DEFAULT_DATA, type AttackData, type AttackKind } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { smashBomb, throwBomb } from '../../src/logic/projectiles';
import { fixSeed } from '../../src/logic/rng';
import { blastZone, chargeLane, inEllipse, ringZone, smashX } from '../../src/logic/zones';
import type { Mon } from '../../src/logic/types';

/** The minimum wind-up per category, read from the table in docs/PILLARS.md (怪物和首领的设计规则). */
function pillarsMinimums(): Record<AttackKind, number> {
  const names: Record<string, AttackKind> = { 近身单体: 'melee', 近身大范围: 'sweep', 远程投射物: 'projectile', 远程直线: 'line', 远程落点: 'area', 全屏或接近全屏: 'screen' };
  const out: Partial<Record<AttackKind, number>> = {};
  for (const line of fs.readFileSync('docs/PILLARS.md', 'utf8').split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    const kind = names[(cells[1] ?? '').replace(/（.*）/, '')];
    if (kind) out[kind] = Number(/([\d.]+) 秒/.exec(cells[3])![1]);
  }
  return out as Record<AttackKind, number>;
}
const MIN = pillarsMinimums();
const attacks = (): [string, AttackData][] =>
  Object.entries(DEFAULT_DATA.monsters).flatMap(([kind, m]) => Object.entries(m.attacks).map(([name, a]) => [`${kind}.${name}`, a] as [string, AttackData]));

describe('attack data (BACKLOG 19)', () => {
  it('the PILLARS table has all six categories', () => {
    expect(MIN).toEqual({ melee: 0.35, sweep: 0.6, projectile: 0.5, line: 0.8, area: 0.9, screen: 1.2 });
    expect(Object.keys(MIN).sort()).toEqual([...ATTACK_KINDS].sort());
  });

  it('every monster and boss attack is in the data, with a category', () => {
    expect(attacks().map(([n, a]) => `${n}:${a.kind}`)).toEqual([
      'slime.bite:melee', 'skeleton.slash:melee', 'imp.throw:projectile', 'imp.smash:area',
      'boss.swing:sweep', 'boss.charge:line', 'boss.stomp:screen',
    ]);
  });

  it('wind-ups (rage ones too) are not below the PILLARS minimum for their category', () => {
    for (const [n, a] of attacks()) for (const wind of [a.wind, a.rageWind ?? a.wind]) {
      const delay = a.delay ?? 0;
      if (a.kind === 'projectile') {
        expect(wind, `${n}: aim before release`).toBeGreaterThanOrEqual(MIN.projectile);
        // a projectile that bursts on a landing area counts as 远程落点 from the moment it leaves the hand
        if (a.radius) expect(delay, `${n}: release to blast`).toBeGreaterThanOrEqual(MIN.area);
      } else if (a.kind === 'area') expect(wind + delay, `${n}: wind-up to blast`).toBeGreaterThanOrEqual(MIN.area);
      else expect(wind + delay, n).toBeGreaterThanOrEqual(MIN[a.kind]);
    }
  });

  it('the ones the feedback asked to fix', () => {
    const b = DEFAULT_DATA.monsters.boss.attacks, i = DEFAULT_DATA.monsters.imp.attacks;
    expect(b.charge.wind).toBeGreaterThanOrEqual(0.8);
    expect(b.swing.rageWind).toBeGreaterThanOrEqual(0.6);
    expect(b.stomp.wind).toBeGreaterThanOrEqual(1.2);
    expect(i.throw.wind).toBeGreaterThanOrEqual(0.5);
    expect(i.throw.radius).toBe(30);
    expect(DEFAULT_DATA.monsters.slime.attacks.bite.wind).toBe(0.4);
    expect(DEFAULT_DATA.monsters.skeleton.attacks.slash.wind).toBe(0.5);
  });
});

beforeEach(() => {
  fixSeed(3);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false });
  for (const k in inp.held) inp.held[k] = false;
  resetRun(); game.wave = 99;
});
afterEach(() => { fixSeed(null); });

/** Steps until `done` or `sec` seconds pass. */
function run(sec: number, done: () => boolean = () => false): number {
  let t = 0; for (; t < sec && !done(); t += STEP) tick(STEP); return t;
}
function boss(x: number, y: number): Mon {
  const b = makeMon('boss', x, y); b.state = 'idle'; b.inv = 0; b.cd = 99; W.ents.push(b); game.boss = b; return b;
}
const hurt = (hp0: number) => W.hero!.hp < hp0;

describe('wind-up timing in play', () => {
  it('the shock ring goes out the stomp wind-up time after it starts', () => {
    const h = W.hero!; h.x = 200; h.y = 222;
    const b = boss(520, 222), A = W.D.monsters.boss.attacks.stomp; go(b, 'stompW');
    const t = run(3, () => W.projs.some((p) => p.k === 'ring'));
    expect(t).toBeGreaterThanOrEqual(A.wind - STEP / 2);
    expect(t).toBeLessThan(A.wind + 0.1);
  });

  it('the boss can be interrupted all through the crouch before its jump, not after take-off', () => {
    const A = W.D.monsters.boss.attacks.stomp, takeOff = A.wind - 2 * (A.vz ?? 0) / G, heavy = W.D.moves.atk3.hits![0];
    for (const [at, ok] of [[takeOff - 0.05, true], [takeOff + 0.05, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, b = boss(520, 222); h.x = 470; h.y = 222; b.brkCd = 0; go(b, 'stompW');
      run(at);
      hitTarget(h, b, heavy, h.x);
      expect(b.state === 'interrupted', `heavy hit at ${at.toFixed(2)} s`).toBe(ok);
    }
  });

  it('charge and swing wait their wind-up (rage too) before moving or hitting', () => {
    const h = W.hero!; h.x = 470; h.y = 222;
    const A = W.D.monsters.boss.attacks;
    for (const [state, a] of [['chargeW', A.charge], ['swingW', A.swing]] as const) for (const rage of [false, true]) {
      const b = boss(520, 222); b.phase = rage ? 2 : 1; if (rage) b.hp = 1000; go(b, state);
      const t = run(3, () => b.state !== state);
      expect(t, `${state} rage=${rage}`).toBeGreaterThanOrEqual((rage ? a.rageWind ?? a.wind : a.wind) - STEP / 2);
      W.ents = [];
    }
  });
});

describe('warnings match the hits (BACKLOG 19)', () => {
  it('bomb blast: hits inside the drawn ellipse, misses just outside, for thrown and slammed bombs', () => {
    const A = W.D.monsters.imp.attacks;
    for (const [name, a] of [['throw', A.throw], ['smash', A.smash]] as const) {
      for (const [ox, oy, inside] of [[0.9, 0, true], [1.1, 0, false], [0, 0.85, true], [0, 1.15, false], [0.6, 0.6, true], [0.75, 0.75, false], [-0.9, 0, true], [-1.1, 0, false]] as const) {
        resetRun(); game.wave = 99;
        const h = W.hero!, m = makeMon('imp', 400, 222); m.state = 'idle'; m.cd = 99; m.face = 1; W.ents.push(m);
        h.x = 470; h.y = 222;
        if (name === 'throw') throwBomb(m, a); else smashBomb(m, a);
        const p = W.projs.find((q) => q.k === 'bomb')!; if (p.k !== 'bomb') throw new Error('no bomb');
        const z = blastZone(p.tx, p.ty, a);
        expect([z.rx, z.ry]).toEqual([a.radius, a.hitDepth]);
        const hx = z.x + ox * z.rx, hy = z.y + oy * z.ry;
        expect(inEllipse(z, hx, hy)).toBe(inside);
        const hp0 = h.hp;
        run(2, () => { h.x = hx; h.y = hy; h.vx = 0; h.vy = 0; return !W.projs.some((q) => q.k === 'bomb'); });
        expect(hurt(hp0), `${name} at (${ox}, ${oy})`).toBe(inside);
      }
    }
  });

  it('shock ring: hits anywhere inside the drawn reach, never outside it, and a jump clears it', () => {
    const A = W.D.monsters.boss.attacks.stomp;
    // points at normalized radius s of the drawn ellipse, dy px off the boss's row (the room is shallower than the ellipse)
    for (const [sr, dy, z, hit] of [[0.97, 0, 0, true], [1.03, 0, 0, false], [0.97, 30, 0, true], [1.03, 30, 0, false], [0.97, -30, 0, true], [0.5, 20, 0, true], [-0.97, 0, 0, true], [0.5, 0, 40, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, b = boss(520, 222); b.st = 0; go(b, 'stompW');
      const R = ringZone(b.x, b.y, A);
      expect(R.rx).toBe((A.radius ?? 0) + (A.band ?? 0));
      const hx = R.x + Math.sign(sr) * R.rx * Math.sqrt(sr * sr - (dy / R.ry) ** 2), hy = R.y + dy; const hp0 = h.hp;
      expect(inEllipse(R, hx, hy)).toBe(Math.abs(sr) < 1);
      run(4, () => { h.x = hx; h.y = hy; h.z = z; h.vz = 0; h.vx = 0; h.vy = 0; return b.state === 'recover' && !W.projs.some((p) => p.k === 'ring'); });
      expect(hurt(hp0), `ring at s ${sr}, dy ${dy}, z ${z}`).toBe(hit);
    }
  });

  it('charge: the aim line is the strip the charge sweeps; a hero just past its end or beside it is not hit', () => {
    const A = W.D.monsters.boss.attacks.charge;
    // [hero x relative to the lane's far end (minus body overlap), hero depth offset relative to the lane edge, hit?]
    for (const [fx, fy, hit] of [[-2, 0, true], [2, 0, false], [-60, -2, true], [-60, 2, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, hw = h.w / 2, b = boss(300, 222); h.x = 700; h.y = 222; go(b, 'chargeW');
      run(0.1); const L = chargeLane(b, A);
      expect([L.depth, L.x1 - L.x0]).toEqual([A.box![2], (A.speed ?? 0) * (A.time ?? 0) + A.box![1] - A.box![0]]);
      const hx = L.x1 + hw + fx, hy = L.y + (fy === 0 ? 0 : L.depth + fy); const hp0 = h.hp;
      run(3, () => { h.x = hx; h.y = hy; h.vx = 0; h.vy = 0; return b.state === 'recover'; });
      expect(hurt(hp0), `charge, hero ${fx} px past the end, ${fy} px off the edge`).toBe(hit);
      expect(b.x + A.box![1]).toBeLessThanOrEqual(L.x1 + 0.001); // it stopped at the end of its line
    }
  });

  it('slam: the circle shown from the wind-up start is where the bomb lands, even if the hero switches sides', () => {
    const h = W.hero!, A = W.D.monsters.imp.attacks.smash;
    const m = makeMon('imp', 400, 222); m.state = 'idle'; m.inv = 0; m.cd = 0; W.ents.push(m);
    h.x = 440; h.y = 222; tick(STEP);
    expect(m.state).toBe('smash');
    const shown = smashX(m, A);
    run(1, () => { h.x = 370; return W.projs.some((p) => p.k === 'bomb'); }); // the hero hops over to the other side
    const p = W.projs.find((q) => q.k === 'bomb');
    expect(p && p.k === 'bomb' ? p.tx : NaN).toBe(shown);
    expect(A.wind + (A.delay ?? 0)).toBeGreaterThanOrEqual(0.9);
  });
});
