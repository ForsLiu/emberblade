// BACKLOG 153 (SPEC M5.5 残光总表, docs/CLASS.md 残光): 回锋 (a 完美格挡 sends a long light 220 px ahead, through each
// enemy once; a block held past the window none; no 格挡 learned, never drawn), 碎星 (an interrupt: 4 s of cooldowns at
// × 2; an interrupt refused by the 打断冷却 none), 连冲 (attack again within 0.4 s of a 冲刺斩's move time: another dash
// at × 0.8, two at most; outside the window none; at +50 % attack speed the window shrinks with the move; its 霸体 / 无敌
// as the data says, statusOf and a hit agreeing in and out of it) and 连珠 (each 30 of the combo once; broken, it counts
// again); none of them without the boon.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { inp, keys, press, tap } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { endDojo, setAttrs, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { runStats } from '../../src/logic/stats';
import { statusOf, moveSpan } from '../../src/logic/status';
import { BOONS_READY, boonPool, boons, drawOffer } from '../../src/logic/boons';
import { boonMv, cdRate, inChain } from '../../src/logic/boonMoves';
import { extraBig } from '../../src/logic/extraHit';
import type { MonKind } from '../../src/logic/consts';
import type { Stats } from '../../src/logic/heroStats';
import type { Mon } from '../../src/logic/types';

const WB = DEFAULT_DATA.well.boons;
const RP = WB.riposte as unknown as { range: number; speed: number; depth: number; mult: number };
const SH = WB.shatter as unknown as { time: number; rate: number };
const DC = WB.dashChain as unknown as { within: number; times: number; mult: number; armor: [number, number] | null; inv: [number, number] | null };
const BD = WB.beads as unknown as { every: number; r: number };
const NEW = ['riposte', 'shatter', 'dashChain', 'beads'];
const hero = () => W.hero!;
const all = (): boolean => true;

afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); game.mode = 'title'; hooks.writeSave = () => {}; for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false; tap.runDir = 0; inp.buf = null; });

function fresh(on: string[] = NEW, attrs: Partial<Stats> = {}, b: BranchId = 'saint'): void {
  endDojo();
  W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(153); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true }); setAttrs(attrs);
  boons.dojo = [...on]; boons.tally = {};
  const h = hero(); h.x = 400; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k as SkillKey] = 0;
}
function mon(dx: number, dy = 0, kind: MonKind = 'skeleton', hp = 1e9): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = hp; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const homes = new Map<Mon, { x: number; y: number }>();
function still(): void { for (const m of W.ents) { const o = homes.get(m) ?? { x: m.x, y: m.y }; homes.set(m, o); m.x = o.x; m.y = o.y; m.z = 0; m.vx = m.vy = m.vz = 0; m.cd = 99; if (m.state !== 'idle' && m.state !== 'wind' && !m.dead) { m.state = 'idle'; m.stun = 0; } } }
const run = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { still(); tick(STEP); } };
const hurt = (m: Mon): boolean => m.hp < m.maxHp;
const tally = (id: string): { n: number; dmg: number } => boons.tally[id] ?? { n: 0, dmg: 0 };

describe('the four are drawn now; 回锋 only with 格挡 learned', () => {
  it('ready and in every branch’s pool; no 格挡, no 回锋', () => {
    for (const id of NEW) expect(BOONS_READY).toContain(id);
    for (const b of ['blood', 'rune', 'saint'] as BranchId[]) for (const id of NEW) expect(boonPool([], b, all)).toContain(id);
    const noGuard = (k: SkillKey): boolean => k !== 'guard';
    expect(boonPool([], 'blood', noGuard)).not.toContain('riposte');
    for (let seed = 1; seed <= 40; seed++) expect(drawOffer(seed, 1, [], 'blood', noGuard)).not.toContain('riposte');
  });
});

