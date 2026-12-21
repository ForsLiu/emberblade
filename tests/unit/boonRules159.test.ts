// BACKLOG 159 (SPEC M5.5 验收“巡井和残光”), the clauses 152–154 left open: four 残光 on at +300 % and +1000 % speeds and
// 技能范围 for 60 s; a 残光's own hit chains nothing (no 剑域 sword, no 统领 version, no 饮血, no 连斩心得, no 收招 effect;
// 血债 by its own way in, `transfer`); 迸光 felled by 迸光 does not burst again, and a living monster still kneels; the skill
// info's cooldown under 碎星; the 修炼场's own damage rows.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type BranchId, type Equip, type SkillKey } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { endDojo, setAttrs, setGear, setHeroLv, setHeroSw, setLv } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { startRun } from '../../src/logic/dojoRun';
import { dojoStats, type DojoStats } from '../../src/logic/dojoStats';
import { runStats } from '../../src/logic/stats';
import { boons } from '../../src/logic/boons';
import { boonHeavy, boonHit } from '../../src/logic/boonHits';
import { boonDebt } from '../../src/logic/boonBranch';
import { cdRate } from '../../src/logic/boonMoves';
import { chainStacks } from '../../src/logic/saint';
import { awakeInfo } from '../../src/logic/awake';
import { fieldLook } from '../../src/logic/swordField';
import { skillInfo } from '../../src/logic/skillInfo';
import { extraBig } from '../../src/logic/extraHit';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

const WB = DEFAULT_DATA.well.boons, EQ = DEFAULT_DATA.equipment as Equip[], G = DEFAULT_DATA.dojo.gear;
const ALL = Object.keys(WB), BRANCHES = ['blood', 'rune', 'saint'] as const;
const nm = (id: string): string => WB[id].name;
const hero = () => W.hero!;
const homes = new Map<Mon, { x: number; y: number }>();

function base(): void {
  endDojo(); W.D = clone(DEFAULT_DATA);
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null }); hooks.writeSave = () => {}; homes.clear();
}
function fresh(b: BranchId, on: string[], gear = ''): void {
  base(); W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  if (gear) { save.bag.push({ id: EQ.findIndex((q) => q.name === gear), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; }
  fixSeed(159); startDojo('town', true); setBranch(b); W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true }); boons.dojo = [...on]; boons.tally = {};
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k as SkillKey] = 0;
}
function mon(dx: number, kind: MonKind = 'skeleton', hp = 1e9): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = hp; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m); return m;
}
function still(): void { for (const m of W.ents) { if (m.dead) continue; const o = homes.get(m) ?? { x: m.x, y: m.y }; homes.set(m, o); Object.assign(m, { x: o.x, y: o.y, z: 0, vx: 0, vy: 0, vz: 0, cd: 99 }); if (m.state !== 'idle') { m.state = 'idle'; m.stun = 0; } } }
const run = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { still(); tick(STEP); } };
function cast(k: SkillKey): void {
  const h = hero(); Object.assign(h, { state: 'idle', move: null, mkey: null, mp: h.maxMp }); h.cds[k] = 0;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) { still(); tick(STEP); }
  expect(h.mkey, k).toBe(k); for (let i = 0; i < 400 && h.mkey === k; i++) { still(); tick(STEP); }
}
const HIT = { mult: 1, knock: 0, stun: 0.1 } as never;
const tally = (id: string): number => boons.tally[id]?.n ?? 0;
beforeEach(() => overrideRandom(() => 0.5));
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); boons.dojo = []; game.mode = 'title'; hooks.writeSave = () => {}; });

