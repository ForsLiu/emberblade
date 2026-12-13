// BACKLOG 45 (SPEC M3 4., data/status.json): seven ailments. Slow runs a monster's own clock slower, per layer since
// BACKLOG 86 (a boss half as much); freeze and bind stop it (not on a boss, not on an armored elite, half as long on an elite); bind also stops
// sideways knockback and a launch frees it; bleed / burn / poison tick damage every 0.5 s with no combo, hit-stop or
// stagger, counted under the move that cast them; poison raises the hero's damage, break (BACKLOG 86) cuts the defense.
// The same ailment again only starts over. statusOf never changes.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Ailment } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { heroStats } from '../../src/logic/heroStats';

import { runStats } from '../../src/logic/stats';
import { AILMENTS, afflict, clockK, defLeft, fxLeft, has, vulnOf } from '../../src/logic/afflict';
import { defFactor } from '../../src/logic/damage';
import { selPost, setPost } from '../../src/logic/dojo';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

beforeEach(() => {
  fixSeed(45);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  resetRun(); game.wave = 99;
  W.hero!.x = 100; W.hero!.y = 222;
});
afterEach(() => { fixSeed(null); });

function run(sec: number, done: () => boolean = () => false): number { let t = 0; for (; t < sec && !done(); t += STEP) tick(STEP); return t; }
function mon(kind: MonKind, x = 400, state = 'idle'): Mon {
  const m = makeMon(kind, x, 222, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, state); m.cd = 99; W.ents.push(m); if (kind === 'boss') game.boss = m; return m;
}
const S = () => W.D.status;
/** BACKLOG 68: how much longer the hero's damage over time lasts, and one tick by SPEC M3.5 4. (no "deal more" but `up`). */
const faithK = (): number => 1 + W.D.growth.faith.time * heroStats().fai;
/** BACKLOG 69: how much harder slow, poison and break hit with the hero's 信仰. */
const powK = (): number => 1 + W.D.growth.faith.power * heroStats().fai;
const perTick = (k: 'bleed' | 'burn' | 'poison', up = 0): number => {
  const s = heroStats(), F = W.D.growth.faith;
  return Math.max(1, Math.round(S()[k].mult * s.patk * (1 + s.str / W.D.growth.dmg.mainDiv) * (1 + up) * (1 + s.dotUp + F.power * s.fai)));
};
/** A hero hit (a new move each time). */
function strike(e: Mon, h: object): boolean { const hero = W.hero!; hero.cast++; return hitTarget(hero, e, h as never, hero.x); }

