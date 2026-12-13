// BACKLOG 48 (SPEC M3 7.): 剑圣 — 兵器精通 (the sword in hand changes the attack chain and 弧光斩; a 剑圣 skill draws its own
// sword; every dungeon starts with 大剑), 连斩心得 (a different skill within 3 s adds a stack, at most 5, +8 % each on skill
// hits, no cap since BACKLOG 81 — each stack goes 8 s after it came; the same skill twice neither adds nor clears; 3 s without a skill clears), 瞬刃 (an invincible 120 px dash, the
// enemies passed through split open 0.26 s in) and 裂空波 (a wave across the screen, each enemy hit once, heavy).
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
import { heroStats } from '../../src/logic/heroStats';
import { mainK } from '../../src/logic/damage';
/** Attack × main-stat bonus now (BACKLOG 63). */
const am = (): number => heroStats().patk * mainK(heroStats().str);

import { chainStacks, chainUp, heroBlade } from '../../src/logic/saint';
import { branchPick, rangedPick } from '../../src/logic/branchBot';
import type { MonKind } from '../../src/logic/consts';
import type { Mon, WaveProj } from '../../src/logic/types';
import { hasEffect } from '../../src/logic/absorb';

function fresh(branch: 'saint' | 'blood' | null = 'saint'): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(48); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const SK = () => W.D.skills;
const CORE = () => W.D.branches.saint.core!;
function mon(kind: MonKind, x: number, y = 222): Mon {
  // no defense (BACKLOG 64 gives monsters their level's): the tests compare skill multipliers
  const m = makeMon(kind, x, y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m); return m;
}
/** Presses skill `k` from a standing start (full MP, no cooldown) and plays `steps` steps. */
function cast(k: SkillKey, steps = 40): void {
  const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1;
  press(k); for (let i = 0; i < steps; i++) tick(STEP);
}
/** Starts the attack chain's first swing from a standing start; returns the move the hero is doing. */
function swing() { const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; press('atk'); tick(STEP); return h.move!; }
const waves = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave');

describe('兵器精通', () => {
  it('after 瞬刃 横斩 is 弯刀\'s two cuts; after 裂空波 it is 大剑 again', () => {
    expect(heroBlade()).toBe('大剑');
    expect(swing().hits).toEqual(W.D.moves.atk1.hits);
    hero().inv = 99; cast('draw');
    expect(heroBlade()).toBe('弯刀');
    const m = swing();
    expect(m.hits).toEqual(CORE().blades!.弯刀.atk1!.hits); expect(m.hits!.length).toBe(2);
    expect(m.dur).toBe(0.27); expect(m.name).toBe('横斩');
    cast('rift', 50);
    expect(heroBlade()).toBe('大剑');
    expect(swing().hits).toEqual(W.D.moves.atk1.hits);
    expect(runStats().branch.switches).toBe(2);
  });

  it('弧光斩 throws two small waves with 弯刀, one with 大剑; base skills do not change the sword', () => {
    cast('arc', 30); expect(waves().length).toBe(1); expect(waves()[0].look).toBeUndefined();
    W.projs = []; hero().inv = 99; cast('draw'); W.projs = [];
    cast('arc', 30);
    expect(waves().length).toBe(2); expect(waves().every((p) => p.look === 'small')).toBe(true);
    expect(heroBlade()).toBe('弯刀');
  });

  it('each dungeon starts with 大剑; stats count the seconds held per sword', () => {
    hero().inv = 99; cast('draw'); for (let i = 0; i < 60; i++) tick(STEP);
    const s = runStats().branch.blades;
    expect(s.弯刀).toBeGreaterThan(1); expect(s.大剑).toBeGreaterThan(0);
    resetRun(); expect(heroBlade()).toBe('大剑'); expect(runStats().branch.blades.弯刀).toBe(0);
  });

  it('another branch always holds 大剑 and keeps the base moves', () => {
    fresh('blood'); cast('draw'); expect(heroBlade()).toBe('大剑'); expect(swing().hits).toEqual(W.D.moves.atk1.hits);
  });
});

