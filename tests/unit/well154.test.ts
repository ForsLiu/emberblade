// BACKLOG 154 (SPEC M5.5 残光总表, docs/CLASS.md 残光): the branches' two each. 血刃: 放血 (暴走 from full HP: down to 30 %,
// +35 % "deal more"; at 30 % or under nothing; the cut into 血星 and `hpSpent`) and 血债 (a 鲜血链接 line snapping: what it
// moved, again on its enemy and those within 80; 狼牙 3 件's three lines each their own; a line that moved nothing none).
// 灵阵师: 回阵 (降灵's circles back at the hero's feet 2 s later, same kind; no 镇魂 ghost, no 阵眼, not counted) and 阵眼 (a
// circle laid strikes those inside, only them). 剑圣: 剑鸣 (each weapon's 剑气斩 at × 0.6, 双刀's two × 0.5, 光剑's with its
// 百分比掉血; once a second, with 白冠 2 件 too) and 蓄锋 (held 0.5 / 1.0 / 1.5 s past full, one more light each; 1.6 s lets
// go by itself; let go early, none). None of them without the boon, none drawn by another branch.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, WEAPONS, type BranchId, type SkillKey } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { branchTally, runStats } from '../../src/logic/stats';
import { BOONS_READY, boonPool, boons, drawOffer } from '../../src/logic/boons';
import { rangedPick } from '../../src/logic/branchBot';
import { boonBr } from '../../src/logic/boonBranch';
import { frenzyBuff, frenzyOf } from '../../src/logic/frenzy';
import { linkedAll } from '../../src/logic/bloodLink';
import { payCost } from '../../src/logic/ways';
import { awakeNow } from '../../src/logic/awake';
import { circles } from '../../src/logic/rune';
import { requiemNow } from '../../src/logic/runeEpics';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { heroWeapon, weaponSpec } from '../../src/logic/saint';
import { chargeNow } from '../../src/logic/draw';
import { extraBig } from '../../src/logic/extraHit';
import type { MonKind } from '../../src/logic/consts';
import type { Mon, WaveProj } from '../../src/logic/types';

const WB = DEFAULT_DATA.well.boons as unknown as Record<string, Record<string, number>>;
const NEW = ['bleedOut', 'bloodDebt', 'circleBack', 'circleEye', 'swordCall', 'edgeHold'];
const OWN: Record<BranchId, string[]> = { blood: ['bleedOut', 'bloodDebt'], rune: ['circleBack', 'circleEye'], saint: ['swordCall', 'edgeHold'] };
const FANG = ['狼牙手串', '头狼的牙坠', '狼牙骨戒'];
const MAX = 1e6;
const hero = () => W.hero!;
const all = (): boolean => true;
const nm = (id: string): string => DEFAULT_DATA.well.boons[id].name;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function put(...names: string[]): void {
  for (const n of names) { save.bag.push({ id: id(n), lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id(n)].slot] = save.bag.length - 1; }
}

afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); game.mode = 'title'; hooks.writeSave = () => {}; for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false; inp.buf = null; });
beforeEach(() => overrideRandom(() => 0.5)); // no crit, no dodge

function fresh(b: BranchId, on: string[] = NEW, wear: string[] = []): void {
  endDojo();
  W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  hooks.writeSave = () => {};
  put(...wear);
  fixSeed(154); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  boons.dojo = [...on]; boons.tally = {};
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = MAX; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k as SkillKey] = 0;
}
/** A still monster `dx` px in front with 1e7 HP and no defense. */
function mon(dx: number, dy = 0, kind: MonKind = 'skeleton'): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const homes = new Map<Mon, { x: number; y: number }>();
function still(): void { for (const m of W.ents) { const o = homes.get(m) ?? { x: m.x, y: m.y }; homes.set(m, o); m.x = o.x; m.y = o.y; m.z = 0; m.vx = m.vy = 0; m.cd = 99; if (m.state !== 'idle' && !m.dead) { m.state = 'idle'; m.stun = 0; } } }
const run = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { still(); tick(STEP); } };
function start(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.cds[k] = 0;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) { still(); tick(STEP); }
  expect(h.mkey, k).toBe(k);
}
function cast(k: SkillKey): void { start(k); for (let i = 0; i < 300 && hero().mkey === k; i++) { still(); tick(STEP); } }
const tally = (b: string): { n: number; dmg: number } => boons.tally[b] ?? { n: 0, dmg: 0 };
const lost = (m: Mon): number => m.maxHp - m.hp;