describe('the table: each ailment on a small monster, an elite (armored or not) and a boss', () => {
  it('slow: 8 % a layer on small monsters and elites, half (4 %) on a boss (× the faith strength, BACKLOG 69, 86)', () => {
    const a = 0.08 * powK(), cases: [Mon, number][] = [[mon('slime'), a], [mon('golem'), a], [mon('golem', 400, 'wind'), a], [mon('boss', 700), a / 2]];
    for (const [m, k] of cases) {
      expect(clockK(m)).toBe(1);
      expect(afflict(m, 'slow', 'Q')).toBe(true);
      expect(clockK(m)).toBeCloseTo(1 - k, 6);
      afflict(m, 'slow', 'Q'); afflict(m, 'slow', 'Q');
      expect(clockK(m)).toBeCloseTo(1 - 3 * k, 6);
    }
  });

  it('freeze and bind: full time on a small monster, half on an elite, none on an armored elite or a boss', () => {
    for (const k of ['freeze', 'bind'] as const) {
      const T = S()[k].time * faithK(); // faith makes every ailment last longer (BACKLOG 69)
      const slime = mon('slime'), golem = mon('golem'), armored = mon('golem', 400, 'wind'), boss = mon('boss', 700);
      expect(statusOf(armored)).toBe('armor');
      expect(afflict(slime, k, 'Q')).toBe(true); expect(fxLeft(slime)[k]).toBeCloseTo(+T.toFixed(2), 6);
      expect(afflict(golem, k, 'Q')).toBe(true); expect(fxLeft(golem)[k]).toBeCloseTo(+(T * 0.5).toFixed(2), 6);
      expect(afflict(armored, k, 'Q')).toBe(false); expect(has(armored, k)).toBe(false);
      expect(afflict(boss, k, 'Q')).toBe(false); expect(has(boss, k)).toBe(false);
      expect(clockK(slime)).toBe(0); expect(clockK(golem)).toBe(0); expect(clockK(boss)).toBe(1);
      W.ents = [];
    }
  });

  it('bleed, burn, poison and break take on all of them for their full time', () => {
    for (const k of ['bleed', 'burn', 'poison', 'break'] as const) {
      for (const m of [mon('slime'), mon('golem'), mon('golem', 400, 'wind'), mon('boss', 700)]) {
        expect(afflict(m, k, 'Q'), `${k} on ${m.kind} ${m.state}`).toBe(true);
        // every ailment lasts longer with faith (BACKLOG 68, 69): time × (1 + faith.time × 信仰)
        expect(fxLeft(m)[k]).toBeCloseTo(+(S()[k].time * faithK()).toFixed(2), 6);
        expect(clockK(m)).toBe(1);
      }
      W.ents = [];
    }
  });

  it('poison makes the hero deal 15 % more (× the faith strength, BACKLOG 69); break takes half the defense off instead (BACKLOG 86)', () => {
    const m = mon('slime'); expect(vulnOf(m)).toBe(0);
    afflict(m, 'poison', 'Q'); expect(vulnOf(m)).toBeCloseTo(0.15 * powK(), 6);
    afflict(m, 'break', 'Q'); expect(vulnOf(m)).toBeCloseTo(0.15 * powK(), 6);
    expect(defLeft(m)).toBeCloseTo(Math.max(0, 1 - 0.5 * powK()), 9);
    // the same hit with the same rolls (a fresh run on the same seed) on a plain and a broken monster
    let def = 0;
    const hitOnce = (broken: boolean): number => {
      fixSeed(7); resetRun(); game.wave = 99; W.hero!.x = 380;
      const e = mon('skeleton', 400); e.hp = 1e6; def = e.pdef!; if (broken) afflict(e, 'break', 'Q');
      strike(e, { mult: 100 }); return 1e6 - e.hp; // a big hit: rounding does not blur the ratio
    };
    const dA = hitOnce(false), dB = hitOnce(true);
    expect(def).toBeGreaterThan(0);
    expect(dB / dA).toBeCloseTo(defFactor(def * (1 - 0.5 * powK()), save.lv) / defFactor(def, save.lv), 3);
  });
});

