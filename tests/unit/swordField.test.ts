// BACKLOG 116 (SPEC M4 13., docs/CLASS.md 剑圣的觉醒技, 验收): 剑域. One test per row of the reaction table: every hit the
// hero lands (普攻, each tick of 旋刃, another branch's 裂骨斩) sends a flying sword at the one struck 0.15 s later, as the
// weapon of that hit (BACKLOG 117 numbers: 巨剑 1.0 heavy: it interrupts a wind-up by the interrupt cooldown; 太刀 0.7 a crit bleeds;
// 双刀 0.5; 光剑 0.55 with 1 % 百分比掉血, capped on a boss); a bleed's ticks send none; a sword's own hit sends none; 换剑 sends 4,
// a 完美格挡 2; 拔刀术's cut and the 剑气斩 stored in its sheath each send one; 轮斩's four turns send four weapons; swords
// add no 连斩心得 stack, opening adds one. 万剑齐发: as many as the store, at the least struck (a tie: the nearest), more than
// 24 in a frame as bundles (one number, every sword's damage). The bots.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { awakeInfo, awakeNow, awakeStats, awakeTime, endAwake } from '../../src/logic/awake';
import { fieldLook, type Fly } from '../../src/logic/swordField';
import { chainStacks, heroWeapon, setWeapon } from '../../src/logic/saint';
import { pickWeapon } from '../../src/logic/swap';
import { afflict } from '../../src/logic/afflict';
import { directDmg, heroPctCap, heroTerms, pctDmg } from '../../src/logic/damage';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { barNow, inBar } from '../../src/logic/skillbar';
import { branchPick } from '../../src/logic/branchBot';
import { fill, TXT } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { SkillKey, WeaponId } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills.swordField!, F = S.awaken!.field!, V = S.unleash!.volley!;
const MAX = 1e6;
const hero = () => W.hero!;

function fresh(): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(116); startDojo('town', true); setBranch('saint');
  W.ents = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = MAX; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
  game.camX = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
/** A still monster `dx` px in front of the hero with 1e7 HP, no defense, not thrown or pushed by hits. */
function mon(kind: MonKind, dx: number, dy = 0): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
function start(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.cds[k] = 0; h.mp = h.maxMp;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP);
  expect(h.mkey, k).toBe(k);
}
function cast(k: SkillKey): void { start(k); for (let i = 0; i < 400 && hero().mkey === k; i++) tick(STEP); }
/** Opens 剑域 and steps past the open. */
function open(): void { cast('swordField'); expect(awakeInfo()?.id).toBe('swordField'); steps(0.3); }
/** Puts skill `k` on an empty slot of the bar when it is not there. */
function onBar(k: SkillKey): void { if (inBar(k)) return; const b = barNow().slice(); b[b.indexOf(null)] = k; save.bar = b; }
const swords = (): number => awakeStats().swords;
const fieldDmg = (): number => runStats().moves.swordField?.dmg ?? 0;
const want = (m: Mon, mult: number): number => directDmg({ ...heroTerms(m, mult, 'swordField'), crit: 1 });
/** A plain hit from hero move `key` on `m` (as a skill's hit would land). */
const strike = (m: Mon, key = 'atk1'): boolean => { const h = hero(); return hitTarget(h, m, { mult: 1, knock: 0, stun: 0.1 }, h.x, key, ++h.cast); };
/** Steps `sec` s, collecting every sword seen in flight. */
function watch(sec: number): Fly[] { const seen = new Set<Fly>(); for (let i = 0; i < Math.round(sec / STEP); i++) { tick(STEP); for (const q of fieldLook().flying) seen.add(q); } return [...seen]; }

