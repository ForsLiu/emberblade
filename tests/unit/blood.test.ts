// BACKLOG 46 (SPEC M3 5.): 血刃 — 血怒 (below half / a quarter HP: damage ×1.25 / ×1.6, attack and cast speed +8 % / +15 %, BACKLOG 67),
// 血祭 (skills with `hp` cost HP, never below 1, free at 1 HP), 饮血 (skill hits heal 4 % of the damage, at most 6 % of max
// HP a cast; not the attack chain), 裂骨斩 (×(1 + share of HP lost)) and 饮血突进 (3 % per enemy, at most 4).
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
import { rageSpd, lowHpMult, rageTier, rageUp } from '../../src/logic/blood';
import { branchPick } from '../../src/logic/branchBot';
import { tidyBar } from '../../src/logic/skillbar';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(branch: 'blood' | null = 'blood', cleared = 5): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch, cleared, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(46); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
/**
 * BACKLOG 90: 饮血突进 is a chapter-2 skill now (修炼场's 学会全部技能 only); these tests of how it works lend it as
 * 乌尔夫's again and lay the bar out, so it is learned and on the bar like before.
 */
function lendRush(): void { W.D.skills.bloodRush.from = { master: 'ulf' }; tidyBar(); }
const setHp = (f: number) => { hero().hp = hero().maxHp * f; };
function mon(kind: MonKind, x: number, y = 222): Mon {
  const m = makeMon(kind, x, y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; W.ents.push(m); return m;
}
/** Presses skill `k` from a standing start with full MP and no cooldown; returns the move one step later. */
function cast(k: SkillKey): string | null {
  const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1;
  press(k); tick(STEP); return h.mkey;
}
/** Game time (s, hit-stop excluded) from pressing `k` until the hero leaves that move. */
function moveTime(k: SkillKey): number {
  const t0 = game.atime; cast(k);
  for (let i = 0; i < 300 && hero().mkey === k; i++) tick(STEP);
  return game.atime - t0;
}
/** One hero hit on `m` as move `key` (a new cast each time unless `same`). */
function strike(m: Mon, key: string, mult = 1, same = false): number {
  const h = hero(); if (!same) h.cast++;
  const hp = m.hp; hitTarget(h, m, { mult }, h.x, key, h.cast); return hp - m.hp;
}

describe('血怒', () => {
  it('HP 60 % / 40 % / 20 %: damage ×1 / ×1.25 / ×1.6, tier 0 / 1 / 2', () => {
    const m = mon('slime', 130), out: number[][] = [];
    for (const f of [0.6, 0.4, 0.2]) { setHp(f); out.push([rageTier(), 1 + rageUp(), strike(m, 'atk1', 10)]); } // ×10: rounding stays well under the 0.005 checked
    expect(out.map((o) => o.slice(0, 2))).toEqual([[0, 1], [1, 1.25], [2, 1.6]]);
    expect(out[1][2] / out[0][2]).toBeCloseTo(1.25, 2);
    expect(out[2][2] / out[0][2]).toBeCloseTo(1.6, 2);
  });

  // BACKLOG 67 (SPEC M3.5 5.): 血怒 is now attack speed and cast speed +8 % / +15 %; 旋刃 (aspd) runs the whole move that much
  // faster. The old check on 坠星斩 no longer applies: it jumps at once, so cast speed does nothing to it (SPEC).
  it('旋刃 runs 1 / 1.08 / 1.15 times as fast; cooldowns do not', () => {
    const t: number[] = [];
    for (const f of [0.6, 0.4, 0.2]) { setHp(f); hero().inv = 0; t.push(moveTime('spin')); expect(hero().cds.spin).toBeGreaterThan(0); }
    const dur = W.D.skills.spin.dur;
    expect(Math.abs(t[0] - dur)).toBeLessThanOrEqual(STEP * 1.5);
    // against the measured full-HP time (one press frame and the last frame round the same way)
    expect(Math.abs(t[1] - t[0] / 1.08)).toBeLessThanOrEqual(STEP * 1.5);
    expect(Math.abs(t[2] - t[0] / 1.15)).toBeLessThanOrEqual(STEP * 1.5);
    // the cooldown ticks in real time whatever the tier
    setHp(0.2); cast('rise'); const cd0 = hero().cds.rise; for (let i = 0; i < 60; i++) tick(STEP);
    expect(cd0 - hero().cds.rise).toBeCloseTo(1, 1);
  });

  it('a multi-hit skill (旋刃) lands as many hits in rage as at full HP', () => {
    const count = (f: number): number => {
      fresh(); const m = mon('slime', 120); setHp(f); hero().inv = 99; cast('spin');
      let hits = 0;
      for (let i = 0; i < 200 && hero().mkey === 'spin'; i++) { m.x = hero().x + 15; m.y = hero().y; m.z = 0; m.state = 'idle'; const hp = m.hp; tick(STEP); if (m.hp < hp) hits++; }
      return hits;
    };
    const full = count(1), low = count(0.2);
    expect(full).toBeGreaterThan(5);
    expect(low).toBe(full);
  });

  it('only 血刃 has it: no branch or another branch at 20 % HP stays ×1', () => {
    for (const b of [null, 'rune', 'saint'] as const) { fresh(null); save.branch = b; setHp(0.2); expect([rageTier(), rageSpd(hero()), 1 + rageUp()]).toEqual([0, 0, 1]); }
  });
});

describe('血祭', () => {
  it('裂骨斩 costs its `hp` share (data) of max HP, never takes the hero below 1, and is free (and castable) at 1 HP', () => {
    const h = hero(), max = h.maxHp, P = W.D.skills.cleave.hp!;
    expect(cast('cleave')).toBe('cleave');
    expect(h.hp).toBe(max - Math.round(max * P));
    expect(h.mp).toBe(h.maxMp); // no mana
    h.hp = 20; expect(cast('cleave')).toBe('cleave'); expect(h.hp).toBe(1);
    expect(cast('cleave')).toBe('cleave'); expect(h.hp).toBe(1);
    expect(runStats().branch.hpSpent).toBe(Math.round(max * P) + 19);
  });
});

describe('饮血', () => {
  it('a skill hit heals `leech` (data) of its damage; one cast heals at most 6 % of max HP; the attack chain heals nothing', () => {
    const h = hero(), m = mon('slime', 130); setHp(0.3);
    let hp = h.hp; const d = strike(m, 'rise', 1);
    expect(h.hp - hp).toBeCloseTo(d * W.D.branches.blood.core!.leech!, 6);
    hp = h.hp; strike(m, 'atk3', 50); expect(h.hp).toBe(hp);
    // one cast, many big hits: capped at 6 %
    hp = h.hp; strike(m, 'rise', 60); for (let i = 0; i < 5; i++) strike(m, 'rise', 60, true);
    expect(h.hp - hp).toBeCloseTo(h.maxHp * 0.06, 6);
    // the next cast heals again
    hp = h.hp; strike(m, 'cleave', 60); expect(h.hp - hp).toBeCloseTo(h.maxHp * 0.06, 6);
    expect(runStats().branch.healed).toBeGreaterThan(h.maxHp * 0.12);
  });

  it('no 饮血 before changing class', () => {
    fresh(null); const h = hero(), m = mon('slime', 130); setHp(0.3);
    const hp = h.hp; strike(m, 'rise', 20); expect(h.hp).toBe(hp);
  });
});

describe('裂骨斩 and 饮血突进', () => {
  it('裂骨斩 at 20 % HP hits 1.8 × as hard as at full HP (times 血怒 ×1.6)', () => {
    const m = mon('slime', 130);
    setHp(1); const full = lowHpMult('cleave') * (1 + rageUp()), a = strike(m, 'cleave', 15);
    setHp(0.2); const low = lowHpMult('cleave') * (1 + rageUp()), b = strike(m, 'cleave', 15); // ×5 since BACKLOG 78's squish: rounding stays under the 0.005 checked
    expect(full).toBe(1);
    expect(low).toBeCloseTo(1.8 * 1.6, 6);
    expect(b / a).toBeCloseTo(1.8 * 1.6, 2);
  });

  it('a real 裂骨斩 lands on a monster in front and is a heavy hit', () => {
    const m = mon('golem', 150); m.state = 'wind'; m.brkCd = 0;
    hero().inv = 99; cast('cleave'); for (let i = 0; i < 60 && m.hp === m.maxHp; i++) { m.st = 0; tick(STEP); } // hold the wind-up
    expect(m.hp).toBeLessThan(m.maxHp);
    expect(m.state).toBe('interrupted');
    expect(runStats().moves.cleave.name).toBe('裂骨斩');
  });

  it('饮血突进 through 5 enemies hits each once and heals 5 × 3 % — no cap since BACKLOG 81 (饮血 aside)', () => {
    lendRush(); W.D.branches.blood.core!.leech = 0; // only the dash's own healing
    const h = hero(); setHp(0.3); h.inv = 99; // nothing hits back
    const ms = [118, 134, 150, 166, 182].map((x) => mon('slime', x));
    const hp = h.hp; cast('bloodRush'); for (let i = 0; i < 60; i++) tick(STEP);
    expect(ms.every((m) => m.hp < m.maxHp)).toBe(true);
    expect(h.once.size).toBe(5);
    expect(h.hp - hp).toBeCloseTo(h.maxHp * 0.03 * 5, 6);
    expect(runStats().moves.bloodRush.name).toBe('饮血突进');
  });
});

describe('霸体 windows', () => {
  for (const k of ['cleave', 'bloodRush'] as const) it(`${k}: statusOf follows its armor window, and a hit inside it does not stagger`, () => {
    if (k === 'bloodRush') lendRush();
    const sk = W.D.skills[k], h = hero(); h.inv = 0; game.god = true;
    cast(k);
    let inside = 0, outside = 0;
    for (let i = 0; i < 60 && h.mkey === k; i++) {
      const want = moveArmor(sk.armor, h.mt) ? 'armor' : null;
      expect(statusOf(h), `${k} at ${h.mt.toFixed(3)}`).toBe(want);
      if (want) inside++; else outside++;
      tick(STEP);
    }
    expect(inside).toBeGreaterThan(0); expect(outside).toBeGreaterThan(0);
    // inside the window a monster hit lands but the move goes on; outside it the hero staggers
    const foe = { team: 1, atk: 10 };
    cast(k); const a = sk.armor as [number, number];
    while (h.mt < (a[0] + a[1]) / 2) tick(STEP);
    hitTarget(foe, h, { mult: 1, stun: 0.3 }, h.x - 10); expect(h.state).toBe('move');
    while (h.mkey === k && moveArmor(sk.armor, h.mt)) tick(STEP);
    if (h.mkey === k) { h.inv = 0; hitTarget(foe, h, { mult: 1, stun: 0.3 }, h.x - 10); expect(h.state).toBe('hurt'); }
  });
});

describe('stats and the auto-fight rules', () => {
  it('stats().branch counts the time in 血怒', () => {
    setHp(0.4); for (let i = 0; i < 60; i++) tick(STEP);
    expect(runStats().branch.rageT).toBeCloseTo(1, 1);
    setHp(0.9); for (let i = 0; i < 60; i++) tick(STEP);
    expect(runStats().branch.rageT).toBeCloseTo(1, 1);
  });

  it('裂骨斩 above its `bot.above` HP with a foe in reach; 饮血突进 below its `bot.below` or into `bot.crowd` enemies in front', () => {
    lendRush(); const h = hero(), B = W.D.skills.bloodRush.bot!; h.face = 1; mon('slime', 140); h.cds.frenzy = 99; // 暴走 has its own test (frenzy.test)
    setHp(0.9); expect(branchPick(h)).toBe('cleave');
    setHp(B.below! - 0.05); expect(branchPick(h)).toBe('bloodRush');
    h.cds.bloodRush = 3; expect(branchPick(h)).toBeNull();
    setHp(0.9); h.cds.cleave = 3; h.cds.bloodRush = 0; expect(branchPick(h)).toBeNull(); // one foe, HP high: no dash
    for (let i = 1; i < B.crowd! - 1; i++) { mon('slime', 140 + 25 * i); expect(branchPick(h)).toBeNull(); }
    mon('slime', 190); expect(branchPick(h)).toBe('bloodRush');
    // before 转职 the level teaches 裂骨斩 and its rule holds (BACKLOG 85); 饮血突进 is the master's: never
    fresh(null); mon('slime', 140); const h0 = hero(); h0.face = 1; expect(branchPick(h0)).toBe('cleave');
    h0.cds.cleave = 3; h0.cds.iceCircle = 3; h0.cds.fireCircle = 3; h0.hp = Math.round(h0.maxHp * (B.below! - 0.05)); expect(branchPick(h0)).toBeNull();
  });
});
