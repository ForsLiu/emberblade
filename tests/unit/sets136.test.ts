// BACKLOG 136 (SPEC M5 9., 套装总表, 史诗总表): 灵阵师's own gear. 守墓人 (降灵: each circle taken goes off first → circles
// bigger and longer → every circle taken at once, each kind's buff on together), 剑冢 (重劈 and the last hit of each sword
// skill bring a ghost slash, 镇魂斩's cooldown shorter → 降灵 gives no buff, each circle taken makes the next sword skill
// hurt more), 镇魂 (a small ghost out of each circle laid, 5 s) and 不眠 (knights stay; at each 降灵 each one cuts a small
// 镇魂斩 and every circle goes off again, not broken). Each count works and one piece fewer does not; the "who wins" rule
// (剑冢 3 件 over 降灵's own and 守墓人 5 件's buffs); only 灵阵师 can wear them; the bot's new rules.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { epicNow, setsNow, skillCd } from '../../src/logic/sets';
import { circles } from '../../src/logic/rune';
import { possessAspd, possessBuff, possessBuffs, possessTaken } from '../../src/logic/possess';
import { tombStacks } from '../../src/logic/runeSets';
import { requiemNow } from '../../src/logic/runeEpics';
import { knightsAll } from '../../src/logic/knight';
import { lordLook } from '../../src/logic/commander';
import { awakeInfo } from '../../src/logic/awake';
import { startMove } from '../../src/logic/hero';
import { branchPick } from '../../src/logic/branchBot';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { gearSkillLines } from '../../src/logic/gearInfo';
import { TXT, fill } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

const GRAVE = ['守墓人的长袍', '守墓人的裹腿', '守墓人的兜帽', '守墓人的墓土靴', '守墓人的刻符手套'];
const TOMB = ['剑冢的断剑环', '剑冢的魂灯坠', '剑冢的锈剑戒'];
const MAX = 1e6;
const hero = () => W.hero!;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function put(...names: string[]): void {
  for (const n of names) { save.bag.push({ id: id(n), lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id(n)].slot] = save.bag.length - 1; }
}
function fresh(b: BranchId | null = 'rune'): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(136); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = MAX; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { still(); tick(STEP); } };
/** A still monster `dx` px in front of the hero with 1e7 HP and no defense. */
function mon(kind: MonKind, dx: number, dy = 0): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
/** Holds the monsters still and in place. */
const homes = new Map<Mon, { x: number; y: number }>();
function still(): void { for (const m of W.ents) { const o = homes.get(m) ?? { x: m.x, y: m.y }; homes.set(m, o); m.x = o.x; m.y = o.y; m.z = 0; m.vx = 0; m.vy = 0; m.vz = 0; m.cd = 99; if (m.state !== 'idle') { m.state = 'idle'; m.stun = 0; } } }
/** Presses skill `k` standing, facing right, at x 300, and steps until its move has started. */
function start(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.x = 300; h.y = 222; h.cds[k] = 0;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP);
  expect(h.mkey, k).toBe(k);
}
/** Casts skill `k` and steps until its move is over (and a little more for what follows it). */
function cast(k: SkillKey): void { start(k); for (let i = 0; i < 300 && hero().mkey === k; i++) { still(); tick(STEP); } steps(0.2); }
const gear = (name: string) => runStats().gear[name];
const dmgOf = (k: string): number => runStats().moves[k]?.dmg ?? 0;