describe('four 残光, very fast: speeds and range +300 % and +1000 % for 60 s, every branch', () => {
  /** The branch's 觉醒 sequence at `all` in the Lv40 稀有 set (as caps138.test.ts; 拔刀术 held past full for 蓄锋), four 残光 on. */
  function bot(b: BranchId, on: string[], all: number, seq = (DEFAULT_DATA.dojo.seqAwake as Record<string, string>)[b].replace(/draw:[\d.]+/g, `draw:${G.boons.edgeHold.hold}`), noCd = true): DojoStats {
    base(); overrideRandom(null);
    Object.assign(save, newSave(), { started: true, branch: b, cleared: 5, lv: 20 });
    fixSeed(67); startDojo('town', true); setBranch(b); setHeroLv(G.lv);
    for (const slot of SLOTS) setGear(slot, EQ.findIndex((q) => q.slot === slot && q.tier === 2 && q.lv === G.lv));
    setLv(G.plus); setAttrs({ aspd: all, cspd: all, ms: all, range: all, crit: -10 }); setHeroSw({ noCd, infMp: true });
    let out: DojoStats | null = null;
    startRun({ seq: seq.split(',').map((x) => x.trim()), seconds: 60, post: 'boss' }, (s) => { out = s; });
    boons.dojo = [...on]; boons.tally = {};
    for (let i = 0; i < 60 * 6 * 60 && !out; i++) tick(STEP);
    expect(out).not.toBeNull(); return out!;
  }
  function check(b: BranchId, on: string[], must: string[], seq?: string, noCd?: boolean): void {
    const slow = bot(b, on, 0, seq, noCd); for (const id of must) expect(tally(id), `${id} at +0%`).toBeGreaterThan(0);
    for (const all of [3, 10]) {
      const s = bot(b, on, all, seq, noCd); for (const id of must) expect(tally(id), `${id} at +${all * 100}%`).toBeGreaterThan(0);
      expect(s.total).toBe(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0));
      for (const [k, m] of Object.entries(slow.moves)) {
        const low = k === 'swordField.unleash' && b === 'saint' ? Math.floor(m.hits * 0.9) : m.hits; // Q140, Q155: the 万剑齐发 exception of caps138.test.ts
        expect(s.moves[k]?.hits ?? 0, `${b}: ${k} at +${all * 100}%`).toBeGreaterThanOrEqual(low);
      }
      expect(s.total).toBeGreaterThan(slow.total);
    }
  }
  // a run takes four: a branch's own two with two shared ones that its sequence sets off
  const four = (b: BranchId): string[] => { const on = [...ALL.filter((id) => (WB[id] as { branch?: string }).branch === b), 'chaseLight', 'beads']; expect(on).toHaveLength(4); return on; };
  // 血债 has its own case: with no cooldowns the sequence ties a new line before the old one runs out, so none ever snaps
  for (const b of BRANCHES) it(`${b}: no errors, as many hits per move, the numbers add up`, () => check(b, four(b), four(b).filter((id) => id !== 'bloodDebt')), 30_000);
  it('blood, cooldowns on: 鲜血链接 runs out and 血债 goes off', () => check('blood', four('blood'), ['bloodDebt'], 'bloodLink,cleave,atk,atk,atk', false), 30_000);
});

describe('a 残光’s hit chains nothing', () => {
  it('no 剑域 sword; a plain hit (the control) brings one', () => {
    fresh('saint', ['beads']); cast('swordField'); expect(awakeInfo()?.id).toBe('swordField'); run(0.3);
    const m = mon(60);
    expect(boonHit('beads', m, HIT, hero().x)).toBe(true); tick(STEP); expect(fieldLook().flying).toHaveLength(0);
    hitTarget(hero(), m, HIT, hero().x, 'atk1', ++hero().cast); tick(STEP); expect(fieldLook().flying.length).toBeGreaterThan(0);
  });
  it('no 统领 version; a skill (the control) brings his echo', () => {
    fresh('rune', ['beads']); cast('commander'); expect(awakeInfo()?.id).toBe('commander'); run(0.3);
    const m = mon(40), lord = (): number => W.nums.filter((x) => x.src === 'lord').length; W.nums = [];
    for (let i = 0; i < 5; i++) { boonHit('beads', m, HIT, hero().x); run(0.3); }
    expect(lord()).toBe(0); cast('rise'); run(0.6); expect(lord()).toBeGreaterThan(0);
  });
  it('no 饮血 from a 残光 nor from 血债; a skill’s hit (the control) heals', () => {
    fresh('blood', ['beads', 'bloodDebt']); const h = hero(), m = mon(40); h.hp = h.maxHp * 0.5; const hp = h.hp;
    boonHit('beads', m, HIT, h.x); expect(h.hp).toBe(hp);
    boonDebt(m, 5000); expect(tally('bloodDebt')).toBe(1); expect(m.hp).toBeLessThan(m.maxHp); expect(h.hp).toBe(hp);
    hitTarget(h, m, HIT, h.x, 'rise', ++h.cast); expect(h.hp).toBeGreaterThan(hp);
  });
  it('no 连斩心得 stack (剑圣); a skill (the control) stacks it', () => {
    fresh('saint', ['beads']); const m = mon(40); cast('arc'); const n = chainStacks(); expect(n).toBeGreaterThan(0);
    boonHit('beads', m, HIT, hero().x); tick(STEP); expect(chainStacks()).toBe(n);
  });
  it('no 收招: 流星雨 in hand, a 残光’s hit rains nothing; a skill ending (the control) does', () => {
    fresh('saint', ['beads'], '流星雨'); const m = mon(60);
    boonHit('beads', m, HIT, hero().x); run(1.5); expect(runStats().gear['流星雨']).toBeUndefined();
    cast('arc'); run(1.5); expect(runStats().gear['流星雨']?.n).toBeGreaterThan(0);
  });
  it('血债 felling an enemy: no 迸光', () => {
    fresh('blood', ['burst', 'bloodDebt']); const m = mon(40, 'skeleton', 1), near = mon(80);
    boonDebt(m, 5000); expect(m.dead).toBe(true); const hp = near.hp; run(0.3);
    expect(tally('burst')).toBe(0); expect(near.hp).toBe(hp);
  });
});

