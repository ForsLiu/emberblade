import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { rating, resetRun } from '../../src/logic/flow';
import { boxHit, breakable, hitTarget, makeMon } from '../../src/logic/combat';
import { updateMon } from '../../src/logic/monsters';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import {forgeInfo, forgeOnce } from '../../src/logic/gear';
import { overrideRandom } from '../../src/logic/rng';
import type { MonKind } from '../../src/logic/consts';
import type { Box } from '../../src/logic/data';
import { heroStats } from '../../src/logic/heroStats';
import { defFactor, mainK } from '../../src/logic/damage';
import { monCurve } from '../../src/logic/level';
/** One plain hit with multiplier 1 on `m`: attack × main-stat bonus × its defense against the hero's level, rounded (BACKLOG 63, 64). */
const am = (m: { pdef?: number }): number => Math.round(heroStats().patk * mainK(heroStats().str) * defFactor(m.pdef ?? 0, save.lv));

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: false, showBoxes: false });
  resetRun();
}
/** A monster that can be hit right away (spawning monsters are invulnerable). */
function ready(kind: MonKind, x: number): ReturnType<typeof makeMon> {
  const m = makeMon(kind, x, W.hero!.y); m.state = 'idle'; m.inv = 0; W.ents.push(m); return m;
}

beforeEach(() => {
  fresh();
  overrideRandom(() => 0.5); // no crit, no drops beyond gold
});
afterEach(() => { overrideRandom(null); });

/** Reads or sets the worn weapon's enhance level. */
function lv(n?: number): number { const b = save.bag[save.worn.weapon]; if (n !== undefined) b.lv = n; return b.lv; }

describe('attack power and forging', () => {
  // the forge is open once 布鲁诺 is lit (BACKLOG 26)
  beforeEach(() => { save.flags.rescued.bruno = true; });
  it('physical attack is the weapon\'s, × (1 + 7 % per enhance level) (BACKLOG 63)', () => {
    expect(heroStats().patk).toBeCloseTo(11, 9); // (10 + 1.2) rounded (BACKLOG 78)
    save.bag.push({ id: 3, lv: 2, fails: 0 }); save.worn.weapon = 1; // 流星雨: (10 + 1.2 × 20) × 史诗 1.6 = 54.4 → 54
    expect(heroStats().patk).toBeCloseTo(54 * 1.14, 9);
  });

  it('forgeInfo follows the rate table and cost per level', () => {
    W.D.enhance.cost = 150; // the SPEC example price (data/enhance.json tuned to 140 in BACKLOG 139)
    // × (1 + 0.05 × the weapon's level) since SPEC M5 2. (守灯人的旧剑 is Lv1: 150 × 1.05, 900 × 1.05)
    expect(forgeInfo()).toEqual({ rate: 1, cost: 158, fails: 0 });
    lv(5); expect(forgeInfo()).toEqual({ rate: 0.7, cost: 945, fails: 0 });
    lv(12); expect(forgeInfo()).toEqual({ max: true });
  });

  it('forgeOnce spends gold and succeeds or fails without losing a level', () => {
    W.D.enhance.cost = 150; // the SPEC example price (data tuned in BACKLOG 139)
    save.gold = 100;
    expect(forgeOnce()).toBeNull();
    expect(save.gold).toBe(100);

    save.gold = 1000;
    expect(forgeOnce()).toBe('强化成功！现在是 +1，攻击加成 7%');
    expect([lv(), save.gold]).toEqual([1, 842]); // 158 (SPEC M5 2.)

    overrideRandom(() => 0.95);
    lv(3); save.gold = 1000;
    expect(forgeOnce()).toBe('这一锤不算！炉子给你记着数呢。');
    expect(lv()).toBe(3);

    lv(5); save.gold = 1000;
    expect(forgeOnce()).toBe('这一锤不算！炉子给你记着数呢。');
    expect([lv(), save.gold]).toEqual([5, 55]); // 945 (SPEC M5 2.)
  });

  it('200 enhance clicks never lower the level', () => {
    let r = 7; overrideRandom(() => ((r = (r * 16807) % 2147483647) / 2147483647));
    let prev = lv();
    for (let i = 0; i < 200; i++) {
      save.gold = 1e6; forgeOnce();
      expect(lv()).toBeGreaterThanOrEqual(prev); prev = lv();
    }
    expect(prev).toBeGreaterThan(5);
  });

  it('after k failures the rate is min(1, base + 0.1k); a success resets it', () => {
    const w = save.bag[save.worn.weapon];
    overrideRandom(() => 0.999); // always fails until the rate reaches 1
    for (const base of [0.9, 0.5, 0.2]) {
      lv(W.D.enhance.rates.indexOf(base)); w.fails = 0;
      for (let k = 0; ; k++) {
        const f = forgeInfo(); if (f.max) throw new Error('max');
        expect(f.rate).toBeCloseTo(Math.min(1, base + 0.1 * k), 9);
        expect(f.fails).toBe(k);
        const before = lv(); save.gold = 1e6; forgeOnce();
        if (f.rate >= 1) { expect(lv()).toBe(before + 1); expect(w.fails).toBe(0); break; }
        expect(lv()).toBe(before); expect(w.fails).toBe(k + 1);
      }
    }
  });
});

