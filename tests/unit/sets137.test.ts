// BACKLOG 137 (SPEC M5 10., 套装总表, 史诗总表): 剑圣's own gear. 剑术院 (拔刀术 fills sooner → a press of 剑气斩 puts two
// slashes in the sheath → pressed again after the cut, it cuts back along the way), 白冠 (换剑 has no cooldown and the
// next move is quick → the weapon put away keeps its mark 5 s), 千刃 (every 剑光 goes out as three) and 剑匣 (the first
// hit of the next move after 换剑 brings a flying sword; three in 剑域, counted in its store). Each count works and one
// piece fewer does not; the two "who wins" rules (千刃 does not split 黄铜 5 件's fan; with 白冠 2 件 剑域's 换剑 swords at
// most once every `swapGap` s); only 剑圣 can wear them; the bots' new rules.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Back, type BranchId, type SkillKey, type SwordCase, type Thousand } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setAttrs, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { epicNow, setCounts, skillCd } from '../../src/logic/sets';
import { chargeNow, fullTime, backNow, backPick, isBack } from '../../src/logic/draw';
import { chargeOf, slashWaves, weaponPct } from '../../src/logic/blade';
import { heroWeapon } from '../../src/logic/saint';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { statusOf } from '../../src/logic/status';
import { has } from '../../src/logic/afflict';
import { fieldLook } from '../../src/logic/swordField';
import { awakeInfo, awakeNow, awakeStats } from '../../src/logic/awake';
import { keptHit, keptWeapon, saintGearNow } from '../../src/logic/saintGear';
import { heroSpeeds } from '../../src/logic/pace';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { branchPick } from '../../src/logic/branchBot';
import { TXT, fill } from '../../src/logic/text';
import type { WaveProj, Mon } from '../../src/logic/types';
import type { MonKind } from '../../src/logic/consts';

const ACADEMY = ['剑术院的练剑服', '剑术院的长裤', '剑术院的护额', '剑术院的软底靴', '剑术院的握剑手套'];
const CROWN = ['白冠的剑穗手镯', '白冠的院徽', '白冠的剑戒'];
const BACK = DEFAULT_DATA.sets.academy.bonus['5']!.back as Back;
const TH = DEFAULT_DATA.epics.thousand as Thousand, CASE = DEFAULT_DATA.epics.swordCase as SwordCase;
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
  fixSeed(137); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; inp.held.draw = false; });

const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { still(); tick(STEP); } };
/** A still monster `dx` px in front of the hero with plenty of HP and no defense. */
function mon(kind: MonKind, dx: number, dy = 0): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const homes = new Map<Mon, { x: number; y: number }>();
function still(): void { for (const m of W.ents) { const o = homes.get(m) ?? { x: m.x, y: m.y }; homes.set(m, o); m.x = o.x; m.y = o.y; m.z = 0; m.vx = 0; m.vy = 0; m.vz = 0; m.cd = 99; if (m.state !== 'idle') { m.state = 'idle'; m.stun = 0; } } }
const idle = (): void => { const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; };
/** Presses skill `k` standing (facing right at x 300 unless `keep`) and steps until its move has started. */
function start(k: SkillKey | 'atk', keep = false): void {
  const h = hero(); idle(); if (!keep) { h.face = 1; h.x = 300; h.y = 222; } if (k !== 'atk') h.cds[k] = 0;
  press(k); const want = k === 'atk' ? 'atk1' : k; for (let i = 0; i < 30 && h.mkey !== want; i++) tick(STEP);
  expect(h.mkey, k).toBe(want);
}
/** Steps until the hero's move is over. */
function finish(): void { for (let i = 0; i < 300 && hero().state === 'move'; i++) { still(); tick(STEP); } }
/** 换剑 to weapon `w` (the panel opens, the pick is made). */
function swap(w: 'great' | 'tachi' | 'dual' | 'light'): void {
  idle(); hero().cds.swap = 0; press('swap'); for (let i = 0; i < 30 && !swapOpen(); i++) tick(STEP); // (a hit just before holds the game in its hit-stop: the press waits)
  expect(pickWeapon(w)).toBe(true); expect(heroWeapon()).toBe(w);
}
/** Holds 拔刀术 to a full charge (pressing 剑气斩 `stores` times on the way) and lets go; returns once the release has started. */
function draw(stores = 0): void {
  const h = hero(); idle(); h.cds.draw = 0;
  inp.held.draw = true; press('draw'); for (let i = 0; i < 30 && h.state !== 'charge'; i++) tick(STEP);
  expect(h.state).toBe('charge');
  for (let i = 0; i < stores; i++) { h.cds.slash = 0; press('slash'); tick(STEP); }
  for (let i = 0; i < 200 && !chargeNow()?.full; i++) { still(); tick(STEP); }
  inp.held.draw = false; for (let i = 0; i < 10 && h.mkey !== 'draw'; i++) tick(STEP);
  expect(h.mkey).toBe('draw');
}
const waves = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave');
const gearN = (name: string): number => runStats().gear[name]?.n ?? 0;