describe('剑域: the open and a sword after each hit (SPEC M4 13.)', () => {
  it('opening: 100 mana, 20 s, the store at 0; 连斩心得 one stack for it', () => {
    const h = hero(), mp = h.maxMp, c0 = chainStacks(); open();
    expect(mp - h.mp).toBeGreaterThan(0); expect(awakeInfo()).toMatchObject({ id: 'swordField', released: false, store: 0 });
    expect(awakeNow()!.time).toBeCloseTo(awakeTime(W.D.skills.swordField!), 6);
    expect(chainStacks()).toBe(c0 + 1);
  });
  it('a hit landed: 0.15 s later a sword of the weapon in hand strikes that enemy (巨剑 × 0.6); counted in the store', () => {
    const m = mon('skeleton', 30); open();
    const d0 = fieldDmg(); strike(m);
    expect(swords()).toBe(1); expect(awakeNow()!.store).toBe(1); expect(fieldDmg()).toBe(d0);
    tick(STEP); expect(fieldDmg()).toBe(d0); // still flying
    steps(0.25); expect(fieldDmg() - d0).toBe(want(m, F.swords.great.mult));
    expect(awakeStats().reacts.atk1).toBe(1);
  });
  it('普攻 (real presses): each hit that lands sends one', () => {
    const h = hero(), m = mon('skeleton', 20); open();
    h.state = 'idle'; press('atk'); tick(STEP); expect(h.mkey).toBe('atk1'); steps(0.6);
    expect(m.hp).toBeLessThan(m.maxHp); expect(swords()).toBeGreaterThanOrEqual(1); expect(swords()).toBe(awakeStats().reacts.atk1);
  });
  it('旋刃: each tick that lands sends one (many ticks, many swords)', () => {
    const m = mon('skeleton', 10); open(); cast('spin');
    expect(swords()).toBeGreaterThanOrEqual(2); expect(swords()).toBe(awakeStats().reacts.spin); expect(m.hp).toBeLessThan(m.maxHp);
    // 合并的数字 (BACKLOG 126): the swords' numbers on it merge ("×{次数}"); 旋刃's own ticks keep a number each
    const fromSwords = W.nums.filter((n) => n.ref === m && n.src === 'field');
    expect(fromSwords.some((n) => (n.n ?? 1) >= 2)).toBe(true); expect(W.nums.some((n) => n.ref === m && !n.src && n.kind === 'dmg')).toBe(true);
  });
  it('another branch\'s 裂骨斩 sends one too', () => {
    mon('skeleton', 20); open(); onBar('cleave'); cast('cleave');
    expect(awakeStats().reacts.cleave).toBeGreaterThanOrEqual(1); expect(swords()).toBe(awakeStats().reacts.cleave);
  });
  it('a bleed ticking sends none; a sword\'s own hit sends none', () => {
    const m = mon('skeleton', 30); open();
    afflict(m, 'bleed', 'cleave'); steps(3); expect(m.hp).toBeLessThan(m.maxHp); expect(swords()).toBe(0);
    strike(m); steps(1); expect(swords()).toBe(1); expect(fieldLook().flying.length).toBe(0);
  });
  it('a sword whose target fell on the way does not strike', () => {
    const m = mon('skeleton', 30); open(); strike(m); m.hp = 0; m.dead = true; const d0 = fieldDmg(); steps(0.3); expect(fieldDmg()).toBe(d0);
  });
  it('outside the state nothing follows', () => { const m = mon('skeleton', 30); strike(m); steps(0.5); expect(swords()).toBe(0); expect(fieldDmg()).toBe(0); });
});

