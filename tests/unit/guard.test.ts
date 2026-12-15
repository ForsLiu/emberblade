// BACKLOG 112 (SPEC M4 8., 验收 “格挡”, “霸体和无敌一致”): 格挡 held. A hit 0.1 s in is a 完美格挡 (no HP lost, guard.perfect
// +1, 0.4 s of slow-down, a skill casts on the next frame); 0.3 s in, a hit from in front takes 20 %, no launch, a guard
// stun, guard.held +1; from behind, as usual. Let go, it cannot be pressed again for 0.8 s; held, the arrows only turn.
// statusOf says 无敌 in the window and nothing after it, and a hit does what statusOf says, at base speed and at +50 %.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setAttrs, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { statusOf } from '../../src/logic/status';
import { guardNow } from '../../src/logic/guard';
import { runStats } from '../../src/logic/stats';
import { knows, learned } from '../../src/logic/absorb';
import { inBar } from '../../src/logic/skillbar';
import { skillInfo } from '../../src/logic/skillInfo';
import { setBot } from '../../src/logic/bot';
import { guardBot } from '../../src/logic/guardBot';
import type { Stats } from '../../src/logic/heroStats';
import type { HitSpec } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const G = DEFAULT_DATA.skills.guard!;
const hero = () => W.hero!;

function fresh(attrs: Partial<Stats> = {}): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands (dodging is not a status: dodge.test.ts)
  Object.assign(save, newSave(), { started: true, cleared: 5, lv: 35 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(100); startDojo('town', true); setBranch('blood');
  W.ents = []; // no posts in the way
  setHeroLv(DEFAULT_DATA.dojo.seqLv); setHeroSw({ learnAll: true, infMp: true }); setAttrs(attrs);
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); setBot(false); endDojo(); });

/** A slime standing `dx` px from the hero (in front for dx > 0, the hero facing right), idle for good. */
function foe(dx: number): Mon { const h = hero(), m = makeMon('slime', h.x + dx, h.y); m.inv = 0; go(m, 'idle'); m.cd = 99; W.ents.push(m); return m; }
/** A plain hit; `lift` launches when it lands. */
const HIT: HitSpec = { mult: 1, knock: 60, stun: 0.3 }, LIFT: HitSpec = { mult: 1, knock: 60, lift: 220 };
/** The HP the hit takes off a hero standing idle (the reference for the 20 %). */
function plain(hit: HitSpec): number {
  const h = hero(), m = foe(30), hp = h.hp; hitTarget(m, h, hit, m.x); const lost = hp - h.hp;
  fresh(); return lost;
}
/** Presses 格挡 and holds it until `t` s after the press. */
function guardTo(t: number): void {
  const h = hero(); inp.held.guard = true; press('guard'); tick(STEP);
  expect(h.state, 'guarding').toBe('guard');
  for (let i = 0; i < 600 && h.st < t - 1e-9; i++) tick(STEP);
}

