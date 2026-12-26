// BACKLOG 114 (SPEC M4 11., docs/CLASS.md 血刃的觉醒技, 验收): 血星. Opening pays 10 % of max HP into the star; in the state
// every HP paid or lost, what 鲜血链接 moves and what the hero's bleeds take go into `store`; a mana cost is paid in HP (1 %
// per 10); each skill paid in HP drops a 血光 0.25 s later on the enemy being fought (× 3 + 60 × the share paid after BACKLOG 117; 断头台's
// on a target under half its HP × 2; nobody to hit: none). One test per row of the reaction table. 血星坠: the drag (a boss
// stays, an elite half way), the rings by the store (1 + ⌊store ÷ half the max HP⌋), the store back to 0, the state goes on.
// The bots: open over 40 % HP with a boss on screen or an enemy near, release at half a share or under 3 s left (BACKLOG 117).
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
import { awakeInfo, awakeNow, awakeStats } from '../../src/logic/awake';
import { lightMult, sipCount, starLight, starNow, starShares } from '../../src/logic/bloodStar';
import { hpCost, leechHit, mpCost } from '../../src/logic/blood';
import { directDmg, heroTerms, monTerms } from '../../src/logic/damage';
import { runStats } from '../../src/logic/stats';
import { linked } from '../../src/logic/bloodLink';
import { has } from '../../src/logic/afflict';
import { skillInfo } from '../../src/logic/skillInfo';
import { branchPick } from '../../src/logic/branchBot';
import { fill, TXT } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { SkillKey } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills.bloodStar!, ST = S.awaken!.star!, F = S.unleash!.fall!;
const MAX = 1e6;
const hero = () => W.hero!;

function fresh(): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(114); startDojo('town', true); setBranch('blood');
  W.ents = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = MAX; h.mp = h.maxMp;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
/** A still monster `dx` px in front of the hero with 1e7 HP and no defense. */
function mon(kind: MonKind, dx: number, dy = 0): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
/** Presses skill `k` from standing, facing right, and steps until its move is over. */
function cast(k: SkillKey): void {
  start(k);
  for (let i = 0; i < 300 && hero().mkey === k; i++) tick(STEP);
}
/** Presses skill `k` from standing, facing right, and steps until its move has started (past any hit-stop). */
function start(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.cds[k] = 0;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP);
  expect(h.mkey, k).toBe(k);
}
/** Opens 血星 (pays 10 %) and steps past the open. */
function open(): void { cast('bloodStar'); expect(awakeInfo()?.id).toBe('bloodStar'); }
const store = (): number => awakeNow()!.store;
/** The hits 血光 took so far (counted under the 觉醒技). */
/** The state's and the 解放's together (two rows since BACKLOG 244). */
const lightDmg = (): number => { const M = runStats().moves; return (M.bloodStar?.dmg ?? 0) + (M['bloodStar.unleash']?.dmg ?? 0); };
/** What one hit of `mult` from 血星 on `m` comes to (no crit), the one damage formula. */
const want = (m: Mon, mult: number): number => directDmg({ ...heroTerms(m, mult, 'bloodStar'), crit: 1 });

