// BACKLOG 62 (SPEC M3.5 3.): one damage formula — mult × attack × main bonus × crit × (1 + "deal more") × defense,
// rounded, at least 1; no random spread; "deal more" terms add up; monster hits on the hero go through it too.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { resetRun } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { defFactor, directDmg, mainK, monTerms, type DmgTerms } from '../../src/logic/damage';
import { afflict } from '../../src/logic/afflict';
import { heroStats } from '../../src/logic/heroStats';

import { fixSeed, overrideRandom, seedRun } from '../../src/logic/rng';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(branch: 'blood' | null = null): void {
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands: these tests are about the hit itself (dodging: dodge.test.ts, BACKLOG 69)
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, showBoxes: false, dungeon: 0 });
  resetRun(); game.wave = 99; game.cleared = true;
}
function mon(kind: MonKind, x = 140): Mon {
  // no defense, so each test looks at one term (BACKLOG 64 gives monsters their level's defense; the defense tests set it)
  const m = makeMon(kind, x, W.hero!.y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m); return m;
}
/** One hero hit with multiplier `mult` as move `key`; returns the HP it took. */
function strike(m: Mon, key = 'atk1', mult = 1): number {
  const h = W.hero!; h.cast++; const hp = m.hp; hitTarget(h, m, { mult }, h.x, key, h.cast); return hp - m.hp;
}
/** The hero's attack × main-stat bonus now (logic/heroStats.ts, BACKLOG 63). */
const am = (): number => heroStats().patk * mainK(heroStats().str);
const base: DmgTerms = { mult: 1, atk: 100, main: 1, crit: 1, up: 0, def: 0, lv: 1 };

