// BACKLOG 140 (SPEC M5 验收): the gaps the earlier M5 tests left in the automatic acceptance list.
// - 霸体和无敌一致: an enemy hit landed on the hero in and out of 巡夜者 5 件's stomp, 灰烬 5 件's finisher and 剑术院 5 件's
//   cut back does what statusOf says at that moment (HP lost or not, staggered / launched or not), at base speed and +50 %.
// - 套装总表 test points: 巡夜者 3 件's wave range (0.97 / 1.03 of 255, and of 170 with 2 件), 灰烬 3 件's box edges, 晨曦 3 件's
//   reach; 血誓部 3 件's layers in frenzyBuff().n (what state().buffs.frenzy.n reads).
// - 史诗 not worn: no 剑匣 sword after 换剑; without 千刃 光剑's 拔刀术 beam and the sheath's slash go out one each.
// - 难度: 王者's gap between moves × `king.cd` (0.75, Q151) for a boss and an elite in play; no story line on a 冒险 / 王者 replay.
// - 修炼场: all 53 M5 pieces can be put on through the 修炼场's gear setter and take effect; follow-up damage gets a row under
//   its own name in dojoStats().moves.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Back, type BranchId, type DiffId, type HitSpec, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setAttrs, setGear, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { epicNow, setsNow } from '../../src/logic/sets';
import { setFxOf } from '../../src/logic/setMoves';
import { statusOf, inSpan, type Status } from '../../src/logic/status';
import { chargeNow, isBack } from '../../src/logic/draw';
import { heroWeapon } from '../../src/logic/saint';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { fieldLook } from '../../src/logic/swordField';
import { frenzyBuff, frenzyStacks } from '../../src/logic/frenzy';
import { linkedAll } from '../../src/logic/bloodLink';
import { runStats } from '../../src/logic/stats';
import { mergedFrom } from '../../src/logic/numMerge';
import { dojoStats } from '../../src/logic/dojoStats';
import { skillInfo } from '../../src/logic/skillInfo';
import { TXT } from '../../src/logic/text';
import type { Mon, WaveProj } from '../../src/logic/types';

const SETS = DEFAULT_DATA.sets;
const NW = ['巡夜者的油布大衣', '巡夜者的绑腿', '巡夜者的风帽', '巡夜者的夜行靴', '巡夜者的提灯手套'];
const ASH = ['灰烬鳞甲', '灰烬裹腿', '灰烬兜帽', '灰烬软靴', '灰烬手甲'];
const DAWN = ['晨曦祷甲', '晨曦圣纹护腿', '晨曦冠盔', '晨曦朝圣靴', '晨曦执灯手套'];
const ACADEMY = ['剑术院的练剑服', '剑术院的长裤', '剑术院的护额', '剑术院的软底靴', '剑术院的握剑手套'];
const OATH = ['血誓部的熊皮甲', '血誓部的毛皮裤', '血誓部的骨盔', '血誓部的雪地靴', '血誓部的缠血绷带'];
const FANG = ['狼牙手串', '头狼的牙坠', '狼牙骨戒'];
const hero = () => W.hero!;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function put(...names: string[]): void {
  for (const n of names) { save.bag.push({ id: id(n), lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id(n)].slot] = save.bag.length - 1; }
}

/** The 修炼场 at Lv40 (as sets131–137 set it up): every monster hit lands, the hero at (300, 222) facing right. */
function fresh(b: BranchId | null = 'saint'): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(140); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = []; W.projs = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; inp.held.draw = false; });