describe('守墓人 (降灵, 法阵)', () => {
  it('2 件: the circle taken goes off first, only on the enemies in it (counted under 守墓人); 1 件 none', () => {
    put(...GRAVE.slice(0, 2));
    const inside = mon('skeleton', 50), out = mon('skeleton', 160);
    cast('iceCircle'); const hp = inside.hp;
    cast('possess');
    expect(gear('守墓人')?.n).toBe(1); expect(inside.hp).toBeLessThan(hp); expect(out.hp).toBe(out.maxHp);
    fresh(); put(GRAVE[0]); mon('skeleton', 50); cast('iceCircle'); cast('possess');
    expect(gear('守墓人')).toBeUndefined();
  });
  it('3 件: circles × 1.3 as big and 14 s long (any circle skill, the skill info too); 2 件 not', () => {
    put(...GRAVE.slice(0, 2)); cast('fireCircle'); const rx2 = circles[0].rx, ry2 = circles[0].ry;
    expect(circles[0].max).toBe(W.D.circles.life);
    fresh(); put(...GRAVE.slice(0, 3)); cast('fireCircle');
    expect(circles[0].rx).toBeCloseTo(rx2 * 1.3, 6); expect(circles[0].ry).toBeCloseTo(ry2 * 1.3, 6); expect(circles[0].max).toBe(14);
    expect(skillInfo('fireCircle')!.lines.map((l) => l.text)).toContain(fill(TXT.tip.circle, { 秒: 14 }));
    steps(13.5); expect(circles.length).toBe(1); steps(0.6); expect(circles.length).toBe(0);
  });
  it('5 件: one 降灵 takes all three circles (each goes off first); 冰, 炎, 瘟 buffs on at once, 15 s each; 4 件 takes one', () => {
    put(...GRAVE); const m = mon('skeleton', 50);
    cast('iceCircle'); cast('fireCircle'); cast('plagueCircle'); expect(circles.length).toBe(3);
    cast('possess');
    expect(circles.length).toBe(0);
    expect(possessBuffs().map((b) => b.kind).sort()).toEqual(['fire', 'ice', 'plague']);
    for (const b of possessBuffs()) expect(b.left).toBeGreaterThan(14);
    expect(possessTaken()).toBeGreaterThan(0); expect(possessAspd()).toBeGreaterThan(0);
    expect(gear('守墓人')?.n).toBe(3); expect(m.hp).toBeLessThan(m.maxHp);
    expect(runStats().branch.possess).toEqual({ ice: 1, fire: 1, plague: 1 });
    fresh(); put(...GRAVE.slice(0, 4));
    cast('iceCircle'); cast('fireCircle'); cast('plagueCircle'); cast('possess');
    expect(circles.length).toBe(2); expect(possessBuffs().map((b) => b.kind)).toEqual(['plague']);
  });
  it('5 件: the same kind counts once; a new take keeps the other kinds on', () => {
    put(...GRAVE);
    cast('iceCircle'); cast('iceCircle'); cast('possess');
    expect(possessBuffs().map((b) => b.kind)).toEqual(['ice']);
    steps(5); cast('fireCircle'); cast('possess');
    const bs = possessBuffs(); expect(bs.map((b) => b.kind)).toEqual(['ice', 'fire']);
    expect(bs[0].left).toBeLessThan(bs[1].left - 4);
  });
});

