// BACKLOG 93 (SPEC M3.6 9.): 兵器精通 changes 剑圣's own 拔刀术 and 剑气斩 with the weapon in hand — 巨剑 deeper, harder and
// heavy, its 剑气斩 wide and slow, through everyone, carrying small monsters (elites half, bosses not); 太刀 charges in half
// the time and dashes 1.3× as far, its 剑气斩 thin, fast and far; 双刀 cuts 4 times at 0.3 each, its 剑气斩 two waves
// crossing; 光剑 shoots a beam from where the hero stands, its 剑气斩 through everyone to the room's edge. With 光剑 in hand
// every 剑光 (弧光斩, 剑气斩, 裂空波, 光剑's 拔刀术) also takes 2 % of the target's HP now (capped on elites and bosses);
// another weapon, or another branch, does not. The sheath's slashes fly as the weapon makes 剑气斩.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ROOM, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { heroStats } from '../../src/logic/heroStats';
import { heroPctCap, mainK } from '../../src/logic/damage';
import { chargeNow, fullTime } from '../../src/logic/draw';
import { chargeOf, weaponPct } from '../../src/logic/blade';
import { setWeapon } from '../../src/logic/saint';
import { tidyBar } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { branchPick } from '../../src/logic/branchBot';
import type { WeaponId } from '../../src/logic/data';
import type { Mon, WaveProj } from '../../src/logic/types';

function fresh(branch: 'saint' | 'blood' | null = 'saint', weapon: WeaponId = 'great'): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  W.D.branches.saint.core!.chain!.step = 0; // 连斩心得 off: the tests compare multipliers
  W.D.skills.rift.from = { master: 'katherine' }; tidyBar(); // 裂空波 is a chapter-2 skill: lent for these tests
  fixSeed(93); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222; W.hero!.inv = 0;
  if (branch === 'saint') setWeapon(weapon);
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const SK = () => W.D.skills;
const WP = () => W.D.branches.saint.core!.weapons!;
const C = () => SK().draw.charge!;
/** Attack × main-stat bonus now: a plain hit's damage per multiplier (no defense, no crit). */
const am = (): number => heroStats().patk * mainK(heroStats().str);
function mon(x: number, y = 222, kind: MonKind = 'slime'): Mon {
  const m = makeMon(kind, x, y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m); return m;
}
const ready = (): void => { const h = hero(); h.mp = h.maxMp; for (const k in h.cds) (h.cds as Record<string, number>)[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; };
/** Holds 拔刀术 for `frames` frames (or until it lets go by itself), lets go, and plays `after` more frames. */
function hold(frames: number, after = 60, during?: (i: number) => void): void {
  ready(); inp.held.draw = true; press('draw'); tick(STEP);
  for (let i = 0; i < frames && hero().state === 'charge'; i++) { during?.(i); tick(STEP); }
  inp.held.draw = false;
  for (let i = 0; i < after; i++) tick(STEP);
}
const cast = (k: SkillKey, steps = 90): void => { ready(); press(k); for (let i = 0; i < steps; i++) tick(STEP); };
/** A boss (鹰) winding up a move at `x`, its wind-up held by holdWind until a heavy hit interrupts it. */
function windBoss(x: number): Mon {
  const b = makeMon('boss', x, 222, 'hawk'); b.inv = 0; b.cd = 99; b.brkCd = 0; b.pdef = b.mdef = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0];
  W.ents.push(b); game.boss = b; return b;
}
const holdWind = (b: Mon): void => { b.st = 0; b.state = 'wind'; b.vx = 0; tick(STEP); };
const waves = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave');
const lost = (m: Mon): number => m.maxHp - m.hp;