describe('血星: data (SPEC M4 11.)', () => {
  it('the numbers', () => {
    expect([S.hp, S.cd, S.awaken!.time]).toEqual([0.1, 45, 30]); // BACKLOG 117 balance (SPEC draft 60, 20)
    expect(ST).toMatchObject({ mpToHp: 0.001, drainHeal: 2, linkShare: 0.6, leechMul: 1.5, noLeech: ['light', 'fall'], guardShare: 0.5, rushBleed: true }); // SPEC M5 1b: leechMul 2 → 1.5
    expect(ST.light).toMatchObject({ delay: 0.25, base: 3, perSpent: 60, range: 300 }); // BACKLOG 117 (draft 1, 20)
    expect(F).toMatchObject({ ahead: 120, healPer: 0.04 });
    expect(F.pull).toMatchObject({ range: 220, time: 0.6, every: 0.2, mult: 0.6, heal: 0.01, elite: 0.5, boss: 0 });
    expect(F.blast).toMatchObject({ t: 0.8, r: 90, mult: 6 });
    expect(F.rings).toMatchObject({ share: 0.5, every: 0.25, grow: 60, mult: 1.5 });
    expect(S.unleash!.armor).toEqual([0, 1.4]); expect(S.ways).toEqual(['direct', 'cost']);
    expect(S.bot).toMatchObject({ above: 0.4, near: 200, crowd: 1, share: 0.5, left: 3, frenzyCrowd: 1 }); // BACKLOG 117 (draft crowd 4, share 1)
  });
  it('血光 × 3 + 60 × the share paid: 2 % is 4.2, 5 % is 6, 10 % is 9', () => {
    expect(lightMult(ST, 0.02)).toBeCloseTo(4.2, 9); expect(lightMult(ST, 0.05)).toBeCloseTo(6, 9); expect(lightMult(ST, 0.1)).toBeCloseTo(9, 9);
  });
});

describe('血星: the open and the store', () => {
  it('opening pays 10 % of max HP, all into the star; outside the state nothing is stored', () => {
    const h = hero(); mon('skeleton', 300);
    hitTarget({ team: 1, atk: 100, lv: 1 }, h, { mult: 1, knock: 10, stun: 0.1 }, h.x - 10); // before: no star to fill
    const hp0 = h.hp; open();
    expect(hp0 - h.hp).toBe(MAX * 0.1); expect(store()).toBe(MAX * 0.1);
    expect(awakeStats().starMax).toBeCloseTo(0.1, 9);
  });
  it('a monster hit: the HP lost goes into the star', () => {
    const h = hero(), m = mon('skeleton', 300); open();
    const s0 = store(), hp0 = h.hp; hitTarget(m, h, { mult: 1, knock: 10, stun: 0.1 }, m.x);
    expect(hp0 - h.hp).toBeGreaterThan(0); expect(store() - s0).toBe(hp0 - h.hp);
  });
});

