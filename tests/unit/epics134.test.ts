// BACKLOG 134 (SPEC M5 7. and 史诗总表): 雷鸣 and 破绽, the 史诗 that hang on 蓄满 and 打断成功.
// 雷鸣: the bolt only at a full charge, only with an enemy within 200 px in front (±40 of the row); 雷印 8 s; the next hit of
// the hero's own launches it (a heavy enemy too) or, on a boss, is a 重击 that interrupts a wind-up; a 跟出来的伤害 does not
// use it up. 破绽: the attack chain × 0.7 (the 剑圣's four weapons too), skills not; an interrupt brings the 重创 (× 10) and
// the ring on the others (not the one interrupted, not outside it); none in the interrupt cooldown; 剑域's 巨剑 swords and a
// 雷印 hit interrupting bring it too. Both 跟出来的: no 剑域 sword, counted under the 史诗's name. Not worn: none.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type WeaponId } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw, setAttrs, addPost } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { setWeapon } from '../../src/logic/saint';
import { chargeNow, fullTime } from '../../src/logic/draw';
import { chargeOf } from '../../src/logic/blade';
import { heroTerms } from '../../src/logic/damage';
import { extraHit } from '../../src/logic/extraHit';
import { thunderFlawNow, marked } from '../../src/logic/thunderFlaw';
import { awakeInfo } from '../../src/logic/awake';
import { fieldLook } from '../../src/logic/swordField';
import { runStats } from '../../src/logic/stats';
import { gearSkillLines } from '../../src/logic/gearInfo';
import { GameDataSchema as DataSchema } from '../../src/logic/schema';
import type { Thunder, Flaw } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const T = DEFAULT_DATA.epics.thunder as Thunder, F = DEFAULT_DATA.epics.flaw as Flaw;
const hero = () => W.hero!;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function wear(name: string): void { save.bag.push({ id: id(name), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; }
function fresh(b: BranchId | null = 'saint', epic: string | null = '雷鸣'): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(134); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  if (epic) wear(epic);
  const h = hero(); h.x = 400; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; inp.held.draw = false; });

function mon(dx: number, dy = 0, kind: 'skeleton' | 'golem' | 'boss' = 'skeleton'): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
/** Holds 拔刀术 from now until `f` of the charge (1: full) and lets go; the enemies stay put meanwhile. */
function charge(f: number, ms: Mon[] = []): void {
  const at = ms.map((m) => [m.x, m.y]); hero().cds.draw = 0;
  // (a hit just before holds the game in its hit-stop for a few steps: the press waits in the buffer)
  inp.held.draw = true; press('draw'); for (let i = 0; i < 30 && hero().state !== 'charge'; i++) tick(STEP);
  expect(hero().state).toBe('charge');
  const C = chargeOf('draw')!, n = Math.ceil((f * fullTime(C)) / STEP) + (f >= 1 ? 1 : -2);
  for (let i = 0; i < n; i++) { tick(STEP); ms.forEach((m, j) => { m.x = at[j][0]; m.y = at[j][1]; m.vx = 0; m.vy = 0; }); }
  if (f >= 1) expect(chargeNow()?.full).toBe(true); else expect(chargeNow()?.full).toBe(false);
}
/**
 * After a full charge: turn round (the arrows turn the hero while charging) and let go, so the cut goes the other way and
 * leaves the marked enemies' 雷印 for the hit under test (the cut through a marked enemy would use it: it is the hero's own).
 */
function letGoAway(): void {
  keys.ArrowLeft = true; tick(STEP); keys.ArrowLeft = false; expect(hero().face).toBe(-1); inp.held.draw = false;
  for (let i = 0; i < 120 && hero().state !== 'idle'; i++) tick(STEP);
  expect(hero().state).toBe('idle');
}
const bolts = (): number => thunderFlawNow().bolts.length;
const gear = (name: string): { n: number; dmg: number } => { const g = runStats().gear[name]; return { n: g?.n ?? 0, dmg: g?.dmg ?? 0 }; };
/** The boss in its wind-up, ready to be interrupted. */
function windUp(b: Mon): void { b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.st = 0; }
const hit = (m: Mon, key: string, heavy = false): boolean => { const h = hero(); return hitTarget(h, m, { mult: 1, knock: 0, stun: 0.1, ...(heavy ? { heavy: true } : {}) }, h.x, key, ++h.cast); };