describe('连斩心得', () => {
  it('A → F → Q is three stacks; A → A neither adds nor clears; 3 s without a skill clears', () => {
    hero().inv = 99;
    cast('rise'); expect(chainStacks()).toBe(1);
    cast('arc'); expect(chainStacks()).toBe(2);
    cast('draw'); expect(chainStacks()).toBe(3);
    cast('draw'); expect(chainStacks()).toBe(3); // the same skill again
    for (let i = 0; i < 60 * 2.8; i++) tick(STEP); expect(chainStacks()).toBe(3);
    for (let i = 0; i < 60 * 0.4; i++) tick(STEP); expect(chainStacks()).toBe(0);
    expect(runStats().branch.maxChain).toBe(3);
  });

  it('no cap (BACKLOG 81): 7 different skills in a row are 7 stacks; the attack chain neither stacks nor gets the bonus', () => {
    hero().inv = 99;
    for (const k of ['rise', 'meteor', 'spin', 'arc', 'draw', 'rift', 'rise'] as const) cast(k, 45);
    expect(chainStacks()).toBe(7);
    expect(1 + chainUp('rise')).toBeCloseTo(1 + 0.08 * 7, 9);
    swing(); expect(chainStacks()).toBe(7);
    expect(1 + chainUp('atk1')).toBe(1);
  });

  it('each stack goes 8 s after it came (the same skill again neither adds nor clears)', () => {
    hero().inv = 99;
    const life = W.D.branches.saint.core!.chain!.life;
    const t0 = game.atime; cast('rise', 45); const t1 = game.atime; cast('meteor', 45); expect(chainStacks()).toBe(2);
    // the first stack came at about t0, the second at about t1 (0.75 s later)
    while (game.atime - t0 < life - 0.2) cast('meteor', 10); // keeps the chain alive without adding
    expect(chainStacks()).toBe(2);
    while (game.atime - t0 < life + 0.2) cast('meteor', 10);
    expect(chainStacks()).toBe(1); // the first ran out, the second has not yet
    while (game.atime - t1 < life + 0.2) cast('meteor', 10);
    expect(chainStacks()).toBe(0);
  });

  it('the damage of a skill hit is × (1 + 0.08 × stacks at its cast)', () => {
    const m = mon('slime', 600), h = hero(); h.inv = 99;
    const hit = (key: string): number => { const hp = m.hp; h.cast++; hitTarget(h, m, { mult: 50 }, h.x, key, h.cast); return hp - m.hp; }; // ×50: rounding stays well under the 0.005 checked after BACKLOG 78's squish
    const base = hit('rise'); // no stacks yet
    cast('rise'); cast('arc'); cast('meteor');
    expect(hit('meteor') / base).toBeCloseTo(1.24, 2);
    expect(hit('rise') / base).toBeCloseTo(1.08, 2);
    expect(hit('atk1')).toBe(base);
  });
});

// 拔刀术's dash, cut and invincibility (it replaced 瞬刃): tests/unit/draw.test.ts (BACKLOG 87)

describe('裂空波', () => {
  it('crosses the screen and hits each of three enemies once, heavy enough to interrupt a boss wind-up', () => {
    const h = hero(); h.inv = 99;
    const ms = [250, 350, 450].map((x) => mon('slime', x));
    const boss = makeMon('boss', 540, 222, 'hawk'); boss.inv = 0; boss.cd = 99; boss.brkCd = 0; go(boss, 'wind'); boss.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; W.ents.push(boss); game.boss = boss;
    cast('rift', 22);
    expect(waves().length).toBe(1); expect(waves()[0].look).toBe('tall');
    for (let i = 0; i < 60 && boss.hp === boss.maxHp; i++) { boss.st = 0; boss.state = 'wind'; boss.vx = 0; tick(STEP); } // hold the wind-up
    expect(boss.hp).toBeLessThan(boss.maxHp); expect(boss.state).toBe('interrupted');
    for (let i = 0; i < 30; i++) tick(STEP);
    const one = Math.round(am() * SK().rift.wave!.mult! * 1.08);
    for (const m of ms) expect(m.maxHp - m.hp).toBe(one);
  });

  it('reaches a tall enemy up to 60 px and 22 px off the row', () => {
    const h = hero(); h.inv = 99;
    const up = mon('slime', 260, 242); up.z = 50; up.state = 'air'; up.vz = 0;
    cast('rift', 50);
    expect(up.hp).toBeLessThan(up.maxHp);
  });
});

/** A skill's 霸体 and 无敌 windows: 拔刀术's are its release's, counted from the release (BACKLOG 87). */
const win = (k: 'draw' | 'rift') => { const sk = SK()[k]; return sk.release ? { armor: sk.release.armor, inv: sk.release.inv } : { armor: sk.armor, inv: sk.inv }; };
describe('霸体 windows', () => {
  for (const k of ['draw', 'rift'] as const) it(`${k}: statusOf follows its armor and invincibility windows`, () => {
    const sk = win(k), h = hero(); h.inv = 0; game.god = true;
    h.mp = h.maxMp; h.cds[k] = 0; h.face = 1; press(k); tick(STEP);
    for (let i = 0; i < 3 && h.mkey !== k; i++) tick(STEP); // 拔刀术 charges first (a tap: let go at once)
    let armor = 0;
    for (let i = 0; i < 60 && h.mkey === k; i++) {
      const inv = sk.inv && h.mt >= sk.inv[0] && h.mt <= sk.inv[1] + 0.03;
      if (!inv) { const want = moveArmor(sk.armor, h.mt) ? 'armor' : null; expect(statusOf(h), `${k} at ${h.mt.toFixed(3)}`).toBe(want); if (want) armor++; }
      tick(STEP);
    }
    expect(armor > 0).toBe(sk.armor !== false);
  });
});