describe('血星: the reaction table (docs/CLASS.md), one row each', () => {
  it('挑天斩: paid in HP (2 %), no mana; a 血光 of × 4.2 falls 0.25 s later on the enemy being fought', () => {
    const h = hero(), m = mon('skeleton', 30); open(); game.focus = m;
    expect(mpCost('rise')).toBe(0); expect(hpCost(h, 'rise')).toBe(MAX * 0.02);
    const mp0 = h.mp, hp0 = h.hp, s0 = store(), l0 = awakeStats().lights;
    h.state = 'idle'; press('rise'); tick(STEP);
    expect(h.mkey).toBe('rise'); expect(h.mp).toBeGreaterThanOrEqual(mp0); expect(hp0 - h.hp).toBe(MAX * 0.02); expect(store() - s0).toBe(MAX * 0.02);
    const d0 = lightDmg(); steps(0.15); expect(awakeStats().lights).toBe(l0); // not yet
    steps(0.3); expect(awakeStats().lights).toBe(l0 + 1);
    expect(lightDmg() - d0).toBe(want(m, lightMult(ST, 0.02)));
    expect(awakeStats().reacts.rise).toBe(1);
  });
  it('another branch\'s 冰魂阵 too: paid in HP (3.5 %), and its 血光 falls', () => {
    const h = hero(), m = mon('skeleton', 60); open(); game.focus = m;
    const i = save.bar.findIndex((k) => !k); save.bar[i] = 'iceCircle';
    const mp0 = h.mp, hp0 = h.hp, l0 = awakeStats().lights;
    start('iceCircle'); expect(h.mp).toBeGreaterThanOrEqual(mp0); expect(hp0 - h.hp).toBe(MAX * 0.035);
    steps(0.5);
    expect(awakeStats().lights).toBe(l0 + 1); expect(awakeStats().reacts.iceCircle).toBe(1);
  });
  it('裂骨斩: its 血光 falls, and what its bleed takes goes into the star', () => {
    const m = mon('skeleton', 30); open(); game.focus = m;
    cast('cleave'); steps(0.3);
    expect(has(m, 'bleed')).toBe(true); expect(awakeStats().reacts.cleave).toBe(1);
    const s0 = store(), dot0 = runStats().ways.dot;
    steps(3);
    expect(runStats().ways.dot - dot0).toBeGreaterThan(0); expect(store() - s0).toBe(runStats().ways.dot - dot0);
  });
  it('夺血: paid in HP (2.5 %); the three mouthfuls go into the star and each heals × 2', () => {
    W.D.branches.blood.core!.leech = 0; // 饮血 aside, to count only the mouthfuls
    const h = hero(), m = mon('skeleton', 20); open(); game.focus = m;
    h.hp = MAX * 0.5; const hp0 = h.hp, s0 = store(), d0 = runStats().moves.drain?.dmg ?? 0;
    cast('drain');
    const sips = (runStats().moves.drain?.dmg ?? 0) - d0, g = W.D.skills.drain!.grab!;
    expect(sips).toBeGreaterThan(0);
    expect(store() - s0).toBe(MAX * 0.025 + sips);
    expect(h.hp - hp0).toBeCloseTo(-MAX * 0.025 + g.ticks.length * MAX * g.heal * 2, 6);
    expect(awakeStats().reacts.drain).toBe(g.ticks.length + 1); // three mouthfuls and its 血光
  });
  it('暴走: its 血光 falls, and every HP its drain takes goes into the star', () => {
    W.D.branches.blood.core!.leech = 0;
    const h = hero(), m = mon('skeleton', 40); open(); game.focus = m;
    const hp0 = h.hp, s0 = store(), l0 = awakeStats().lights;
    cast('frenzy'); steps(2);
    expect(awakeStats().lights).toBe(l0 + 1);
    expect(hp0 - h.hp).toBeGreaterThan(MAX * 0.05); // the price and the drain
    expect(store() - s0).toBeCloseTo(hp0 - h.hp, 6);
  });
  it('饮血突进: paid in HP; every enemy it passes bleeds (outside the state: none)', () => {
    const ms = [40, 70, 100].map((dx) => mon('skeleton', dx));
    cast('bloodRush'); expect(ms.some((m) => has(m, 'bleed'))).toBe(false);
    fresh(); const ns = [40, 70, 100].map((dx) => mon('skeleton', dx)); open(); game.focus = ns[0];
    const hp0 = hero().hp; start('bloodRush');
    expect(hp0 - hero().hp).toBe(MAX * 0.03);
    for (let i = 0; i < 60 && hero().mkey === 'bloodRush'; i++) tick(STEP);
    for (const m of ns) expect(has(m, 'bleed'), `${m.x}`).toBe(true);
  });
  it('鲜血链接: paid in HP; it moves 60 % instead of 40 %, and what it moves goes into the star', () => {
    const h = hero(), m = mon('skeleton', 60); open(); game.focus = m;
    cast('bloodLink'); expect(linked()).toBe(m);
    const hp0 = h.hp, s0 = store(), t0 = runStats().ways.transfer;
    const a = mon('skeleton', -30); hitTarget(a, h, { mult: 1, knock: 10, stun: 0.1 }, a.x);
    const lost = hp0 - h.hp, moved = runStats().ways.transfer - t0;
    expect(moved).toBe(Math.round((lost + moved) * 0.6)); expect(store() - s0).toBe(lost + moved);
    expect(skillInfo('bloodLink')!.lines.map((l) => l.text)).toContain(fill(TXT.tip.linkShare, { 百分比: '60' }));
  });
  it('断头台: its 血光 is × 2 on a target under half its HP (49 %), not on one over (51 %)', () => {
    const h = hero(), m = mon('skeleton', 200); open(); game.focus = m;
    const share = W.D.skills.guillotine!.hp!, mult = lightMult(ST, share);
    m.hp = m.maxHp * 0.49; let d0 = lightDmg();
    starLight(h, 'guillotine', MAX * share); steps(0.3);
    expect(lightDmg() - d0).toBe(want(m, mult * 2));
    m.hp = m.maxHp * 0.51; d0 = lightDmg();
    starLight(h, 'guillotine', MAX * share); steps(0.3);
    expect(lightDmg() - d0).toBe(want(m, mult));
  });
  it('格挡: half the hit a 完美格挡 stops (the formula\'s number) goes into the star', () => {
    const h = hero(), m = mon('slime', 30); open();
    inp.held.guard = true; h.state = 'idle'; h.move = null; h.mkey = null; press('guard'); tick(STEP);
    while (h.st < 0.1) tick(STEP);
    const s0 = store(), hit = { mult: 1, knock: 60, stun: 0.3 }, full = directDmg(monTerms(m, 1, h));
    expect(hitTarget(m, h, hit, m.x)).toBe(false); // the 完美格挡
    expect(store() - s0).toBe(full * 0.5); expect(awakeStats().reacts.guard).toBe(1);
    inp.held.guard = false;
  });
  it('饮血: the share and the cap per cast are both × leechMul (1.5 since SPEC M5 1b)', () => {
    const h = hero(), m = mon('skeleton', 300), C = W.D.branches.blood.core!;
    h.hp = MAX * 0.2; let hp0 = h.hp;
    leechHit(m, 'rise', 1000, 901); expect(h.hp - hp0).toBeCloseTo(1000 * C.leech!, 6);
    open(); h.hp = MAX * 0.2; hp0 = h.hp;
    leechHit(m, 'rise', 1000, 902); expect(h.hp - hp0).toBeCloseTo(1000 * C.leech! * ST.leechMul, 6);
    hp0 = h.hp; leechHit(m, 'rise', 1e9, 903); expect(h.hp - hp0).toBeCloseTo(MAX * C.leechCap! * ST.leechMul, 6);
  });
  it('普攻: as before: no cost, no 血光, nothing stored', () => {
    const h = hero(), m = mon('skeleton', 30); open(); game.focus = m;
    const hp0 = h.hp, mp0 = h.mp, s0 = store(), l0 = awakeStats().lights, d0 = runStats().moves.atk1?.dmg ?? 0;
    h.state = 'idle'; press('atk'); tick(STEP); expect(h.mkey).toBe('atk1');
    steps(0.6);
    expect(h.hp).toBe(hp0); expect(h.mp).toBeGreaterThanOrEqual(mp0); expect(store()).toBe(s0); expect(awakeStats().lights).toBe(l0);
    expect((runStats().moves.atk1?.dmg ?? 0) - d0).toBeGreaterThan(0);
  });
});

