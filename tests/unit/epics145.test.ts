// BACKLOG 145 (SPEC M5.5 1e): the feel of a few 史诗. 流星雨's first sword falls 35 px in front, so an enemy hugging the
// hero is struck; 千刃's three waves together hit one boss at least as hard as one unsplit; 饿狼 counts a boss caught as two
// (strength × 2; three small ones still × 3), and with it in hand the bots grab a boss or a crowd whatever their HP; 雷鸣 in
// hand, 血刃's and 灵阵师's bots charge 拔刀术 full too (the bots dress it onto the bar); 守墓人 5 + 剑冢 3 single-target is
// as good as 2 + 2 (Q149, BACKLOG 158); 破绽's 重创 has its own number (× 1.5, the gash on its left, held 0.6 s) and "打断！" steps 12 px above it.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SET_SLOTS, SLOTS, type BranchId, type Equip, type Flaw, type SkillKey, type Slot, type Thousand, type Wolf } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { addPost, dojoExport, endDojo, setGear, setHeroLv, setHeroSw, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { setBranch } from '../../src/logic/branch';
import { setWeapon } from '../../src/logic/saint';
import { epicsNow } from '../../src/logic/epics';
import { buffOf, drainBuff, grabNow } from '../../src/logic/drain';
import { branchPick, rangedPick } from '../../src/logic/branchBot';
import { botWear } from '../../src/logic/botGear';
import { chargeNow } from '../../src/logic/draw';
import { thunderFlawNow } from '../../src/logic/thunderFlaw';
import { inBar } from '../../src/logic/skillbar';
import { awakeInfo } from '../../src/logic/awake';
import { runStats } from '../../src/logic/stats';
import { critLabelDy, numLook, numLookOf, numRise } from '../../src/render/numLook';
import { GameDataSchema as DataSchema } from '../../src/logic/schema';
import type { MonKind } from '../../src/logic/consts';
import type { Mon, Num } from '../../src/logic/types';

const RAIN = DEFAULT_DATA.epics.meteorRain as { n: number; from: number; to: number; time: number; r: number };
const TH = DEFAULT_DATA.epics.thousand as Thousand, WOLF = DEFAULT_DATA.epics.hungryWolf as Wolf, F = DEFAULT_DATA.epics.flaw as Flaw;
const MAX = 1e6;
const hero = () => W.hero!;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function put(...names: string[]): void {
  for (const n of names) { save.bag.push({ id: id(n), lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id(n)].slot] = save.bag.length - 1; }
}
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
  fixSeed(145); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 400; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = MAX; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge; 流星雨's swords on the hero's row
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; inp.held.draw = false; });

/** A still monster `dx` px in front of the hero with plenty of HP and no defense. */
function mon(kind: MonKind, dx: number, dy = 0): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const homes = new Map<Mon, { x: number; y: number }>();
/** Holds every monster where it was first seen (no knockback drift, no fall, no attacks). */
function still(): void { for (const m of W.ents) { const o = homes.get(m) ?? { x: m.x, y: m.y }; homes.set(m, o); m.x = o.x; m.y = o.y; m.z = 0; m.vx = 0; m.vy = 0; m.vz = 0; m.cd = 99; if (m.state !== 'idle' && m.state !== 'interrupted') { m.state = 'idle'; m.stun = 0; } } }
const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { still(); tick(STEP); } };
/** Presses skill `k` standing (facing right) and steps until its move has started. */
function start(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.cds[k] = 0;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP);
  expect(h.mkey, k).toBe(k);
}
/** Steps until the hero is free again. */
const settle = (): void => { for (let i = 0; i < 400 && hero().state === 'move'; i++) { still(); tick(STEP); } };
const gearN = (name: string): number => runStats().gear[name]?.n ?? 0;

describe('the data (SPEC M5.5 1e)', () => {
  it('流星雨 from 35, 千刃 × 0.34, 饿狼 a boss as 2 and its bots at any HP, 破绽\'s number; the schema checks them', () => {
    expect(RAIN.from).toBe(35); expect(TH.mult).toBe(0.34); expect(WOLF.boss).toBe(2); expect(WOLF.bot.below).toBe(1);
    expect(F.num).toEqual({ scale: 1.5, mark: 6, hold: 0.6, brkUp: 18 });
    expect(DataSchema.safeParse(DEFAULT_DATA).success).toBe(true);
    for (const [k, f] of [['hungryWolf', 'boss'], ['flaw', 'num']] as const) {
      const bad = clone(DEFAULT_DATA) as unknown as { epics: Record<string, Record<string, unknown>> }; delete bad.epics[k][f];
      expect(DataSchema.safeParse(bad).success, `${k}.${f}`).toBe(false);
    }
  });
});