describe('拔刀术 with each weapon', () => {
  it('巨剑: the cut reaches 1.5× as deep, hits 1.1× as hard and is heavy', () => {
    const deep = mon(150, 222 + 20); // base depth 16: out of reach; ×1.5 = 24: in
    hold(0);
    expect(lost(deep)).toBe(Math.round(am() * C().mult[0] * 1.1));
    fresh('saint', 'tachi'); const d2 = mon(150, 222 + 20); hold(0); expect(d2.hp).toBe(d2.maxHp);
    // heavy: it interrupts a boss's wind-up
    fresh('saint', 'great'); const b = windBoss(150);
    hold(0, 0); for (let i = 0; i < 40 && b.hp === b.maxHp; i++) holdWind(b);
    expect(b.hp).toBeLessThan(b.maxHp); expect(b.state).toBe('interrupted');
  });

  it('太刀: full in half the time (0.5 s), the dash 1.3× as far', () => {
    fresh('saint', 'tachi');
    expect(fullTime(chargeOf('draw')!)).toBeCloseTo(0.5, 5);
    ready(); inp.held.draw = true; press('draw'); tick(STEP);
    for (let i = 0; i < 29; i++) tick(STEP);
    expect(chargeNow()!.full).toBe(false); tick(STEP); tick(STEP);
    expect(chargeNow()!.full).toBe(true);
    const x0 = hero().x; inp.held.draw = false; for (let i = 0; i < 60; i++) tick(STEP);
    expect(Math.abs(hero().x - x0 - C().dist![1] * 1.3)).toBeLessThanOrEqual(6);
  });

  it('双刀: 4 cuts on the way, 0.05 s apart, each 0.3 of the charged multiplier', () => {
    fresh('saint', 'dual'); const m = mon(150);
    let n = 0, hp = m.hp;
    ready(); inp.held.draw = true; press('draw'); tick(STEP); inp.held.draw = false;
    for (let i = 0; i < 60; i++) { tick(STEP); if (m.hp < hp) { n++; hp = m.hp; } }
    expect(n).toBe(4);
    expect(lost(m)).toBe(4 * Math.round(am() * C().mult[0] * 0.3));
  });

  it('光剑: the hero does not dash; a beam shoots ahead, reaching farther with the charge', () => {
    fresh('saint', 'light'); const near = mon(100 + 300), far = mon(100 + 16 + 380);
    const x0 = hero().x; hold(0);
    expect(hero().x).toBeCloseTo(x0, 0);
    expect(near.hp).toBeLessThan(near.maxHp); expect(far.hp).toBe(far.maxHp); // 260 px with no charge
    fresh('saint', 'light'); const far2 = mon(100 + 16 + 380); hold(60);
    expect(far2.hp).toBeLessThan(far2.maxHp); // 400 px full
    // invincible 0.02–0.16 s after the release, as always
    expect(SK().draw.release!.inv).toEqual([0.02, 0.16]);
  });

  it('another branch (or before 转职) gets the basic 拔刀术 whatever was last in 剑圣\'s hand', () => {
    fresh('blood'); setWeapon('tachi');
    expect(chargeOf('draw')).toEqual(C());
    fresh(null); setWeapon('tachi'); const m = mon(150), x0 = hero().x; hold(0);
    expect(lost(m)).toBe(Math.round(am() * C().mult[0]));
    expect(Math.abs(hero().x - x0 - C().dist![0])).toBeLessThanOrEqual(5);
  });
});