describe('剑术院', () => {
  it('data: back has its windows and bot presses; swapGap in 剑域; 千刃 and 剑匣 are checked', () => {
    expect(BACK.within).toBe(0.6); expect(BACK.dur).toBe(0.5); expect(BACK.armor).toBeNull(); expect(BACK.inv).toEqual([0.02, 0.16]);
    expect(DEFAULT_DATA.skills.swordField!.awaken!.field!.swapGap).toBe(1);
    expect(TH.split).toBe(3); expect(TH.mult).toBe(0.34); expect(CASE.n).toBe(1); expect(CASE.awake).toBe(3); // 千刃 0.6 → 0.3 in BACKLOG 138 (修炼场 equipment table), → 0.34 in BACKLOG 145 (three together ≥ one on a boss)
  });

  it('2 件: the charge fills in × 0.6 (太刀 × 0.5 on top); 1 件 not', () => {
    const base = fullTime(chargeOf('draw')!);
    put(ACADEMY[0]); expect(fullTime(chargeOf('draw')!)).toBeCloseTo(base, 9); hero().cds.swap = 0;
    put(ACADEMY[1]); expect(fullTime(chargeOf('draw')!)).toBeCloseTo(base * 0.6, 9);
    swap('tachi'); expect(fullTime(chargeOf('draw')!)).toBeCloseTo(base * 0.6 * 0.5, 9);
    // the skill info's hold time reads the same
    expect(skillInfo('draw')!.lines.some((l) => l.text === fill(TXT.tip.charge, { 秒: String(Number((fullTime(chargeOf('draw')!) + chargeOf('draw')!.over).toFixed(2))) }))).toBe(true);
  });

  it('3 件: a press of 剑气斩 while charging puts two in the sheath (paid once); 2 件 one', () => {
    put(...ACADEMY.slice(0, 2)); draw(0); finish();
    const h = hero(); idle(); h.cds.draw = 0; inp.held.draw = true; press('draw'); tick(STEP); h.cds.slash = 0; press('slash'); tick(STEP);
    expect(chargeNow()!.stored).toBe(1); inp.held.draw = false; finish();
    put(ACADEMY[2]); idle(); h.cds.draw = 0; inp.held.draw = true; press('draw'); tick(STEP);
    const mp = h.mp; h.cds.slash = 0; press('slash'); tick(STEP);
    expect(chargeNow()!.stored).toBe(2); expect(Math.abs(mp - h.mp - W.D.skills.slash!.mp)).toBeLessThan(1); // (a frame of mana regen)
    inp.held.draw = false;
  });

  it('5 件: pressed again after the cut it cuts back the same way, as far and as hard, no mana; 4 件 not', () => {
    put(...ACADEMY.slice(0, 4)); mon('skeleton', 120);
    draw(); finish(); expect(backNow()).toBeNull();
    fresh(); put(...ACADEMY); const m = mon('skeleton', 120);
    const h = hero(); draw(); const x0 = 300; finish();
    const dist = h.x - x0, d1 = runStats().moves.draw!.dmg; expect(dist).toBeGreaterThan(100);
    expect(backNow()!.left).toBeGreaterThan(0);
    const mp = h.mp, cd = h.cds.draw, x1 = h.x;
    press('draw'); tick(STEP); expect(isBack(h.move)).toBe(true); expect(h.face).toBe(-1);
    finish();
    expect(h.mp).toBeGreaterThanOrEqual(mp); expect(h.cds.draw).toBeLessThanOrEqual(cd);
    expect(x1 - h.x).toBeCloseTo(dist, 0); // the same dash length, back
    expect(runStats().moves.draw!.dmg - d1).toBe(d1); // the same cut on the same enemy
    expect(m.hp).toBe(m.maxHp - 2 * d1);
    // once only: another press is no cut back (the cooldown runs)
    expect(backNow()).toBeNull(); press('draw'); tick(STEP); expect(isBack(h.move)).toBe(false);
  });

  it('5 件: the window is 0.6 s from the cut: just inside it cuts back, just past nothing; the bot presses it once, bot.at s after the cut', () => {
    put(...ACADEMY); mon('skeleton', 120); const h = hero(); draw();
    for (let i = 0; i < 100 && !backNow(); i++) tick(STEP);
    expect(backNow()!.left).toBeGreaterThan(BACK.within - 2 * STEP); expect(backNow()!.left).toBeLessThanOrEqual(BACK.within);
    expect(BACK.bot.at).toBe(0.12); expect(BACK.bot.at).toBeLessThan(BACK.within);
    // BACKLOG 144: not at the cut, `bot.at` s after it (still inside the window)
    expect(backPick(h)).toBeNull();
    for (let i = 0; i < 100 && BACK.within - backNow()!.left < BACK.bot.at - 1e-9; i++) { expect(backPick(h)).toBeNull(); tick(STEP); }
    expect(backPick(h)).toBe('draw');
    for (let i = 0; i < 200 && backNow()!.left > 0.05; i++) tick(STEP);
    expect(backNow()).not.toBeNull(); finish(); press('draw'); tick(STEP); expect(isBack(h.move)).toBe(true);
    fresh(); put(...ACADEMY); mon('skeleton', 120); const h2 = hero(); draw();
    for (let i = 0; i < 100 && !backNow(); i++) tick(STEP);
    for (let i = 0; i < 200 && backNow(); i++) tick(STEP);
    expect(backNow()).toBeNull(); expect(backPick(h2)).toBeNull();
    idle(); press('draw'); tick(STEP); expect(isBack(h2.move)).toBe(false);
  });

  for (const aspd of [0, 0.5]) it(`5 件: the cut back is invincible ${BACK.inv![0]}–${BACK.inv![1]} s of its clock as statusOf says (攻速 +${aspd * 100}%)`, () => {
    put(...ACADEMY); if (aspd) setAttrs({ aspd, cspd: aspd }); const h = hero(); draw(); finish();
    press('draw'); tick(STEP); expect(isBack(h.move)).toBe(true);
    let inv = 0, out = 0;
    while (h.state === 'move' && isBack(h.move)) {
      const t = h.mt, s = statusOf(h);
      if (t > BACK.inv![0] + 0.02 && t < BACK.inv![1] - 0.02) { expect(s, `t ${t}`).toBe('inv'); inv++; }
      if (t > BACK.inv![1] + 0.04) { expect(s, `t ${t}`).toBeNull(); out++; }
      tick(STEP);
    }
    expect(inv).toBeGreaterThan(0); expect(out).toBeGreaterThan(0);
    expect(skillInfo('draw')!.parts.some((p) => p.part === TXT.tip.parts.back)).toBe(true);
  });

  it('5 件 with 光剑: the cut back shoots its beam the other way', () => {
    put(...ACADEMY); swap('light'); const h = hero(); draw();
    for (let i = 0; i < 60 && !waves().length; i++) tick(STEP);
    expect(waves().length).toBeGreaterThan(0); expect(waves()[0].vx).toBeGreaterThan(0);
    for (let i = 0; i < 60 && !backNow(); i++) tick(STEP); finish();
    press('draw'); tick(STEP); expect(isBack(h.move)).toBe(true);
    for (let i = 0; i < 30 && waves().every((w) => w.vx > 0); i++) tick(STEP);
    expect(waves().some((w) => w.vx < 0)).toBe(true);
  });
});

