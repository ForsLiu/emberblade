// BACKLOG 67 (SPEC M3.5 5., docs/GROWTH.md 三速、技能范围和冷却): attack speed runs the attack chain's (and 旋刃's) whole
// clock faster, cast speed only the part before 出手, movement speed the walk and run; skill range makes the skill boxes and
// effects bigger (the attack chain stays); cooldown cuts multiply. Hit-stop and the monsters' clocks never change, and at
// +300 % or +1000 % no hit is skipped.
import { setWeapon } from '../../src/logic/saint';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { makeMon, go } from '../../src/logic/combat';
import { startMove, updateHero } from '../../src/logic/hero';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { posts, setAttrs, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { directDmg, heroTerms } from '../../src/logic/damage';
import { hitTarget } from '../../src/logic/combat';
import { setBranch, skillSpec } from '../../src/logic/branch';
import { heroStats } from '../../src/logic/heroStats';
import { castAt, realTime, heroSpeeds } from '../../src/logic/pace';
import { statusOf } from '../../src/logic/status';
import { skillInfo } from '../../src/logic/skillInfo';
import { startRun } from '../../src/logic/dojoRun';
import type { DojoStats } from '../../src/logic/dojoStats';
import type { Stats } from '../../src/logic/heroStats';
import type { Mon } from '../../src/logic/types';

function fresh(branch: BranchId | null = null, attrs: Partial<Stats> = {}): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(67); startDojo('town', true); setBranch(branch);
  for (const e of W.ents) e.remove = true; // no posts in the way
  W.ents = [];
  setAttrs(attrs);
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
/** Starts move `key` (attack-chain key or skill) at a standing start, facing right. */
function begin(key: string): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.z = 0; h.vz = 0;
  const d = key in W.D.moves ? W.D.moves[key as 'atk1'] : skillSpec(key as SkillKey);
  startMove(h, d, key);
}
/** Real seconds (frames × step, driving only the hero) until hit `i` of the move fired, and until the move ended. */
function timeline(key: string, i = 0): { hit: number; end: number } {
  begin(key); const h = hero(); let n = 0, hit = -1;
  while (h.mkey === key && n < 600) { updateHero(h, STEP); n++; if (hit < 0 && h.hitDone.has(i)) hit = n * STEP; }
  return { hit, end: n * STEP };
}
const m0w = (): number => W.D.monsters.slime.body[0];
function dummy(x: number): Mon { const m = makeMon('slime', x, hero().y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; W.ents.push(m); return m; }

describe('attack speed', () => {
  it('+50 %: 横斩 hits at 1/1.5 of the time and ends at 1/1.5; hit-stop stays', () => {
    const t = W.D.moves.atk1, base = timeline('atk1');
    fresh(null, { aspd: 0.5 }); const fast = timeline('atk1');
    expect(Math.abs(base.hit - t.hits![0].t)).toBeLessThanOrEqual(STEP);
    expect(Math.abs(fast.hit - t.hits![0].t / 1.5)).toBeLessThanOrEqual(STEP);
    expect(Math.abs(fast.end - t.dur / 1.5)).toBeLessThanOrEqual(STEP);
    // hit-stop: the same freeze on a hit at any speed
    const stopAt = (attrs: Partial<Stats>): number => {
      fresh(null, attrs); const m = dummy(hero().x + 20); begin('atk1'); game.freeze = 0;
      while (!hero().hitDone.has(0)) updateHero(hero(), STEP);
      expect(m.hp).toBeLessThan(m.maxHp); return game.freeze;
    };
    expect(stopAt({ aspd: 0.5 })).toBe(stopAt({}));
  });

  it('旋刃 (aspd) runs on attack speed after 出手, 挑天斩 does not', () => {
    const D = W.D.skills.spin, A = W.D.skills.rise;
    fresh(null, { aspd: 1 });
    const c = castAt(D); // 出手 at cast speed (none here), the rest at attack speed
    expect(Math.abs(timeline('spin').end - (c + (D.dur - c) / 2))).toBeLessThanOrEqual(STEP * 1.5);
    expect(Math.abs(timeline('rise').end - A.dur)).toBeLessThanOrEqual(STEP * 1.5);
  });

  it('a multi-hit skill lands as many ticks at +300 % and +1000 %', () => {
    const ticks = (aspd: number): number => {
      fresh(null, { aspd }); const m = dummy(hero().x + 15); hero().inv = 99; begin('spin'); let n = 0;
      while (hero().mkey === 'spin' && n < 600) { m.x = hero().x + 15; m.y = hero().y; m.z = 0; m.state = 'idle'; updateHero(hero(), STEP); n++; }
      return m.maxHp - m.hp; // the same damage per tick at any speed
    };
    const base = ticks(0);
    expect(ticks(3)).toBe(base); expect(ticks(10)).toBe(base);
  });

  it('霸体 follows the faster clock: statusOf and a hit agree at +50 % (M3 armor check again)', () => {
    /** A plain hit from `foe` on the hero now: whether it staggered them (the M3 check: what is shown is what happens). */
    const struck = (foe: Mon): { st: string | null; hurt: boolean } => {
      const h = hero(), st = statusOf(h), save0 = { state: h.state, move: h.move, mkey: h.mkey, mt: h.mt, hp: h.hp, inv: h.inv };
      hitTarget(foe, h, { mult: 1, knock: 60, stun: 0.3 }, foe.x);
      const hurt = h.state === 'hurt';
      Object.assign(h, save0); return { st, hurt };
    };
    fresh(null, { aspd: 0.5, cspd: 0.5 });
    const foe = dummy(hero().x + 30); foe.atk = 1;
    begin('spin'); // 旋刃: armor the whole move
    let frames = 0;
    while (hero().mkey === 'spin') { expect(struck(foe)).toEqual({ st: 'armor', hurt: false }); updateHero(hero(), STEP); frames++; }
    expect(frames * STEP).toBeLessThan(W.D.skills.spin.dur / 1.4);
    // 裂骨斩's armor window [0, 0.24] at cast speed +50 % ends before 0.24 s of real time; inside: armor, after: a hit staggers
    fresh('blood', { aspd: 0.5, cspd: 0.5 }); const foe2 = dummy(hero().x + 30); foe2.atk = 1; begin('cleave');
    const end = realTime('cleave', W.D.skills.cleave as never, 0.24, heroSpeeds());
    expect(end).toBeLessThan(0.24);
    let t = 0, inside = 0, after = 0;
    while (hero().mkey === 'cleave') {
      updateHero(hero(), STEP); t += STEP;
      const r = struck(foe2);
      if (t < end - STEP) { expect(r).toEqual({ st: 'armor', hurt: false }); inside++; }
      else if (t > end + STEP) { expect(r).toEqual({ st: null, hurt: true }); after++; }
    }
    expect([inside > 3, after > 3]).toEqual([true, true]);
  });

  it('a lunge covers the same ground at any speed (冲刺斩, 横斩, 坠星斩, 拔刀术, 饮血突进)', () => {
    const ground = (branch: BranchId | null, key: string, all: number): number => {
      fresh(branch, { aspd: all, cspd: all }); hero().inv = 99; const x0 = hero().x;
      // 拔刀术 (BACKLOG 87) charges first: a tap lets it go at once, the dash at its shortest
      if (key === 'draw') { const h = hero(); h.state = 'idle'; h.face = 1; h.mp = h.maxMp; h.cds.draw = 0; press('draw'); } else begin(key);
      for (let i = 0; i < 120; i++) tick(STEP);
      return hero().x - x0;
    };
    for (const [b, k] of [[null, 'dash'], [null, 'atk1'], [null, 'meteor'], ['saint', 'draw'], ['blood', 'bloodRush']] as const) {
      const base = ground(b, k, 0);
      expect(base, k).toBeGreaterThan(5);
      // a split frame lands the lunge's start and end on a finer grid of move time than whole frames: each edge up to half
      // a frame of lunge, so at most one frame of it (a 1000 px/s dash: about 17 px of its 167)
      const R = skillSpec('draw')!, drawV = R.charge!.dist![0] / (R.release!.lunge![1] - R.release!.lunge![0]);
      const frame = (k === 'draw' ? drawV : (hero().move?.lunge ?? (k in W.D.moves ? W.D.moves[k as 'atk1'] : skillSpec(k as SkillKey))!.lunge!)[2]) * STEP;
      for (const all of [0.005, 3, 10]) expect(Math.abs(ground(b, k, all) - base), `${k} at +${all * 100}%`).toBeLessThanOrEqual(frame);
    }
  });
});

describe('旋刃 turned while spinning (prototype order)', () => {
  it('the frame the way held turns, the tick already strikes the new way (at any speed)', () => {
    for (const all of [0, 3]) {
      fresh(null, { aspd: all, cspd: all }); hero().inv = 99; begin('spin');
      const box = W.D.skills.spin.multi!.box, h = hero();
      // just past the back edge when facing right, inside the front edge once facing left
      const m = dummy(h.x - box[1] - m0w() / 2 + 1); m.y = h.y;
      // run up to the frame whose clock reaches the first tick, and turn on that very frame
      const from = W.D.skills.spin.multi!.from, rate = 1 + all;
      while (h.mt + STEP * rate < from - 1e-9) updateHero(h, STEP);
      expect(m.hp).toBe(m.maxHp);
      inp.ax = -1; updateHero(h, STEP); inp.ax = 0;
      expect([h.face, m.hp < m.maxHp], `+${all * 100}%`).toEqual([-1, true]);
    }
  });
});

describe('cast speed', () => {
  it('+100 %: only the part before 出手 is shorter (挑天斩)', () => {
    const A = W.D.skills.rise, c = castAt(A);
    expect(c).toBe(A.hits![0].t);
    fresh(null, { cspd: 1 }); const fast = timeline('rise');
    expect(Math.abs(fast.hit - c / 2)).toBeLessThanOrEqual(STEP);
    expect(Math.abs(fast.end - (c / 2 + (A.dur - c)))).toBeLessThanOrEqual(STEP * 1.5);
    // the skill info's 霸体 / 无敌 seconds use the same clock
    expect(realTime('rise', A, A.dur, heroSpeeds())).toBeCloseTo(c / 2 + (A.dur - c), 9);
  });

  it('坠星斩 jumps at once: cast speed does nothing to it', () => {
    expect(castAt(W.D.skills.meteor)).toBe(0);
    const base = timeline('meteor').end; fresh(null, { cspd: 1 });
    expect(Math.abs(timeline('meteor').end - base)).toBeLessThanOrEqual(STEP);
  });
});

describe('movement speed', () => {
  it('+50 %: walking and running 1.5 times as fast', () => {
    const H = W.D.hero, speed = (ms: number, run: boolean): [number, number] => {
      fresh(null, { ms }); inp.ax = 1; inp.ay = 1; inp.run = run; updateHero(hero(), STEP);
      return [hero().vx, hero().vy];
    };
    expect(speed(0.5, false)).toEqual([H.walk * 1.5, H.depthWalk * 1.5]);
    expect(speed(0.5, true)[0]).toBeCloseTo(H.run * 1.5, 9);
    expect(speed(0, true)[0]).toBe(H.run);
  });
  it('+50 %: 剑圣 双刀 walks 1.5 times as fast while cutting too (BACKLOG 92)', () => {
    const H = W.D.hero; fresh('saint', { ms: 0.5 }); setWeapon('dual');
    const h = hero(); h.state = 'idle'; press('atk'); tick(STEP); expect(h.mkey).toBe('atk1');
    inp.ax = 1; inp.ay = 1; updateHero(h, STEP);
    expect(h.vx).toBeCloseTo(H.walk * 0.5 * 1.5, 9); expect(h.vy).toBeCloseTo(H.depthWalk * 0.5 * 1.5, 9);
  });
});

describe('skill range', () => {
  /** Whether a slime `dx` px in front gets hit by move `key` (a wave flies on for a while). */
  function reaches(key: string, dx: number, range: number): boolean {
    fresh(null, { range }); const m = dummy(hero().x + dx); hero().inv = 99; hero().mp = 1e6; begin(key);
    for (let i = 0; i < 180; i++) { m.x = hero().x + dx; m.state = 'idle'; m.z = 0; tick(STEP); }
    return m.hp < m.maxHp;
  }
  it('+100 %: 弧光斩 reaches twice as far; 横斩 stays', () => {
    const F = W.D.skills.arc.wave!, far = F.range * 1.5 + 16;
    expect(reaches('arc', far, 0)).toBe(false);
    expect(reaches('arc', far, 1)).toBe(true);
    const box = W.D.moves.atk1.hits![0].box, out = box[1] + 16;
    expect(reaches('atk1', out, 0)).toBe(false);
    expect(reaches('atk1', out, 1)).toBe(false);
  });
  it('挑天斩 box: both ends, depth and top ×2; bottom and the lunge stay', () => {
    fresh(null, { range: 1 }); begin('rise');
    const b0 = W.D.skills.rise.hits![0].box, b = hero().move!.hits![0].box;
    expect(b).toEqual([b0[0] * 2, b0[1] * 2, b0[2] * 2, b0[3], b0[4] * 2]);
    expect(hero().move!.lunge).toEqual(W.D.skills.rise.lunge);
  });
});

describe('cooldown cut', () => {
  it('two 20 % pieces make 36 %; the cooldown and the skill info agree', () => {
    const add = (slot: Equip['slot']): number => {
      const q: Equip = { ...W.D.equipment.find((e) => e.slot === slot)!, affix: { cdr: 0.2 } };
      if (slot === 'ring') q.ring = 'range'; // a ring's own stat is not a cooldown cut here
      W.D.equipment.push(q); save.bag.push({ id: W.D.equipment.length - 1, lv: 0, fails: 0, new: false, lock: false }); save.worn[slot] = save.bag.length - 1;
      return 0;
    };
    add('ring'); add('bracelet');
    expect(heroStats().cdr).toBeCloseTo(0.36, 9);
    hero().cds.rise = 0; hero().mp = hero().maxMp; hero().state = 'idle'; press('rise'); tick(STEP);
    expect(hero().cds.rise).toBeCloseTo(W.D.skills.rise.cd * 0.64, 6);
    expect(skillInfo('rise')!.cd).toBeCloseTo(W.D.skills.rise.cd * 0.64, 9);
  });
});

describe('very fast: speeds and range +300 % and +1000 % for 60 s, every branch', () => {
  // before 转职: the attack chain and the four common skills; the branches (BACKLOG 100, SPEC M3.6 验收 “三速、范围、伤害的
  // 上限”): each its own 修炼场 sequence from data/dojo.json `seq` at `seqLv` with 学会全部技能 (换剑, 拔刀术's charge, every
  // skill of the branch's three chapters), as `npm run balance -- dojo` plays it
  const NONE = ['atk', 'atk', 'atk', 'rise', 'arc', 'meteor', 'spin'];
  const seqOf = (b: BranchId): string[] => (W.D.dojo.seq as Record<string, string>)[b].split(',').map((x) => x.trim());
  function bot(branch: BranchId | null, all: number): DojoStats {
    fresh(branch, { aspd: all, cspd: all, ms: all, range: all, crit: -10 }); setHeroSw({ noCd: true, infMp: true });
    if (branch) setHeroLv(W.D.dojo.seqLv);
    let out: DojoStats | null = null;
    startRun({ seq: branch ? seqOf(branch) : NONE, seconds: 60, post: 'boss' }, (s) => { out = s; });
    for (let i = 0; i < 60 * 6 * 60 && !out; i++) tick(STEP);
    expect(out).not.toBeNull();
    return out!;
  }
  for (const b of [null, 'blood', 'rune', 'saint'] as const) {
    it(`${b ?? '没转职'}: no errors, as many hits per cast, the numbers add up`, () => {
      const base = bot(b, 0);
      // every skill of the sequence dealt damage at 0 % (降灵 and 换剑 deal none: they only change what the others do)
      if (b) for (const k of new Set(seqOf(b).map((x) => x.split(':')[0]))) if (k !== 'atk' && W.D.skills[k as SkillKey]?.ways.length) expect(base.moves[k]?.dmg ?? 0, `${b}: ${k}`).toBeGreaterThan(0);
      for (const all of [3, 10]) {
        const s = bot(b, all);
        expect(s.total).toBe(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0));
        for (const [k, m] of Object.entries(base.moves)) expect(s.moves[k]?.hits ?? 0, `${k} at +${all * 100}%`).toBeGreaterThanOrEqual(m.hits);
        expect(s.total).toBeGreaterThan(base.total);
        expect(s.skipped).toBe(0);
        // only direct hits count as hits, each with its formula terms; no crit at all; the ways add up to the total
        // (代价 and 转嫁 share one way: 转嫁 is damage, 代价 is not)
        expect(s.direct.hits).toBe(Object.values(s.moves).reduce((a, m) => a + m.hits, 0));
        expect([s.direct.crits, s.direct.avg.crit]).toEqual([0, 1]);
        const w = s.ways, three = w.direct.dmg + w.dot.dmg + w.pct.dmg;
        expect(three).toBeLessThanOrEqual(s.total); expect(s.total).toBeLessThanOrEqual(three + w.other.dmg);
        // the numbers follow the one damage formula: no crit, no buffs that depend on the run (circles, 连斩心得, 血怒 after 血祭)
        if (b === null) {
          const p = posts()[0];
          for (const k of ['atk1', 'rise']) {
            const mult = (k === 'rise' ? W.D.skills.rise : W.D.moves.atk1).hits![0].mult!;
            expect(s.moves[k].dmg, k).toBe(s.moves[k].hits * directDmg(heroTerms(p, mult, k)));
          }
        }
      }
    });
  }
  // SPEC M4 验收“三速、范围、伤害的上限” (BACKLOG 121): each branch's `seqAwake` (open the 觉醒技, a round in its state, the
  // 解放) at `seqAwakeLv`, as `npm run balance -- dojo` plays it
  const awakeSeq = (b: BranchId): string[] => (W.D.dojo.seqAwake as Record<string, string>)[b].split(',').map((x) => x.trim());
  function awakeBot(b: BranchId, all: number): DojoStats {
    fresh(b, { aspd: all, cspd: all, ms: all, range: all, crit: -10 }); setHeroSw({ noCd: true, infMp: true });
    setHeroLv(W.D.dojo.seqAwakeLv);
    let out: DojoStats | null = null;
    startRun({ seq: awakeSeq(b), seconds: 60, post: 'boss' }, (s) => { out = s; });
    for (let i = 0; i < 60 * 6 * 60 && !out; i++) tick(STEP);
    expect(out).not.toBeNull();
    return out!;
  }
  for (const b of ['blood', 'rune', 'saint'] as const) {
    it(`${b} seqAwake: no errors, as many hits per cast, the numbers add up`, () => {
      const base = awakeBot(b, 0);
      const k = awakeSeq(b).find((x) => W.D.skills[x as SkillKey]?.awaken);
      expect(k, `${b}: the sequence has its 觉醒技`).toBeTruthy();
      expect(base.moves[k!]?.dmg ?? 0, `${b}: ${k} dealt damage`).toBeGreaterThan(0);
      for (const all of [3, 10]) {
        const s = awakeBot(b, all);
        expect(s.total).toBe(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0));
        for (const [key, m] of Object.entries(base.moves)) expect(s.moves[key]?.hits ?? 0, `${b}: ${key} at +${all * 100}%`).toBeGreaterThanOrEqual(m.hits);
        expect(s.total).toBeGreaterThan(base.total);
        // no `skipped` check here: faster, the sequence comes round again inside one state, and a 觉醒技 pressed after its
        // 解放 is skipped by design (dojoRun / awake.awakePress); the hits per move above cover every other step
        expect(s.direct.hits).toBe(Object.values(s.moves).reduce((a, m) => a + m.hits, 0));
        // no crit; the ways add up to the total (血光, 魂爆 and the swords' ailments go through ways)
        expect([s.direct.crits, s.direct.avg.crit]).toEqual([0, 1]);
        const w = s.ways, three = w.direct.dmg + w.dot.dmg + w.pct.dmg;
        expect(three).toBeLessThanOrEqual(s.total); expect(s.total).toBeLessThanOrEqual(three + w.other.dmg);
      }
    });
  }
});