describe('流星雨: the first sword falls close', () => {
  it('an enemy hugging the hero (30 px in front) is struck by the first sword', () => {
    put('流星雨'); start('rise'); settle();
    const m = mon('skeleton', 30), first = RAIN.time / RAIN.n;
    expect(epicsNow().rain[0].x - hero().x).toBeCloseTo(RAIN.from, 1);
    W.nums = []; steps(first + 2 * STEP);
    const r = epicsNow().rain; expect(r[1].age).toBeLessThan(r[1].at); // only the first has landed
    expect(gearN('流星雨')).toBe(1); expect(m.hp).toBeLessThan(m.maxHp);
  });
});

describe('千刃: one boss, three waves', () => {
  /** HP one `k` takes off a boss 100 px in front, with 千刃 in hand splitting (`split`) or not (its effect off, the same stats). */
  function onBoss(k: SkillKey, split: boolean): number {
    fresh(); put('千刃'); if (!split) W.D.epics.thousand.skills = [];
    const b = mon('boss', 100); homes.clear();
    start(k); settle(); steps(1.5);
    return b.maxHp - b.hp;
  }
  for (const k of TH.skills.filter((s) => s !== 'draw') as SkillKey[]) it(`${k}: the three together ≥ 1.0 × one unsplit`, () => {
    const one = onBoss(k, false), three = onBoss(k, true);
    expect(one).toBeGreaterThan(0);
    expect(three / one).toBeGreaterThanOrEqual(1);
  });
  it('draw (BACKLOG 159: 光剑 in hand, held to full, its light split): ≥ 1.0 × one unsplit', () => {
    const cut = (split: boolean): number => {
      fresh(); put('千刃'); if (!split) W.D.epics.thousand.skills = [];
      setWeapon('light'); const b = mon('boss', 100); homes.clear();
      inp.held.draw = true; press('draw'); for (let i = 0; i < 300 && !chargeNow()?.full; i++) { still(); tick(STEP); }
      expect(chargeNow()?.full).toBe(true); inp.held.draw = false; tick(STEP); settle(); steps(1.5);
      if (split) expect(gearN('千刃')).toBeGreaterThan(0);
      return b.maxHp - b.hp;
    };
    const one = cut(false), three = cut(true); expect(one).toBeGreaterThan(0); expect(three / one).toBeGreaterThanOrEqual(1);
  });
});

describe('饿狼: a boss counts as two', () => {
  /** Grabs `kinds` placed in front (the boss nearest); returns the strength buff. */
  function grab(wolf: boolean, ...kinds: MonKind[]): number {
    fresh('blood'); if (wolf) put('饿狼');
    const d = W.D.skills.drain!.grab!.box[2], at: [number, number][] = [[20, 0], [24, d * 1.5], [28, -d * 1.5]];
    kinds.forEach((k, i) => mon(k, at[i][0], at[i][1])); homes.clear();
    start('drain'); for (let i = 0; i < 200 && hero().mkey === 'drain'; i++) { still(); tick(STEP); }
    return drainBuff()?.str ?? 0;
  }
  it('a boss caught: strength × 2 (and 饿狼 went off); three small ones still × 3; without 饿狼 a boss × 1', () => {
    const one = buffOf(W.D.skills.drain!).str;
    expect(grab(true, 'boss')).toBeCloseTo(one * WOLF.boss, 9); expect(gearN('饿狼')).toBe(1);
    expect(grab(true, 'skeleton', 'skeleton', 'skeleton')).toBeCloseTo(one * 3, 9);
    expect(grab(true, 'skeleton')).toBeCloseTo(one, 9); expect(gearN('饿狼')).toBe(0);
    expect(grab(false, 'boss')).toBeCloseTo(one, 9);
  });
  it('a boss-size 修炼场 post counts as a boss', () => {
    fresh('blood'); put('饿狼'); W.ents = [];
    const p = addPost({ size: 'boss' }); expect(p).toBeGreaterThanOrEqual(0);
    const h = hero(), post = W.ents.find((m) => m.kind === 'post')!; h.x = post.x - 20; h.y = post.y; h.face = 1;
    start('drain'); for (let i = 0; i < 30 && !grabNow(); i++) tick(STEP);
    for (let i = 0; i < 200 && hero().mkey === 'drain'; i++) tick(STEP);
    expect(drainBuff()?.str).toBeCloseTo(buffOf(W.D.skills.drain!).str * WOLF.boss, 9);
  });
  it('the bots (Q146): with 饿狼 a boss alone or a crowd in reach is grabbed at full HP; one small one not; without 饿狼 not at full HP', () => {
    const ready = (): void => { const h = hero(); for (const k in h.cds) h.cds[k] = 99; h.cds.drain = 0; h.state = 'idle'; h.face = 1; h.hp = h.maxHp; };
    fresh('blood'); put('饿狼'); mon('boss', 20); ready(); expect(branchPick(hero())).toBe('drain');
    fresh('blood'); put('饿狼'); mon('skeleton', 20); ready(); expect(branchPick(hero())).not.toBe('drain');
    mon('skeleton', 24); ready(); expect(branchPick(hero())).toBe('drain');
    fresh('blood'); mon('boss', 20); ready(); expect(branchPick(hero())).not.toBe('drain');
    // in 血星 too (over its own 残血 rule: Q150 3.)
    fresh('blood'); put('饿狼'); start('bloodStar'); settle(); expect(awakeInfo()?.id).toBe('bloodStar');
    mon('boss', 20); ready(); expect(branchPick(hero())).toBe('drain');
  });
});

