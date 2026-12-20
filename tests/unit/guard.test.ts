// BACKLOG 112 (SPEC M4 8., 验收 “格挡”, “霸体和无敌一致”): 格挡 held. A hit 0.1 s in is a 完美格挡 (no HP lost, guard.perfect
// +1, 0.4 s of slow-down, a skill casts on the next frame); 0.3 s in, a hit from in front takes 20 %, no launch, a guard
// stun, guard.held +1; from behind, as usual. Let go, it cannot be pressed again for 0.8 s; held, the arrows only turn.
// statusOf says 无敌 in the window and nothing after it, and a hit does what statusOf says, at base speed and at +50 %.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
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
import { guardBot, guardWaits, resetGuardBot } from '../../src/logic/guardBot';
import type { Stats } from '../../src/logic/heroStats';
import type { HitSpec } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const G = DEFAULT_DATA.skills.guard!;
/** The mechanism tests draw against SPEC M5 1a's example chances (0.5, a boss 0.4); the data's are tuned by the balance (BACKLOG 139). */
const exampleChances = (): void => { Object.assign(W.D.skills.guard!.bot!, { chance: 0.5, bossChance: 0.4 }); };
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
    expect(lines).toContain('举着时能直接翻滚、后跳、出招。'); // BACKLOG 143: shown while `breakBy` lists any way out
    // the cooldown it writes is the one letting go starts (the same function)
    const h = hero(); guardTo(0.3); inp.held.guard = false; tick(STEP);
    expect(h.cds.guard).toBeCloseTo(info.cd, 9);
    expect(lines).toContain(`松开以后 ${info.cd} 秒才能再挡。`); expect(info.cd).toBe(0.8);
    expect(lines).toContain('无敌：0–0.2 秒');
  });

  it('skill info (BACKLOG 143): the line about breaking out shows while `breakBy` lists a way out, from the same data', () => {
    expect(skillInfo('guard')!.lines.map((l) => l.text)).toContain('举着时能直接翻滚、后跳、出招。');
    W.D.skills.guard.guard!.breakBy = [];
    expect(skillInfo('guard')!.lines.map((l) => l.text)).not.toContain('举着时能直接翻滚、后跳、出招。');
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
    overrideRandom(() => 0.99); exampleChances();
    const h = hero(), m = foe(24); go(m, 'wind'); m.face = -1;
    for (let i = 0; i < 40; i++) { guardBot(h); tick(STEP); expect(h.state).not.toBe('guard'); }
  });

  it('the fast bot never presses it', () => {
    const h = hero(); foe(24); setBot(true, 'fast');
    for (let i = 0; i < 600; i++) { tick(STEP); expect(h.state).not.toBe('guard'); }
  });
});

// SPEC M5 1a (BACKLOG 122): held (the 完美格挡 window too), a press of 后跳, 前滚翻, 普攻 or a skill ends the guard and that
// move starts on the same frame, the cooldown from then; not in the 0.12 s guard stun after a block.
describe('格挡: broken by a move (BACKLOG 122)', () => {
  it('data: breakBy is 后跳, 前滚翻, 普攻, skills; the walking bot\'s chances as tuned in BACKLOG 139 (SPEC M5 1a started at 0.5 / 0.4)', () => {
    expect(G.guard!.breakBy).toEqual(['back', 'roll', 'atk', 'skill']);
    expect([G.bot!.chance, G.bot!.bossChance, G.bot!.lead]).toEqual([1, 1, 0.15]); // BACKLOG 139 tuned (SPEC M5 1a: 0.5, 0.4, 0.05)
  });

  const MOVES: [string, (s: { state: string; mkey: string | null }) => boolean][] = [
    ['back', (s) => s.state === 'move' && s.mkey === 'back'], ['roll', (s) => s.state === 'move' && s.mkey === 'roll'],
    ['atk', (s) => s.state === 'move' && s.mkey === 'atk1'], ['rise', (s) => s.state === 'move' && s.mkey === 'rise'],
  ];
  for (const t of [0.1, 0.3]) for (const [b, ok] of MOVES) {
    it(`${t} s in (${t < G.guard!.perfect ? 'the 完美格挡 window' : 'held'}): ${b} starts on the same frame, the guard is over, its cooldown from then`, () => {
      const h = hero(); h.backCd = 0; guardTo(t); expect(guardNow(h).perfect).toBe(t < G.guard!.perfect);
      press(b as 'atk'); tick(STEP);
      expect(ok(h), `${h.state} ${h.mkey}`).toBe(true); expect(guardNow(h).on).toBe(false); expect(statusOf(h) === 'inv' && h.state === 'guard').toBe(false);
      expect(h.cds.guard).toBeCloseTo(G.cd, 9); // the full cooldown, starting this frame
      expect(inp.held.guard).toBe(true); // still held down: it does not come back by itself
      tick(STEP); expect(h.state).not.toBe('guard');
    });
  }

  it('a skill on cooldown, or 后跳 cooling down, does not break it (the guard stays up)', () => {
    const h = hero(); h.cds.rise = 5; h.backCd = 5; guardTo(0.3);
    press('rise'); tick(STEP); expect(h.state).toBe('guard');
    press('back'); tick(STEP); expect(h.state).toBe('guard');
    press('jump'); tick(STEP); expect(h.state).toBe('guard'); // 跳 is not in breakBy
  });

  it('in the guard stun after a block nothing comes out; after it, it does', () => {
    const h = hero(), m = foe(30); h.backCd = 0; guardTo(0.3);
    hitTarget(m, h, HIT, m.x); expect(guardNow(h).stun).toBeGreaterThan(0);
    for (let i = 0; i < 4 && guardNow(h).stun > 0; i++) { press('roll'); tick(STEP); expect(h.state).toBe('guard'); }
    for (let i = 0; i < 30 && guardNow(h).stun > 0; i++) tick(STEP);
    inp.buf = null; tick(STEP);
    press('roll'); tick(STEP); expect(h.mkey).toBe('roll');
  });
});