describe('the six are drawn, each by its own branch only', () => {
  it('ready; each branch draws its own two and none of the others’', () => {
    for (const b of NEW) expect(BOONS_READY).toContain(b);
    for (const b of Object.keys(OWN) as BranchId[]) {
      const pool = boonPool([], b, all);
      for (const o of NEW) expect(pool.includes(o), `${b} ${o}`).toBe(OWN[b].includes(o));
      for (let seed = 1; seed <= 30; seed++) for (const o of drawOffer(seed, 1, [], b, all)) expect(!NEW.includes(o) || OWN[b].includes(o)).toBe(true);
    }
    expect(boonPool([], null, all).some((o) => NEW.includes(o))).toBe(false);
  });
  it('their skill learned: no 暴走 no 放血, no 鲜血链接 no 血债, no 降灵 no 回阵, no 换剑 no 剑鸣, no 拔刀术 no 蓄锋', () => {
    const lacks = (k: SkillKey) => (x: SkillKey): boolean => x !== k;
    expect(boonPool([], 'blood', lacks('frenzy'))).not.toContain('bleedOut');
    expect(boonPool([], 'blood', lacks('bloodLink'))).not.toContain('bloodDebt');
    expect(boonPool([], 'rune', lacks('possess'))).not.toContain('circleBack');
    expect(boonPool([], 'saint', lacks('swap'))).not.toContain('swordCall');
    expect(boonPool([], 'saint', lacks('draw'))).not.toContain('edgeHold');
  });
});

describe('放血 (bleedOut)', () => {
  /** 暴走 with no HP price of its own (so the press starts from the HP set). */
  function roar(hp: number, on = ['bleedOut']): void {
    fresh('blood', on); W.D.skills.frenzy.hp = 0; mon(300);
    hero().hp = hp; cast('frenzy');
  }
  it(`from full HP: down to ${WB.bleedOut.to * 100} % and +${(1 - WB.bleedOut.to) * WB.bleedOut.per * 100} % "deal more" on 暴走's`, () => {
    roar(MAX); const h = hero(), b = frenzyOf(W.D.skills.frenzy)!, f = frenzyBuff()!;
    expect(f).not.toBeNull();
    expect(h.hp).toBeLessThanOrEqual(MAX * WB.bleedOut.to + 1e-6); expect(h.hp).toBeGreaterThan(MAX * WB.bleedOut.to - MAX * b.drain * 2); // the roar's cut, perhaps a drain tick
    expect(f.dmg - b.dmg).toBeCloseTo(0.35, 9);
    expect(tally('bleedOut').n).toBe(1);
  });
  it('the cut is HP the hero paid: `hpSpent` and the cost numbers count it', () => {
    fresh('blood', ['bleedOut']); W.D.skills.frenzy.hp = 0; mon(300);
    const s0 = branchTally.hpSpent, c0 = runStats().ways.cost; cast('frenzy');
    expect(branchTally.hpSpent - s0).toBeGreaterThanOrEqual(MAX * (1 - WB.bleedOut.to) - 1);
    expect(runStats().ways.cost - c0).toBeGreaterThanOrEqual(MAX * (1 - WB.bleedOut.to) - 1);
  });
  it('in 血星 the cut goes into the star', () => {
    fresh('blood', ['bleedOut']); W.D.skills.frenzy.hp = 0; mon(300);
    cast('bloodStar'); expect(awakeNow()?.store).toBeGreaterThan(0);
    const h = hero(); h.hp = MAX; const s0 = awakeNow()!.store; cast('frenzy');
    expect(awakeNow()!.store - s0).toBeGreaterThanOrEqual(MAX * (1 - WB.bleedOut.to) - 1);
  });
  it('at 30 % or under: nothing pressed, nothing added', () => {
    roar(MAX * 0.25); const b = frenzyOf(W.D.skills.frenzy)!;
    expect(frenzyBuff()!.dmg).toBeCloseTo(b.dmg, 9); expect(tally('bleedOut').n).toBe(0);
    expect(hero().hp).toBeGreaterThan(MAX * 0.24);
  });
  it('not taken: 暴走 as ever', () => {
    roar(MAX, []); const b = frenzyOf(W.D.skills.frenzy)!;
    expect(frenzyBuff()!.dmg).toBeCloseTo(b.dmg, 9); expect(hero().hp).toBeGreaterThan(MAX * 0.9);
  });
});