it('追光: an enemy overlapping the hero, its middle a little behind, is struck as the light leaves; one clear behind is not', () => {
  for (const [dx, hit] of [[-6, true], [-60, false]] as const) {
    fresh('saint', ['chaseLight']); const h = hero(), m = mon(dx); boonHeavy(h); run(0.5);
    expect(tally('chaseLight')).toBe(1); expect(m.hp < m.maxHp, `${dx}`).toBe(hit);
  }
});

describe('迸光', () => {
  it('what its own ring fells does not burst again', () => {
    fresh('saint', ['burst']); const h = hero(), r = (WB.burst as unknown as { r: number }).r * extraBig();
    const a = mon(20, 'skeleton', 1), b = mon(20 + r * 0.9, 'skeleton', 1), far = mon(20 + r * 1.7);
    hitTarget(h, a, HIT, h.x, 'atk1'); run(0.5);
    expect([a.dead, b.dead]).toEqual([true, true]); expect(tally('burst')).toBe(1); expect(far.hp).toBe(far.maxHp);
  });
  it('a living monster felled bursts, and kneels with its hands up as ever', () => {
    fresh('saint', ['burst']); const h = hero(), kind = Object.keys(DEFAULT_DATA.monsters).find((k) => (DEFAULT_DATA.monsters as Record<string, { living?: boolean }>)[k].living)! as MonKind;
    const a = mon(20, kind, 1); hitTarget(h, a, HIT, h.x, 'atk1'); expect(a.dead).toBe(true);
    for (let i = 0; i < 180 && a.end !== 'yield'; i++) tick(STEP);
    expect(a.end).toBe('yield'); expect(tally('burst')).toBe(1);
  });
});

it('碎星 on: the skill info’s cooldown number does not change', () => {
  fresh('saint', ['shatter']); const before = skillInfo('rise'), g = mon(30, 'golem');
  go(g, 'wind'); g.mv = 'slam'; g.st = 0.1; hitTarget(hero(), g, { mult: 1, knock: 60, stun: 0.3, heavy: true, stop: 0 } as never, hero().x);
  expect(cdRate()).toBeGreaterThan(1); expect(skillInfo('rise')).toEqual(before);
});

it('each damaging 残光 has its own row in the damage counts and the 修炼场’s', () => {
  // 连冲 counts as 冲刺斩; 碎星, 放血, 回阵 deal nothing themselves
  const ids = ALL.filter((id) => !['dashChain', 'shatter', 'bleedOut', 'circleBack', 'bloodDebt'].includes(id));
  fresh('blood', ALL); const m = mon(40);
  for (const id of ids) boonHit(id, m, HIT, hero().x); boonDebt(m, 5000);
  for (const id of [...ids, 'bloodDebt']) { expect(runStats().moves[nm(id)]?.dmg, id).toBeGreaterThan(0); expect(dojoStats().moves[nm(id)]?.dmg, id).toBeGreaterThan(0); }
});