describe('the data', () => {
  it('epics.json checks: thunder and flaw have their fields', () => {
    expect(DataSchema.safeParse(DEFAULT_DATA).success).toBe(true);
    for (const [k, f] of [['thunder', 'mark'], ['flaw', 'ring']] as const) {
      const bad = clone(DEFAULT_DATA) as unknown as { epics: Record<string, Record<string, unknown>> }; delete bad.epics[k][f];
      expect(DataSchema.safeParse(bad).success, k).toBe(false);
    }
  });
});

describe('雷鸣 (蓄满)', () => {
  it('a full charge: the nearest enemy in front takes a bolt (× 3.0) and 雷印 for 8 s', () => {
    const near = mon(150), far = mon(190);
    charge(1, [near, far]);
    expect(bolts()).toBe(1);
    expect(marked(near)).toBe(true); expect(marked(far)).toBe(false);
    expect(gear('雷鸣').n).toBe(1);
    // the bolt's number is the formula's at × 3.0 (no defense, no crit)
    const want = W.nums.filter((x) => x.ref === near && x.kind === 'dmg').map((x) => Number(x.v));
    expect(want.length).toBeGreaterThanOrEqual(1);
    const one = heroTerms(near, 1, '雷鸣'); expect(Math.abs(want[0] - Math.round(T.mult * one.atk * one.main * (1 + one.up)))).toBeLessThanOrEqual(1);
    const left = thunderFlawNow().marks.find((x) => x.m === near)!.left; expect(left).toBeGreaterThan(T.mark.time - 0.2); expect(left).toBeLessThanOrEqual(T.mark.time);
  });
  it('the mark runs out after 8 s', () => {
    const m = mon(100); charge(1, [m]); letGoAway();
    steps(T.mark.time - 0.5 - 0.6); expect(marked(m)).toBe(true);
    steps(0.6); expect(marked(m)).toBe(false);
  });
  it('no bolt: nobody in front within 200 (behind, too far), a charge let go before full, not worn (the room is not 40 deep: the row always is)', () => {
    charge(1, [mon(-80), mon(T.range + 30)]); expect(bolts()).toBe(0);
    fresh(); const m = mon(100); charge(0.6, [m]); expect(bolts()).toBe(0); expect(marked(m)).toBe(false);
    fresh('saint', null); save.bag.push({ id: id('雷鸣'), lv: 0, fails: 0, new: false, lock: false }); const n = mon(100); charge(1, [n]); expect(bolts()).toBe(0);
    fresh('saint', '流星雨'); const o = mon(100); charge(1, [o]); expect(bolts()).toBe(0); expect(marked(o)).toBe(false);
  });
  it('the reach grows with 技能范围 (+50%: 280 px in front is in)', () => {
    setAttrs({ range: 0.5 }); const m = mon(T.range * 1.4); charge(1, [m]); expect(marked(m)).toBe(true);
  });
  it('雷印: the next hit of the hero\'s own launches even a heavy enemy that never rises; then it is gone', () => {
    const m = mon(100); m.lm = 0; charge(1, [m]); letGoAway(); expect(marked(m)).toBe(true);
    m.state = 'idle'; m.z = 0; m.vz = 0;
    // a plain hit with no lift at all
    expect(hit(m, 'atk1')).toBe(true);
    expect(m.state).toBe('air'); expect(m.vz).toBeGreaterThanOrEqual(T.mark.lift * 0.99); expect(marked(m)).toBe(false);
    // the mark is used up: the next one does not lift it
    m.state = 'idle'; m.z = 0; m.vz = 0; hit(m, 'atk1'); expect(m.state).toBe('hurt');
  });
  it('a skill hit uses it too; a 跟出来的伤害 does not', () => {
    const m = mon(100); charge(1, [m]); letGoAway();
    extraHit(m, { mult: 1, stun: 0.1 }, hero().x, '流星雨'); expect(marked(m)).toBe(true);
    hit(m, 'rise'); expect(marked(m)).toBe(false);
  });
  it('a boss: the next hit is a 重击 — a light hit interrupts its wind-up', () => {
    const b = mon(100, 0, 'boss'); charge(1, [b]); expect(marked(b)).toBe(true);
    letGoAway(); windUp(b);
    hit(b, 'atk1'); expect(b.state).toBe('interrupted'); expect(marked(b)).toBe(false);
    // without the mark the same light hit does not
    const c = mon(100, 0, 'boss'); windUp(c); hit(c, 'atk1'); expect(c.state).toBe('wind');
  });
  it('修炼场 posts: a mob-size post with 浮空倒地 on is launched, one with it off stays (its setting), a boss-size one takes a 重击', () => {
    const h = hero();
    const post = (size: 'mob' | 'boss', juggle: boolean): Mon => {
      const id = addPost({ size, juggle, hp: null }); const p = W.ents.find((m) => m.kind === 'post' && m.post?.id === id)!;
      h.face = 1; p.x = h.x + 100; p.y = h.y; p.inv = 0; go(p, 'idle'); return p;
    };
    for (const [size, juggle, want] of [['mob', true, 'air'], ['mob', false, 'hurt']] as const) {
      W.ents = W.ents.filter((m) => m.kind !== 'post'); const p = post(size, juggle);
      charge(1, [p]); letGoAway(); expect(marked(p), `${size} ${juggle}`).toBe(true);
      go(p, 'idle'); p.z = 0; p.vz = 0; hit(p, 'atk1'); expect(p.state, `${size} ${juggle}`).toBe(want); expect(marked(p)).toBe(false);
    }
    W.ents = W.ents.filter((m) => m.kind !== 'post'); const b = post('boss', false);
    charge(1, [b]); letGoAway(); expect(marked(b)).toBe(true);
    b.brkCd = 0; go(b, 'wind'); b.st = 0; hit(b, 'atk1'); expect(b.state).toBe('interrupted');
  });
  it('跟出来的: in 剑域 the bolt sends no flying sword', () => {
    const h = hero(); h.cds.swordField = 0; press('swordField'); for (let i = 0; i < 200 && (h.state === 'move' || !awakeInfo()); i++) tick(STEP);
    expect(awakeInfo()?.id).toBe('swordField'); for (let i = 0; i < 60 && fieldLook().flying.length; i++) tick(STEP);
    const m = mon(100); h.cds.draw = 0;
    inp.held.draw = true; press('draw'); tick(STEP);
    let aimed = false; const C = chargeOf('draw')!;
    for (let i = 0; i < Math.ceil(fullTime(C) / STEP) + 1; i++) { tick(STEP); if (fieldLook().flying.some((f) => f.m === m)) aimed = true; }
    expect(bolts()).toBe(1); expect(aimed).toBe(false);
  });
  it('the skill info of 拔刀术 carries the 雷鸣 line; not worn, none', () => {
    expect(gearSkillLines('draw').some((l) => l.includes('雷鸣'))).toBe(true);
    fresh('saint', null); expect(gearSkillLines('draw')).toHaveLength(0);
  });
});