describe('白冠', () => {
  it('2 件: 换剑 has no cooldown (swap twice in a row); the next move runs × 1.5; 1 件 neither', () => {
    put(CROWN[0]); swap('tachi'); expect(hero().cds.swap).toBeGreaterThan(0);
    fresh(); put(...CROWN.slice(0, 2));
    expect(skillCd('swap', W.D.skills.swap!.cd)).toBe(0);
    swap('tachi'); expect(hero().cds.swap).toBe(0); swap('great'); expect(hero().cds.swap).toBe(0);
    // the attack chain's first move: speed + 0.5 while it runs, the next not
    const base = heroSpeeds('atk1').aspd;
    const time = (): number => { start('atk'); let n = 1; for (; n < 200 && hero().mkey === 'atk1'; n++) tick(STEP); return n; };
    swap('tachi'); expect(saintGearNow().pending).toBe(true);
    start('atk'); expect(heroSpeeds('atk1').aspd).toBeCloseTo(base + 0.5, 6); finish();
    swap('great'); const a = time(); expect(saintGearNow().pending).toBe(false);
    const b = time();
    expect(a).toBeLessThan(b); expect(Math.abs(a - b * (1 + base) / (1.5 + base))).toBeLessThanOrEqual(2);
    start('atk'); expect(heroSpeeds('atk1').aspd).toBeCloseTo(base, 6);
  });

  it('2 件: 拔刀术 as the next move charges at cast speed + 0.5 too', () => {
    put(...CROWN.slice(0, 2)); const plain = fullTime(chargeOf('draw')!);
    swap('tachi');
    const h = hero(); idle(); h.cds.draw = 0; inp.held.draw = true; press('draw'); for (let i = 0; i < 30 && h.state !== 'charge'; i++) tick(STEP);
    expect(saintGearNow().first).toBe(true);
    const cs = heroSpeeds('draw').cspd; expect(fullTime(chargeOf('draw')!)).toBeCloseTo(chargeOf('draw')!.full / (1 + cs), 9);
    expect(fullTime(chargeOf('draw')!)).toBeLessThan(plain);
    inp.held.draw = false; for (let i = 0; i < 10 && h.mkey !== 'draw'; i++) tick(STEP); expect(saintGearNow().first).toBe(true);
    finish(); start('atk', true); expect(saintGearNow().first).toBe(false);
  });

  it('2 件: a charge broken off, then 前滚翻: the roll is not the next move, the attack after it is', () => {
    put(...CROWN.slice(0, 2)); swap('tachi'); const h = hero();
    idle(); h.cds.draw = 0; inp.held.draw = true; press('draw'); for (let i = 0; i < 30 && h.state !== 'charge'; i++) tick(STEP);
    expect(saintGearNow().first).toBe(true);
    inp.held.draw = false; idle(); tick(STEP); // broken off, no cut
    h.backCd = 0; press('roll'); tick(STEP); expect(h.mkey).toBe('roll'); expect(saintGearNow().first).toBe(false); finish();
    start('atk', true); expect(saintGearNow().first).toBe(true);
  });

  it('2 件: 后跳 and 前滚翻 are not the next move; a skill is (cast speed too)', () => {
    put(...CROWN.slice(0, 2)); swap('tachi');
    idle(); hero().backCd = 0; press('roll'); tick(STEP); expect(hero().mkey).toBe('roll'); expect(saintGearNow().pending).toBe(true); finish();
    const base = heroSpeeds('arc');
    start('arc', true); expect(saintGearNow().first).toBe(true);
    expect(heroSpeeds('arc').cspd - base.cspd).toBeCloseTo(0.5, 6); expect(heroSpeeds('arc').aspd - base.aspd).toBeCloseTo(0.5, 6);
  });

  it('3 件: the weapon put away keeps its mark 5 s (only the last one); 2 件 none', () => {
    put(...CROWN.slice(0, 2)); swap('tachi'); expect(keptWeapon()).toBeNull();
    fresh(); put(...CROWN); expect(heroWeapon()).toBe('great');
    swap('tachi'); expect(keptWeapon()).toBe('great');
    expect(keptHit({ mult: 1 }, 'atk1').heavy).toBe(true);
    steps(2); swap('dual'); expect(keptWeapon()).toBe('tachi'); expect(keptHit({ mult: 1 }, 'atk1').heavy).toBeUndefined();
    steps(4.9); expect(keptWeapon()).toBe('tachi'); steps(0.2); expect(keptWeapon()).toBeNull();
  });

  it('3 件 巨剑 kept: a plain hit interrupts a boss wind-up; without 3 件 it does not', () => {
    const tryIt = (): string => {
      const b = mon('boss', 40), h = hero(); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.st = 0;
      hitTarget(h, b, { mult: 1, knock: 0, stun: 0.1 }, h.x, 'atk1', ++h.cast); return b.state;
    };
    put(...CROWN); swap('dual'); expect(keptWeapon()).toBe('great');
    expect(tryIt()).toBe('interrupted');
    fresh(); put(...CROWN.slice(0, 2)); swap('dual'); expect(tryIt()).toBe('wind');
    // 剑域's swords keep their own mark
    fresh(); put(...CROWN); swap('dual'); expect(keptHit({ mult: 1 }, 'swordField').heavy).toBeUndefined();
  });

  it('3 件 太刀 kept: a crit bleeds with 双刀 in hand', () => {
    put(...CROWN); swap('tachi'); swap('dual'); expect(keptWeapon()).toBe('tachi');
    overrideRandom(() => 0); const m = mon('skeleton', 30), h = hero();
    hitTarget(h, m, { mult: 1, knock: 0, stun: 0.1 }, h.x, 'atk1', ++h.cast); expect(has(m, 'bleed')).toBe(true);
    fresh(); swap('tachi'); swap('dual'); overrideRandom(() => 0); const m2 = mon('skeleton', 30), h2 = hero();
    hitTarget(h2, m2, { mult: 1, knock: 0, stun: 0.1 }, h2.x, 'atk1', ++h2.cast); expect(has(m2, 'bleed')).toBe(false);
  });

  it('3 件 双刀 kept: each hit brings a second cut 0.06 s later, × 0.4, as the move itself (not twice)', () => {
    put(...CROWN); swap('dual'); swap('great'); expect(keptWeapon()).toBe('dual');
    const m = mon('skeleton', 30), h = hero();
    hitTarget(h, m, { mult: 1, knock: 0, stun: 0.1 }, h.x, 'atk1', ++h.cast);
    const one = m.maxHp - m.hp; expect(one).toBeGreaterThan(0);
    tick(STEP); tick(STEP); expect(m.maxHp - m.hp).toBe(one);
    steps(0.1);
    expect(m.maxHp - m.hp - one).toBeGreaterThan(one * 0.35); expect(m.maxHp - m.hp - one).toBeLessThan(one * 0.45);
    const n = m.maxHp - m.hp; steps(0.3); expect(m.maxHp - m.hp).toBe(n); // no third
    expect(runStats().moves.atk1!.dmg).toBe(n); // all under the move
  });

  it('3 件 光剑 kept: the 剑光 carry its 百分比掉血 with 巨剑 in hand', () => {
    put(...CROWN); expect(weaponPct('arc')).toBe(0);
    swap('light'); swap('great'); expect(weaponPct('arc')).toBe(W.D.branches.saint.core!.weapons!.light.pct);
    steps(5.1); expect(weaponPct('arc')).toBe(0);
  });

  it('2 件 in 剑域: 换剑\'s swords at most once every swapGap s', () => {
    put(...CROWN.slice(0, 2)); mon('skeleton', 40);
    start('swordField'); finish(); expect(awakeInfo()?.id).toBe('swordField');
    const s0 = awakeNow()!.store;
    swap('tachi'); const s1 = awakeNow()!.store; expect(s1 - s0).toBe(W.D.skills.swordField!.awaken!.field!.swapVolley);
    swap('dual'); expect(awakeNow()!.store).toBe(s1);
    steps(1.0); swap('light'); expect(awakeNow()!.store - s1).toBe(W.D.skills.swordField!.awaken!.field!.swapVolley);
    expect(skillInfo('swordField')!.lines.some((l) => l.text === fill(TXT.tip.fieldSwapGap, { 秒: 1 }))).toBe(true);
  });
});