describe('格挡 (BACKLOG 112)', () => {
  it('data: from the 镜湖, Lv 35, 0.8 s cooldown, a 0.2 s 无敌 window that is the 完美格挡 window, no 霸体', () => {
    expect(G.from).toEqual({ lake: true }); expect(G.lv).toBe(35); expect(G.cd).toBe(0.8); expect(G.mp).toBe(0);
    expect(G.armor).toBe(false); expect(G.inv).toEqual([0, G.guard!.perfect]); expect(G.guard!.take).toBe(0.2);
    expect(G.guard!.slow).toEqual({ scale: 0.3, time: 0.4 }); expect(G.guard!.stun).toBe(0.12); expect(G.guard!.push).toBe(0.5);
    expect(DEFAULT_DATA.skillbar.order.indexOf('guard')).toBe(4); // after the common four
  });

  it('only 学会全部技能 knows it until the 镜湖 (BACKLOG 113)', () => {
    expect(knows('guard')).toBe(true); expect(inBar('guard')).toBe(true);
    setHeroSw({ learnAll: false }); expect(learned('guard')).toBe(false);
  });

  it('0.1 s in: a 完美格挡: no HP lost, guard.perfect +1, 0.4 s of slow-down, a skill casts on the next frame', () => {
    const h = hero(), m = foe(30), p0 = runStats().guard.perfect;
    guardTo(0.1); expect(statusOf(h)).toBe('inv');
    const hp = h.hp; expect(hitTarget(m, h, HIT, m.x)).toBe(false);
    expect(h.hp).toBe(hp); expect(runStats().guard.perfect).toBe(p0 + 1);
    expect(h.state).toBe('idle'); expect(guardNow(h).slow).toBeCloseTo(0.4, 9);
    // the slow-down: the game runs at 0.3 for 0.4 s of real time
    const a0 = game.atime; tick(STEP); expect(game.atime - a0).toBeCloseTo(STEP * 0.3, 9);
    press('rise'); tick(STEP); expect(h.mkey).toBe('rise');
    for (let i = 0; i < 24; i++) tick(STEP);
    expect(guardNow(h).slow).toBe(0);
    const a1 = game.atime; tick(STEP); expect(game.atime - a1).toBeLessThanOrEqual(STEP + 1e-9);
  });

  it('a 完美格挡 is from any side; a launching hit too', () => {
    const h = hero(), m = foe(-30); guardTo(0.05);
    const hp = h.hp; hitTarget(m, h, LIFT, m.x); expect(h.hp).toBe(hp); expect(h.state).toBe('idle'); expect(h.z).toBe(0);
  });

  it('0.3 s in, from in front: 20 % of the damage, no launch, guard stun, guard.held +1, a short slide back', () => {
    const full = plain(LIFT), h = hero(), m = foe(30), n0 = runStats().guard.held;
    guardTo(0.3); expect(statusOf(h)).toBeNull();
    const hp = h.hp, x0 = h.x; expect(hitTarget(m, h, LIFT, m.x)).toBe(true);
    expect(hp - h.hp).toBe(Math.round(full * 0.2)); expect(full).toBeGreaterThan(10);
    expect(h.state).toBe('guard'); expect(h.vz).toBe(0); expect(runStats().guard.held).toBe(n0 + 1);
    expect(guardNow(h).stun).toBeCloseTo(G.guard!.stun, 9);
    // the stun runs out while held, the hero slid back (the hit came from the right), still guarding
    for (let i = 0; i < 30; i++) tick(STEP); // the stun and the hit-stop
    expect(h.x).toBeLessThan(x0); expect(guardNow(h).stun).toBe(0); expect(h.state).toBe('guard');
    // let go during a stun: the guard holds until the stun is over
    hitTarget(m, h, HIT, m.x); inp.held.guard = false; tick(STEP); expect(h.state).toBe('guard');
    for (let i = 0; i < 30; i++) tick(STEP); expect(h.state).toBe('idle');
  });

  it('0.3 s in, from behind: as usual (all the damage, launched)', () => {
    const full = plain(LIFT), h = hero(), m = foe(-30), n0 = runStats().guard.held;
    guardTo(0.3); const hp = h.hp;
    hitTarget(m, h, LIFT, m.x); expect(hp - h.hp).toBe(full); expect(h.state).toBe('air'); expect(runStats().guard.held).toBe(n0);
    // knocked out of it: the cooldown starts all the same (once the hit-stop is over)
    for (let i = 0; i < 10; i++) tick(STEP); expect(h.cds.guard).toBeGreaterThan(0);
  });

  it('let go: 0.5 s later it cannot be pressed, 0.9 s later it can', () => {
    const h = hero(); guardTo(0.3); inp.held.guard = false; tick(STEP);
    expect(h.state).toBe('idle'); expect(h.cds.guard).toBeGreaterThan(0.5);
    for (let i = 0; i < 30; i++) tick(STEP);
    inp.held.guard = true; press('guard'); tick(STEP); expect(h.state).not.toBe('guard');
    for (let i = 0; i < 24; i++) tick(STEP);
    press('guard'); tick(STEP); expect(h.state).toBe('guard');
  });

  it('a 完美格挡 starts the cooldown too', () => {
    const h = hero(), m = foe(30); guardTo(0.1); hitTarget(m, h, HIT, m.x);
    expect(h.cds.guard).toBeGreaterThan(0);
  });

  it('held, the arrows only turn the hero (no walking)', () => {
    const h = hero(); guardTo(0.3); const x = h.x, y = h.y;
    keys.ArrowLeft = true; keys.ArrowDown = true; for (let i = 0; i < 20; i++) tick(STEP);
    expect(h.x).toBe(x); expect(h.y).toBe(y); expect(h.face).toBe(-1); expect(h.state).toBe('guard');
    keys.ArrowLeft = false; keys.ArrowDown = false;
  });

  for (const [label, attrs] of [['at base speed', {}], ['at +50 % attack and cast speed', { aspd: 0.5, cspd: 0.5 }]] as const) {
    it(`statusOf and the hit agree, inside and outside the window, ${label}`, () => {
      for (const [t, want] of [[STEP, 'inv'], [0.1, 'inv'], [0.2 - STEP, 'inv'], [0.2 + 2 * STEP, null], [0.5, null]] as const) {
        fresh(attrs); const h = hero(), m = foe(30); guardTo(t);
        expect(statusOf(h), `${t.toFixed(3)} s`).toBe(want);
        const hp = h.hp, landed = hitTarget(m, h, HIT, m.x);
        expect(landed, `${t.toFixed(3)} s`).toBe(want === null);
        expect(h.hp < hp, `${t.toFixed(3)} s`).toBe(want === null);
      }
    });
  }

  it('skill info: the window, the slow-down, 20 % in front, behind as usual, 0.8 s after letting go; 无敌 0–0.2 s', () => {
    const info = skillInfo('guard')!, lines = info.lines.map((l) => l.text);
    expect(lines).toContain('来源：幕间《觉醒》');
    expect(lines).toContain('刚按下的 0.2 秒是完美格挡，不掉血。');
    expect(lines).toContain('完美格挡时，时间慢下来一瞬。');
    expect(lines).toContain('按住时，正面挨打只掉 20% 的血。');
    expect(lines).toContain('背后挨打照常。');
    // the cooldown it writes is the one letting go starts (the same function)
    const h = hero(); guardTo(0.3); inp.held.guard = false; tick(STEP);
    expect(h.cds.guard).toBeCloseTo(info.cd, 9);
    expect(lines).toContain(`松开以后 ${info.cd} 秒才能再挡。`); expect(info.cd).toBe(0.8);
    expect(lines).toContain('无敌：0–0.2 秒');
  });

  it('the walking bot guards a close attack about to land (chance 1 here), and lets go after it', () => {
    overrideRandom(() => 0); // every draw under the chance
    // the 修炼场 runs its own sequence bot: the walking bot's guard rule is called here as walkStep calls it
    const h = hero(), m = foe(24); h.backCd = 0;
    go(m, 'wind'); m.face = -1;
    let at = -1;
    for (let i = 0; i < 120 && at < 0; i++) { guardBot(h); tick(STEP); if (h.state === 'guard') at = m.st; }
    // pressed within `lead` s of the end of the bite's wind-up
    expect(at).toBeGreaterThanOrEqual(DEFAULT_DATA.monsters.slime.attacks.bite.wind - G.bot!.lead! - 2 * STEP);
    for (let i = 0; i < 120 && h.state === 'guard'; i++) { guardBot(h); tick(STEP); }
    expect(h.state).not.toBe('guard');
    expect(runStats().guard.perfect).toBe(1); // the bite came inside the window
  });

  it('the walking bot holds through every small monster\'s close attack (playtest 112: each kind names its attack state its own way)', () => {
    const kinds = Object.entries(DEFAULT_DATA.monsters).filter(([, m]) => Object.values(m.attacks).some((a) => a.kind === 'melee' || a.kind === 'sweep')).map(([k]) => k);
    expect(kinds.length).toBeGreaterThanOrEqual(10);
    const missed: string[] = [];
    for (const kind of kinds) {
      fresh(); overrideRandom(() => 0);
      const h = hero(), m = makeMon(kind as 'slime', h.x + 24, h.y); m.inv = 0; W.ents.push(m); h.backCd = 0;
      const A = Object.values(DEFAULT_DATA.monsters[kind as 'slime'].attacks).find((a) => a.kind === 'melee' || a.kind === 'sweep')!;
      m.mv = Object.keys(DEFAULT_DATA.monsters[kind as 'slime'].attacks).find((k) => (DEFAULT_DATA.monsters[kind as 'slime'].attacks as Record<string, unknown>)[k] === A)!;
      go(m, 'wind'); m.face = -1;
      const hp = h.hp;
      for (let i = 0; i < 150; i++) { guardBot(h); tick(STEP); }
      const g = runStats().guard;
      if (g.perfect + g.held === 0 && h.hp < hp) missed.push(kind);
    }
    expect(missed).toEqual([]);
  });

  it('chance 0: it does not guard; nor against a boss while 后跳 is ready', () => {
    overrideRandom(() => 0.99);
    const h = hero(), m = foe(24); go(m, 'wind'); m.face = -1;
    for (let i = 0; i < 40; i++) { guardBot(h); tick(STEP); expect(h.state).not.toBe('guard'); }
  });

  it('a boss\'s close wind-up: no guard while 后跳 is ready (the bot back-steps it), a guard while 后跳 cools down', () => {
    const [bid, key] = Object.entries(DEFAULT_DATA.bosses).flatMap(([b, B]) => Object.entries(B.attacks).filter(([, A]) => A.kind === 'melee' && A.box).map(([k]) => [b, k]))[0];
    for (const backCd of [0, 5]) {
      fresh(); overrideRandom(() => 0);
      const h = hero(), A = DEFAULT_DATA.bosses[bid].attacks[key], m = makeMon('boss', h.x + 30, h.y, bid);
      m.inv = 0; m.mv = key; go(m, 'wind'); m.face = -1; m.st = A.wind - 0.05; W.ents.push(m); h.backCd = backCd;
      guardBot(h); tick(STEP);
      expect(h.state === 'guard', `后跳 cooldown ${backCd}`).toBe(backCd > 0);
    }
  });

  it('the fast bot never presses it', () => {
    const h = hero(); foe(24); setBot(true, 'fast');
    for (let i = 0; i < 600; i++) { tick(STEP); expect(h.state).not.toBe('guard'); }
  });
});