describe('回锋 (riposte)', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  /** Presses 格挡 and holds it to `t` s, then a slime in front strikes. */
  function blockAt(t: number): void {
    const h = hero(); inp.held.guard = true; press('guard'); tick(STEP); expect(h.state).toBe('guard');
    for (let i = 0; i < 600 && h.st < t - 1e-9; i++) tick(STEP);
    const s = makeMon('slime', h.x + 20, h.y); s.inv = 0; go(s, 'idle'); s.cd = 99;
    hitTarget(s, h, { mult: 1, knock: 60, stun: 0.3 } as never, s.x);
    inp.held.guard = false;
  }
  it(`a 完美格挡 sends a light ${RP.range} px (× 技能范围) ahead: every enemy on the way once, none behind or past it`, () => {
    fresh(); const far = RP.range * extraBig();
    const a = mon(far * 0.3), b = mon(far - 6), c = mon(far + 70), back = mon(-40), deep = mon(far * 0.3, RP.depth * extraBig() + 8);
    blockAt(0.05);
    expect(runStats().guard.perfect).toBe(1); expect(tally('riposte').n).toBe(1); expect(boonMv.blades).toHaveLength(1);
    run(far / RP.speed + 0.3);
    expect([hurt(a), hurt(b), hurt(c), hurt(back), hurt(deep)]).toEqual([true, true, false, false, false]);
    const once = a.maxHp - a.hp; run(0.5); expect(a.maxHp - a.hp).toBe(once);
    expect(boonMv.blades).toHaveLength(0); expect(tally('riposte').dmg).toBeGreaterThan(0);
    expect(runStats().moves['回锋']?.dmg ?? 0).toBeGreaterThan(0); // the 修炼场's row under its name
  });
  it('a block held past the window (挡下) sends none', () => {
    fresh(); const a = mon(60);
    blockAt(0.3); expect(runStats().guard.held).toBe(1);
    run(0.6); expect(tally('riposte').n).toBe(0); expect(hurt(a)).toBe(false);
  });
  it('not taken: none', () => { fresh(['beads']); const a = mon(60); blockAt(0.05); run(0.6); expect(runStats().guard.perfect).toBe(1); expect(hurt(a)).toBe(false); });
});

describe('碎星 (shatter)', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  const HEAVY = { mult: 1, knock: 60, stun: 0.3, heavy: true, stop: 0 } as never;
  /** A 星骸魔像 in its armored wind-up, struck heavy: interrupted (unless in its 打断冷却). */
  function breakGolem(g: Mon): void { go(g, 'wind'); g.mv = 'slam'; g.st = 0.1; hitTarget(hero(), g, HEAVY, hero().x); }
  it(`an interrupt: ${SH.time} s of every skill cooldown at × ${SH.rate} (the 觉醒技's too), then × 1`, () => {
    fresh(); const h = hero(), g = mon(30, 0, 'golem');
    h.cds.rise = 20; h.cds.guard = 20; const aw = Object.keys(h.cds).find((k) => DEFAULT_DATA.skills[k as SkillKey]?.awaken) as SkillKey; h.cds[aw] = 20;
    breakGolem(g); expect(g.state).toBe('interrupted'); expect(tally('shatter').n).toBe(1); expect(cdRate()).toBe(SH.rate);
    expect(boonMv.shatter).toBe(SH.time);
    run(0.3); // past the interrupt's hit-stop (nothing runs in it)
    const left = boonMv.shatter, cd0 = h.cds.rise, aw0 = h.cds[aw], g0 = h.cds.guard;
    expect(left).toBeGreaterThan(SH.time - 0.3); expect(cd0).toBeCloseTo(20 - (SH.time - left) * SH.rate, 6);
    run(left + STEP);
    expect(cd0 - h.cds.rise).toBeCloseTo(left * SH.rate, 1); expect(aw0 - h.cds[aw]).toBeCloseTo(left * SH.rate, 1); expect(g0 - h.cds.guard).toBeCloseTo(left * SH.rate, 1);
    expect(cdRate()).toBe(1);
    const cd1 = h.cds.rise; run(1); expect(cd1 - h.cds.rise).toBeCloseTo(1, 1);
  });
  it('struck again in its 打断冷却: not interrupted, no 碎星', () => {
    fresh(); const g = mon(30, 0, 'golem');
    breakGolem(g); run(0.5); breakGolem(g); expect(g.state).not.toBe('interrupted');
    expect(tally('shatter').n).toBe(1);
  });
  it('the skill info’s cooldown number is the same (only the clock runs fast)', () => {
    fresh(); const g = mon(30, 0, 'golem'), h = hero(); breakGolem(g); run(0.3);
    expect(h.cds.rise).toBe(0); press('rise'); tick(STEP); expect(h.cds.rise).toBeGreaterThan(0);
    const cd0 = h.cds.rise; fresh(['beads']); press('rise'); tick(STEP); expect(hero().cds.rise).toBeCloseTo(cd0, 9);
  });
  it('not taken: none', () => {
    fresh(['beads']); const h = hero(), g = mon(30, 0, 'golem'); h.cds.rise = 20;
    breakGolem(g); expect(g.state).toBe('interrupted'); run(0.3); const cd0 = h.cds.rise; run(2); expect(cd0 - h.cds.rise).toBeCloseTo(2, 1); expect(tally('shatter').n).toBe(0);
  });
});