describe('剑冢 (重劈, 剑术, 降灵)', () => {
  it('2 件: 重劈 brings a ghost slash 0.1 s on, reaching × 1.5 (counted under 剑冢); 横斩 none; 1 件 none', () => {
    put(...TOMB.slice(0, 2));
    const far = mon('skeleton', 90); // past 重劈's 54 (after its lunge), inside 54 × 1.5
    const h = hero(); startMove(h, W.D.moves.atk1, 'atk1'); steps(0.6);
    expect(gear('剑冢')).toBeUndefined();
    startMove(h, W.D.moves.atk3, 'atk3');
    for (let i = 0; i < 200 && h.hitDone.size < 1; i++) { still(); tick(STEP); }
    expect(gear('剑冢')).toBeUndefined(); expect(far.hp).toBe(far.maxHp); // the hit itself does not reach it
    steps(0.08); expect(gear('剑冢')).toBeUndefined();
    steps(0.06); expect(gear('剑冢')?.n).toBe(1); expect(far.hp).toBeLessThan(far.maxHp);
    fresh(); put(TOMB[0]); mon('skeleton', 70); startMove(hero(), W.D.moves.atk3, 'atk3'); steps(0.8);
    expect(gear('剑冢')).toBeUndefined();
  });
  it('2 件: only the last hit of a sword skill (旋刃: once, after its last tick); a wave skill as its wave leaves; not 降灵 or a circle', () => {
    put(...TOMB.slice(0, 2)); mon('skeleton', 40); mon('skeleton', 120); // 坠星斩 lands past the near one (at about +54)
    cast('iceCircle'); cast('possess'); expect(gear('剑冢')).toBeUndefined();
    cast('spin'); expect(gear('剑冢')?.n).toBe(1); // many ticks, one ghost slash
    cast('rise'); expect(gear('剑冢')?.n).toBe(2);
    cast('arc'); expect(gear('剑冢')?.n).toBe(3);
    cast('meteor');
    expect(gear('剑冢')?.n).toBe(4);
    cast('requiem'); expect(gear('剑冢')?.n).toBe(5);
  });
  it('2 件: 镇魂斩\'s cooldown × 0.7 (the fight and the skill info); 1 件 not', () => {
    const base = skillCd('requiem', W.D.skills.requiem.cd);
    put(...TOMB.slice(0, 2));
    expect(skillCd('requiem', W.D.skills.requiem.cd)).toBeCloseTo(base * 0.7, 6);
    cast('requiem'); expect(hero().cds.requiem).toBeGreaterThan(base * 0.7 - 1); expect(hero().cds.requiem).toBeLessThan(base * 0.7);
    expect(skillInfo('requiem')!.cd).toBeCloseTo(base * 0.7, 6);
    fresh(); put(TOMB[0]); expect(skillCd('requiem', W.D.skills.requiem.cd)).toBeCloseTo(base, 6);
  });
  it('3 件: 降灵 gives no buff; three circles taken make the next sword skill × (1 + 3 × next); it uses them all; 2 件 the buff as ever', () => {
    put(...TOMB); const m = mon('skeleton', 30);
    cast('requiem'); const d0 = dmgOf('requiem');
    for (let i = 0; i < 3; i++) { cast('iceCircle'); cast('possess'); }
    expect(possessBuff()).toBeNull(); expect(tombStacks()).toBe(3);
    hero().cds.requiem = 0; cast('requiem'); const d1 = dmgOf('requiem') - d0;
    expect(Math.abs(d1 - d0 * (1 + 3 * (W.D.sets.swordTomb.bonus['3']!.next as number)))).toBeLessThanOrEqual((2 + 3 * (W.D.sets.swordTomb.bonus['3']!.next as number)) / 2); // both numbers rounded: half a point each, d0's times the factor (next 0.6 → 2.0 in BACKLOG 158)
    expect(tombStacks()).toBe(0);
    hero().cds.requiem = 0; cast('requiem'); expect(dmgOf('requiem') - d0 - d1).toBe(d0);
    expect(m.hp).toBeLessThan(m.maxHp);
    fresh(); put(...TOMB.slice(0, 2)); cast('iceCircle'); cast('possess');
    expect(possessBuff()?.kind).toBe('ice'); expect(tombStacks()).toBe(0);
  });
  it('3 件: at most `max` (3) stacks, however many circles are taken', () => {
    put(...GRAVE, ...TOMB);
    for (let i = 0; i < 2; i++) { cast('iceCircle'); cast('fireCircle'); cast('plagueCircle'); }
    cast('possess'); expect(tombStacks()).toBe(3);
    cast('iceCircle'); cast('possess'); expect(tombStacks()).toBe(3);
  });
  it('3 件: the attack chain and 降灵 do not use the stacks; any sword skill does (挑天斩)', () => {
    put(...TOMB); mon('skeleton', 30);
    cast('iceCircle'); cast('possess'); cast('fireCircle'); cast('possess');
    const h = hero(); startMove(h, W.D.moves.atk1, 'atk1'); steps(0.5);
    expect(tombStacks()).toBe(2);
    cast('rise'); expect(tombStacks()).toBe(0);
  });
  it('剑冢 3 件 over 守墓人 5 件: all circles still taken at once, no buff at all, one stack each', () => {
    put(...GRAVE, ...TOMB);
    cast('iceCircle'); cast('fireCircle'); cast('plagueCircle'); cast('possess');
    expect(circles.length).toBe(0); expect(possessBuffs()).toEqual([]); expect(tombStacks()).toBe(3);
    expect(possessTaken()).toBe(0); expect(possessAspd()).toBe(0);
  });
});