describe('剑域: the four weapons\' swords (docs/CLASS.md 兵器精通)', () => {
  it('巨剑: heavy — it interrupts a boss wind-up; within the interrupt cooldown it does not', () => {
    const h = hero(); h.inv = 99; game.god = true;
    const b = mon('boss', 130); open(); setWeapon('great');
    b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0];
    strike(b); expect(b.state).toBe('wind');
    for (let i = 0; i < 20 && b.state === 'wind'; i++) { b.st = 0; b.vx = 0; tick(STEP); }
    expect(b.state).toBe('interrupted'); expect(b.brkCd).toBeGreaterThan(0);
    go(b, 'wind'); strike(b); for (let i = 0; i < 20; i++) { b.st = 0; b.state = 'wind'; tick(STEP); if (b.state !== 'wind') break; }
    expect(b.state).toBe('wind'); // the cooldown holds
  });
  it('太刀: × 0.4; a crit bleeds (by the sword), no crit no bleed', () => {
    const m = mon('skeleton', 30); open(); setWeapon('tachi');
    const d0 = fieldDmg(); strike(m); steps(0.3); expect(fieldDmg() - d0).toBe(want(m, F.swords.tachi.mult)); expect(m.fx?.bleed).toBeFalsy();
    strike(m); overrideRandom(() => 0); steps(0.3); expect(m.fx?.bleed?.src).toBe('swordField');
  });
  it('双刀: × 0.3', () => {
    const m = mon('skeleton', 30); open(); setWeapon('dual');
    const d0 = fieldDmg(); strike(m); steps(0.3); expect(fieldDmg() - d0).toBe(want(m, F.swords.dual.mult));
  });
  it('光剑: × 0.35 and 1 % of what is left; on a boss that share is capped', () => {
    const m = mon('skeleton', 30), b = mon('boss', 60); b.hp = b.maxHp = 1e9; open(); setWeapon('light');
    strike(m); strike(b); const m0 = m.hp, b0 = b.hp; steps(0.3);
    expect(m0 - m.hp).toBe(want(m, F.swords.light.mult) + pctDmg(m0 - want(m, F.swords.light.mult), 0.01));
    expect(b0 - b.hp).toBe(want(b, F.swords.light.mult) + pctDmg(b0 - want(b, F.swords.light.mult), 0.01, heroPctCap('swordField')));
    expect(b0 - b.hp).toBeLessThan(want(b, F.swords.light.mult) + (b0 - want(b, F.swords.light.mult)) * 0.01);
  });
});

describe('剑域: the other reactions (docs/CLASS.md 剑域 table)', () => {
  it('换剑: 4 swords of the new weapon at the nearest (two enemies: two each)', () => {
    const a = mon('skeleton', 40), b = mon('skeleton', 90); open();
    const h = hero(); h.state = 'idle'; press('swap'); tick(STEP); expect(pickWeapon('dual')).toBe(true);
    const q = fieldLook().flying;
    expect(swords()).toBe(F.swapVolley); expect(q.every((x) => x.w === 'dual')).toBe(true);
    expect(q.filter((x) => x.m === a).length).toBe(2); expect(q.filter((x) => x.m === b).length).toBe(2);
    expect(awakeStats().reacts.swap).toBe(1);
  });
  it('换剑 outside the state: none', () => {
    mon('skeleton', 40); const h = hero(); h.state = 'idle'; press('swap'); tick(STEP); expect(pickWeapon('dual')).toBe(true); expect(swords()).toBe(0);
  });
  it('完美格挡: 2 swords at the one that struck', () => {
    const h = hero(), m = mon('slime', 30), other = mon('skeleton', 60); open();
    inp.held.guard = true; h.state = 'idle'; h.move = null; h.mkey = null; press('guard'); tick(STEP);
    while (h.st < 0.1) tick(STEP);
    expect(hitTarget(m, h, { mult: 1, knock: 60, stun: 0.3 }, m.x)).toBe(false);
    expect(swords()).toBe(F.guardVolley); expect(fieldLook().flying.every((x) => x.m === m)).toBe(true); expect(awakeStats().reacts.guard).toBe(1);
    expect(other.hp).toBe(other.maxHp);
    inp.held.guard = false;
  });
  it('拔刀术: the cut sends one; the 剑气斩 stored in the sheath sends one when it strikes', () => {
    const h = hero(), m = mon('skeleton', 100), far = mon('skeleton', 300); open(); onBar('draw'); onBar('slash');
    h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; inp.held.draw = true; press('draw'); tick(STEP);
    inp.buf = null; press('slash'); tick(STEP); steps(0.6); inp.held.draw = false; steps(1.5);
    expect(awakeStats().reacts.draw).toBeGreaterThanOrEqual(1); expect(awakeStats().reacts.slash).toBeGreaterThanOrEqual(1);
    expect(swords()).toBe(awakeStats().reacts.draw + awakeStats().reacts.slash); expect(m.hp).toBeLessThan(m.maxHp); expect(far.hp).toBeLessThan(far.maxHp);
  });
  it('轮斩: each turn sends its own weapon\'s sword (four weapons from one cast)', () => {
    mon('skeleton', 20); open(); setWeapon('tachi');
    start('wheel'); const seen = watch(1.6);
    expect(new Set(seen.map((q) => q.w))).toEqual(new Set<WeaponId>(['great', 'tachi', 'dual', 'light']));
    expect(heroWeapon()).toBe('tachi');
  });
  it('swords add no 连斩心得 stack', () => {
    const m = mon('skeleton', 30); open(); const c = chainStacks();
    for (let i = 0; i < 5; i++) strike(m);
    steps(0.3); expect(swords()).toBe(5); expect(chainStacks()).toBe(c);
  });
});