describe('血光: where it falls', () => {
  it('nobody being fought and nobody within 300 px in front: no 血光', () => {
    const h = hero(); mon('skeleton', -60); mon('skeleton', 340); open(); game.focus = null;
    const l0 = awakeStats().lights, d0 = lightDmg();
    starLight(h, 'rise', MAX * 0.02); steps(0.4);
    expect(awakeStats().lights).toBe(l0); expect(lightDmg()).toBe(d0);
  });
  it('nobody being fought: the nearest in front within 300 px takes it', () => {
    const h = hero(), far = mon('skeleton', 250), near = mon('skeleton', 120); mon('skeleton', -40); open(); game.focus = null;
    const a = near.hp, b = far.hp; starLight(h, 'rise', MAX * 0.02); steps(0.4);
    expect(near.hp).toBeLessThan(a); expect(far.hp).toBe(b);
  });
});

describe('血星坠 (the 解放)', () => {
  /** Opens, sets the store to `share` × max HP, releases, and steps until the last ring has gone out. */
  function release(share: number): number {
    fresh(); mon('skeleton', F.ahead + 20); open();
    awakeNow()!.store = MAX * share;
    const r0 = awakeStats().rings;
    cast('bloodStar'); steps(2);
    return awakeStats().rings - r0;
  }
  it('rings: 1 + ⌊store ÷ (max HP × 0.5)⌋ (store 0, 0.49, 0.5, 1.6 of max HP)', () => {
    expect([0, 0.49, 0.5, 1.6].map(release)).toEqual([1, 1, 2, 4]);
  });
  it('drags a mob all the way, an elite half way, a boss not at all; sips three times; bursts; the state goes on with the store at 0', () => {
    W.D.branches.blood.core!.leech = 0;
    const h = hero(), P = h.x + F.ahead;
    const mob = mon('skeleton', F.ahead + 100), elite = mon('golem', F.ahead - 100), boss = mon('boss', F.ahead + 150);
    open(); awakeNow()!.store = MAX * 0.6;
    const left0 = awakeNow()!.left, x0 = { elite: elite.x, boss: boss.x };
    h.hp = MAX * 0.5; const hp0 = h.hp;
    start('bloodStar');
    expect(h.move!.dur).toBe(S.unleash!.dur); expect(awakeInfo()!.released).toBe(true);
    while (h.mt < F.pull.time + 0.05) tick(STEP);
    expect(Math.abs(mob.x - P)).toBeLessThan(3);
    expect(Math.abs(elite.x - (x0.elite + (P - x0.elite) * F.pull.elite))).toBeLessThan(3);
    expect(Math.abs(boss.x - x0.boss)).toBeLessThan(3);
    for (const m of [mob, elite, boss]) expect(m.hp, m.kind).toBeLessThan(m.maxHp); // the mouthfuls struck all three (the boss too: only not moved)
    while (h.mkey === 'bloodStar') tick(STEP);
    expect(awakeInfo()!.store).toBe(0);
    expect(awakeInfo()!.left).toBeGreaterThan(0); expect(awakeInfo()!.left).toBeLessThan(left0);
    // healed: 1 % a mouthful and 4 % for each enemy the burst struck (the mob and the elite at the spot, at least)
    expect(h.hp - hp0).toBeGreaterThanOrEqual(MAX * (3 * F.pull.heal + 2 * F.healPer) - 1);
    // the state goes on to its time, and a second press does nothing
    h.state = 'idle'; press('bloodStar'); tick(STEP); expect(h.mkey).toBeNull();
  });
});