describe('统领降临', () => {
  const open = (): void => { cast('commander'); expect(awakeInfo()?.id).toBe('commander'); steps(0.3); };
  it('守墓人 5 件: he carries every kind the hero has on; 剑冢 3 件: none', () => {
    put(...GRAVE); open();
    cast('iceCircle'); cast('fireCircle'); cast('possess');
    expect([...lordLook().at!.kinds].sort()).toEqual(['fire', 'ice']);
    fresh(); put(...GRAVE, ...TOMB); open();
    cast('iceCircle'); cast('fireCircle'); cast('possess');
    expect(lordLook().at!.kinds).toEqual([]); expect(tombStacks()).toBe(2);
  });
});

describe('镇魂', () => {
  it('each circle laid raises one small ghost for 5 s; it is no actor (not in the room\'s list, takes no hit)', () => {
    put('镇魂'); const n = W.ents.length;
    cast('iceCircle'); expect(requiemNow().all.length).toBe(1);
    cast('fireCircle'); expect(requiemNow().all.length).toBe(2);
    expect(W.ents.length).toBe(n);
    steps(4.3); expect(requiemNow().all.length).toBeGreaterThan(0);
    steps(0.8); expect(requiemNow().all.length).toBe(0);
  });
  it('strikes only the enemy the hero is fighting (counted under 镇魂)', () => {
    put('镇魂'); const a = mon('skeleton', 60), b = mon('skeleton', 60, 30);
    cast('iceCircle'); game.focus = a; steps(2);
    expect(gear('镇魂')?.n).toBeGreaterThanOrEqual(2); expect(a.hp).toBeLessThan(a.maxHp); expect(b.hp).toBe(b.maxHp);
  });
  it('another weapon: no ghost', () => {
    put('不眠'); cast('iceCircle'); expect(requiemNow().all.length).toBe(0);
  });
});