describe('剑气斩 with each weapon', () => {
  it('巨剑: through everyone, carrying a small monster along, an elite half as far, a boss not at all; heavy', () => {
    const S = WP().great.slash!;
    const a = mon(200), b = mon(230); cast('slash', 8);
    const w = waves()[0]; expect(Math.abs(w.vx)).toBe(S.speed); expect(w.h.depth).toBe(S.depth); expect(w.h.top).toBe(S.top);
    for (let i = 0; i < 90; i++) tick(STEP);
    expect(lost(a)).toBe(Math.round(am() * S.mult)); expect(lost(b)).toBe(Math.round(am() * S.mult));
    const moved = (kind: MonKind): number => {
      fresh(); const m = mon(200, 222, kind); if (kind === 'boss') { m.cd = 99; } const x0 = m.x; cast('slash', 120); return m.x - x0;
    };
    const mob = moved('slime'), elite = moved('golem'), boss = moved('boss');
    expect(mob).toBeGreaterThan(150);
    expect(elite).toBeGreaterThan(mob * 0.3); expect(elite).toBeLessThan(mob * 0.7);
    expect(Math.abs(boss)).toBeLessThan(30);
    // heavy: it interrupts a boss's wind-up
    fresh(); const bw = windBoss(250); cast('slash', 0); for (let i = 0; i < 60 && bw.hp === bw.maxHp; i++) holdWind(bw);
    expect(bw.hp).toBeLessThan(bw.maxHp); expect(bw.state).toBe('interrupted');
  });

  it('太刀: thin and fast, reaching 600 px', () => {
    fresh('saint', 'tachi'); const S = WP().tachi.slash!;
    const m = mon(100 + 16 + 580); cast('slash', 8); expect(Math.abs(waves()[0].vx)).toBe(S.speed);
    for (let i = 0; i < 90; i++) tick(STEP);
    expect(lost(m)).toBe(Math.round(am() * S.mult));
  });

  it('双刀: two waves 12 px apart crossing 160 px ahead, each gone at the first enemy (1.4 each)', () => {
    fresh('saint', 'dual'); const S = WP().dual.slash!;
    const a = mon(300), b = mon(330); cast('slash', 8);
    const ws = waves(); expect(ws.length).toBe(2); expect(Math.abs(ws[0].y - ws[1].y)).toBeGreaterThan(S.twin! - 1); expect(Math.abs(ws[0].y - ws[1].y)).toBeLessThanOrEqual(S.twin!);
    // they meet 160 px ahead of where they left
    const x0 = ws[0].x; let crossAt = NaN;
    for (let i = 0; i < 30 && Number.isNaN(crossAt); i++) { tick(STEP); if (Math.abs(ws[0].y - ws[1].y) < 1) crossAt = ws[0].x - x0; }
    expect(crossAt).toBeGreaterThan(S.cross! - 30); expect(crossAt).toBeLessThan(S.cross! + 30);
    for (let i = 0; i < 90; i++) tick(STEP);
    expect(lost(a)).toBe(2 * Math.round(am() * S.mult)); expect(b.hp).toBe(b.maxHp);
  });

  it('光剑: through everyone to the room\'s edge (2.2)', () => {
    fresh('saint', 'light'); const S = WP().light.slash!;
    const a = mon(300), b = mon(ROOM.w - 30);
    cast('slash', 200);
    expect(lost(a)).toBeGreaterThan(Math.round(am() * S.mult)); // the direct hit and the 百分比掉血
    expect(b.hp).toBeLessThan(b.maxHp);
  });

  it('the sheath\'s slashes fly as the weapon makes 剑气斩: 巨剑\'s carry, 光剑\'s 百分比掉血', () => {
    const m = mon(400), x0 = m.x;
    hold(40, 150, (i) => { if (i === 5) { hero().cds.slash = 0; press('slash'); } });
    expect(runStats().branch.stored).toBe(1);
    expect(lost(m)).toBeGreaterThan(0); expect(m.x - x0).toBeGreaterThan(100);
    fresh('saint', 'light'); const n = mon(560);
    hold(40, 150, (i) => { if (i === 5) { hero().cds.slash = 0; press('slash'); } });
    expect(runStats().ways.pct).toBeGreaterThan(0);
    expect(n.hp).toBeLessThan(n.maxHp);
  });
});