describe('血星坠: after the burst the drag lets go (review 114)', () => {
  it('a mob dragged to the spot is thrown out by the burst and the rings: farther from the spot at the end of the move than at the burst', () => {
    const h = hero(), P = h.x + F.ahead;
    const mob = mon('skeleton', F.ahead + 100);
    open(); awakeNow()!.store = MAX * 0.6; mob.maxHp = mob.hp = 1e9;
    start('bloodStar');
    while (h.mt < F.blast.t) tick(STEP);
    const atBurst = Math.abs(mob.x - P);
    expect(atBurst).toBeLessThan(3);
    while (h.mkey === 'bloodStar') tick(STEP);
    expect(Math.abs(mob.x - P)).toBeGreaterThan(atBurst + 20);
  });
});

describe('血星: costs on the key and in the skill info', () => {
  it('in the state a mana skill shows its HP cost (red) and no mana; outside it as always', () => {
    const h = hero();
    let info = skillInfo('rise')!; expect([info.mp, info.hp]).toEqual([20, 0]);
    open();
    info = skillInfo('rise')!; expect([info.mp, info.hp]).toEqual([0, MAX * 0.02]);
    expect(info.lines.find((l) => l.col === 'hp')!.text).toBe(fill(TXT.tip.hp, { 百分比: '2', 数字: MAX * 0.02 }));
    expect(info.lines.some((l) => l.col === 'mp')).toBe(false);
    expect(hpCost(h, 'cleave')).toBe(MAX * 0.1); expect(mpCost('cleave')).toBe(0); // paid in HP anyway
  });
  it('血星\'s own lines (docs/STORY.md 觉醒技) and its parts', () => {
    const t = skillInfo('bloodStar')!.lines.map((l) => l.text), T = TXT.tip;
    for (const l of [T.starHp, fill(T.starRate, { 数字: '10' }), T.starLight, T.starMore, fill(T.starLeech, { 倍数: '1.5', 百分比: '60' }), T.starNoLeech, fill(T.starRing, { 百分比: '50' })]) expect(t).toContain(l);
    const parts = skillInfo('bloodStar')!.parts.map((p) => [p.part, p.mult, p.n]);
    expect(parts).toEqual([[T.parts.pull, 0.6, 3], [T.parts.blast, 6, 1], [T.parts.ring, 1.5, 1], [T.parts.bloodLight, lightMult(ST, 0.02), 1], [T.parts.bloodLight, lightMult(ST, 0.1), 1]]);
  });
});