describe('what they do in play', () => {
  it('four slow layers make a wind-up 1 / (1 − 4 × 8 %) as long; on a boss half that slow', () => {
    const h = W.hero!; h.x = 380, h.y = 160; // off the skeleton's row: its slash misses
    const k = 1 - 4 * 0.08 * powK(), kb = 1 - 2 * 0.08 * powK();
    const sk = mon('skeleton', 400, 'wind'), A = W.D.monsters.skeleton.attacks.slash; for (let i = 0; i < 4; i++) afflict(sk, 'slow', 'Q', 99);
    const t = run(5, () => sk.state !== 'wind');
    expect(t).toBeGreaterThanOrEqual(A.wind / k - 2 * STEP); expect(t).toBeLessThan(A.wind / k + 3 * STEP);
    W.ents = [];
    const b = mon('boss', 440, 'wind'); b.mv = 'thrust'; const B = W.D.bosses.hawk.attacks.thrust; for (let i = 0; i < 4; i++) afflict(b, 'slow', 'Q', 99);
    const tb = run(5, () => b.state !== 'wind');
    expect(tb).toBeGreaterThanOrEqual(B.wind / kb - 2 * STEP); expect(tb).toBeLessThan(B.wind / kb + 3 * STEP);
  });

  it('freeze: no walking or acting, the clock stops; hits still land and knock it flying; frozen again after landing until the time is up', () => {
    const h = W.hero!; h.x = 300;
    const sk = mon('skeleton', 400, 'idle'); sk.cd = 0; afflict(sk, 'freeze', 'Q', 3); // longer than the data 1.5 s: room for a launch, landing and getting up
    const x0 = sk.x; run(0.5);
    expect(sk.x).toBe(x0); expect(sk.state).toBe('idle');
    const hp0 = sk.hp; strike(sk, { mult: 1, lift: 200, knock: 80 });
    expect(sk.hp).toBeLessThan(hp0); expect(sk.state).toBe('air');
    run(2, () => sk.state === 'idle');
    expect(sk.state).toBe('idle'); expect(has(sk, 'freeze')).toBe(true); // landed, got up and still frozen
    const x1 = sk.x; run(0.2); expect(sk.x).toBe(x1); expect(sk.state).toBe('idle');
    run(fxLeft(sk).freeze! + STEP); expect(has(sk, 'freeze')).toBe(false);
    run(1, () => sk.state !== 'idle'); expect(sk.state).not.toBe('idle'); // acting again
  });

  it('bind: no sideways knockback; a launch frees it early', () => {
    const h = W.hero!; h.x = 300;
    const sk = mon('skeleton', 400, 'idle'); afflict(sk, 'bind', 'Q');
    const x0 = sk.x; strike(sk, { mult: 1, knock: 120 }); run(0.3);
    expect(sk.x).toBe(x0); expect(has(sk, 'bind')).toBe(true);
    strike(sk, { mult: 1, lift: 200 });
    expect(sk.state).toBe('air'); expect(has(sk, 'bind')).toBe(false);
  });

  it('damage over time: total = ticks × the tick fixed at the cast; no combo, no hit-stop, no stagger; counted under the casting move', () => {
    for (const k of ['bleed', 'burn', 'poison'] as const) {
      resetRun(); game.wave = 99; W.hero!.x = 100;
      const m = mon('skeleton', 800, 'idle'); m.hp = m.maxHp = 1e6; m.cd = 99;
      const c = S()[k], ticks = Math.floor((c.time * faithK() + 1e-6) / c.tick);
      const per = perTick(k); // poison's own "deal more" is not on the target yet when it goes on
      afflict(m, k, 'Q');
      const combo = game.combo; let maxFreeze = 0, staggered = false, shown = false;
      run(c.time + 1, () => { maxFreeze = Math.max(maxFreeze, game.freeze); if (m.state === 'hurt' || m.state === 'air') staggered = true; if (W.nums.some((n) => n.kind === k)) shown = true; return false; });
      expect(1e6 - m.hp, k).toBe(ticks * per);
      expect(game.combo).toBe(combo); expect(maxFreeze).toBe(0); expect(staggered).toBe(false);
      expect(runStats().moves.Q.dmg).toBe(ticks * per);
      expect(has(m, k)).toBe(false);
      expect(shown).toBe(true); // the small coloured number
    }
  });

  it('the same damage over time again only lasts longer from now: no stacking, its ticks keep coming', () => {
    const m = mon('skeleton', 800); m.hp = m.maxHp = 1e6;
    const c = S().bleed, per = perTick('bleed');
    afflict(m, 'bleed', 'Q'); run(2 + STEP / 2);
    afflict(m, 'bleed', 'Q'); afflict(m, 'bleed', 'Q');
    expect(fxLeft(m).bleed).toBeCloseTo(+(c.time * faithK()).toFixed(2), 6);
    run(c.time + 1);
    expect(1e6 - m.hp).toBe((4 + 8) * per);
  });

  it('damage over time can kill; a boss it kills falls like any other', () => {
    const s = mon('slime', 800); s.hp = 1; afflict(s, 'burn', 'Q'); run(0.6);
    expect(s.dead).toBe(true);
    const b = mon('boss', 700); b.hp = 1; afflict(b, 'bleed', 'W'); run(0.6);
    expect(b.dead).toBe(true); expect(b.state).toBe('dead'); expect(game.slow).toBeGreaterThan(0);
    expect(runStats().moves.W.dmg).toBe(1);
  });

  it('statusOf gives the same answer with or without ailments', () => {
    const cases = [mon('slime'), mon('golem'), mon('golem', 400, 'wind'), mon('boss', 700)];
    for (const m of cases) {
      const before = statusOf(m);
      for (const k of AILMENTS) afflict(m, k as Ailment, 'Q', 50);
      expect(statusOf(m), `${m.kind} ${m.state}`).toBe(before);
    }
  });

  it('a 修炼场 post takes them too; an unlimited one counts the ticks without losing HP; 一键复位 clears them', async () => {
    startDojo('town'); const p = selPost()!;
    expect(afflict(p, 'bleed', 'Q')).toBe(true);
    run(1.01);
    expect(p.hp).toBe(p.maxHp); expect(runStats().moves.Q.dmg).toBeGreaterThan(0);
    setPost({ size: 'boss' }); expect(afflict(selPost()!, 'freeze', 'Q')).toBe(false);
    const { resetDojo } = await import('../../src/logic/dojo');
    resetDojo(); expect(fxLeft(selPost()!)).toEqual({});
  });
});