describe('雷鸣 for 血刃 and 灵阵师: the bots charge 拔刀术 full', () => {
  for (const b of ['blood', 'rune'] as const) it(`${b}: dressed by the bots it goes on the bar; picked at a target in reach and let go only full; the bolt falls`, () => {
    fresh(b); expect(inBar('draw')).toBe(false); // 剑圣's skill: not on the bar after 转职
    save.bag.push({ id: id('雷鸣'), lv: 0, fails: 0, new: false, lock: false }); botWear();
    expect(W.D.equipment[save.bag[save.worn.weapon].id].name).toBe('雷鸣'); expect(inBar('draw')).toBe(true);
    const m = mon('skeleton', 120); homes.clear();
    const h = hero(); for (const k in h.cds) h.cds[k] = 99; h.cds.draw = 0;
    const k = branchPick(h); expect(k).toBe('draw');
    press('draw'); let fullAtLetGo = false;
    for (let i = 0; i < 200; i++) { const c = chargeNow(); still(); tick(STEP); if (c && !chargeNow()) { fullAtLetGo = c.full; break; } }
    expect(fullAtLetGo).toBe(true);
    expect(thunderFlawNow().bolts.length).toBe(1); expect(gearN('雷鸣')).toBe(1); void m;
    // on the way in too (the walking bot's rangedPick)
    for (const q in h.cds) h.cds[q] = 99; h.cds.draw = 0; settle(); h.state = 'idle'; h.x = m.x - 120; h.face = 1;
    expect(rangedPick(h)).toBe('draw');
  });
  it('without 雷鸣 in hand (draw on the bar all the same) 血刃\'s bots never pick 拔刀术', () => {
    fresh('blood'); put('雷鸣'); botWear(); expect(inBar('draw')).toBe(true);
    save.worn.weapon = -1; mon('skeleton', 120);
    const h = hero(); for (const k in h.cds) h.cds[k] = 99; h.cds.draw = 0;
    expect(branchPick(h)).not.toBe('draw'); expect(rangedPick(h)).not.toBe('draw');
  });
});

describe('守墓人 5 + 剑冢 3: single-target, as good as 2 + 2 (Q149)', () => {
  const G = DEFAULT_DATA.dojo.gear, EQ = DEFAULT_DATA.equipment as Equip[];
  const rare = (slot: Slot): number => EQ.findIndex((q) => q.slot === slot && q.tier === 2 && q.lv === G.lv);
  const pieces = (set: string, n: number): number[] => {
    const kind = DEFAULT_DATA.sets[set].kind, slots = SET_SLOTS[kind] as readonly Slot[];
    return EQ.map((q, i) => (q.set === set ? i : -1)).filter((i) => i >= 0 && slots.indexOf(EQ[i].slot) < n);
  };
  /** The 修炼场 `seq` bot on one boss-size post (as `npm run balance -- dojo`): damage per second in these pieces, 剑冢 3 件 at `next`. */
  function dps(ps: number[], next?: number): number {
    endDojo(); overrideRandom(null);
    W.D = clone(DEFAULT_DATA); if (next !== undefined) W.D.sets.swordTomb.bonus['3']!.next = next;
    Object.assign(save, newSave(), { started: true }); hooks.writeSave = () => {};
    fixSeed(1); startDojo('title', true); setHeroLv(G.lv); setBranch('rune');
    for (const slot of SLOTS) setGear(slot, rare(slot));
    for (const i of ps) setGear(EQ[i].slot, i);
    setLv(G.plus);
    let done = false; startRun({ seq: DEFAULT_DATA.dojo.seq.rune.split(','), seconds: G.seconds, post: 'boss' }, () => { done = true; });
    for (let i = 0; i < G.seconds * 600 && !done; i++) tick(STEP);
    expect(done).toBe(true);
    return dojoExport().dps;
  }
  // SPEC M5.5 1e, 验收“平衡” (Q149): `next` 0.6 → 2.0 (BACKLOG 158, digits.test counts 剑冢 only as 灵阵师 can have it);
  // BACKLOG 145 had stopped at 0.6 and 0.82 ×.
  it('`seq` on a boss-size post, 60 s: 2.0 does better than 0.6, and 5 + 3 ≥ 2 + 2', () => {
    const tomb = [...pieces('gravekeeper', 5), ...pieces('swordTomb', 3)];
    const full = dps(tomb), was = dps(tomb, 0.6), two = dps([...pieces('gravekeeper', 2), ...pieces('swordTomb', 2)]);
    expect(full).toBeGreaterThan(was);
    expect(full / two).toBeGreaterThanOrEqual(1);
  }, 30000);
});

