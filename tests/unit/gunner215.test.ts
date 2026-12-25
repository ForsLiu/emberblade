// BACKLOG 215 (SPEC M8 枪手技能总表, docs/CLASS.md 发条师): 旋翼蜂 (they follow the hero's own hits), 铁卫 (drags in and holds, stops
// bullets and orbs and nothing else), 超载 (all of them go off, and are back as they were); 齐射 with all of them; the bots; words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { has } from '../../src/logic/afflict';
import { fireShot, throwBomb } from '../../src/logic/projectiles';
import { fireOrb } from '../../src/logic/mobs5';
import { legionNow, machinesOut, machinesUp, type Machine } from '../../src/logic/machines';
import { castable } from '../../src/logic/possess';
import { gunPick } from '../../src/logic/gunBot';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, R = S.rally.rally!, O = S.overload.overload!;
const B = S.bees.machine as Extract<typeof S.bees.machine, { kind: 'bee' }>, I = S.ironGuard.machine as Extract<typeof S.bees.machine, { kind: 'guard' }>, G = I.grab;
const hero = () => W.hero!, run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const kinds = (): string[] => machinesOut().map((q) => q.M.kind), dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;
function fresh(b: BranchId | null = 'clock'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 30 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b);
  W.ents.length = 0; W.projs.length = 0; Object.assign(hero(), { x: 300, y: 224, face: 1 }); overrideRandom(() => 0.5); inp.ax = 0;
}
function foe(x: number, y = 224, kind: MonKind = 'slime'): Mon { const m = makeMon(kind, x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0 }); W.ents.push(m); return m; }
function begin(k: string): void { hero().cds[k] = 0; hero().mp = 1e4; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); expect(hero().mkey, k).toBe(k); }
/** Presses `k` and plays its whole move. */
function cast(k: string): void { begin(k); for (let i = 0; i < 300 && hero().mkey === k; i++) tick(STEP); }
const strike = (m: Mon): void => { hitTarget(hero(), m, { mult: 0.1, stop: 0 }, hero().x, 'atk1', 9999); };
/** A 铁卫 standing in front of the hero, ready to close its arms. */
function iron(): Machine { cast('ironGuard'); run(0.5); return machinesOut().find((q) => q.M.kind === 'guard')!; }

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('旋翼蜂', () => {
  it('two, each a machine, round the hero wherever they go; gone after 12 s', () => {
    cast('bees'); expect(kinds()).toEqual(['bee', 'bee']); expect(legionNow()).toBe(2); run(0.5);
    for (const at of [300, 520]) { hero().x = at; run(0.8); const xs = machinesOut().map((q) => { expect(Math.abs(q.x - at)).toBeLessThanOrEqual(B.r + 2); return q.x - at; }); expect(Math.abs(xs[0] + xs[1])).toBeLessThan(8); /* across from each other */ }
    run(B.life); expect(machinesOut()).toHaveLength(0);
  });
  it('do nothing by themselves; each of the hero\'s hits brings one shot of each on the one struck, every 0.3 s at most', () => {
    cast('bees'); const m = foe(380), near = foe(320); run(1); expect(dmg('bees')).toBe(0);
    strike(m); const hp = m.hp; run(0.1); const two = hp - m.hp; expect(two).toBe(dmg('bees')); expect(near.hp).toBe(1e9); expect(two).toBe(skillInfo('bees')!.parts[0].dmg * 2);
    run(1); expect(m.hp).toBe(hp - two); // not one more without another hit: their own does not count
    m.hp = 1e9; const before = runStats().moves.bees.dmg; for (let i = 0; i < 60; i++) { strike(m); tick(STEP); } expect((runStats().moves.bees.dmg - before) / two).toBeCloseTo(1 / B.every, -0.5); expect((runStats().moves.bees.dmg - before) / two).toBeLessThanOrEqual(Math.ceil(1 / B.every));
  });
  it('a roll winds them wherever they are on their ring; not while their spring is fuller than it would get', () => {
    cast('bees'); const [a, b] = machinesOut(); a.left = 1; b.left = B.life; press('roll'); run(0.1); expect([a.loose, b.loose]).toEqual([1, 0]); expect(a.life).toBeCloseTo(B.life * 0.7, 6);
  });
});