describe('万剑齐发 (the 解放)', () => {
  it('as many swords as the store over 1.5 s, each at the enemy struck least (a tie: the nearest); the store stays; the state goes on', () => {
    const a = mon('skeleton', 40), b = mon('skeleton', 120), c = mon('skeleton', -200); open();
    awakeNow()!.store = 10;
    start('swordField'); expect(awakeInfo()!.released).toBe(true);
    const seen = watch(V.time + 0.4).filter((q) => q.volley);
    expect(seen.length).toBe(10); expect(awakeStats().volley).toBe(10);
    const by = [a, b, c].map((m) => seen.filter((q) => q.m === m).length);
    expect(by).toEqual([4, 3, 3]); // the nearest first
    expect(awakeNow()!.store).toBe(10); expect(awakeNow()!.left).toBeGreaterThan(0);
    expect(awakeStats().reacts.swordField ?? 0).toBe(0); // its swords send none
  });
  it('spread over the time: the last ones go out near 1.5 s, not at once', () => {
    mon('skeleton', 40); open(); awakeNow()!.store = 30; start('swordField');
    steps(0.5); const early = awakeStats().volley; steps(V.time); expect(early).toBeGreaterThan(5); expect(early).toBeLessThan(20); expect(awakeStats().volley).toBe(30);
  });
  it(`more than ${V.bundle} in one frame: bundles (one number each), every sword's damage counted`, () => {
    const a = mon('skeleton', 40), b = mon('skeleton', 120); open(); const n = 5000; awakeNow()!.store = n;
    const a0 = a.hp, b0 = b.hp, one = want(a, F.swords.great.mult);
    start('swordField'); const seen = watch(V.time + 0.4).filter((q) => q.volley);
    expect(awakeStats().volley).toBe(n); expect(seen.some((q) => q.n > 1)).toBe(true);
    expect(seen.reduce((s, q) => s + q.n, 0)).toBe(n);
    expect(a0 - a.hp + (b0 - b.hp)).toBe(n * one);
    expect(W.nums.some((x) => x.ref === a && Number(x.v) > one)).toBe(true); // a bundle's one number is the sum
  });
  it('光剑 in hand: every sword of 万剑齐发 on a boss takes the 0.35 hit and a capped 百分比掉血 (bundles too)', () => {
    for (const n of [6, 3000]) {
      fresh(); const b = mon('boss', 60); b.hp = b.maxHp = 1e12; open(); setWeapon('light'); awakeNow()!.store = n;
      const one = want(b, F.swords.light.mult), cap = pctDmg(1e12, 0.01, heroPctCap('swordField'));
      expect(cap).toBeLessThan(1e12 * 0.01);
      const b0 = b.hp; start('swordField'); watch(V.time + 0.4);
      expect(awakeStats().volley).toBe(n); expect(b0 - b.hp).toBe(n * (one + cap));
    }
  });
  it('no enemy on screen: its swords go nowhere (nothing strikes)', () => {
    mon('skeleton', 900); open(); awakeNow()!.store = 5; start('swordField'); steps(2); expect(awakeStats().volley).toBe(0);
  });
});