describe('boxHit', () => {
  const box: Box = [0, 44, 15, 0, 42];
  const at = (x: number, y = 200, z = 0, face = 1) => ({ x, y, z, face });

  it('reaches from the near to the far edge in the facing direction', () => {
    const m = ready('skeleton', 150); m.y = 200; // half width 8
    expect(boxHit(at(100), box, m)).toBe(true);
    m.x = 153; expect(boxHit(at(100), box, m)).toBe(false);
    m.x = 60; expect(boxHit(at(100, 200, 0, -1), box, m)).toBe(true);
    expect(boxHit(at(100), box, m)).toBe(false);
  });

  it('checks depth (wider for the boss) and height (lower for downed targets)', () => {
    const m = ready('skeleton', 120);
    m.y = 215; expect(boxHit(at(100), box, m)).toBe(true);
    m.y = 216; expect(boxHit(at(100), box, m)).toBe(false);
    const b = ready('boss', 120); b.y = 223; expect(boxHit(at(100), box, b)).toBe(true);
    const air: Box = [-4, 40, 16, -30, 40];
    m.y = 200; expect(boxHit(at(100, 200, 60), air, m)).toBe(true);
    m.state = 'down'; expect(boxHit(at(100, 200, 60), air, m)).toBe(false);
  });
});