describe('铁卫', () => {
  it('walks in front of the hero, on the side they face, and does nothing while they do not attack', () => {
    const q = iron(), m = foe(q.x + 60); run(1); expect(q.x).toBeCloseTo(300 + I.ahead, -0.5); expect(m.hp).toBe(1e9); hero().face = -1; run(1); expect(Math.abs(q.x - (300 - I.ahead))).toBeLessThanOrEqual(4); expect(q.face).toBe(-1);
    press('roll'); run(0.3); expect(q.grab).toBeNull();
  });
  it('as the hero attacks: whoever is within 110 px in front is struck, dragged in by 50 at most, and bound; one behind is not; again after 2 s at the soonest', () => {
    const q = iron(), far = foe(q.x + 105), nigh = foe(q.x + 40), back = foe(q.x - 60), off = foe(q.x + 60, 224 - 45), x = [far.x, nigh.x]; q.next = 0;
    begin('kick'); run(G.wind + 0.03); expect(has(far, 'bind')).toBe(true); expect(dmg('ironGuard')).toBe(skillInfo('ironGuard')!.parts[0].dmg * 2); run(G.time + 0.05);
    expect(x[0] - far.x).toBeCloseTo(G.pull, 0); expect(nigh.x).toBeLessThan(x[1]); expect(nigh.x).toBeGreaterThan(q.x); expect([back.hp, off.hp]).toEqual([1e9, 1e9]); expect([has(back, 'bind'), has(off, 'bind')]).toEqual([false, false]);
    const n = dmg('ironGuard'); for (let t = 0; t < 1.5; t += 0.5) { begin('kick'); run(0.45); } expect(dmg('ironGuard')).toBe(n); run(0.5); begin('kick'); run(0.4); expect(dmg('ironGuard')).toBeGreaterThan(n);
    run(1.5); expect(has(far, 'bind')).toBe(false);
  });
  it('an elite comes half as far; a boss takes the blow and neither moves nor is held', () => {
    const q = iron(), e = foe(q.x + 105, 224, 'golem'), held = (): boolean => has(e, 'bind'); q.next = 0; begin('kick'); let ex = e.x; for (let i = 0; i < 25 && !held(); i++) { ex = e.x; tick(STEP); } run(0.2); expect(e.hp).toBeLessThan(1e9); expect(ex - e.x).toBeCloseTo(G.pull * G.elite, 0);
    fresh(); const p = iron(), b = makeMon('boss', p.x + 90, 224, 'hawk'); go(b, 'act'); Object.assign(b, { inv: 0, hp: 1e6, maxHp: 1e6, cd: 99 }); W.ents.push(b); const bx = b.x; p.next = 0; begin('kick'); run(G.wind + 0.05); const hp = b.hp; expect(hp).toBeLessThan(1e6); expect(has(b, 'bind')).toBe(false); expect(Math.abs(b.x - bx)).toBeLessThan(8);
  });
  it('a 试招 post is struck and stays where it is; somebody high in the air is out of its arms', () => {
    const q = iron(), d = makeMon('dummy', 430, 224), up = foe(420); W.ents.push(d); up.z = 150; up.state = 'air'; up.vz = 200; q.next = 0; begin('kick'); let hit = false; for (let i = 0; i < 24; i++) { tick(STEP); hit ||= d.flash > 0; } expect(hit).toBe(true); expect(d.x).toBe(430); expect(up.hp).toBe(1e9);
  });
  it('a 火枪劫匪\'s bullet and a 傀儡\'s orb stop at it; without it they reach the hero', () => {
    const shoot = (kind: 'gunner' | 'construct', guard: boolean): { lost: number; left: number } => {
      fresh(); setHeroSw({ inv: false }); if (guard) iron(); const m = foe(500, 224, kind); m.face = -1; m.cdir = -1; const hp = hero().hp; let min = hp;
      if (kind === 'gunner') fireShot(m, W.D.monsters.gunner.attacks.shot); else fireOrb(m, W.D.monsters.construct.attacks.orb);
      for (let i = 0; i < 180; i++) { tick(STEP); min = Math.min(min, hero().hp); } return { lost: hp - min, left: W.projs.length };
    };
    for (const k of ['gunner', 'construct'] as const) { expect(shoot(k, false).lost, k).toBeGreaterThan(0); expect(shoot(k, true), k).toEqual({ lost: 0, left: 0 }); }
  });
  it('what comes down from above and a blow up close go past it; so does a bullet on another row', () => {
    setHeroSw({ inv: false }); const q = iron(), hp = hero().hp, m = foe(420, 224, 'imp'); m.face = -1; throwBomb(m, W.D.monsters.imp.attacks.throw); let min = hp; for (let i = 0; i < 120; i++) { tick(STEP); min = Math.min(min, hero().hp); } expect(min).toBeLessThan(hp);
    m.remove = true; q.left = 99; Object.assign(hero(), { hp, inv: 0, state: 'idle' }); const s = foe(318, 224); s.cd = 0; s.face = -1; min = hp; for (let i = 0; i < 180; i++) { tick(STEP); min = Math.min(min, hero().hp); } expect(min).toBeLessThan(hp); s.remove = true; // a real bite, with it standing by
    q.y = 224 - 40; q.rang = -1; const r = foe(500, 224, 'gunner'); r.face = r.cdir = -1; fireShot(r, W.D.monsters.gunner.attacks.shot); q.left = 99; for (let i = 0; i < 3; i++) { q.y = 184; tick(STEP); } expect(q.rang).toBe(-1);
  });
});