describe('bots', () => {
  it('白冠 2 件: outside 剑域 the bot swaps every swapEvery s, to the next weapon even when the one in hand fits', () => {
    mon('skeleton', 60); swap('tachi'); const h = hero();
    const busy = (): void => { for (const k in h.cds) h.cds[k] = k === 'swap' ? 0 : 99; };
    steps(3); busy(); expect(branchPick(h)).not.toBe('swap'); // 太刀 fits: no swap
    put(...CROWN.slice(0, 2)); steps(1.1); busy(); expect(branchPick(h)).toBe('swap');
  });
});

describe('千刃', () => {
  const wear = (): void => { save.bag.push({ id: id('千刃'), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; };
  for (const k of ['arc', 'slash', 'rift'] as const) it(`${k}: three waves, × 0.6 each, the outer two drifting off the row`, () => {
    const w0 = W.D.skills[k]!.wave!;
    expect(slashWaves(k, w0).length).toBe(1);
    wear(); expect(epicNow()).toBe('thousand');
    const out = slashWaves(k, w0); expect(out.length).toBe(3);
    start(k); finish();
    const ws = waves(); expect(ws.length).toBe(3);
    const vys = ws.map((w) => w.vy ?? 0).sort((a, b) => a - b);
    expect(vys[1]).toBe(0); expect(vys[0]).toBeCloseTo(-vys[2], 6); expect(vys[2] / Math.abs(ws[0].vx)).toBeCloseTo(TH.drift, 6);
    for (const w of ws) expect(w.h.mult).toBeCloseTo(out[1].w.mult!, 9);
    fresh(); expect(slashWaves(k, w0)[0].w.mult! * TH.mult).toBeCloseTo(out[1].w.mult!, 9);
  });

  it('光剑\'s 拔刀术 info: the beam in three, × 0.6 each', () => {
    swap('light'); const p0 = skillInfo('draw')!.parts.find((p) => p.part === TXT.tip.parts.hit)!;
    wear(); const p1 = skillInfo('draw')!.parts.find((p) => p.part === TXT.tip.parts.hit)!;
    expect(p1.n).toBe(TH.split); expect(p1.mult).toBeCloseTo(p0.mult * TH.mult, 9);
  });

  it('光剑\'s 拔刀术 beam and the sheath\'s slashes go out as three; 光剑\'s 百分比掉血 on each', () => {
    wear(); swap('light'); draw(1); for (let i = 0; i < 60 && waves().length < 6; i++) tick(STEP);
    const ws = waves(); expect(ws.length).toBe(6); // the beam's three and the stored slash's three
    for (const w of ws) expect(w.h.pct).toBe(W.D.branches.saint.core!.weapons!.light.pct);
  });

  it('黄铜 5 件\'s fan is not split again (one move splits once)', () => {
    wear(); put('黄铜铆钉甲', '黄铜齿轮护腿', '黄铜护目盔', '黄铜弹簧靴', '黄铜发条手甲');
    start('arc'); finish(); expect(waves().length).toBe(3);
  });
});

describe('剑匣', () => {
  const wear = (): void => { save.bag.push({ id: id('剑匣'), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; };
  it('the next move after 换剑: its first hit brings one sword (under 剑匣); its second hit and the move after none', () => {
    wear(); const m = mon('skeleton', 30), h = hero();
    hitTarget(h, m, { mult: 1, knock: 0, stun: 0.1 }, h.x, 'atk1', ++h.cast); expect(fieldLook().flying.length).toBe(0); // no swap yet
    steps(0.2); swap('tachi'); start('atk', true);
    for (let i = 0; i < 60 && !fieldLook().flying.length; i++) tick(STEP);
    expect(fieldLook().flying.length).toBe(CASE.n); expect(fieldLook().flying[0].w).toBe('tachi');
    steps(0.4); expect(gearN('剑匣')).toBe(1);
    finish(); start('atk', true); finish(); steps(0.3); expect(gearN('剑匣')).toBe(1);
  });

  it('in 剑域: three swords, counted in the store', () => {
    wear(); mon('skeleton', 30); start('swordField'); finish(); expect(awakeInfo()?.id).toBe('swordField');
    swap('dual'); const s0 = awakeNow()!.store;
    start('atk', true); for (let i = 0; i < 60 && hero().state === 'move'; i++) tick(STEP);
    // the hit's own 剑域 sword, and 剑匣's three
    const fromCase = fieldLook().flying.filter((q) => q.k === '剑匣').length + gearN('剑匣');
    expect(fromCase).toBe(CASE.awake);
    // the store: 剑匣's three and one 剑域 sword per hit of the move
    expect(awakeNow()!.store - s0).toBe(CASE.awake + (awakeStats().reacts.atk1 ?? 0));
  });
});

describe('only 剑圣', () => {
  it('another branch: no set count, no 史诗 effect', () => {
    fresh('blood'); put(...ACADEMY, ...CROWN);
    expect(setCounts().academy ?? 0).toBe(0); expect(setCounts().whiteCrown ?? 0).toBe(0);
    expect(fullTime(chargeOf('draw')!)).toBeCloseTo(fullTime(DEFAULT_DATA.skills.draw!.charge!), 9);
    save.bag.push({ id: id('千刃'), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1;
    expect(epicNow()).toBeNull();
  });
});