describe('血债 (bloodDebt)', () => {
  /** Ties `m` (the nearest in front), then the hero pays `v` HP `n` times; returns what the line moved. */
  function tieAndPay(v: number, n = 1): number {
    cast('bloodLink'); expect(linkedAll().length).toBeGreaterThan(0);
    const before = linkedAll().map(lost);
    for (let i = 0; i < n; i++) payCost(hero(), v);
    return linkedAll().map(lost).reduce((a, x, i) => a + x - before[i], 0);
  }
  it(`time out: what the line moved × ${WB.bloodDebt.mul} on it and every enemy within ${WB.bloodDebt.r} of it, each once; none further`, () => {
    fresh('blood', ['bloodDebt']);
    const m = mon(60), near = mon(60 + WB.bloodDebt.r * extraBig() - 6), far = mon(60 + WB.bloodDebt.r * extraBig() + 40);
    const moved = tieAndPay(1000, 3); expect(moved).toBeGreaterThan(0);
    const m0 = lost(m), n0 = lost(near), f0 = lost(far);
    run(W.D.skills.bloodLink.link!.time + 0.2); expect(linkedAll()).toHaveLength(0);
    expect(lost(m) - m0).toBe(Math.round(moved * WB.bloodDebt.mul)); expect(lost(near) - n0).toBe(Math.round(moved * WB.bloodDebt.mul)); expect(lost(far) - f0).toBe(0);
    expect(tally('bloodDebt')).toEqual({ n: 1, dmg: 2 * Math.round(moved * WB.bloodDebt.mul) });
    expect(runStats().moves[nm('bloodDebt')]?.dmg).toBe(2 * Math.round(moved * WB.bloodDebt.mul));
  });
  it('a line that moved nothing: no burst', () => {
    fresh('blood', ['bloodDebt']); mon(60); cast('bloodLink');
    run(W.D.skills.bloodLink.link!.time + 0.2); expect(tally('bloodDebt').n).toBe(0);
  });
  it('狼牙 3 件: three lines, each its own sum', () => {
    fresh('blood', ['bloodDebt'], FANG);
    const ms = [mon(40, -30), mon(40), mon(40, 30)]; for (const m of ms) m.y = hero().y + (ms.indexOf(m) - 1) * 30; // far apart in depth: no ring reaches another
    W.D.well.boons.bloodDebt.r = 1; // only the enemy itself
    delete W.D.sets.wolfFang.bonus['2']!.sip; // 狼牙 2 件's sip is not this test's
    cast('bloodLink'); expect(linkedAll()).toHaveLength(3);
    const b0 = ms.map(lost); payCost(hero(), 3000); const moved = ms.map((m, i) => lost(m) - b0[i]);
    expect(moved.every((v) => v > 0)).toBe(true);
    const m0 = ms.map(lost); run(W.D.skills.bloodLink.link!.time + 0.2);
    ms.forEach((m, i) => expect(lost(m) - m0[i]).toBe(Math.round(moved[i] * WB.bloodDebt.mul)));
    expect(tally('bloodDebt').n).toBe(3);
  });
  it('not taken: the line snaps and nothing more', () => {
    fresh('blood', []); const m = mon(60); tieAndPay(1000, 3);
    const m0 = lost(m); run(W.D.skills.bloodLink.link!.time + 0.2); expect(lost(m)).toBe(m0);
  });
});

describe('回阵 (circleBack) and 阵眼 (circleEye)', () => {
  it(`回阵: each circle 降灵 took comes back at the hero's feet after ${WB.circleBack.delay} s, same kind; not one the hero laid`, () => {
    fresh('rune', ['circleBack', 'circleEye'], ['镇魂']);
    expect(save.worn.weapon).toBeGreaterThanOrEqual(0);
    cast('fireCircle'); expect(circles).toHaveLength(1); const laid = branchTally.circles, ghosts = requiemNow().all.length;
    expect(ghosts).toBe(1); // 镇魂: one ghost for the one laid
    const victim = mon(0); boons.tally = {}; // standing right where the circle will come back
    hero().x += 0; cast('possess'); expect(circles).toHaveLength(0);
    run(WB.circleBack.delay - 0.6); expect(circles).toHaveLength(0);
    run(0.6); expect(circles).toHaveLength(1);
    const c = circles[0], h = hero();
    expect(c.kind).toBe('fire'); expect(c.x).toBeCloseTo(h.x, 0); expect(c.y).toBeCloseTo(h.y, 0);
    expect(branchTally.circles).toBe(laid); expect(requiemNow().all.length).toBeLessThanOrEqual(ghosts); // no new ghost
    expect(tally('circleEye').n).toBe(0); expect(runStats().moves[nm('circleEye')]?.dmg ?? 0).toBe(0); void victim;
  });
  it('回阵 not taken: nothing comes back', () => {
    fresh('rune', []); cast('iceCircle'); cast('possess'); run(WB.circleBack.delay + 0.5); expect(circles).toHaveLength(0);
  });
  it('阵眼: a circle laid strikes the enemies inside once, none outside', () => {
    fresh('rune', ['circleEye']);
    const ahead = W.D.circles.ahead, inside = mon(ahead), out = mon(ahead + W.D.circles.rx * 3);
    const two = mon(ahead + 4, 4); cast('iceCircle');
    expect(tally('circleEye').n).toBe(1);
    const d = runStats().moves[nm('circleEye')]?.dmg ?? 0; expect(d).toBeGreaterThan(0); expect(tally('circleEye').dmg).toBe(d);
    expect(lost(out)).toBe(0); expect(lost(inside) + lost(two)).toBeGreaterThanOrEqual(d);
    expect(Math.abs(lost(inside) - lost(two))).toBeLessThanOrEqual(1); // each struck the same (once)
  });
  it('阵眼 not taken: no 阵眼 hit', () => {
    fresh('rune', []); mon(W.D.circles.ahead); cast('iceCircle'); expect(runStats().moves[nm('circleEye')]).toBeUndefined();
  });
});

