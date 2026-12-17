// BACKLOG 132 (SPEC M5 6. and 套装总表): 黄铜 (弧光斩) and 晨曦 (挑天斩). Each count (2, 3, 5) works, one piece fewer does
// not; 黄铜 5 件's three waves (their paths, each stopping at the first enemy and bursting: 0.97 of the radius in, 1.03
// out; 光剑's 百分比掉血 on the waves, not the bursts; 剑域's swords from each wave; 统领's fan); 晨曦 5 件's pillar (the drag:
// a mob to its edge, an elite half way, a boss not at all; the lift; a large boss only pushed back; it interrupts a
// boss wind-up; the move as long as before); the skill info's cooldowns and parts are the fight's.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setAttrs, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { setWeapon } from '../../src/logic/saint';
import { setsNow, skillCd } from '../../src/logic/sets';
import { draggedNow, isPillar, pillarNow, PILLAR_FADE } from '../../src/logic/setForms';
import { waveDepth } from '../../src/logic/projectiles';
import { awakeInfo } from '../../src/logic/awake';
import { fieldLook } from '../../src/logic/swordField';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { gearSkillLines } from '../../src/logic/gearInfo';
import type { Mon, WaveProj } from '../../src/logic/types';

const SK = DEFAULT_DATA.skills;
const BRASS = ['黄铜铆钉甲', '黄铜齿轮护腿', '黄铜护目盔', '黄铜弹簧靴', '黄铜发条手甲'];
const DAWN = ['晨曦祷甲', '晨曦圣纹护腿', '晨曦冠盔', '晨曦朝圣靴', '晨曦执灯手套'];
/** 晨曦 5 件's pillar multiplier (data/sets.json; 2.6 → 2.1 in BACKLOG 138's 修炼场 equipment table). */
const SETS_DAWN_MULT = (): number => (DEFAULT_DATA.sets.dawn.bonus['5'] as { pillar: { mult: number } }).pillar.mult;
const hero = () => W.hero!;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function put(...names: string[]): void {
  for (const n of names) { save.bag.push({ id: id(n), lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id(n)].slot] = save.bag.length - 1; }
}
function fresh(b: BranchId | null = null): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(132); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; });

function mon(dx: number, kind: 'skeleton' | 'golem' | 'boss' = 'skeleton', dy = 0, boss = 'hawk'): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? boss : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
/** Holds the monsters still where they are (x and row; `lift` lets them rise). */
const pin = (ms: Mon[], at: [number, number][], lift = false): void => ms.forEach((m, i) => { m.x = at[i][0]; m.y = at[i][1]; m.vx = 0; m.vy = 0; if (!lift) { m.z = 0; m.vz = 0; m.state = 'idle'; } m.cd = 99; });
function held(n: number, ms: Mon[], at: [number, number][]): void { for (let i = 0; i < n; i++) { pin(ms, at); tick(STEP); } pin(ms, at); }
function start(k: SkillKey, n = 30): void { press(k); for (let i = 0; i < n && hero().mkey !== k; i++) tick(STEP); }
const settle = (): void => { for (let i = 0; i < 400 && hero().state === 'move'; i++) tick(STEP); };
const hits = (m: Mon): number => W.nums.filter((x) => x.ref === m && (x.kind === 'dmg' || x.kind === 'crit')).length;
const dmgs = (m: Mon): number[] => W.nums.filter((x) => x.ref === m && (x.kind === 'dmg' || x.kind === 'crit')).map((x) => Number(x.v));
const waves = (): WaveProj[] => W.projs.filter((p) => p.k === 'wave') as WaveProj[];
/**
 * One enemy on each wave's path, where it meets it (the room is ±36 deep: the outer two 130 px out, ≈32 off the row; the
 * middle one 250 out, its burst far from them), and one 60 px behind the middle one.
 */
function fanAt(): [number, number][] {
  const h = hero(), x0 = h.x + 16, off = 0.3 * (130 - 22);
  return [[x0 + 130, h.y - off], [x0 + 250, h.y], [x0 + 130, h.y + off], [x0 + 310, h.y]];
}
const foes = (at: [number, number][]): Mon[] => at.map(([x, y]) => mon(x - hero().x, 'skeleton', y - hero().y));
/** Casts 弧光斩 and runs until its waves are out. */
function arcOut(): WaveProj[] { start('arc'); for (let i = 0; i < 40 && !waves().length; i++) tick(STEP); return waves(); }