describe('血星: the bots (SPEC M4 10. and 11.)', () => {
  it('open with HP over 40 % and a boss on screen; not at 40 % or under, not with nothing around', () => {
    const h = hero(); game.camX = 0;
    expect(branchPick(h)).not.toBe('bloodStar'); // nothing around
    mon('boss', 100);
    h.hp = MAX * 0.4; expect(branchPick(h)).not.toBe('bloodStar');
    h.hp = MAX * 0.41; expect(branchPick(h)).toBe('bloodStar');
  });
  it('open with an enemy within 200 px (one farther is not enough; BACKLOG 117: was 4)', () => {
    const h = hero(); h.cds.frenzy = 99; h.cds.cleave = 99; h.cds.bloodRush = 99; h.cds.guillotine = 99; h.cds.bloodLink = 99;
    mon('skeleton', 210);
    expect(branchPick(h)).not.toBe('bloodStar');
    mon('skeleton', -190); expect(branchPick(h)).toBe('bloodStar');
  });
  it('in the state 饮血突进 goes into anything in front and 暴走 with one enemy near (BACKLOG 117: each drops a 血光); outside, by their own rules', () => {
    const h = hero(); game.camX = 0; mon('skeleton', 60);
    for (const k of Object.keys(h.cds)) h.cds[k] = 99;
    h.cds.bloodRush = 0; h.hp = MAX * 0.9;
    expect(branchPick(h)).toBeNull(); // HP high and one enemy: not outside the state
    open(); h.state = 'idle'; h.hp = MAX * 0.9; awakeNow()!.store = 0;
    expect(branchPick(h)).toBe('bloodRush');
    h.cds.bloodRush = 99; h.cds.frenzy = 0; expect(branchPick(h)).toBe('frenzy');
  });
  it('release once the store holds half a share (a quarter of the max HP; BACKLOG 117: was one) or under 3 s are left', () => {
    const h = hero(); mon('boss', 100); open();
    for (const k of Object.keys(h.cds)) h.cds[k] = 99;
    awakeNow()!.store = MAX * 0.24; expect(branchPick(h)).toBeNull();
    awakeNow()!.store = MAX * 0.25; expect(branchPick(h)).toBe('bloodStar');
    awakeNow()!.store = 0; awakeNow()!.left = 2.9; expect(branchPick(h)).toBe('bloodStar');
    awakeNow()!.released = true; expect(branchPick(h)).toBeNull();
    expect(starNow()).not.toBeNull();
  });
});