describe('破绽 (打断成功)', () => {
  beforeEach(() => fresh('saint', '破绽'));
  it('the attack chain × 0.7 with each of the 剑圣\'s four weapons; skills × 1; not worn × 1', () => {
    const m = mon(60);
    for (const w of ['great', 'tachi', 'twin', 'light'] as WeaponId[]) {
      setWeapon(w);
      for (const k of ['atk1', 'atk2', 'atk3', 'dash', 'air']) expect(heroTerms(m, 1, k).mult, `${w} ${k}`).toBeCloseTo(F.atk, 6);
      expect(heroTerms(m, 1, 'rise').mult).toBeCloseTo(1, 6);
    }
    fresh('saint', null); expect(heroTerms(mon(60), 1, 'atk1').mult).toBeCloseTo(1, 6);
    fresh('blood', '破绽'); expect(heroTerms(mon(60), 1, 'atk2').mult).toBeCloseTo(F.atk, 6);
  });
  it('an interrupt: the one interrupted takes the 重创 (× 10), the ring strikes the others inside it, not outside', () => {
    const b = mon(60, 0, 'boss'), inside = mon(60 + F.ring.r * 0.95), out = mon(60 + F.ring.r * 1.05), off = mon(60 + 20, F.ring.depth * 1.1);
    windUp(b); hit(b, 'atk3', true);
    expect(b.state).toBe('interrupted');
    expect(gear('破绽').n).toBe(2); // the 重创 and the one inside
    expect(inside.state).toBe('hurt'); expect(out.state).toBe('idle'); expect(off.state).toBe('idle');
    // the 重创 is × 10 the formula's (no crit, no defense): the boss's biggest number
    const big = Math.max(...W.nums.filter((x) => x.ref === b && x.kind === 'dmg').map((x) => Number(x.v)));
    const one = heroTerms(b, 1, '破绽'), want = Math.round(F.mult * one.atk * one.main * (1 + one.up));
    expect(Math.abs(big - want)).toBeLessThanOrEqual(1);
    expect(thunderFlawNow().flaws).toBe(1);
    // the ring knocks outward, away from the boss
    expect(Math.sign(inside.vx || 1)).toBe(1);
  });
  it('an elite\'s armored wind-up broken by a heavy hit counts too', () => {
    const e = mon(60, 0, 'golem'); const A = Object.entries(W.D.monsters.golem.attacks ?? {})[0];
    expect(A).toBeTruthy();
    e.brkCd = 0; go(e, 'wind'); e.mv = A![0]; e.st = 0;
    hit(e, 'atk3', true);
    expect(e.state).toBe('interrupted'); expect(thunderFlawNow().flaws).toBe(1);
  });
  it('no interrupt, no 破绽: a heavy hit outside the wind-up, a light hit in it, within the interrupt cooldown', () => {
    const b = mon(60, 0, 'boss'); hit(b, 'atk3', true); expect(thunderFlawNow().flaws).toBe(0);
    windUp(b); hit(b, 'atk1'); expect(thunderFlawNow().flaws).toBe(0);
    windUp(b); hit(b, 'atk3', true); expect(thunderFlawNow().flaws).toBe(1);
    go(b, 'wind'); b.st = 0; expect(b.brkCd).toBeGreaterThan(0); hit(b, 'atk3', true); expect(b.state).toBe('wind'); expect(thunderFlawNow().flaws).toBe(1);
  });
  it('not worn: an interrupt as ever, no 重创', () => {
    fresh('saint', null); const b = mon(60, 0, 'boss'), o = mon(100); windUp(b); hit(b, 'atk3', true);
    expect(b.state).toBe('interrupted'); expect(gear('破绽').n).toBe(0); expect(o.state).toBe('idle');
  });
  it('剑域\'s 巨剑 swords (heavy) interrupting bring it', () => {
    setWeapon('great'); const h = hero(); h.cds.swordField = 0; press('swordField'); for (let i = 0; i < 200 && (h.state === 'move' || !awakeInfo()); i++) tick(STEP);
    expect(awakeInfo()?.id).toBe('swordField'); for (let i = 0; i < 60 && fieldLook().flying.length; i++) tick(STEP);
    const b = mon(60, 0, 'boss'); windUp(b);
    hit(b, 'rise'); // a light hit: not the interrupt; its 巨剑 sword is
    expect(b.state).toBe('wind');
    for (let i = 0; i < 30 && b.state === 'wind'; i++) { b.st = 0; tick(STEP); }
    expect(b.state).toBe('interrupted'); expect(thunderFlawNow().flaws).toBe(1);
  });
  it('a 雷印 hit interrupting brings it (雷鸣 marks, then 破绽 in hand)', () => {
    fresh('saint', '雷鸣'); const b = mon(100, 0, 'boss'); charge(1, [b]); letGoAway(); expect(marked(b)).toBe(true);
    wear('破绽'); windUp(b); hit(b, 'atk1');
    expect(b.state).toBe('interrupted'); expect(thunderFlawNow().flaws).toBe(1); expect(gear('破绽').n).toBeGreaterThanOrEqual(1);
  });
  it('跟出来的: in 剑域 the 重创 and the ring send no flying sword', () => {
    const h = hero(); h.cds.swordField = 0; setWeapon('tachi'); press('swordField'); for (let i = 0; i < 200 && (h.state === 'move' || !awakeInfo()); i++) tick(STEP);
    expect(awakeInfo()?.id).toBe('swordField'); for (let i = 0; i < 60 && fieldLook().flying.length; i++) tick(STEP);
    const b = mon(60, 0, 'boss'), o = mon(120); windUp(b);
    hitTarget(h, b, { mult: 1, heavy: true, knock: 0, stun: 0.1 }, h.x, '破绽'); // an extra hit cannot interrupt
    expect(b.state).toBe('wind'); expect(thunderFlawNow().flaws).toBe(0);
    hit(b, 'atk3', true); expect(thunderFlawNow().flaws).toBe(1);
    // the hero's own hit sends one sword at the boss; the 重创 and the ring none (none at the other one)
    let atO = false; for (let i = 0; i < 40; i++) { tick(STEP); if (fieldLook().flying.some((f) => f.m === o)) atO = true; }
    expect(atO).toBe(false);
  });
});