describe('连冲 (dashChain)', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  /** Runs right and attacks: a 冲刺斩 starts. */
  function dash(): void {
    const h = hero(); keys.ArrowRight = true; tap.runDir = 1;
    for (let i = 0; i < 30 && h.state !== 'run'; i++) tick(STEP);
    expect(h.state).toBe('run'); press('atk'); tick(STEP); keys.ArrowRight = false; tap.runDir = 0;
    expect(h.mkey).toBe('dash');
  }
  /** Steps on until `real` s of real time after the current move began. */
  function until(real: number, from: number): void { while (game.time - from < real - 1e-9) tick(STEP); }
  it(`pressed within ${DC.within} s: another dash, ${DC.times} at most; the third press does nothing`, () => {
    fresh(); const h = hero();
    dash(); const c0 = h.cast;
    let t0 = game.time; until(DC.within - 0.05, t0); press('atk'); tick(STEP);
    expect(h.mkey).toBe('dash'); expect(h.cast).toBe(c0 + 1); expect(inChain(h)).toBe(true); expect(boonMv.chain).toBe(1);
    t0 = game.time; until(0.32, t0); press('atk'); tick(STEP);
    expect(h.cast).toBe(c0 + 2); expect(boonMv.chain).toBe(2);
    t0 = game.time; until(0.32, t0); press('atk'); tick(STEP);
    expect(boonMv.chain).toBe(2); expect(h.cast).toBe(c0 + 2); // still the second added dash
    expect(tally('dashChain').n).toBe(2);
  });
  it(`pressed past ${DC.within} s: no dash (the press is the next 普攻 once the dash is over)`, () => {
    fresh(); const h = hero();
    dash(); const t0 = game.time; until(DC.within + 0.03, t0); expect(h.mkey).toBe('dash');
    press('atk'); for (let i = 0; i < 30; i++) tick(STEP);
    expect(boonMv.chain).toBe(0); expect(h.mkey).not.toBe('dash');
  });
  it('at +50 % attack speed the window shrinks with the move', () => {
    const k = 1.5, late = (DC.within + 0.02) / k, early = (DC.within - 0.06) / k;
    fresh(NEW, { aspd: k - 1 }); const h = hero();
    dash(); let t0 = game.time; until(late, t0); expect(h.mkey).toBe('dash'); press('atk'); tick(STEP);
    expect(boonMv.chain).toBe(0); // inside 0.4 s of real time, outside it in move time
    fresh(NEW, { aspd: k - 1 }); dash(); t0 = game.time; until(early, t0); press('atk'); tick(STEP);
    expect(boonMv.chain).toBe(1);
  });
  it(`each added dash: the 冲刺斩's hits at × ${DC.mult}`, () => {
    fresh(NEW, { patk: 20000 }); const h = hero(), m = mon(1000); // big numbers: the rounding of each hit is lost in them
    /** Steps `sec` s keeping the target just in front of the hero; the HP it lost. */
    const follow = (done: () => boolean): number => { const hp = m.hp; for (let i = 0; i < 300 && !done(); i++) { m.x = h.x + h.face * 25; m.y = h.y; homes.set(m, { x: m.x, y: m.y }); still(); tick(STEP); } return hp - m.hp; };
    dash(); const c0 = h.cast, one = follow(() => h.mt >= 0.32); expect(one).toBeGreaterThan(0); // both hits are in (the hit-stop holds the move clock)
    press('atk'); tick(STEP); expect(inChain(h)).toBe(true);
    const two = follow(() => h.mt >= 0.32 || h.cast !== c0 + 1);
    expect(two / one).toBeCloseTo(DC.mult, 2);
  });
  it('its 霸体 and 无敌 are the data’s; statusOf and a hit agree in and out of the window (base and +50 % attack speed)', () => {
    for (const aspd of [0, 0.5]) {
      fresh(NEW, { aspd }); const h = hero(); dash();
      let t0 = game.time; until(0.32 / (1 + aspd), t0); press('atk'); tick(STEP); expect(inChain(h)).toBe(true);
      const arm = moveSpan(DC.armor, h.move!.dur), inv = moveSpan(DC.inv, h.move!.dur);
      const s = makeMon('slime', h.x + 20, h.y); s.inv = 0; go(s, 'idle'); s.cd = 99;
      t0 = game.time;
      for (const at of [0.02, 0.15]) {
        until(at / (1 + aspd), t0); if (!inChain(h)) break;
        const want = inv && h.mt >= inv[0] && h.mt <= inv[1] ? 'inv' : arm && h.mt >= arm[0] && h.mt <= arm[1] ? 'armor' : null;
        expect(statusOf(h)).toBe(want);
        const hp = h.hp, landed = hitTarget(s, h, { mult: 1, knock: 60, stun: 0.3 } as never, s.x);
        expect(landed).toBe(want !== 'inv'); expect(h.hp < hp).toBe(want !== 'inv');
        if (want === null) { expect(h.state).toBe('hurt'); break; } // knocked out of the dash: that is the "no 霸体"
      }
    }
  });
  it('霸体 and 无敌 windows written into the data are the ones statusOf and a hit go by (base and +50 % attack speed)', () => {
    for (const aspd of [0, 0.5]) {
      fresh(NEW, { aspd });
      Object.assign(W.D.well.boons.dashChain as unknown as Record<string, unknown>, { armor: [0.05, 0.15], inv: [0.2, 0.3] });
      const h = hero(); dash();
      const t0 = game.time; until(0.32 / (1 + aspd), t0); press('atk'); tick(STEP); expect(inChain(h)).toBe(true);
      const cast = h.cast, s = makeMon('slime', h.x + 20, h.y); s.inv = 0; go(s, 'idle'); s.cd = 99;
      const to = (mt: number): void => { for (let i = 0; i < 200 && h.cast === cast && h.state === 'move' && h.mt < mt; i++) tick(STEP); expect(h.cast).toBe(cast); };
      const strike = (): { landed: boolean; lost: boolean } => { const hp = h.hp, landed = hitTarget(s, h, { mult: 1, knock: 60, stun: 0.3 } as never, s.x); return { landed, lost: h.hp < hp }; };
      to(0.1); expect(statusOf(h)).toBe('armor');
      expect(strike()).toEqual({ landed: true, lost: true });
      expect(h.state).toBe('move'); expect(inChain(h)).toBe(true); // 霸体: the dash goes on
      to(0.25); expect(statusOf(h)).toBe('inv');
      expect(strike()).toEqual({ landed: false, lost: false });
      to(0.36); expect(h.mt).toBeLessThan(h.move!.dur); expect(statusOf(h)).toBeNull();
      expect(strike()).toEqual({ landed: true, lost: true }); expect(h.state).toBe('hurt');
    }
  });
  it('not taken: a press in the window is not a dash', () => {
    fresh(['beads']); const h = hero(); dash(); const c0 = h.cast;
    const t0 = game.time; until(0.35, t0); press('atk'); tick(STEP);
    expect(boonMv.chain).toBe(0); expect(h.cast === c0 || h.mkey !== 'dash').toBe(true);
  });
});