describe('黄铜 (弧光斩)', () => {
  it('2 件: the cooldown × 0.8 (5 → 4), in the fight and the info; 1 件 none', () => {
    put(BRASS[0]); expect(setsNow().brass).toEqual({ n: 1, on: 0 }); expect(skillCd('arc', 5)).toBe(5);
    put(BRASS[1]); expect(skillCd('arc', 5)).toBeCloseTo(4, 9);
    start('arc'); expect(hero().cds.arc).toBeCloseTo(4, 1);
    expect(skillInfo('arc')!.cd).toBeCloseTo(4, 9);
  });
  it('3 件: the wave flies 480 (320 × 1.5) and reaches 23.4 off its row (18 × 1.3); 2 件 as before (an enemy 400 out and one 21 off the row)', () => {
    for (const n of [2, 3]) {
      fresh(); put(...BRASS.slice(0, n)); const h = hero();
      const at: [number, number][] = [[h.x + 16 + 400, h.y], [h.x + 100, h.y + 21]], ms = at.map(([x, y]) => mon(x - h.x, 'skeleton', y - h.y));
      const [w] = arcOut();
      expect(w.life * Math.abs(w.vx)).toBeCloseTo(n === 3 ? 480 : 320, 6);
      expect(waveDepth(w)).toBeCloseTo(n === 3 ? 23.4 : 18, 6);
      held(90, ms, at);
      expect(ms.map((m) => m.hp < m.maxHp)).toEqual(n === 3 ? [true, true] : [false, false]); // (by HP: the near one's number is long gone)
    }
  });
  describe('5 件: three waves', () => {
    it('the middle one straight, the outer two 30 px off the row per 100 px flown; each × 0.8; 4 件 one wave', () => {
      put(...BRASS.slice(0, 4)); expect(arcOut()).toHaveLength(1);
      fresh(); put(...BRASS); const h = hero(), ws = arcOut();
      expect(ws).toHaveLength(3);
      const sp = SK.arc.wave!.speed;
      expect(ws.map((w) => w.vy ?? 0).sort((a, b) => a - b)).toEqual([-0.3 * sp, 0, 0.3 * sp]);
      for (const w of ws) { expect(w.h.mult).toBeCloseTo(SK.arc.wave!.mult! * 0.8, 9); expect(w.burst).toBeTruthy(); }
      // after 100 px of flight the outer ones are 30 px off
      const x0 = ws[0].x, y0 = ws.map((w) => w.y); for (let i = 0; i < 60 && Math.abs(ws[0].x - x0) < 100; i++) tick(STEP);
      const dx = Math.abs(ws[0].x - x0);
      ws.forEach((w, i) => expect(Math.abs(w.y - y0[i])).toBeCloseTo((w.vy ? 0.3 : 0) * dx, 6));
      void h;
    });
    it('each wave strikes the first enemy on its path and bursts there; it stops (the one behind, out of the burst, untouched)', () => {
      put(...BRASS); const at = fanAt(), ms = foes(at);
      arcOut(); held(60, ms, at);
      expect(ms.map(hits)).toEqual([2, 2, 2, 0]); // the wave and its burst on each; nothing reaches the one 60 px behind
      expect(waves()).toHaveLength(0);
      // the burst × 1.6 against the wave × 2.6 × 0.8 (no defense, no crit)
      const [a, b] = dmgs(ms[1]); expect(b / a).toBeCloseTo(1.6 / (2.6 * 0.8), 1);
    });
    it('the burst: 0.97 of its radius in, 1.03 out (around the one struck)', () => {
      put(...BRASS); setAttrs({ patk: 50000 }); const h = hero(), x = h.x + 16 + 250, r = 40;
      const at: [number, number][] = [[x, h.y], [x + 0.97 * r, h.y], [x - 0.97 * r * 0.6, h.y + 0.97 * r * 0.8], [x + 1.03 * r * 0.6, h.y - 1.03 * r * 0.8]];
      const ms = foes(at);
      arcOut(); held(60, ms, at);
      expect(ms.map(hits)).toEqual([2, 1, 1, 0]);
      const [a, b] = dmgs(ms[0]); expect(b / a).toBeCloseTo(1.6 / (2.6 * 0.8), 2);
    });
    it('facing left too: the one struck is thrown on the way the wave flew, not back at the hero', () => {
      for (const face of [1, -1]) {
        fresh(); put(...BRASS); const h = hero(); h.face = face; const m = mon(face * 150); m.km = 1;
        arcOut(); for (let i = 0; i < 60 && m.hp === m.maxHp; i++) tick(STEP);
        expect(m.hp).toBeLessThan(m.maxHp);
        expect(Math.sign(m.vx)).toBe(face);
      }
    });
    it('the burst grows with 技能范围 (+50%: 0.97 × 60 in)', () => {
      put(...BRASS); setAttrs({ range: 0.5 }); const h = hero(), x = h.x + 16 + 250;
      const at: [number, number][] = [[x, h.y], [x + 0.97 * 60, h.y]], ms = foes(at);
      arcOut(); held(60, ms, at);
      expect(ms.map(hits)).toEqual([2, 1]);
    });
    it('光剑 in hand: the three waves carry 百分比掉血, the bursts do not', () => {
      fresh('saint'); setWeapon('light'); put(...BRASS); const at = fanAt().slice(0, 3), ms = foes(at);
      arcOut(); held(60, ms, at);
      for (const m of ms) expect(W.nums.filter((n) => n.ref === m && n.kind === 'pct')).toHaveLength(1);
      for (const m of ms) expect(hits(m)).toBe(2);
    });
    it('in 剑域 each wave sends flying swords (at all three enemies); with 统领降临 he sends his own fan', () => {
      fresh('saint'); put(...BRASS); const h = hero(); h.cds.swordField = 0; start('swordField'); settle(); expect(awakeInfo()?.id).toBe('swordField');
      for (let i = 0; i < 60 && fieldLook().flying.length; i++) tick(STEP);
      const at = fanAt().slice(0, 3), ms = foes(at);
      const aimed = new Set<Mon>();
      start('arc'); for (let i = 0; i < 120; i++) { pin(ms, at); tick(STEP); for (const f of fieldLook().flying) aimed.add(f.m); }
      expect(ms.every((m) => aimed.has(m))).toBe(true);

      fresh('rune'); put(...BRASS); const g = hero(); g.cds.commander = 0; start('commander'); settle(); expect(awakeInfo()?.id).toBe('commander');
      W.projs = []; start('arc');
      for (let i = 0; i < 60; i++) tick(STEP);
      expect(W.projs.filter((p) => p.k === 'wave' && (p as WaveProj).merge === 'lord' && (p as WaveProj).burst).length).toBe(3);
    });
  });
});