describe('剑域: info and bots (SPEC M4 13.)', () => {
  it('its own lines (docs/STORY.md 觉醒技) and parts: 飞剑 and 万剑 from the lightest weapon\'s to the heaviest\'s', () => {
    const t = skillInfo('swordField')!.lines.map((l) => l.text), T = TXT.tip;
    for (const l of [T.fieldEach, T.fieldWeapon, fill(T.fieldSwap, { 个数: 4 }), T.fieldVolley, fill(T.awakeUnleash, { 解放名: '万剑齐发' })]) expect(t).toContain(l);
    expect(skillInfo('swordField')!.parts.map((p) => [p.part, p.mult])).toEqual([[T.parts.sword, 0.5], [T.parts.sword, 1], [T.parts.volley, 0.5], [T.parts.volley, 1]]); // BACKLOG 117 (draft 0.3 to 0.6)
  });
  it('open with a boss on screen, or 3 within 200 px (2 is not enough)', () => {
    const h = hero(); for (const k of Object.keys(h.cds)) if (k !== 'swordField') h.cds[k] = 99;
    mon('skeleton', 100); mon('skeleton', -100); expect(branchPick(h)).toBeNull();
    const third = mon('skeleton', 150); expect(branchPick(h)).toBe('swordField');
    W.ents.splice(W.ents.indexOf(third), 1); mon('boss', 160); expect(branchPick(h)).toBe('swordField');
  });
  it('release at 30 swords, or under 3 s left; not twice', () => {
    const h = hero(); open(); for (const k of Object.keys(h.cds)) h.cds[k] = 99;
    awakeNow()!.store = 29; expect(branchPick(h)).toBeNull();
    awakeNow()!.store = 30; expect(branchPick(h)).toBe('swordField');
    awakeNow()!.store = 0; awakeNow()!.left = 3.1; expect(branchPick(h)).toBeNull();
    awakeNow()!.left = 2.9; expect(branchPick(h)).toBe('swordField');
    awakeNow()!.released = true; expect(branchPick(h)).toBeNull();
  });
  it('in the state 换剑 comes every 1 s (BACKLOG 117; 4 s outside)', () => {
    const h = hero(); mon('skeleton', 300); open();
    h.state = 'idle'; press('swap'); tick(STEP); pickWeapon('tachi'); // a swap just now
    for (const k of Object.keys(h.cds)) h.cds[k] = k === 'swap' ? 0 : 99;
    steps(0.8); h.cds.swap = 0; h.state = 'idle'; expect(branchPick(h)).toBeNull();
    steps(0.3); h.cds.swap = 0; h.state = 'idle'; expect(branchPick(h)).toBe('swap');
    endAwake(); expect(branchPick(h)).toBeNull();
  });
  it('in the state the weapon that fits already in hand: 换剑 to the next one anyway (it sends swords; outside: no swap)', () => {
    const h = hero(), m = mon('skeleton', 300);
    const far = (): void => { m.x = h.x + 300; m.y = h.y; h.face = 1; h.cds.swap = 0; h.state = 'idle'; }; // the nearest is far: 光剑 fits
    h.state = 'idle'; press('swap'); tick(STEP); pickWeapon('light'); expect(heroWeapon()).toBe('light');
    for (const k of Object.keys(h.cds)) h.cds[k] = k === 'swap' ? 0 : 99;
    steps(4.1); far(); expect(branchPick(h)).toBeNull(); // outside: the weapon that fits is in hand
    open(); steps(1.1); for (const k of Object.keys(h.cds)) h.cds[k] = k === 'swap' ? 0 : 99;
    far(); expect(branchPick(h)).toBe('swap');
  });
});