describe('剑鸣 (swordCall)', () => {
  /** Opens 换剑 and picks `w`. */
  function swap(w: (typeof WEAPONS)[number]): void {
    const h = hero(); h.cds.swap = 0; h.state = 'idle'; h.move = null; h.mkey = null;
    press('swap'); for (let i = 0; i < 30 && !swapOpen(); i++) tick(STEP);
    expect(swapOpen()).toBe(true); expect(pickWeapon(w)).toBe(true); expect(heroWeapon()).toBe(w);
  }
  const lights = (): WaveProj[] => W.projs.filter((p): p is WaveProj => (p as WaveProj).k === 'wave' && (p as WaveProj).src === nm('swordCall'));
  it('each weapon sends its own 剑气斩 at × 0.6 (双刀 two at × 0.5 each, 光剑 with its 百分比掉血)', () => {
    for (const w of ['tachi', 'dual', 'light', 'great'] as const) {
      fresh('saint', ['swordCall']); if (w === 'great') { swap('tachi'); run(WB.swordCall.gap + 0.1); W.projs = []; }
      swap(w); const ls = lights(), a = weaponSpec(w)!.slash! as { mult: number; twin?: number };
      expect(ls.length, w).toBe(a.twin ? 2 : 1);
      for (const l of ls) expect(l.h.mult, w).toBeCloseTo(a.mult * (a.twin ? WB.swordCall.dual : WB.swordCall.mult), 9);
      if (w === 'light') expect(ls[0].h.pct).toBeGreaterThan(0); else expect(ls[0].h.pct ?? 0).toBe(0);
    }
  });
  it(`it strikes, counted under 剑鸣; once each ${WB.swordCall.gap} s, with 白冠 2 件 (no 换剑 cooldown) too`, () => {
    fresh('saint', ['swordCall'], ['白冠的剑穗手镯', '白冠的院徽']);
    const m = mon(120); swap('tachi'); run(0.5);
    expect(lost(m)).toBeGreaterThan(0); expect(tally('swordCall').dmg).toBeGreaterThan(0); expect(runStats().moves[nm('swordCall')]?.dmg).toBeGreaterThan(0);
    swap('dual'); expect(tally('swordCall').n).toBe(1); // 0.5 s after: none
    run(WB.swordCall.gap); swap('light'); expect(tally('swordCall').n).toBe(2);
  });
  it('not taken: a swap sends nothing', () => {
    fresh('saint', []); swap('tachi'); expect(lights()).toHaveLength(0);
  });
});