describe('hitTarget', () => {
  it('ignores spawning monsters', () => {
    const m = makeMon('slime', 120, 224);
    expect(hitTarget(W.hero!, m, { mult: 1 }, 90)).toBe(false);
    expect(m.hp).toBe(monCurve(DEFAULT_DATA.monsters.slime, 1).hp); // a Lv1 slime (BACKLOG 64)
  });

  it('deals damage, hitstun, knockback and hit-stop', () => {
    const m = ready('skeleton', 120);
    expect(hitTarget(W.hero!, m, DEFAULT_DATA.moves.atk1.hits![0], 90)).toBe(true);
    expect(m.hp).toBe(monCurve(DEFAULT_DATA.monsters.skeleton, 1).hp - am(m));
    expect([m.state, m.stun, m.vx, m.face]).toEqual(['hurt', 0.32, 45, -1]);
    expect(game.freeze).toBe(0.055);
    expect([game.combo, game.focus]).toEqual([1, m]);
  });

  it('launches, and each juggle hit lifts less', () => {
    const m = ready('skeleton', 120), lift = DEFAULT_DATA.skills.rise.hits![0];
    hitTarget(W.hero!, m, lift, 90);
    expect([m.state, m.juggle, m.vz, m.vx]).toEqual(['air', 1, 320, 35]);
    m.vz = 0; hitTarget(W.hero!, m, lift, 90);
    expect([m.juggle, m.vz]).toEqual([2, 320 * 0.8]);
    const s = ready('slime', 120); hitTarget(W.hero!, s, lift, 90);
    expect(s.vz).toBeCloseTo(320 * 1.15, 9);
  });

  it('boss: every hit pushes it back (heavy hits farther, wind-ups too); free hits flinch, armor ignores; no damage bonus', () => {
    const b = ready('boss', 120), M = DEFAULT_DATA.bosses.hawk;
    hitTarget(W.hero!, b, { mult: 1 }, 90);
    expect([b.state, b.vx, b.cd >= 0.5, b.kb, b.flash > 0, game.freeze > 0]).toEqual(['flinch', 20, true, M.push, true, true]);
    b.state = 'wind'; b.mv = 'swing'; hitTarget(W.hero!, b, { mult: 1 }, 150);
    expect([b.state, b.kb]).toEqual(['wind', -M.push]);
    b.brkCd = 1; hitTarget(W.hero!, b, { mult: 1, heavy: true }, 90);
    expect([b.state, b.kb]).toEqual(['wind', M.pushHeavy]);
    const hp = b.hp; hitTarget(W.hero!, b, { mult: 1 }, 90);
    expect(hp - b.hp).toBe(am(b));
    const x = b.x; b.kb = 60; updateMon(b, 1 / 60);
    expect(b.x - x).toBeCloseTo(1, 9); expect(b.kb).toBeCloseTo(60 * 0.85, 9);
  });

  it('boss: knockback never pins it against a wall', () => {
    const b = ready('boss', 52); b.kb = -110;
    for (let i = 0; i < 30; i++) updateMon(b, 1 / 60);
    expect(b.x).toBeGreaterThanOrEqual(50);
    expect(b.kb).toBe(0);
  });

  it('boss: a heavy hit interrupts a wind-up into a short hit-stun, shows 打断！ and counts it', () => {
    const b = ready('boss', 120), M = DEFAULT_DATA.bosses.hawk;
    for (const w of ['swing', 'charge', 'stomp']) {
      b.state = 'wind'; b.mv = w; b.st = 0.1; b.jumped = false; b.brkCd = 0;
      expect(breakable(b), w).toBe(true);
      hitTarget(W.hero!, b, { mult: 1, heavy: true }, 90);
      expect([b.state, statusOf(b), b.brkCd], w).toEqual(['interrupted', null, M.brkCd]);
    }
    expect(runStats().bossInterrupts).toBe(3);
    expect(runStats().broke, 'counted under the boss\'s own name (BACKLOG 160)').toEqual({ [M.name]: 3 });
    expect(W.nums.some((n) => n.kind === 'brk' && n.v === '打断！')).toBe(true);
    // a light hit does not interrupt
    b.state = 'wind'; b.mv = 'swing'; b.brkCd = 0; hitTarget(W.hero!, b, { mult: 1 }, 90);
    expect(b.state).toBe('wind');
    // the stun lasts brkStun, then the boss acts again
    b.state = 'interrupted'; b.st = 0;
    for (let i = 0; i < Math.round(M.brkStun * 60) - 2; i++) updateMon(b, 1 / 60);
    expect(b.state).toBe('interrupted');
    for (let i = 0; i < 4; i++) updateMon(b, 1 / 60);
    expect(b.state).not.toBe('interrupted');
  });

  it('boss: cannot be interrupted again during the cooldown', () => {
    const b = ready('boss', 120), M = DEFAULT_DATA.bosses.hawk;
    b.state = 'wind'; b.mv = 'swing'; hitTarget(W.hero!, b, { mult: 1, heavy: true }, 90);
    expect(b.state).toBe('interrupted');
    b.state = 'wind'; b.mv = 'thrust'; b.st = 0; // a move 老霍克 has (updateMon below runs it)
    expect(breakable(b)).toBe(false);
    hitTarget(W.hero!, b, { mult: 1, heavy: true }, 90);
    expect(b.state).toBe('wind');
    b.brkCd = 1 / 120; updateMon(b, 1 / 60); // cooldown runs out
    expect(b.brkCd <= 0 && breakable(b)).toBe(true);
    hitTarget(W.hero!, b, { mult: 1, heavy: true }, 90);
    expect([b.state, b.brkCd]).toEqual(['interrupted', M.brkCd]);
  });

  it('boss: attack frames (swing, charge, jump in the air) cannot be interrupted', () => {
    const b = ready('boss', 120);
    for (const [s, mv, jumped] of [['act', 'swing', false], ['act', 'charge', false], ['wind', 'stomp', true], ['recover', 'swing', false], ['idle', '', false]] as const) {
      b.state = s; b.mv = mv; b.jumped = jumped; b.brkCd = 0;
      expect(breakable(b), `${s} ${mv}`).toBe(false);
      hitTarget(W.hero!, b, { mult: 1, heavy: true }, 90);
      expect(b.state, `${s} ${mv}`).not.toBe('interrupted');
    }
    expect(runStats().bossInterrupts).toBe(0);
  });

  it('heavy hits in the data: 重劈, 挑天斩, 坠星斩', () => {
    const D = DEFAULT_DATA;
    expect([D.moves.atk3.hits![0].heavy, D.skills.rise.hits![0].heavy, D.skills.meteor.slam!.heavy]).toEqual([true, true, true]);
    expect([D.moves.atk1.hits![0].heavy, D.skills.arc.wave!.heavy, D.skills.spin.multi!.heavy]).toEqual([undefined, undefined, undefined]);
  });

  it('monster hits count as damage taken; god mode keeps 1 HP; a lethal hit starts game over', () => {
    const h = W.hero!;
    hitTarget({ team: 1, atk: 100 }, h, { mult: 1, knock: 10, stun: 0.1 }, h.x - 10);
    expect([h.hp, game.stats.dmgTaken, game.freeze]).toEqual([h.maxHp - 100, 100, 0.08]);
    game.god = true; h.inv = 0;
    hitTarget({ team: 1, atk: 999999 }, h, { mult: 1 }, h.x - 10);
    expect([h.hp, !!h.dead]).toEqual([1, false]);
    game.god = false; h.inv = 0;
    hitTarget({ team: 1, atk: 999999 }, h, { mult: 1 }, h.x - 10);
    expect([h.dead, h.state, game.overT]).toEqual([true, 'dead', 1.6]);
  });

  it('killing a monster drops its gold', () => {
    const m = ready('skeleton', 120); m.hp = 1;
    hitTarget(W.hero!, m, { mult: 1 }, 90);
    expect(m.dead).toBe(true);
    expect(W.items.map((i) => [i.k, i.v])).toEqual([['gold', 8], ['gold', 8]]); // gold roll 15 split in two
  });
});