describe('the walking bot and a boss (BACKLOG 122)', () => {
  it('a boss\'s close wind-up with 后跳 ready: guarded with bossChance (0.45 > 0.4: back-step, 0: guard); 后跳 cooling: chance', () => {
    const [bid, key] = Object.entries(DEFAULT_DATA.bosses).flatMap(([b, B]) => Object.entries(B.attacks).filter(([, A]) => A.kind === 'melee' && A.box).map(([k]) => [b, k]))[0];
    for (const [r, backCd, want] of [[0.45, 0, false], [0, 0, true], [0.45, 5, true], [0.6, 5, false]] as const) {
      fresh(); resetGuardBot(); overrideRandom(() => r); exampleChances();
      const h = hero(), A = DEFAULT_DATA.bosses[bid].attacks[key], m = makeMon('boss', h.x + 30, h.y, bid);
      m.inv = 0; m.mv = key; go(m, 'wind'); m.face = -1; m.st = A.wind - 0.05; W.ents.push(m); h.backCd = backCd;
      guardBot(h); tick(STEP);
      expect(h.state === 'guard', `draw ${r}, 后跳 cooldown ${backCd}`).toBe(want);
    }
  });

  it('decided to guard, it waits for the moment (guardWaits) rather than pressing early', () => {
    const [bid, key] = Object.entries(DEFAULT_DATA.bosses).flatMap(([b, B]) => Object.entries(B.attacks).filter(([, A]) => A.kind === 'melee' && A.box).map(([k]) => [b, k]))[0];
    resetGuardBot(); overrideRandom(() => 0);
    const h = hero(), m = makeMon('boss', h.x + 30, h.y, bid);
    m.inv = 0; m.mv = key; go(m, 'wind'); m.face = -1; m.st = 0; W.ents.push(m); h.backCd = 0;
    expect(guardBot(h)).toBe(false); expect(guardWaits(m)).toBe(true); expect(h.state).not.toBe('guard');
  });

  it('the decision is for that wind-up only: a later wind-up of another kind (not close) is not waited for', () => {
    const [bid, key, far] = Object.entries(DEFAULT_DATA.bosses).flatMap(([b, B]) => {
      const close = Object.entries(B.attacks).find(([, A]) => A.kind === 'melee' && A.box), other = Object.entries(B.attacks).find(([, A]) => A.kind !== 'melee' && A.kind !== 'sweep');
      return close && other ? [[b, close[0], other[0]]] : [];
    })[0];
    resetGuardBot(); overrideRandom(() => 0);
    const h = hero(), m = makeMon('boss', h.x + 30, h.y, bid);
    m.inv = 0; m.mv = key; go(m, 'wind'); m.face = -1; m.st = 0; W.ents.push(m); h.backCd = 0;
    guardBot(h); expect(guardWaits(m)).toBe(true);
    go(m, 'idle'); guardBot(h); expect(guardWaits(m)).toBe(false);
    m.mv = far; go(m, 'wind'); m.st = 0; guardBot(h); expect(guardWaits(m)).toBe(false);
  });
});

describe('the walking bot in a boss room: bossChance 0 and 0.4 (BACKLOG 122)', () => {
  /** 审判庭地牢's boss room after the awakening (格挡 learned and on the bar), the walking bot for `sec` s, god on. */
  function bossFight(bossChance: number, sec: number): { perfect: number; held: number } {
    endDojo(); overrideRandom(null); W.D = clone(DEFAULT_DATA); W.D.skills.guard!.bot!.bossChance = bossChance;
    Object.assign(save, newSave(), { started: true, finished: true, cleared: 9, lv: 36, branch: 'blood' });
    save.flags.rescued = { mag: true }; save.flags.awakened = true;
    const D = W.D.dungeons.findIndex((d) => d.boss === 'victor');
    Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: D, dojo: null, train: null });
    fixSeed(122); resetRun(); game.dungeon = D; skipToRoom(rooms().length - 1);
    expect(knows('guard') && inBar('guard')).toBe(true);
    const b = game.boss!; for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
    b.hp = b.maxHp = 1e9; setBot(true, 'walk');
    for (let i = 0; i < sec / STEP; i++) tick(STEP);
    setBot(false);
    return runStats().guard;
  }
  it('with 0 it guards the boss only while 后跳 cools down; with 0.4 more often', () => {
    const none = bossFight(0, 60), some = bossFight(0.4, 60);
    expect(some.perfect + some.held, `0: ${JSON.stringify(none)}, 0.4: ${JSON.stringify(some)}`).toBeGreaterThan(none.perfect + none.held);
  });
});