describe('破绽\'s 重创: its own number', () => {
  /** The boss in its wind-up, interrupted by a heavy hit with 破绽 in hand; returns its 重创 number and "打断！". */
  function breakIt(): { gash: Num; brk: Num; b: Mon } {
    fresh('saint'); put('破绽');
    const b = mon('boss', 60); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.st = 0;
    const h = hero(); W.nums = [];
    hitTarget(h, b, { mult: 1, knock: 0, stun: 0.1, heavy: true }, h.x, 'atk3', ++h.cast);
    expect(b.state).toBe('interrupted');
    const gash = W.nums.filter((n) => n.ref === b && n.gash), brk = W.nums.filter((n) => n.ref === b && n.kind === 'brk');
    expect(gash).toHaveLength(1); expect(brk).toHaveLength(1);
    return { gash: gash[0], brk: brk[0], b };
  }
  it('× 1.5 the direct-damage look (its colour kept), the 6 px gash, alive 0.6 s longer; never merged', () => {
    const { gash, b } = breakIt();
    expect(gash.kind).toBe('dmg'); expect(gash.src).toBeUndefined();
    const L = numLookOf(gash), D = numLook('dmg');
    expect(L.size).toBeCloseTo(D.size * F.num.scale, 9); expect(L.col).toBe(D.col); expect(L.gash).toBe(F.num.mark);
    expect(L.life).toBeCloseTo((D.life ?? 0.95) + F.num.hold, 9);
    // the other numbers on it are as ever
    for (const n of W.nums.filter((x) => x.ref === b && !x.gash)) expect(numLookOf(n)).toEqual(numLook(n.kind));
    // a crit 重创: the crit's orange, × 1.5 its size
    overrideRandom(() => 0); const c = breakIt().gash; overrideRandom(() => 0.5);
    expect(c.kind).toBe('crit'); expect(numLookOf(c).size).toBeCloseTo(numLook('crit').size * F.num.scale, 9); expect(numLookOf(c).col).toBe(numLook('crit').col);
  });
  it('held 0.6 s, then it floats as ever', () => {
    const { gash } = breakIt();
    for (const t of [0, 0.3, F.num.hold]) expect(numRise({ ...gash, t })).toBe(0);
    expect(numRise({ ...gash, t: F.num.hold + 0.5 })).toBeCloseTo(numRise({ ...gash, gash: undefined, t: 0.5 }), 9);
  });
  it('"打断！" 18 px above it, and never closer while both show', () => {
    const { gash, brk } = breakIt();
    expect(brk.z - gash.z).toBeCloseTo(F.num.brkUp, 9);
    const life = Math.min(numLookOf(gash).life!, numLookOf(brk).life ?? 0.95);
    for (let t = 0; t <= life; t += 0.05) expect(brk.z + numRise({ ...brk, t }) - (gash.z + numRise({ ...gash, t }))).toBeGreaterThanOrEqual(F.num.brkUp - 1e-9);
    // on screen: the 重创 (crit or not, its 暴击 label too) and "打断！" never overlap while both show (boxes from their sizes)
    for (const g of [gash, (overrideRandom(() => 0), breakIt().gash)]) {
      overrideRandom(() => 0.5);
      const gs = numLookOf(g).size, bs = numLookOf(brk).size, lab = g.kind === 'crit' ? critLabelDy(g, gs) : 0;
      for (let t = 0; t <= life; t += 0.05) {
        const gy = -(g.z + numRise({ ...g, t })), by = -(brk.z + numRise({ ...brk, t }));
        const gTop = Math.min(gy - gs / 2, gy + lab - 3), bBot = by + bs / 2;
        expect(bBot, `t ${t.toFixed(2)} ${g.kind}`).toBeLessThan(gTop);
      }
    }
    // without a 重创 the interrupt's words stack as before
    fresh('saint'); const b = mon('boss', 60); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.st = 0;
    const h = hero(); W.nums = []; hitTarget(h, b, { mult: 1, knock: 0, stun: 0.1, heavy: true }, h.x, 'atk3', ++h.cast);
    const n0 = W.nums.find((n) => n.ref === b && n.kind === 'dmg')!, k = W.nums.find((n) => n.ref === b && n.kind === 'brk')!;
    expect(W.nums.some((n) => n.gash)).toBe(false); expect(k.z - n0.z).toBe(9);
  });
});