describe('霸体 windows: a hit inside and outside (BACKLOG 59)', () => {
  for (const k of ['draw', 'rift'] as const) it(`${k}: a plain monster hit gives what statusOf says — no stagger in 霸体, no hit while invincible, a stagger outside`, () => {
    const sk = win(k), h = hero(), foe = { team: 1, atk: 10 }; game.god = true;
    // a landed hit can leave a hit-stop running: wait for the new cast to start
    const start = (): void => { cast(k, 0); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP); expect(h.mkey).toBe(k); };
    const hitNow = (): void => {
      h.inv = 0; const s = statusOf(h), landed = hitTarget(foe, h, { mult: 1, stun: 0.3 }, h.x - 10);
      if (s === 'inv') expect(landed, `${k} at ${h.mt.toFixed(3)}`).toBe(false);
      else { expect(landed).toBe(true); expect(h.state, `${k} at ${h.mt.toFixed(3)} (${s})`).toBe(s === 'armor' ? 'move' : 'hurt'); }
    };
    const a = sk.armor === false ? null : (sk.armor as [number, number]);
    if (a) { start(); while (h.mt < (a[0] + a[1]) / 2) tick(STEP); expect(statusOf(h)).toBe('armor'); hitNow(); }
    const inv = sk.inv as [number, number] | null;
    if (inv) { start(); while (h.mt < (inv[0] + inv[1]) / 2) tick(STEP); expect(statusOf(h)).toBe('inv'); hitNow(); }
    const end = Math.max(a ? a[1] : 0, inv ? inv[1] : 0);
    start(); if (a || inv) while (h.mkey === k && (moveArmor(sk.armor, h.mt) || h.mt <= end + 0.03)) tick(STEP);
    expect(h.mkey, `${k} still going after its 霸体`).toBe(k); expect(statusOf(h)).toBeNull(); hitNow();
  });
});

describe('the auto-fight rules', () => {
  it('裂空波 at a far target, 拔刀术 at one in dash reach, never the same branch skill twice while another is ready', () => {
    const h = hero(); h.face = 1;
    expect(branchPick(h)).toBeNull();
    const m = mon('slime', 100 + 160);
    expect(branchPick(h)).toBe('rift'); // 160 px: farther than 120
    h.cds.rift = 5; expect(branchPick(h)).toBe('draw'); // and in 60–200 for 瞬刃
    m.x = 100 + 40; expect(branchPick(h)).toBeNull(); // too close for both
    h.cds.rift = 0; [150, 170].forEach((x) => mon('slime', x)); expect(branchPick(h)).toBe('rift'); // three in its line
    // just cast 瞬刃: not 瞬刃 again while 弧光斩 is ready
    h.inv = 99; for (const e of W.ents) e.x = 100 + 100; h.cds.rift = 5; cast('draw'); h.x = 100; h.cds.draw = 0; h.state = 'idle'; h.move = null;
    for (const e of W.ents) e.x = 100 + 100;
    expect(branchPick(h)).toBeNull();
    for (const k of ['rise', 'meteor', 'spin', 'arc', 'slash'] as const) h.cds[k] = 9; // 剑气斩 strikes since BACKLOG 87: another skill ready
    expect(branchPick(h)).toBe('draw');
    // before 转职 the level teaches 瞬刃 and its rule holds (BACKLOG 85); 裂空波 is the master's: never
    fresh(null); mon('slime', 260); const h0 = hero(); h0.face = 1; expect(branchPick(h0)).toBe('draw'); expect(rangedPick(h0)).toBe('draw');
    h0.cds.draw = 5; expect(branchPick(h0)).toBe('slash'); // 160 px: in 剑气斩's 120–420 (BACKLOG 87)
    h0.cds.slash = 5; expect(branchPick(h0)).toBeNull();
  });

  it('the bots ask for a ranged branch skill while still closing in, only for 剑圣 (and 瞬刃 before 转职)', () => {
    hero().face = 1; mon('slime', 100 + 160); expect(rangedPick(hero())).toBe('rift');
    fresh('blood'); hero().face = 1; mon('slime', 100 + 30); expect(branchPick(hero())).toBe('cleave'); expect(rangedPick(hero())).toBeNull();
  });
});

describe('data', () => {
  it('`blade`, `charge` and `release` appear only in 剑圣 skills, and every 剑圣 skill with an effect but 剑气斩 draws a sword', () => {
    for (const s of Object.values(W.D.skills)) {
      if (s.school !== 'saint') { expect(s.blade, `${s.school} ${s.name}`).toBeUndefined(); expect(s.charge).toBeUndefined(); expect(s.release).toBeUndefined(); }
      // 剑气斩 (BACKLOG 87, SPEC M3.6 4.) is a basic skill: before 转职 and for other branches it does not follow the sword in
      // hand, and BACKLOG 92–93 replace the three swords with the four weapons; it draws none until then
      else if (hasEffect(s) && s !== W.D.skills.slash) expect(s.blade, s.name).toBeDefined();
    }
  });
});