describe('光剑\'s 百分比掉血', () => {
  /** 弧光斩 at a monster with `hp` HP: the direct part and what is left for the 百分比 part. */
  function arc(kind: MonKind = 'slime', hp = 1e6): { direct: number; pct: number } {
    const m = mon(180, 222, kind); m.hp = m.maxHp = hp; if (kind === 'boss') m.cd = 99;
    cast('arc', 60);
    const direct = Math.round(am() * SK().arc.wave!.mult!);
    return { direct, pct: hp - m.hp - direct };
  }
  it('on 弧光斩: 2 % of the HP left after the direct hit; capped on a boss; none with another weapon or branch', () => {
    fresh('saint', 'light'); let r = arc();
    expect(r.pct).toBe(Math.round((1e6 - r.direct) * 0.02));
    fresh('saint', 'light'); r = arc('boss', 1e8);
    expect(r.pct).toBe(Math.round(heroPctCap('arc'))); expect(r.pct).toBeLessThan(1e8 * 0.02);
    fresh('saint', 'great'); expect(arc().pct).toBe(0);
    fresh('blood'); setWeapon('light'); expect(weaponPct('arc')).toBe(0); expect(arc().pct).toBe(0);
  });
  it('on 裂空波 and 光剑\'s 拔刀术 too; not on 巨剑\'s cut', () => {
    fresh('saint', 'light'); const m = mon(200); m.hp = m.maxHp = 1e6; cast('rift', 90);
    expect(1e6 - m.hp).toBeGreaterThan(Math.round(am() * SK().rift.wave!.mult!));
    fresh('saint', 'light'); const n = mon(250); n.hp = n.maxHp = 1e6; hold(0);
    expect(1e6 - n.hp).toBe(Math.round(am() * C().mult[0]) + Math.round((1e6 - Math.round(am() * C().mult[0])) * 0.02));
    fresh('saint', 'great'); const o = mon(150); o.hp = o.maxHp = 1e6; hold(0);
    expect(1e6 - o.hp).toBe(Math.round(am() * C().mult[0] * 1.1));
  });
});

describe('skill info and the bot', () => {
  const lines = (k: SkillKey): string[] => skillInfo(k)!.lines.map((l) => l.text);
  it('拔刀术 and 剑气斩 say which weapon they go by, with its numbers; 光剑 adds the 百分比 lines to every 剑光', () => {
    fresh('saint', 'tachi');
    expect(lines('draw')).toContain('按手里的太刀算。'); expect(lines('slash')).toContain('按手里的太刀算。');
    expect(lines('draw')).toContain('蓄力：按住最长 1.1 秒，松手出刀。'); // 0.5 + 0.6
    fresh('saint', 'great');
    expect(lines('draw').some((t) => t.startsWith('伤害：286%–572%（'))).toBe(true);
    expect(lines('slash').some((t) => t.startsWith('伤害：260%（'))).toBe(true); expect(lines('slash')).not.toContain('打中第一个敌人就散。');
    fresh('saint', 'dual'); expect(lines('slash').some((t) => t.startsWith('伤害：140% × 2 段'))).toBe(true);
    fresh('saint', 'light');
    for (const k of ['arc', 'slash', 'rift', 'draw'] as const) {
      expect(lines(k), k).toContain('另带敌人当前生命 2% 的掉血。');
      expect(lines(k), k).toContain(`精英和首领每段最多掉 ${Math.round(heroPctCap(k))}。`);
    }
    fresh('saint', 'great'); expect(lines('arc')).not.toContain('另带敌人当前生命 2% 的掉血。');
    fresh('blood'); expect(lines('draw').some((t) => t.startsWith('按手里的'))).toBe(false); expect(lines('draw')).toContain('蓄力：按住最长 1.6 秒，松手出刀。');
  });

  it('the bot: 光剑 lets 拔刀术 go at a boss within the beam\'s reach; 太刀 reaches 1.3× as far', () => {
    fresh('saint', 'light'); const h = hero(); h.cds.slash = 9; h.cds.swap = 9; h.cds.arc = 9;
    for (const k in h.cds) if (k !== 'draw') (h.cds as Record<string, number>)[k] = 9;
    const b = mon(100 + 300, 222, 'boss'); b.cd = 99;
    expect(branchPick(h)).toBe('draw');
    fresh('saint', 'tachi'); const h2 = hero(); for (const k in h2.cds) if (k !== 'draw') (h2.cds as Record<string, number>)[k] = 9;
    mon(100 + 240); expect(branchPick(h2)).toBe('draw');
  });
});