beforeEach(() => { fresh(); overrideRandom(() => 0.99); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

describe('the formula, term by term', () => {
  it('skill multiplier', () => {
    expect(directDmg({ ...base, mult: 2.6 })).toBe(260);
    const m = mon('slime'); expect(strike(m, 'atk1', 2.6)).toBe(Math.round(2.6 * am()));
  });
  it('attack', () => { expect(directDmg({ ...base, atk: 333 })).toBe(333); });
  it('main-stat bonus = 1 + stat ÷ 250', () => {
    expect(mainK(0)).toBe(1); expect(mainK(250)).toBe(2);
    expect(directDmg({ ...base, main: mainK(125) })).toBe(150);
  });
  it('crit multiplies by crit damage; no crit multiplies by 1', () => {
    const m = mon('slime'), plain = strike(m);
    overrideRandom(() => 0); const crit = strike(m);
    expect(plain).toBe(Math.round(am()));
    expect(crit).toBe(Math.round(am() * heroStats().critDmg));
  });
  it('"deal more" terms add up: 血怒 +60 % and poison +15 % give ×1.75, not ×1.84', () => {
    fresh('blood'); overrideRandom(() => 0.99);
    const m = mon('slime'), h = W.hero!; const plain = strike(m);
    h.hp = h.maxHp * 0.2; afflict(m, 'poison', 'atk1');
    expect(strike(m)).toBe(Math.round(am() * (1 + 0.6 + 0.15)));
    expect(plain).toBe(Math.round(am()));
  });
  it('defense: 1 − def ÷ (def + 200 × attacker level), so it shrinks as the attacker levels up', () => {
    expect(defFactor(0, 1)).toBe(1);
    expect(defFactor(200, 1)).toBe(0.5);
    expect(defFactor(200, 3)).toBeCloseTo(0.75, 12);
    expect(directDmg({ ...base, def: 200, lv: 1 })).toBe(50);
    expect(directDmg({ ...base, def: 200, lv: 3 })).toBe(75);
    const m = mon('slime'); m.pdef = 4000;
    save.lv = 10; const lo = strike(m), am10 = am(); save.lv = 20; const hi = strike(m);
    expect(lo).toBe(Math.round(am10 * (1 - 4000 / 6000)));
    expect(hi).toBe(Math.round(am() * 0.5));
  });
  it('a physical hit reads physical defense; a magic one magic defense', () => {
    const m = mon('slime'); m.mdef = 1e6; expect(strike(m)).toBe(Math.round(am())); // physical: magic defense does nothing
    m.pdef = 4000; expect(strike(m)).toBe(Math.round(am() * 0.5));
    // a magic move (none yet for the swordsman: make 横斩 magic for the test) reads magic defense, with magic attack and intelligence
    W.D.growth.slots.weapon.matk = [100, 0];
    W.D.moves.atk1.type = 'mag'; m.pdef = 0; m.mdef = 4000;
    expect(strike(m)).toBe(Math.round(100 * mainK(heroStats().int) * 0.5));
  });
  it('rounds and never goes below 1', () => {
    expect(directDmg({ ...base, atk: 0.2 })).toBe(1);
    expect(directDmg({ ...base, atk: 10.5, mult: 1 })).toBe(11);
  });
});

describe('no random spread', () => {
  it('the same hit on the same seed gives the same numbers, twice', () => {
    overrideRandom(null);
    const run = (): number[] => {
      fresh(); fixSeed(62); seedRun(); const m = mon('slime'); const out: number[] = [];
      for (let i = 0; i < 40; i++) out.push(strike(m, 'atk1', 1.1));
      return out;
    };
    const a = run(), b = run();
    expect(a).toEqual(b);
    // only two values: plain and crit
    expect(new Set(a).size).toBeLessThanOrEqual(2);
  });
});

describe('monster hits on the hero', () => {
  it('use the same formula: monster attack, no crit, the hero\'s defense against the monster\'s level', () => {
    const m = mon('slime'), h = W.hero!; h.inv = 0; h.hp = h.maxHp = 1e6;
    m.lv = 4; const atk = m.atk;
    let hp = h.hp; hitTarget(m, h, { mult: 2 }, m.x); expect(hp - h.hp).toBe(2 * atk);
    W.D.growth.slots.weapon.pdef = [800, 0]; h.state = 'idle'; h.stun = 0; // the hero's defense comes from the gear (heroStats)
    hp = h.hp; hitTarget(m, h, { mult: 2 }, m.x); expect(hp - h.hp).toBe(Math.round(2 * atk * 0.5));
    expect(monTerms(m, 2)).toEqual({ mult: 2, atk, main: 1, crit: 1, up: 0, def: 800, lv: 4 });
  });
  it('a boss move marked mag reads the hero\'s magic defense (老霍克\'s 夜雾)', () => {
    const b = makeMon('boss', 200, W.hero!.y, 'hawk');
    W.D.growth.slots.weapon.pdef = [1e6, 0]; b.mv = 'fog'; expect(monTerms(b, 1).def).toBe(0);
    b.mv = 'sweep'; expect(monTerms(b, 1).def).toBe(1e6);
    // a projectile carries it
    expect(monTerms({ team: 1, atk: 10, lv: 2, mag: true }, 1).def).toBe(0);
  });
});

describe('data', () => {
  it('every move and skill that deals damage says physical or magic; 夜雾, 调音光束 and 共鸣环 are magic', () => {
    const D = DEFAULT_DATA, dmg = (m: { hits?: unknown; multi?: unknown; wave?: unknown; slam?: unknown }) => !!(m.hits || m.multi || m.wave || m.slam);
    for (const [k, m] of Object.entries(D.moves)) if (dmg(m)) expect(m.type, k).toBe('phys');
    for (const [k, m] of Object.entries(D.skills)) expect(m.type, k).toBe('phys');
    for (const [b, B] of Object.entries(D.branches)) for (const [k, s] of Object.entries(B.skills)) if (s.dur) expect(s.type, `${b}.${k}`).toBe('phys');
    const mags = Object.entries(D.bosses).flatMap(([b, B]) => Object.entries(B.attacks).filter(([, a]) => a.mag).map(([k]) => `${b}.${k}`));
    expect(mags.sort()).toEqual(['harold.beam', 'harold.ring', 'hawk.fog']);
  });
});

describe('the one place', () => {
  it('no other file in src/logic multiplies an attack by a multiplier, and the old random spread is gone', () => {
    const dir = join(__dirname, '../../src/logic'), bad: string[] = [];
    const atkTimesMult = /\b\w*[aA]tk\w*(\(\))?[!)\s]*\*[^;\n]*\bmult\b|\bmult\b[^;\n]*\*\s*[\w.!(]*[aA]tk\b/;
    // the check catches the old ways of writing it (combat.ts and afflict.ts before BACKLOG 62)
    for (const old of ['let dmg = (fromHero ? heroStats().patk : a.atk!) * (h.mult || 1), crit = false;', 'Math.max(1, Math.round(atk * W.D.status[k].mult * (1 + vulnOf(e))))', 'Math.round(heroStats().patk * (h0.mult || 1) * (c ? 1.6 : 1))'])
      expect(atkTimesMult.test(old), old).toBe(true);
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.ts') || f === 'damage.ts') continue;
      const src = readFileSync(join(dir, f), 'utf8');
      src.split('\n').forEach((l, i) => { if (atkTimesMult.test(l) || /rnd\(0\.9\d?, 1\.0\d?\)/.test(l)) bad.push(`${f}:${i + 1}`); });
    }
    expect(bad).toEqual([]);
    // BACKLOG 74: the same scan over the rest of src (ui, render, the debug hook) and the balance and dojo scripts
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.(ts|mjs|js)$/.test(e.name) ? [join(d, e.name)] : []));
    const rest = [...walk(join(__dirname, '../../src')).filter((f) => !f.includes(`${join('src', 'logic')}`)), ...walk(join(__dirname, '../../scripts'))];
    expect(rest.length).toBeGreaterThan(20);
    for (const f of rest) readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (atkTimesMult.test(l) || /rnd\(0\.9\d?, 1\.0\d?\)/.test(l)) bad.push(`${f}:${i + 1}`); });
    expect(bad).toEqual([]);
    // hits, DoT ticks and the 修炼场 statistics take their numbers from damage.ts (the bots only press keys, so their hits
    // are combat.ts hits)
    for (const f of ['combat.ts', 'afflict.ts', 'dojoStats.ts']) expect(readFileSync(join(dir, f), 'utf8'), f).toMatch(/from '\.\/damage'/);
    // and the formula file does have it
    expect(readFileSync(join(dir, 'damage.ts'), 'utf8')).toMatch(/x\.mult \* x\.atk/);
  });
});