// BACKLOG 123 (SPEC M5 1b, docs/CLASS.md 血刃的觉醒技 M5): 血光 and 血星坠 (the drag's mouthfuls, the burst, every ring) are the
// star's hits, not a skill's: no 饮血. 血星坠's own heals (1 % a mouthful, 4 % for each enemy the burst strikes) stay.
describe('血星: 血光 and 血星坠 do not trigger 饮血 (SPEC M5 1b)', () => {
  it('a 血光 that lands heals nothing; with `noLeech` empty the same 血光 does (饮血 × leechMul)', () => {
    const h = hero(), m = mon('skeleton', 60); open(); game.focus = m;
    h.hp = MAX * 0.2; let hp0 = h.hp, d0 = lightDmg();
    starLight(h, 'rise', MAX * 0.02); steps(0.3);
    expect(lightDmg()).toBeGreaterThan(d0); expect(h.hp).toBe(hp0);
    W.D.skills.bloodStar!.awaken!.star!.noLeech = []; // the control: the same 血光 as a skill hit
    hp0 = h.hp; d0 = lightDmg(); h.cast += 1;
    starLight(h, 'rise', MAX * 0.02); steps(0.3);
    expect(h.hp - hp0).toBeCloseTo((lightDmg() - d0) * W.D.branches.blood.core!.leech! * ST.leechMul, 6);
  });
  it('血星坠: the drag, the burst and the rings heal only what it says (3 mouthfuls × 1 %, 4 % for the one enemy burst)', () => {
    const h = hero(), mob = mon('skeleton', F.ahead + 60);
    open(); awakeNow()!.store = MAX * 1.2; // three rings
    h.hp = MAX * 0.2; const hp0 = h.hp, r0 = awakeStats().rings, d0 = lightDmg();
    cast('bloodStar'); steps(2);
    expect(awakeStats().rings - r0).toBe(3);
    expect(lightDmg()).toBeGreaterThan(d0); expect(mob.hp).toBeLessThan(mob.maxHp);
    expect(h.hp - hp0).toBeCloseTo(MAX * (sipCount(F) * F.pull.heal + F.healPer), 3);
  });
  it('a 血光 that lands after the state is over still heals nothing (review 123: it is the star\'s, whatever the state)', () => {
    const h = hero(), m = mon('skeleton', 60); open(); game.focus = m;
    h.hp = MAX * 0.2; const hp0 = h.hp, d0 = lightDmg();
    starLight(h, 'rise', MAX * 0.02); awakeNow()!.left = 0.05; steps(0.3);
    expect(awakeNow()).toBeNull(); expect(lightDmg()).toBeGreaterThan(d0); expect(h.hp).toBe(hp0);
  });
  it('血星坠 cast with 0.3 s of the state left: the burst and rings land after it, and only the written heals come back', () => {
    const h = hero(); mon('skeleton', F.ahead + 60);
    open(); awakeNow()!.store = MAX * 1.2; awakeNow()!.left = 0.3;
    h.hp = MAX * 0.2; const hp0 = h.hp, r0 = awakeStats().rings;
    cast('bloodStar'); steps(2);
    expect(awakeNow()).toBeNull(); expect(awakeStats().rings - r0).toBe(3);
    expect(h.hp - hp0).toBeCloseTo(MAX * (sipCount(F) * F.pull.heal + F.healPer), 3);
  });
  it('outside the state 饮血 is the base share and cap (× 1)', () => {
    const h = hero(), m = mon('skeleton', 300), C = W.D.branches.blood.core!;
    h.hp = MAX * 0.2; const hp0 = h.hp; leechHit(m, 'rise', 1e9, 904);
    expect(h.hp - hp0).toBeCloseTo(MAX * C.leechCap!, 6);
  });
});

describe('血星: the share dots (SPEC M5 1b, docs/ART.md 血星 M5)', () => {
  it('dots = ⌊store ÷ half the max HP⌋ (store 0, 0.49, 0.5, 1.6 of max HP: 0, 0, 1, 3); 血星坠 sends one more ring than dots', () => {
    expect([0, 0.49, 0.5, 1.6].map((x) => starShares(x, F))).toEqual([0, 0, 1, 3]);
    expect(F.rings.share).toBe(0.5);
  });
});

describe('血星: the bot keeps to 残血 (SPEC M5 1b)', () => {
  it('in the state 夺血 is grabbed only under `bot.drainBelow` (25 %) of HP; outside it under 夺血\'s own `below` (60 %)', () => {
    const h = hero(), D = DEFAULT_DATA.skills;
    expect(D.bloodStar!.bot!.drainBelow).toBe(0.25); expect(D.drain!.bot!.below).toBe(0.6);
    mon('skeleton', 20);
    const pick = (f: number): SkillKey | null => { h.hp = MAX * f; h.state = 'idle'; for (const k in h.cds) h.cds[k] = 99; h.cds.drain = 0; return branchPick(h); };
    expect(pick(0.5)).toBe('drain');
    open(); h.mp = h.maxMp;
    expect(pick(0.5)).not.toBe('drain'); expect(pick(0.24)).toBe('drain');
  });
});