describe('rating', () => {
  it('rewards speed and combos, punishes damage taken', () => {
    Object.assign(game.stats, { t: 60, dmgTaken: 0, maxCombo: 50 });
    expect(rating()).toBe('SSS');
    Object.assign(game.stats, { t: 170, dmgTaken: 1500, maxCombo: 0 });
    expect(rating()).toBe('C');
  });
  // BACKLOG 159: 百星井 measures time and HP lost per floor, and only a run home by the lamp has a letter
  it('百星井: per floor, and none unless the run came home', () => {
    const well = (d: number, start: number, end: string | null) => { game.well = { d, start, end } as unknown as typeof game.well; };
    const maxHp = W.hero!.maxHp;
    Object.assign(game.stats, { t: 300, dmgTaken: maxHp * 1.5, maxCombo: 0 });
    expect(rating()).toBe('C');
    // BACKLOG 170: the seconds and the HP lost a floor each have their lines (well.json `rank`), the worse one counts, no combo
    const R = W.D.well.rank, GRADE = ['SSS', 'SS', 'S', 'A', 'B', 'C'], floors = (n: number, t: number, hurt: number): void => { well(n, 1, 'home'); Object.assign(game.stats, { t: t * n, dmgTaken: hurt * maxHp * n, maxCombo: 200 }); };
    for (let i = 0; i < 6; i++) {
      const over = 1e-3, t = i < 5 ? R.time[i] - over : R.time[4] + 1, hurt = i < 5 ? R.hurt[i] - over : R.hurt[4] + 1;
      floors(5, t, 0); expect(rating(), `${t} s a floor`).toBe(GRADE[i]);
      floors(5, 1, hurt); expect(rating(), `${hurt} of the HP a floor`).toBe(GRADE[i]);
      floors(5, t, R.hurt[4] + 1); expect(rating(), 'the worse of the two').toBe('C');
    }
    floors(5, R.time[1] - 1, 0); game.well = { d: 15, start: 11, end: 'home' } as unknown as typeof game.well; expect(rating()).toBe('SS'); // floors gone through, not the depth
    for (const end of ['fall', 'fog', 'quit', null]) { well(1, 1, end); Object.assign(game.stats, { t: 25, dmgTaken: 0 }); expect(rating()).toBe(''); }
    game.well = null;
  });
});