describe('晨曦 (挑天斩)', () => {
  it('2 件: the cooldown × 0.7 (3 → 2.1), in the fight and the info; 1 件 none', () => {
    put(DAWN[0]); expect(skillCd('rise', 3)).toBe(3);
    put(DAWN[1]); expect(skillCd('rise', 3)).toBeCloseTo(2.1, 9);
    start('rise'); expect(hero().cds.rise).toBeCloseTo(2.1, 1);
    expect(skillInfo('rise')!.cd).toBeCloseTo(2.1, 9);
  });
  it('3 件: the hit reaches 72 forward (48 × 1.5); 2 件 48', () => {
    for (const n of [2, 3]) {
      fresh(); put(...DAWN.slice(0, n)); const h = hero();
      start('rise'); expect(h.move!.hits![0].box[1]).toBeCloseTo(n === 3 ? 72 : 48, 9);
    }
  });
  describe('5 件: the pillar', () => {
    it('40 px ahead, 56 wide, ±24 deep; the move as long as before; 4 件 no pillar', () => {
      put(...DAWN.slice(0, 4)); start('rise'); expect(isPillar(hero().move)).toBe(false); expect(pillarNow()).toBeNull();
      fresh(); put(...DAWN); const h = hero(); start('rise'); tick(STEP);
      expect(isPillar(h.move)).toBe(true); expect(h.move!.dur).toBe(SK.rise.dur);
      const p = pillarNow()!; expect(p.x).toBeCloseTo(h.x + 40, 6); expect(p.w).toBe(56); expect(p.depth).toBe(24);
      expect(h.move!.hits).toEqual([expect.objectContaining({ t: 0.15, box: [12, 68, 24, 0, 90], mult: SETS_DAWN_MULT(), lift: 340, heavy: true })]);
    });
    it('技能范围 widens it around the same spot, 40 px ahead (BACKLOG 138): what is drawn is what hits', () => {
      fresh(); setAttrs({ range: 3 }); put(...DAWN); const h = hero(); start('rise'); tick(STEP);
      const p = pillarNow()!, w = 56 * 4;
      expect(p.x).toBeCloseTo(h.x + 40, 6); expect(p.w).toBeCloseTo(w, 6);
      const box = h.move!.hits![0].box;
      expect(box[0]).toBeCloseTo(40 - w / 2, 6); expect(box[1]).toBeCloseTo(40 + w / 2, 6); expect(box[2]).toBeCloseTo(p.depth, 6);
    });
    it('drags the enemies around it to its edge (a mob all the way, an elite half, a boss not at all; not past 110), then lifts them', () => {
      put(...DAWN); const h = hero();
      const mob = mon(40 + 100); mob.lm = 1; const elite = mon(40 - 90, 'golem'), boss = mon(40 + 105, 'boss', 10), far = mon(40 + 130);
      const x0 = h.x, ex = elite.x;
      start('rise'); tick(STEP);
      expect(draggedNow().map((d) => [d.m, d.k])).toEqual([[mob, 1], [elite, 0.5], [boss, 0]]);
      for (let i = 0; i < 8; i++) tick(STEP); // the 0.15 s drag
      const px = x0 + 40;
      expect(Math.abs(mob.x - (px + 28))).toBeLessThan(2);
      expect(Math.abs(elite.x - (ex + (px - 28 - ex) * 0.5))).toBeLessThan(2);
      expect(boss.x - (px + 28)).toBeGreaterThan(60); // nowhere near the edge
      for (let i = 0; i < 10; i++) tick(STEP);
      expect(hits(mob)).toBe(1); expect(mob.z).toBeGreaterThan(0); // up it goes
      expect(hits(far)).toBe(0);
    });
    it('a large boss is only pushed back, not lifted', () => {
      put(...DAWN); const h = hero(); const b = mon(40, 'boss', 0); const bx = b.x;
      start('rise'); for (let i = 0; i < 20; i++) tick(STEP);
      expect(hits(b)).toBe(1); expect(b.z).toBe(0); expect(b.x).toBeGreaterThan(bx);
      void h;
    });
    it('heavy: it interrupts a boss wind-up', () => {
      put(...DAWN); const b = mon(40, 'boss', 0);
      b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0];
      start('rise'); for (let i = 0; i < 12 && b.state === 'wind'; i++) { b.st = 0; tick(STEP); }
      expect(b.state).toBe('interrupted');
    });
    it('cancelled (or over), the pillar fades for 0.2 s instead of snapping off', () => {
      put(...DAWN); const h = hero(); mon(40 + 100);
      start('rise'); for (let i = 0; i < 4; i++) tick(STEP); // inside the drag
      press('back'); for (let i = 0; i < 40 && h.mkey === 'rise'; i++) tick(STEP); // cancelled once it can be (0.3 s)
      expect(h.mkey).not.toBe('rise');
      const p = pillarNow(); expect(p).not.toBeNull(); expect(p!.fade).toBeGreaterThan(0.8);
      for (let i = 0; i < Math.round(PILLAR_FADE / STEP) + 2; i++) tick(STEP);
      expect(pillarNow()).toBeNull();
    });
    it('is the skill itself: one use, its damage under 挑天斩', () => {
      put(...DAWN); const m = mon(40);
      start('rise'); settle();
      expect(runStats().moves.rise.uses).toBe(1); expect(hits(m)).toBe(1);
      expect(runStats().moves.rise.dmg).toBeGreaterThan(0);
    });
  });
});

describe('the skill info', () => {
  it('黄铜 5 件: 3 waves of 208% and 炸开 160%; the set line', () => {
    put(...BRASS);
    const p = skillInfo('arc')!.parts.map((x) => [x.part, x.mult, x.n]);
    expect(p).toContainEqual(['伤害', 2.6 * 0.8, 3]);
    expect(p).toContainEqual(['炸开', 1.6, 1]);
    expect(gearSkillLines('arc').join()).toContain('「黄铜」5 件');
  });
  it('晨曦 5 件: 光柱 (its data multiplier) in place of the hit', () => {
    put(...DAWN);
    const p = skillInfo('rise')!.parts.map((x) => [x.part, x.mult]);
    expect(p).toEqual([['光柱', SETS_DAWN_MULT()]]);
    fresh(); expect(skillInfo('rise')!.parts.map((x) => [x.part, x.mult])).toEqual([['伤害', 2.2]]);
  });
});