describe('超载', () => {
  it('needs a machine out; each goes off once where it is, a 重击, thrown up', () => {
    foe(330); expect(castable('overload')).toBe(false); cast('turret'); expect(castable('overload')).toBe(true);
    fresh(); cast('turret'); const m = foe(344), away = foe(500), hp = m.hp, says = skillInfo('overload')!.parts[0].dmg; begin('overload'); run(O.t + 2 * STEP); expect(hp - m.hp).toBe(says); expect(m.state).toBe('air'); expect(away.hp).toBe(1e9);
    fresh(); cast('turret'); const b = makeMon('boss', 344, 224, 'hawk'); W.ents.push(b); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.inv = 0; begin('overload'); let broke = false; for (let i = 0; i < 20; i++) { tick(STEP); broke ||= b.state === 'interrupted'; } expect(broke).toBe(true);
  });
  it('3 s later as many as before, their springs as they were; a 发条兵 is not among them; meanwhile none of them works, counts or can be called', () => {
    cast('turret'); cast('bees'); cast('ironGuard'); cast('windup'); const m = foe(900); expect(kinds().sort()).toEqual(['bee', 'bee', 'guard', 'turret', 'windup']);
    begin('overload'); run(O.t - 3 * STEP); const was = machinesUp().filter((q) => q.M.kind !== 'windup').map((q) => [q, q.left] as const); run(4 * STEP);
    expect(machinesUp()).toHaveLength(0); expect(machinesOut()).toHaveLength(4); expect(legionNow()).toBe(0); expect([castable('rally'), castable('overload')]).toEqual([false, false]);
    const left = was.map(([q]) => q.left); m.x = 360; strike(m); const hp = m.hp; run(2); expect(m.hp).toBe(hp);
    expect(was.map(([q]) => q.left)).toEqual(left); was.forEach(([q, l]) => { expect(l - q.left).toBeLessThan(5 * STEP); });
    m.remove = true; run(O.back - 2 + 0.1); expect(machinesUp()).toHaveLength(4); expect(legionNow()).toBe(4); was.forEach(([q, l]) => { expect(l - q.left).toBeLessThan(0.3); });
  });
  it('comes along in pieces into a new room and is whole there', () => {
    endDojo(); Object.assign(save, newSave('gunner'), { started: true, lv: 30, cleared: 5, branch: 'clock' }); game.dungeon = 0; resetRun(); W.ents.length = 0; Object.assign(save, { skills: undefined });
    save.bar[13] = 'turret'; cast('turret'); const q = machinesOut()[0]; q.off = 0.5; enterRoom(1); expect(machinesOut()).toEqual([q]); expect(machinesUp()).toHaveLength(0); run(0.7); expect(machinesUp()).toEqual([q]); resetRun(); expect(machinesOut()).toHaveLength(0);
  });
});