/** A still skeleton `dx` px in front of the hero with plenty of HP and no defense (pushed into W.ents). */
function mon(dx: number, dy = 0): Mon {
  const h = hero(), m = makeMon('skeleton', h.x + dx, h.y + dy);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
/** Runs `n` steps holding `ms` at `at()` (recomputed each step: an offset from the hero stays an offset). */
function held(n: number, ms: Mon[], at: () => [number, number][]): void {
  const pin = (): void => { const p = at(); ms.forEach((m, i) => { m.x = p[i][0]; m.y = p[i][1]; m.vx = 0; m.vy = 0; m.z = 0; m.vz = 0; m.state = 'idle'; m.cd = 99; }); };
  for (let i = 0; i < n; i++) { pin(); tick(STEP); } pin();
}
function start(k: SkillKey, n = 30): void { press(k); for (let i = 0; i < n && hero().mkey !== k; i++) tick(STEP); expect(hero().mkey, k).toBe(k); }
const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
const settle = (): void => { for (let i = 0; i < 400 && hero().state === 'move'; i++) tick(STEP); };
const hits = (m: Mon): number => W.nums.filter((x) => x.ref === m && (x.kind === 'dmg' || x.kind === 'crit')).length;
const waves = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave');
const idle = (): void => { const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; };
function swap(w: 'great' | 'tachi' | 'dual' | 'light'): void {
  idle(); hero().cds.swap = 0; press('swap'); for (let i = 0; i < 30 && !swapOpen(); i++) tick(STEP);
  expect(pickWeapon(w)).toBe(true); expect(heroWeapon()).toBe(w);
}
/** Holds 拔刀术 to a full charge (pressing 剑气斩 `stores` times on the way) and lets go; returns once the cut has started. */
function draw(stores = 0): void {
  const h = hero(); idle(); h.cds.draw = 0;
  inp.held.draw = true; press('draw'); for (let i = 0; i < 30 && h.state !== 'charge'; i++) tick(STEP);
  expect(h.state).toBe('charge');
  for (let i = 0; i < stores; i++) { h.cds.slash = 0; press('slash'); tick(STEP); }
  for (let i = 0; i < 200 && !chargeNow()?.full; i++) tick(STEP);
  inp.held.draw = false; for (let i = 0; i < 10 && h.mkey !== 'draw'; i++) tick(STEP);
  expect(h.mkey).toBe('draw');
}
/** Casts 坠星斩 and runs until it lands (the shock waves are out, the stomp window opens). */
function meteorLand(): void {
  const h = hero(); h.cds.meteor = 0; start('meteor');
  for (let i = 0; i < 200 && !h.slammed; i++) tick(STEP);
  expect(h.slammed).toBe(true);
}

// ---------------------------------------------------------------------------------------------------------------------
// SPEC M5 验收 “霸体和无敌一致”
// ---------------------------------------------------------------------------------------------------------------------
describe('霸体和无敌一致: a real enemy hit in and out of the new moves does what statusOf says', () => {
  beforeEach(() => overrideRandom(() => 0.5)); // no crit, no dodge
  const STUN: HitSpec = { mult: 1, knock: 60, stun: 0.3 }, LIFT: HitSpec = { mult: 1, knock: 60, lift: 220 };
  /**
   * A skeleton 30 px in front strikes the hero once with `spec`; the outcome must be the status's: 'inv' misses (no HP
   * lost, the move goes on); 'armor' lands (HP lost) and the move goes on; none lands and staggers or launches.
   */
  function strikeAgrees(s: Status, spec: HitSpec, label: string): void {
    const h = hero(), m = mon(30); m.face = -1;
    const hp = h.hp, mv = h.move, landed = hitTarget(m, h, spec, m.x);
    const lost = h.hp < hp, kept = h.state === 'move' && h.move === mv, thrown = h.state === (spec.lift ? 'air' : 'hurt');
    if (s === 'inv') expect({ landed, lost, kept }, label).toEqual({ landed: false, lost: false, kept: true });
    else if (s === 'armor') expect({ landed, lost, kept }, label).toEqual({ landed: true, lost: true, kept: true });
    else expect({ landed, lost, thrown }, label).toEqual({ landed: true, lost: true, thrown: true });
  }
  /**
   * For each sample time `t` (on the move's clock; `null` = once the move is over): set up afresh (the speeds first), enter the move, run to
   * `t`, check statusOf against the data's window there, then strike (one stun hit, one launching hit). Returns the
   * statuses seen, so a case can make sure it covered both sides of the window.
   */
  function probe(enter: () => void, inMove: () => boolean, win: { armor?: boolean | [number, number] | null; inv?: [number, number] | null }, ts: (number | null)[], sp: number): Set<Status> {
    const seen = new Set<Status>();
    for (const t of ts) for (const spec of [STUN, LIFT]) {
      fresh(); if (sp) setAttrs({ aspd: sp, cspd: sp });
      enter();
      const h = hero(); expect(inMove(), 'in the move').toBe(true);
      if (t === null) settle(); else for (let i = 0; i < 200 && inMove() && h.mt < t; i++) tick(STEP);
      const label = `t ${t === null ? 'after' : h.mt.toFixed(3)} 攻速 +${sp * 100}% ${spec.lift ? 'lift' : 'stun'}`;
      if (t !== null) expect(inMove(), label).toBe(true);
      const want: Status = t === null ? null : inSpan(win.inv, h.mt) ? 'inv' : inSpan(win.armor, h.mt) ? 'armor' : null;
      const s = statusOf(h); expect(s, label).toBe(want); seen.add(s);
      strikeAgrees(s, spec, label);
    }
    return seen;
  }

  for (const sp of [0, 0.5]) {
    it(`巡夜者 5 件's stomp (霸体 0–0.3): struck in it, the stomp goes on; struck after it, the hero staggers (攻速 +${sp * 100}%)`, () => {
      const st = SETS.nightwatch.bonus['5']!.stomp as { armor: [number, number]; inv: null };
      const enter = (): void => {
        put(...NW); meteorLand(); settle(); W.projs = [];
        press('meteor'); for (let i = 0; i < 60 && setFxOf(hero().move)?.kind !== 'stomp'; i++) tick(STEP);
      };
      const seen = probe(enter, () => setFxOf(hero().move)?.kind === 'stomp', st, [0.05, 0.15, 0.25, null], sp);
      expect([...seen].sort()).toEqual(['armor', null].sort());
    });

    it(`灰烬 5 件's finisher (霸体 0–0.3): struck in it, the cut goes on; struck after it, the hero staggers (攻速 +${sp * 100}%)`, () => {
      const f = SETS.ash.bonus['5']!.finish as { armor: [number, number]; inv: null };
      const enter = (): void => {
        put(...ASH); start('spin');
        for (let i = 0; i < 400 && setFxOf(hero().move)?.kind !== 'finish'; i++) tick(STEP);
      };
      const seen = probe(enter, () => setFxOf(hero().move)?.kind === 'finish', f, [0.05, 0.15, 0.25, null], sp);
      expect([...seen].sort()).toEqual(['armor', null].sort());
    });

    it(`剑术院 5 件's cut back (无敌 0.02–0.16, no 霸体): struck in the window it misses, past it the hero staggers (攻速 +${sp * 100}%)`, () => {
      const B = SETS.academy.bonus['5']!.back as Back;
      const enter = (): void => {
        put(...ACADEMY); draw(); settle();
        press('draw'); tick(STEP);
      };
      const seen = probe(enter, () => hero().state === 'move' && isBack(hero().move), { armor: B.armor, inv: B.inv }, [0.06, 0.12, 0.3, null], sp);
      expect([...seen].sort()).toEqual(['inv', null].sort());
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// SPEC M5 套装总表 test points: the 3 件 boundaries; 血誓部 3 件's layers
// ---------------------------------------------------------------------------------------------------------------------
describe('套装总表: the 3 件 boundaries', () => {
  beforeEach(() => overrideRandom(() => 0.5));

  it('巡夜者 3 件: the shock wave reaches an enemy 0.97 × 255 px on, not 1.03 × 255; with 2 件 the same at 170', () => {
    // the distance: from the wave's front edge (14 px ahead of its middle) where it starts to the enemy's near side
    for (const [n, R] of [[2, 170], [3, 255]] as const) {
      fresh(); put(...NW.slice(0, n)); const h = hero(); meteorLand();
      const w = W.projs.find((p): p is WaveProj => p.k === 'gwave' && p.vx > 0)!; expect(w).toBeTruthy();
      expect(w.life * w.vx).toBeCloseTo(R, 6);
      const x0 = w.x - w.vx * w.t + 14;
      const a = mon(0), b = mon(0), at = (): [number, number][] => [[x0 + 0.97 * R + a.w / 2, h.y], [x0 + 1.03 * R + b.w / 2, h.y]];
      W.nums = []; held(Math.ceil((w.life + 0.3) / STEP), [a, b], at);
      expect([hits(a), hits(b)], `${n} 件`).toEqual([1, 0]);
    }
  });

  it('灰烬 3 件: the 旋刃 box ×1.25 — 0.97 of its front, back and depth edges struck, 1.03 not (and 2 件 at the old edges)', () => {
    for (const n of [2, 3]) {
      fresh(); put(...ASH.slice(0, n)); const h = hero();
      const base = DEFAULT_DATA.skills.spin!.multi!.box, k = n === 3 ? 1.25 : 1;
      start('spin'); const box = h.move!.multi!.box;
      expect([box[0], box[1], box[2]]).toEqual([base[0] * k, base[1] * k, base[2] * k]);
      const [back, front, depth] = [-box[0], box[1], box[2]];
      const ms = [mon(0), mon(0), mon(0), mon(0), mon(0), mon(0)], hw = ms[0].w / 2;
      const at = (): [number, number][] => [
        [h.x + 0.97 * front + hw, h.y], [h.x + 1.03 * front + hw, h.y], // front edge (the enemy's near side)
        [h.x - 0.97 * back - hw, h.y], [h.x - 1.03 * back - hw, h.y], // back edge
        [h.x, h.y + 0.97 * depth], [h.x, h.y - 1.03 * depth], // depth, either side of the row
      ];
      W.nums = []; held(90, ms, at);
      expect(ms.map((m) => hits(m) > 0), `${n} 件`).toEqual([true, false, true, false, true, false]);
    }
  });

  it('晨曦 3 件: 挑天斩 reaches 72 in front (48 × 1.5) — 0.97 struck, 1.03 not (and 2 件 at 48)', () => {
    for (const [n, R] of [[2, 48], [3, 72]] as const) {
      fresh(); put(...DAWN.slice(0, n)); W.D.skills.rise!.lunge = [0, 0.1, 0]; // the hero stands still: the reach is the box's alone
      const h = hero(), a = mon(0), b = mon(0), hw = a.w / 2, at = (): [number, number][] => [[h.x + 0.97 * R + hw, h.y], [h.x + 1.03 * R + hw, h.y]];
      held(1, [a, b], at); W.nums = [];
      press('rise'); for (let i = 0; i < 60; i++) held(1, [a, b], at);
      expect(runStats().moves.rise?.uses).toBe(1);
      expect([hits(a), hits(b)], `${n} 件`).toEqual([1, 0]);
    }
  });
});

describe('套装总表: 血誓部 3 件 — the layers show in frenzyBuff().n (state().buffs.frenzy.n)', () => {
  beforeEach(() => overrideRandom(() => 0.5));
  const frenzy = (): void => { const h = hero(); idle(); h.cds.frenzy = 0; start('frenzy'); for (let i = 0; i < 300 && h.mkey === 'frenzy'; i++) tick(STEP); };
  it('3 件: 1, 2, 3 layers after each cast, the same as frenzyStacks(); 2 件: always 1', () => {
    for (const n of [2, 3]) {
      fresh('blood'); put(...OATH.slice(0, n)); mon(40);
      const got: number[] = [];
      for (let i = 0; i < 3; i++) { frenzy(); expect(frenzyBuff()!.n).toBe(frenzyStacks()); got.push(frenzyBuff()!.n); }
      expect(got, `${n} 件`).toEqual(n === 3 ? [1, 2, 3] : [1, 1, 1]);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// SPEC M5 史诗总表: not worn, no effect (the controls for sets137's 剑匣 and 千刃 tests)
// ---------------------------------------------------------------------------------------------------------------------
describe('史诗 not worn', () => {
  beforeEach(() => overrideRandom(() => 0.5));
  it('剑匣 not worn (only in the bag): the first move after 换剑 brings no flying sword', () => {
    fresh(); save.bag.push({ id: id('剑匣'), lv: 0, fails: 0, new: false, lock: false });
    expect(epicNow()).toBeNull();
    const m = mon(30); swap('tachi'); idle(); press('atk'); let flew = 0;
    for (let i = 0; i < 60; i++) { tick(STEP); m.x = hero().x + 30; flew = Math.max(flew, fieldLook().flying.length); }
    expect(m.hp).toBeLessThan(m.maxHp); // the attack did land
    expect(flew).toBe(0); expect(runStats().gear['剑匣']).toBeUndefined();
  });

  it('千刃 not worn: 光剑\'s 拔刀术 beam and the sheath\'s slash go out one each (two waves, not six), 百分比掉血 on each', () => {
    const count = (thousand: boolean): WaveProj[] => {
      fresh(); if (thousand) { save.bag.push({ id: id('千刃'), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; }
      swap('light'); draw(1);
      const all = new Set<WaveProj>(); for (let i = 0; i < 60; i++) { tick(STEP); for (const w of waves()) all.add(w); }
      return [...all];
    };
    const one = count(false); expect(one).toHaveLength(2);
    for (const w of one) expect(w.h.pct).toBe(W.D.branches.saint.core!.weapons!.light.pct);
    expect(count(true)).toHaveLength(6); // the control: worn, three each
    fresh(); swap('light'); expect(skillInfo('draw')!.parts.find((p) => p.part === TXT.tip.parts.hit)!.n ?? 1).toBe(1);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// SPEC M5 验收 “难度”
// ---------------------------------------------------------------------------------------------------------------------
/** A run of dungeon `i` on difficulty `d` (as startGame does it), from a save with every dungeon cleared. */
function onRun(i: number, d: DiffId, cleared = DEFAULT_DATA.dungeons.length): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, started: true, finished: true, branch: 'saint', lv: 40 });
  Object.assign(save.flags, { awakened: true, invitation: 'cut' });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  hooks.writeSave = () => {};
  fixSeed(140); resetRun(); game.dungeon = i; game.diff = d;
}

describe('难度: 王者\'s gap between moves × king.cd for a boss and an elite, in play', () => {
  beforeEach(() => overrideRandom(() => 0.5));
  /** Runs `e` from its wind-up on move `mv` until it is idle again, and returns the cooldown it set there. */
  function gapAfter(e: Mon, mv: string): number {
    W.ents = [e]; e.inv = 0; go(e, 'wind'); e.mv = mv; e.cdir = e.face; e.cd = 0;
    for (let i = 0; i < 600; i++) { tick(STEP); if (e.state === 'idle') return e.cd; }
    throw new Error('never idle again');
  }
  it('a boss (老霍克\'s 横扫) and an elite (石像傀儡\'s 砸地): 冒险 as 普通, 王者 × king.cd', () => {
    const gaps: Record<string, number[]> = { boss: [], elite: [] };
    for (const d of ['normal', 'adventure', 'king'] as const) {
      onRun(2, d); game.wave = 99; const h = hero(); h.x = 150; h.y = 222;
      const b = makeMon('boss', 600, 222, 'hawk'); b.state = 'idle'; game.boss = b;
      gaps.boss.push(gapAfter(b, 'sweep'));
      onRun(2, d); game.wave = 99; const g = hero(); g.x = 150; g.y = 222;
      const m = makeMon('golem', 600, 222); m.state = 'idle';
      gaps.elite.push(gapAfter(m, 'slam'));
    }
    const A = W.D.bosses.hawk.attacks.sweep.cd!, G = W.D.monsters.golem.attacks.slam.cd!;
    expect(gaps.boss[0]).toBeCloseTo((A[0] + A[1]) / 2, 9); expect(gaps.elite[0]).toBeCloseTo((G[0] + G[1]) / 2, 9);
    for (const k of ['boss', 'elite']) {
      expect(gaps[k][1], k).toBeCloseTo(gaps[k][0], 9);
      expect(gaps[k][2], k).toBeCloseTo(gaps[k][0] * W.D.difficulty.king.cd, 9);
    }
    expect(W.D.difficulty.king.cd).toBe(0.75); // Q151: 0.85 → 0.75
  });
});

describe('难度: the story only on the first clear', () => {
  beforeEach(() => overrideRandom(() => 0.5));
  /** Plays every room of dungeon `i` a while (the boss lands in the last) and returns every line key queued. */
  function linesOf(i: number, d: DiffId, cleared?: number, over = false): string[] {
    onRun(i, d, cleared); save.over = over; const said = new Set<string>();
    const watch = (sec: number): void => { for (let t = 0; t < sec; t += STEP) { tick(STEP); for (const b of game.talk) said.add(b.key); } };
    watch(1);
    for (let r = 1; r < rooms().length; r++) { skipToRoom(r); watch(r === rooms().length - 1 ? 3 : 1); }
    expect(game.boss, `dungeon ${i}: the boss came`).toBeTruthy(); expect(game.boss!.state, `dungeon ${i}: and landed`).not.toBe('spawn');
    return [...said];
  }
  it('the control: a 普通 first clear of 黑泥洼, 旧矿坑 and 观星台 does say their lines', () => {
    expect([0, 1, 9].map((i) => linesOf(i, 'normal', i))).toEqual([['d1.patrol'], ['d2.buck'], ['d10.cut', 'd10.look']]);
  });
  for (const d of ['adventure', 'king'] as const) {
    it(`a ${d === 'adventure' ? '冒险' : '王者'} replay of every dungeon (nothing marked seen) says no story line`, () => {
      for (let i = 0; i < DEFAULT_DATA.dungeons.length; i++) {
        const said = linesOf(i, d, undefined, DEFAULT_DATA.dungeons[i].chapter === 3); // 天洞 replayed is after 终幕 (`over`, BACKLOG 164)
        expect(save.flags.seen, `dungeon ${i}`).toEqual([]);
        expect(said, `dungeon ${i}`).toEqual([]);
      }
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// SPEC M5 验收 “修炼场”
// ---------------------------------------------------------------------------------------------------------------------
describe('修炼场: the 53 M5 pieces and the follow-up damage rows', () => {
  beforeEach(() => { overrideRandom(() => 0.5); fresh(); });
  const M5 = DEFAULT_DATA.equipment.map((q, i) => ({ q, i })).slice(226, 279); // after M4's 226 (gear128.test.ts), before M5.5's 54 (BACKLOG 151)

  it('all 53 (44 神器, 9 史诗) can be put on through the 修炼场\'s gear setter (setGear, what each slot\'s list calls)', () => {
    expect(M5).toHaveLength(53);
    expect(M5.filter(({ q }) => q.tier === 3)).toHaveLength(44); expect(M5.filter(({ q }) => q.tier === 4)).toHaveLength(9);
    for (const { q, i } of M5) {
      fresh((q.branch ?? 'saint') as BranchId);
      setGear(q.slot, i);
      expect(W.D.equipment[save.bag[save.worn[q.slot]].id].name, q.name).toBe(q.name);
    }
  });

  it('worn there, they take effect: each set at its top tier, each 史诗\'s effect on', () => {
    const bySet = new Map<string, typeof M5>();
    for (const x of M5) if (x.q.set) bySet.set(x.q.set, [...(bySet.get(x.q.set) ?? []), x]);
    expect(bySet.size).toBe(10);
    for (const [sid, xs] of bySet) {
      fresh((xs[0].q.branch ?? 'saint') as BranchId);
      for (const { q, i } of xs) setGear(q.slot, i);
      const top = Math.max(...Object.keys(SETS[sid].bonus).map(Number));
      expect(setsNow()[sid], sid).toEqual({ n: xs.length, on: top });
    }
    for (const { q, i } of M5.filter(({ q }) => q.tier === 4)) {
      fresh((q.branch ?? 'saint') as BranchId); setGear('weapon', i);
      expect(epicNow(), q.name).toBe(q.fx);
    }
  });

  it('follow-up damage gets its own row in the 修炼场 stats, under the 史诗\'s or the set\'s name (流星雨, 回旋, 剑匣, 狼牙)', () => {
    const wearEpic = (name: string): void => setGear('weapon', id(name));
    const rowOf = (name: string): void => {
      const row = dojoStats().moves[name], g = runStats().gear[name];
      expect(row, name).toBeTruthy(); expect(row.dmg, name).toBeGreaterThan(0);
      expect(row.dmg, name).toBeCloseTo(g.dmg, 6);
      if (name !== '狼牙') expect(row.hits, name).toBe(g.n); // 狼牙's sip is 转嫁, not a hit: damage only (dojoStats.dojoHit)
    };
    // 流星雨: a 收招 drops swords ahead
    wearEpic('流星雨'); start('rise'); settle();
    const a = mon(130); held(40, [a], () => [[hero().x + 130, hero().y]]); rowOf('流星雨');
    // 回旋: a blade going round the hero
    fresh(); wearEpic('回旋'); start('rise'); settle();
    const b = mon(-30); held(40, [b], () => [[hero().x - 30, hero().y]]); rowOf('回旋');
    // 剑匣: the first hit of the move after 换剑
    fresh(); wearEpic('剑匣'); const c = mon(30); swap('tachi'); idle(); press('atk');
    held(80, [c], () => [[hero().x + 30, hero().y]]); rowOf('剑匣');
    // 狼牙 2 件: tied by 鲜血链接, a sip every second
    fresh('blood'); for (const n of FANG.slice(0, 2)) setGear(W.D.equipment[id(n)].slot, id(n));
    const d = mon(60); idle(); start('bloodLink'); settle(); expect(linkedAll()).toEqual([d]);
    held(80, [d], () => [[hero().x + 60, hero().y]]); rowOf('狼牙');
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// BACKLOG 140: stats().gear counts each set tier's and 史诗's effect when it goes off (recordSetFx / recordEpicFx) — and
// not with one piece fewer, the 史诗 not worn, or the skill info only reading it
// ---------------------------------------------------------------------------------------------------------------------
describe('stats().gear: the effect counters', () => {
  beforeEach(() => overrideRandom(() => 0.5));
  const GRAVE = ['守墓人的长袍', '守墓人的裹腿', '守墓人的兜帽', '守墓人的墓土靴', '守墓人的刻符手套'];
  const TOMB = ['剑冢的断剑环', '剑冢的魂灯坠', '剑冢的锈剑戒'];
  const CROWN = ['白冠的剑穗手镯', '白冠的院徽', '白冠的剑戒'];
  const BRASS = ['黄铜铆钉甲', '黄铜齿轮护腿', '黄铜护目盔', '黄铜弹簧靴', '黄铜发条手甲'];
  /** stats().gear's count for set `sid`'s `n`-piece effect (`{set name}（n 件）`), or for a 史诗 by its name. */
  const fx = (sid: string, n: number): number => runStats().gear[`${SETS[sid].name}（${n} 件）`]?.n ?? 0;
  const epicFx = (name: string): number => runStats().gear[name]?.n ?? 0;
  const wield = (name: string): void => { save.bag.push({ id: id(name), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; };
  /** Casts skill `k` standing (facing right, x 300) and steps until it is over and a little more, the monsters held still. */
  function cast(k: SkillKey): void {
    const h = hero(), ms = W.ents.filter((e): e is Mon => e.kind !== 'prop'), at = ms.map((m): [number, number] => [m.x, m.y]);
    idle(); h.face = 1; h.x = 300; h.y = 222; h.cds[k] = 0; start(k);
    for (let i = 0; i < 300 && h.mkey === k; i++) held(1, ms, () => at);
    held(12, ms, () => at);
  }

  it('剑术院（5 件）: once per cut back; a plain 拔刀术 none; 4 件 none', () => {
    for (const n of [4, 5]) {
      fresh(); put(...ACADEMY.slice(0, n)); mon(120); draw(); settle();
      expect(fx('academy', 5), `${n} 件 after the cut`).toBe(0);
      press('draw'); tick(STEP); settle();
      expect(fx('academy', 5), `${n} 件`).toBe(n === 5 ? 1 : 0);
    }
  });

  it('白冠（3 件）: once per 换剑 that keeps the last weapon\'s mark; 2 件 none', () => {
    for (const n of [2, 3]) {
      fresh(); put(...CROWN.slice(0, n)); swap('tachi'); swap('dual');
      expect(fx('whiteCrown', 3), `${n} 件`).toBe(n === 3 ? 2 : 0);
    }
  });

  it('狼牙（3 件）: once per 鲜血链接 tie (three lines); 2 件 none', () => {
    for (const n of [2, 3]) {
      fresh('blood'); put(...FANG.slice(0, n)); mon(40); mon(80); mon(120);
      cast('bloodLink'); expect(linkedAll()).toHaveLength(n === 3 ? 3 : 1);
      expect(fx('wolfFang', 3), `${n} 件`).toBe(n === 3 ? 1 : 0);
    }
  });

  it('守墓人（5 件）: once per 降灵 that takes every circle; 4 件 none', () => {
    for (const n of [4, 5]) {
      fresh('rune'); put(...GRAVE.slice(0, n)); mon(50);
      cast('iceCircle'); cast('fireCircle'); cast('possess');
      expect(fx('gravekeeper', 5), `${n} 件`).toBe(n === 5 ? 1 : 0);
    }
  });

  it('剑冢（3 件）: once when a sword skill spends the stacks; not with none waiting; 2 件 none', () => {
    for (const n of [2, 3]) {
      fresh('rune'); put(...TOMB.slice(0, n)); mon(30);
      cast('requiem'); expect(fx('swordTomb', 3), 'no stacks yet').toBe(0);
      cast('iceCircle'); cast('possess'); cast('requiem');
      expect(fx('swordTomb', 3), `${n} 件`).toBe(n === 3 ? 1 : 0);
      cast('requiem'); expect(fx('swordTomb', 3), `${n} 件, used up`).toBe(n === 3 ? 1 : 0);
    }
  });

  it('血誓部（5 件）: once per tied enemy whose defense goes down in 暴走 (not every frame); 鲜血链接 alone none; 4 件 none', () => {
    fresh('blood'); put(...OATH); mon(60); cast('bloodLink'); held(30, [], () => []);
    expect(fx('bloodOath', 5), 'tied, no 暴走').toBe(0);
    for (const n of [4, 5]) {
      fresh('blood'); put(...OATH.slice(0, n)); mon(60);
      cast('frenzy'); cast('bloodLink'); expect(linkedAll()).toHaveLength(1);
      held(60, [], () => []);
      expect(fx('bloodOath', 5), `${n} 件`).toBe(n === 5 ? 1 : 0);
    }
  });

  it('饿狼: once per 夺血 that catches more than one; one caught none; not worn none', () => {
    const d = W.D.skills.drain!.grab!.box[2];
    for (const [worn, foes, want] of [[true, 2, 1], [true, 1, 0], [false, 2, 0]] as const) {
      fresh('blood'); if (worn) wield('饿狼');
      mon(20); if (foes > 1) mon(24, d * 1.5);
      cast('drain');
      expect(epicFx('饿狼'), `worn ${worn}, ${foes} in front`).toBe(want);
    }
  });

  it('千刃: once per wave really fired and split; the skill info reading it none; not worn or 黄铜 5 件\'s fan none', () => {
    fresh(); wield('千刃');
    for (const k of ['arc', 'slash', 'draw'] as const) skillInfo(k);
    expect(epicFx('千刃'), 'the skill info').toBe(0);
    cast('arc'); expect(waves()).toHaveLength(3); expect(epicFx('千刃')).toBe(1);
    cast('slash'); expect(epicFx('千刃')).toBe(2);
    fresh(); save.bag.push({ id: id('千刃'), lv: 0, fails: 0, new: false, lock: false }); cast('arc');
    expect(epicFx('千刃'), 'in the bag only').toBe(0);
    fresh(); wield('千刃'); put(...BRASS); cast('arc');
    expect(waves()).toHaveLength(3); expect(epicFx('千刃'), '黄铜 5 件\'s fan').toBe(0);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// SPEC M5 验收 “M4 留下的小修”: none of these changes maxLock
// ---------------------------------------------------------------------------------------------------------------------
describe('maxLock unchanged (SPEC M5 验收 M4 留下的小修)', () => {
  beforeEach(() => overrideRandom(() => 0.5));
  /** Holds 格挡 down from a press until `t` s after it. */
  function guardTo(t: number): void {
    const h = hero(); inp.held.guard = true; press('guard'); tick(STEP);
    expect(h.state).toBe('guard');
    for (let i = 0; i < 600 && h.st < t - 1e-9; i++) tick(STEP);
  }
  it('a guard broken by 后跳 and by 前滚翻 (a 完美格挡 and its slow-down before one of them)', () => {
    fresh(); const h = hero(), lock0 = runStats().maxLock;
    const m = mon(30); guardTo(0.05); hitTarget(m, h, { mult: 1, knock: 60, stun: 0.3 }, m.x); expect(runStats().guard.perfect).toBe(1);
    h.backCd = 0; press('roll'); tick(STEP); expect(h.mkey).toBe('roll'); inp.held.guard = false; settle(); steps(1);
    h.cds.guard = 0; h.backCd = 0; guardTo(0.3); press('back'); tick(STEP); expect(h.mkey).toBe('back'); inp.held.guard = false; settle(); steps(1);
    expect(runStats().maxLock).toBe(lock0);
  });
  it('merged numbers: one source\'s hits on one enemy within the gap make one number; maxLock and the per-hit stats unchanged', () => {
    fresh(); const h = hero(), m = mon(40), lock0 = runStats().maxLock;
    for (let i = 0; i < 4; i++) { mergedFrom('field', () => hitTarget(h, m, { mult: 1, knock: 0, stun: 0, stop: 0 }, h.x, 'swordField', ++h.cast)); tick(STEP); }
    expect(W.nums.filter((x) => x.ref === m && x.kind === 'dmg')).toHaveLength(1);
    expect(dojoStats().moves.swordField.hits).toBe(4); expect(runStats().moves.swordField!.dmg).toBe(m.maxHp - m.hp);
    steps(1);
    expect(runStats().maxLock).toBe(lock0);
  });
});