describe('蓄锋 (edgeHold)', () => {
  /** Holds 拔刀术 `over` s past full (or lets go `early` before), then steps until the cut is out; returns the lights sent. */
  function hold(over: number, on = ['edgeHold'], early = false): number {
    fresh('saint', on); const h = hero(); h.state = 'idle'; h.cds.draw = 0;
    inp.held.draw = true; press('draw'); tick(STEP); expect(h.state).toBe('charge');
    for (let i = 0; i < 600 && !chargeNow()?.full; i++) tick(STEP);
    if (early) { inp.held.draw = false; } else {
      const t0 = game.time; while (game.time - t0 < over - 1e-9 && h.state === 'charge') tick(STEP);
      inp.held.draw = false;
    }
    let most = 0; for (let i = 0; i < 120; i++) { tick(STEP); most = Math.max(most, boonBr.edge.length); }
    return most;
  }
  it('0.5, 1.0, 1.5 s past full: one, two, three more lights', () => {
    expect(hold(0.5)).toBe(1); expect(hold(1.0)).toBe(2); expect(hold(1.5)).toBe(3);
  });
  it('let go as it fills (or before 0.5 s past): no light', () => {
    expect(hold(0, ['edgeHold'], true)).toBe(0); expect(hold(0.4)).toBe(0);
  });
  it(`held on: it lets go by itself ${WB.edgeHold.over} s past full (not ${DEFAULT_DATA.skills.draw.charge!.over}), with three`, () => {
    fresh('saint', ['edgeHold']); const h = hero(); h.cds.draw = 0;
    inp.held.draw = true; press('draw'); tick(STEP);
    for (let i = 0; i < 600 && !chargeNow()?.full; i++) tick(STEP);
    const t0 = game.time; while (h.state === 'charge' && game.time - t0 < 5) tick(STEP);
    expect(game.time - t0).toBeGreaterThan(WB.edgeHold.over - 0.05); expect(game.time - t0).toBeLessThan(WB.edgeHold.over + 0.05);
    let most = 0; for (let i = 0; i < 60; i++) { tick(STEP); most = Math.max(most, boonBr.edge.length); } expect(most).toBe(3);
  });
  it('not taken: it lets go 0.6 s past full, no light', () => {
    fresh('saint', []); const h = hero(); h.cds.draw = 0;
    inp.held.draw = true; press('draw'); tick(STEP);
    for (let i = 0; i < 600 && !chargeNow()?.full; i++) tick(STEP);
    const t0 = game.time; while (h.state === 'charge' && game.time - t0 < 5) tick(STEP);
    expect(game.time - t0).toBeLessThan(DEFAULT_DATA.skills.draw.charge!.over + 0.05);
    expect(boonBr.edge).toHaveLength(0);
  });
  it(`the lights strike along the cut, × ${WB.edgeHold.mult} of it, counted under 蓄锋`, () => {
    fresh('saint', ['edgeHold']); const cut = mon(60); // on the dash's way: the cut opens it and every light strikes it too
    const h = hero(); h.cds.draw = 0; inp.held.draw = true; press('draw'); tick(STEP);
    for (let i = 0; i < 600 && !chargeNow()?.full; i++) tick(STEP);
    const t0 = game.time; while (game.time - t0 < 1.0 && h.state === 'charge') tick(STEP);
    inp.held.draw = false; run(1.5);
    expect(tally('edgeHold').n).toBe(1); expect(tally('edgeHold').dmg).toBeGreaterThan(0); expect(lost(cut)).toBeGreaterThan(0);
    // two lights at × mult of the cut each (no crit, no defense): 蓄锋's damage is 2 × mult of the cut's own — a little
    // under, since the cut itself takes 连斩心得's stack and 跟出来的 lights do not (docs/CLASS.md 残光)
    const cutDmg = runStats().moves[W.D.skills.draw.name]?.dmg ?? runStats().moves.draw?.dmg ?? 0, k = tally('edgeHold').dmg / cutDmg;
    expect(cutDmg).toBeGreaterThan(0); expect(k).toBeGreaterThan(2 * WB.edgeHold.mult * 0.85); expect(k).toBeLessThanOrEqual(2 * WB.edgeHold.mult + 1e-9); expect(runStats().moves[nm('edgeHold')]?.dmg).toBe(tally('edgeHold').dmg);
  });
});

describe('dojo.json gear.boons and gear.gaps (BACKLOG 158)', () => {
  it('every 残光 has its sequence, nothing else does; the gaps name 史诗 of the table', () => {
    const G = DEFAULT_DATA.dojo.gear;
    expect(Object.keys(G.boons).sort()).toEqual(Object.keys(DEFAULT_DATA.well.boons).sort());
    for (const k of Object.keys(G.gaps)) expect(Object.keys(G.epics), k).toContain(k);
  });
});

describe('the bots with 蓄锋 (BACKLOG 158)', () => {
  /** The bot picks 拔刀术 at an enemy 120 px off and it is played out: 蓄锋's lights sent. */
  const lights = (on: string[]): number => {
    fresh('saint', on); mon(120);
    const h = hero(); for (const k in h.cds) if (k !== 'draw') h.cds[k as SkillKey] = 99;
    expect(rangedPick(h)).toBe('draw'); press('draw'); run(4);
    return boons.tally.edgeHold?.n ?? 0;
  };
  it('they hold 拔刀术 `well.bot.edge` s past full, so its light flies; without it they let go as aimed', () => {
    expect(lights(['edgeHold'])).toBeGreaterThan(0);
    expect(lights([])).toBe(0);
  });
});