describe('连珠 (beads)', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  const HIT = { mult: 1, stop: 0 } as never;
  it(`the combo at ${BD.every} and ${BD.every * 2}: a ring round the hero each (radius × 技能范围); broken, counting starts over`, () => {
    fresh(); const h = hero(), r = BD.r * extraBig();
    const t = mon(300), near = mon(r * 0.95), out = mon(-r * 1.05);
    for (let i = 0; i < BD.every - 1; i++) hitTarget(h, t, HIT, h.x);
    tick(STEP); expect(tally('beads').n).toBe(0); expect(hurt(near)).toBe(false);
    hitTarget(h, t, HIT, h.x); tick(STEP);
    expect(game.combo).toBeGreaterThanOrEqual(BD.every);
    expect(tally('beads').n).toBe(1); expect(hurt(near)).toBe(true); expect(hurt(out)).toBe(false); expect(hurt(t)).toBe(true);
    while (game.combo < BD.every * 2 - 1) hitTarget(h, t, HIT, h.x);
    tick(STEP); expect(tally('beads').n).toBe(1);
    hitTarget(h, t, HIT, h.x); tick(STEP); expect(tally('beads').n).toBe(2);
    // broken: the count starts over
    for (let i = 0; i < 200 && game.combo > 0; i++) tick(STEP);
    expect(game.combo).toBe(0);
    for (let i = 0; i < BD.every - 1; i++) hitTarget(h, t, HIT, h.x);
    tick(STEP); expect(tally('beads').n).toBe(2);
    hitTarget(h, t, HIT, h.x); tick(STEP); expect(tally('beads').n).toBe(3);
    expect(runStats().moves['连珠']?.dmg ?? 0).toBeGreaterThan(0);
  });
  it('not taken: none', () => {
    fresh(['riposte']); const h = hero(), t = mon(300), near = mon(20);
    for (let i = 0; i < BD.every * 2; i++) hitTarget(h, t, HIT, h.x);
    tick(STEP); expect(hurt(near)).toBe(false); expect(tally('beads').n).toBe(0);
  });
});