describe('不眠', () => {
  it('the knight stays past its 20 s and through a room change; casting again brings no second one', () => {
    put('不眠'); cast('deathKnight'); expect(knightsAll().length).toBe(1);
    steps(25); expect(knightsAll().length).toBe(1);
    hero().cds.deathKnight = 0; cast('deathKnight'); expect(knightsAll().length).toBe(1);
    enterRoom(0); tick(STEP); expect(knightsAll().length).toBe(1);
  });
  it('with 统领降临\'s knights too: never more than 3, kept after the state ends, still 3 after casting both again', () => {
    put('不眠'); cast('commander'); expect(awakeInfo()?.id).toBe('commander'); steps(0.3);
    cast('deathKnight'); expect(knightsAll().length).toBe(3);
    steps(30); expect(awakeInfo()).toBeNull(); expect(knightsAll().length).toBe(3);
    const h = hero(); h.cds.commander = 0; h.cds.deathKnight = 0;
    cast('commander'); steps(0.3); cast('deathKnight'); expect(knightsAll().length).toBe(3);
    h.cds.deathKnight = 0; cast('deathKnight'); expect(knightsAll().length).toBe(3);
  });
  it('without it the knight goes after 20 s', () => {
    cast('deathKnight'); steps(21); expect(knightsAll().length).toBe(0);
  });
  /** The knight's own strikes do nothing and it never goes after a foe (it stays behind the hero). */
  const quietKnight = (): void => { const p = W.D.skills.deathKnight.summon!; p.mult = 0; p.third.mult = 0; p.sight = 0; };
  it('at a 降灵 each knight cuts a small 镇魂斩 where it floats: × 0.6 of 镇魂斩\'s cut', () => {
    quietKnight(); put('不眠'); mon('skeleton', 20); // in 镇魂斩's reach, no circle about, no knight (the same weapon's stats)
    cast('requiem'); const own = dmgOf('requiem');
    fresh(); quietKnight(); put('不眠'); cast('deathKnight'); steps(1);
    const k = knightsAll()[0]; expect(k.x).toBeLessThan(hero().x);
    mon('skeleton', Math.round(k.x + 20 - hero().x), Math.round(k.y - hero().y)); // in front of the knight, outside the circle
    cast('iceCircle'); expect(gear('不眠')).toBeUndefined();
    cast('possess');
    expect(gear('不眠')!.n).toBe(1); expect(gear('不眠')!.dmg / own).toBeCloseTo(0.6, 2); // whole numbers
  });
  it('at a 降灵 every circle goes off again (× 0.4 of 镇魂斩\'s blast) and is not broken; without a knight nothing', () => {
    quietKnight(); put('不眠'); mon('skeleton', 90); // inside the circle, past 镇魂斩's cut (the same weapon, no knight)
    cast('iceCircle'); cast('requiem'); const own = dmgOf('requiem'); expect(own).toBeGreaterThan(0);
    fresh(); quietKnight(); put('不眠'); mon('skeleton', 90);
    cast('iceCircle'); cast('possess'); expect(gear('不眠')).toBeUndefined(); // no knight out
    cast('deathKnight'); cast('iceCircle'); cast('fireCircle');
    cast('possess');
    expect(circles.map((c) => c.kind)).toEqual(['ice']); // only the one taken is gone
    expect(gear('不眠')!.n).toBe(2); expect(gear('不眠')!.dmg / own).toBeCloseTo(0.8, 2); // two circles, × 0.4 each
  });
});

describe('only 灵阵师 wears them', () => {
  it('in another branch the sets do not count and the 史诗 does nothing', () => {
    fresh('blood'); put(...GRAVE, ...TOMB);
    expect(setsNow().gravekeeper).toBeUndefined(); expect(setsNow().swordTomb).toBeUndefined();
    fresh('saint'); put('镇魂'); expect(epicNow()).toBeNull();
    fresh(null); put('不眠'); expect(epicNow()).toBeNull();
    fresh(); put('不眠'); expect(epicNow()).toBe('sleepless');
  });
  it('the 降灵 skill info carries both sets\' lines', () => {
    put(...GRAVE, ...TOMB); const t = gearSkillLines('possess').join('');
    expect(t).toContain('守墓人'); expect(t).toContain('剑冢');
  });
});

describe('the bot', () => {
  const ready = (): void => { const h = hero(); for (const k in h.cds) h.cds[k] = 99; h.cds.possess = 0; h.state = 'idle'; };
  it('守墓人 5 件: 降灵 only with 2 or more circles out', () => {
    put(...GRAVE); mon('skeleton', 200);
    cast('iceCircle'); ready(); expect(branchPick(hero())).not.toBe('possess');
    cast('fireCircle'); ready(); expect(branchPick(hero())).toBe('possess');
  });
  it('剑冢 3 件: with stacks waiting, the next pick is a sword skill with an enemy in reach; 降灵 only with none waiting', () => {
    put(...TOMB); mon('skeleton', 40);
    cast('iceCircle'); ready(); expect(branchPick(hero())).toBe('possess');
    cast('possess'); expect(tombStacks()).toBe(1);
    cast('iceCircle'); ready(); hero().cds.requiem = 0;
    expect(branchPick(hero())).toBe('requiem');
    hero().cds.requiem = 99; const k = branchPick(hero());
    expect(k === null || W.D.skills[k].cat === 'sword').toBe(true); expect(k).not.toBe('possess');
  });
});