describe('齐射 with all of them', () => {
  it('a 旋翼蜂 dives, a 铁卫 rushes up and strikes, each once; one 重击 in the whole of it', () => {
    cast('bees'); cast('ironGuard'); run(0.5); const m = foe(520), P = skillInfo('rally')!.parts; cast('rally'); run(0.9);
    const by = (name: string): number => P.find((p) => p.part === name)!.dmg; expect(dmg('rally')).toBe(2 * by('旋翼蜂') + by('铁卫')); expect(1e9 - m.hp).toBe(dmg('rally'));
    expect([R.bee.mult, R.guard.blast.mult]).toEqual([P.find((p) => p.part === '旋翼蜂')!.mult, P.find((p) => p.part === '铁卫')!.mult]);
    run(1.5); expect(Math.abs(machinesOut().find((q) => q.M.kind === 'guard')!.x - 346)).toBeLessThanOrEqual(4); // and back in front of the hero
  });
  it('the first of them breaks a wind-up, with only 旋翼蜂 or only a 铁卫 out too', () => {
    for (const k of ['bees', 'ironGuard']) { fresh(); cast(k); const b = makeMon('boss', 420, 224, 'hawk'); W.ents.push(b); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.inv = 0; begin('rally'); let broke = false; for (let i = 0; i < 50; i++) { if (b.state === 'wind') b.st = 0; tick(STEP); broke ||= b.state === 'interrupted'; } expect(broke, k).toBe(true); }
  });
});

describe('a long fight, the bots, the words', () => {
  it('all of them for a minute, the enemies coming and going: nothing breaks, nobody leaves the room', () => {
    overrideRandom(null); setHeroSw({ noCd: true, infMp: true }); const ks = ['bees', 'ironGuard', 'turret', 'windup', 'rally', 'atk', 'overload', 'roll', 'kick'] as const;
    for (let i = 0; i < 3600; i++) {
      if (i % 24 === 0) press(ks[(i / 24) % ks.length] as 'atk'); if (i % 200 === 0) { const m = foe(80 + (i * 37) % 700, 200 + (i % 60)); m.hp = 300; } if (i % 300 === 0) hero().face *= -1; tick(STEP);
      for (const q of machinesOut()) expect(Number.isFinite(q.x + q.y + q.z + q.left)).toBe(true); for (const m of W.ents) if (!m.dead) expect(m.x).toBeGreaterThanOrEqual(0);
    }
    for (const k of ['bees', 'ironGuard', 'overload', 'rally']) expect(dmg(k), k).toBeGreaterThan(0);
  });
  it('the bot sets them down with somebody ahead, and calls 超载 with three out and two of them at somebody', () => {
    for (const k of Object.keys(S)) if (!['bees', 'ironGuard', 'overload'].includes(k)) hero().cds[k] = 99; hero().mp = 1e4;
    expect(gunPick(hero())).toBeNull(); const m = foe(420); expect(gunPick(hero())).toBe('bees'); hero().cds.bees = 9; expect(gunPick(hero())).toBe('ironGuard'); hero().cds.ironGuard = 9; expect(gunPick(hero())).toBeNull();
    cast('bees'); cast('turret'); hero().cds.bees = hero().cds.turret = 9; m.x = 700; expect(gunPick(hero())).toBeNull(); m.x = 340; expect(gunPick(hero())).toBe('overload');
  });
  it('the info says what docs/STORY.md says', () => {
    const text = (k: 'bees' | 'ironGuard' | 'overload'): string[] => skillInfo(k)!.lines.map((l) => l.text);
    expect(text('bees')).toEqual(expect.arrayContaining(['放出 2 架小飞机绕着你转。', '你打中一下，它们各补一枪。', '发条走 12 秒，走完散架。']));
    expect(text('ironGuard')).toEqual(expect.arrayContaining(['一个大块头走在你前面。', '你出手时，它把前面的敌人揽过来。', '替你挡飞过来的子弹和光弹。', '发条走 15 秒，走完散架。', '霸体：整个动作']));
    expect(text('overload')).toEqual(expect.arrayContaining(['场上所有机械就地炸开。', '3 秒以后，原地重新拼好。', '场上没有机械，放不出来。']));
  });
});
