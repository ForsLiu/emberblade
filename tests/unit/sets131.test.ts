// BACKLOG 131 (SPEC M5 6. and 套装总表): 巡夜者 (坠星斩) and 灰烬 (旋刃). Each count (2, 3, 5) works, one piece fewer does
// not; 巡夜者 5 件's stomps (two presses, not a third, not after the window; each ring strikes each enemy once, 0.97 in and
// 1.03 out); 灰烬 5 件's walk and finisher (pull: a mob all the way, an elite half, a boss not at all); the new moves'
// 霸体 as statusOf says (also at +50% speeds); 剑域's swords and 统领's 亡灵版本 from the new moves; the skill info's
// cooldown and parts are the fight's.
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
import { heroSpeeds } from '../../src/logic/pace';
import { setsNow, skillCd } from '../../src/logic/sets';
import { setFxOf, stompPick, stompsLeft, setParts, pulledNow } from '../../src/logic/setMoves';
import { statusOf, inSpan } from '../../src/logic/status';
import { awakeInfo } from '../../src/logic/awake';
import { fieldLook } from '../../src/logic/swordField';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { gearSkillLines } from '../../src/logic/gearInfo';
import type { Mon } from '../../src/logic/types';

const SETS = DEFAULT_DATA.sets;
const NW = ['巡夜者的油布大衣', '巡夜者的绑腿', '巡夜者的风帽', '巡夜者的夜行靴', '巡夜者的提灯手套'];
const ASH = ['灰烬鳞甲', '灰烬裹腿', '灰烬兜帽', '灰烬软靴', '灰烬手甲'];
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
  fixSeed(131); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 600; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; });

function mon(dx: number, kind: 'skeleton' | 'golem' | 'boss' = 'skeleton', dy = 0): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
/** Holds the monsters still where they are: no walking, no knockback drift between checks. */
const pin = (ms: Mon[], at: [number, number][]): void => ms.forEach((m, i) => { m.x = at[i][0]; m.y = at[i][1]; m.vx = 0; m.vy = 0; m.z = 0; m.vz = 0; m.state = 'idle'; m.cd = 99; });
const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
/** Presses `k` and runs until the hero is in that move (or `n` steps). */
function start(k: SkillKey, n = 30): void {
  press(k); for (let i = 0; i < n && hero().mkey !== k; i++) tick(STEP);
}
/** Casts 坠星斩 and runs until it lands (the stomp window opens). */
function meteorLand(): void {
  const h = hero(); h.cds.meteor = 0; start('meteor'); expect(h.mkey).toBe('meteor');
  for (let i = 0; i < 200 && !h.slammed; i++) tick(STEP);
  expect(h.slammed).toBe(true);
}
/** Presses 坠星斩 and runs until stomp `i` has started (at most `n` steps). */
function stomp(i: number, n = 60): void {
  const h = hero(); press('meteor');
  for (let j = 0; j < n && (setFxOf(h.move) as { i?: number } | null)?.i !== i; j++) tick(STEP);
}
/** Clears the slam's shock waves still flying (they would strike the enemies placed for a ring). */
const noWaves = (): void => { W.projs = W.projs.filter((p) => p.k !== 'gwave'); };
/** Runs `n` steps holding `ms` where `at` puts them. */
function held(n: number, ms: Mon[], at: [number, number][]): void { for (let i = 0; i < n; i++) { pin(ms, at); tick(STEP); } pin(ms, at); }
/** Runs until the hero is free again. */
const settle = (): void => { for (let i = 0; i < 400 && hero().state === 'move'; i++) tick(STEP); };
const hits = (m: Mon): number => W.nums.filter((x) => x.ref === m && (x.kind === 'dmg' || x.kind === 'crit')).length;

describe('巡夜者 (坠星斩)', () => {
  it('2 件: the cooldown × 0.75 (9 → 6.75), in the fight and in the skill info; 1 件 none', () => {
    put(NW[0]); expect(setsNow().nightwatch).toEqual({ n: 1, on: 0 });
    expect(skillCd('meteor', 9)).toBe(9);
    put(NW[1]); expect(setsNow().nightwatch.on).toBe(2);
    expect(skillCd('meteor', 9)).toBeCloseTo(6.75, 9);
    start('meteor'); expect(hero().cds.meteor).toBeCloseTo(6.75 - STEP * 0, 1);
    expect(skillInfo('meteor')!.cd).toBeCloseTo(6.75, 9);
  });
  it('3 件: the shock waves travel 255 px (170 × 1.5); an enemy 240 px past the wave\'s start struck with 3, not with 2', () => {
    for (const n of [2, 3]) {
      fresh(); put(...NW.slice(0, n)); const h = hero(); meteorLand();
      const ws = W.projs.filter((p) => p.k === 'gwave') as { life: number; vx: number; x: number }[];
      expect(ws).toHaveLength(2);
      for (const w of ws) expect(w.life * Math.abs(w.vx)).toBeCloseTo(n === 3 ? 255 : 170, 6);
      const at: [number, number][] = [[h.x + 20 + 240, h.y]], m = mon(at[0][0] - h.x); held(90, [m], at);
      expect(hits(m)).toBe(n === 3 ? 1 : 0);
    }
  });
  describe('5 件: the stomps', () => {
    beforeEach(() => put(...NW));
    it('two presses after the landing, each a ring; the third does nothing; no mana, the cooldown stays the first one\'s', () => {
      const h = hero(); meteorLand();
      const mp = h.mp, cd = h.cds.meteor;
      expect(stompsLeft('meteor')).toBe(2);
      stomp(0); expect(setFxOf(h.move)).toEqual({ kind: 'stomp', i: 0 });
      settle();
      stomp(1); expect(setFxOf(h.move)).toEqual({ kind: 'stomp', i: 1 });
      settle();
      expect(stompsLeft('meteor')).toBe(0);
      press('meteor'); steps(0.1); expect(h.state).not.toBe('move');
      expect(h.mp).toBeGreaterThanOrEqual(mp); // only the regen: the stomps cost nothing
      expect(h.cds.meteor).toBeGreaterThan(0); // still the first cast's cooldown, running down
      expect(h.cds.meteor).toBeLessThan(cd);
      expect(runStats().moves.meteor.uses).toBe(1); // the stomps are not more uses
    });
    it('the second press comes straight out of the first stomp once it can cancel (0.24 s)', () => {
      const h = hero(); meteorLand(); stomp(0);
      expect(setFxOf(h.move)?.kind).toBe('stomp');
      press('meteor');
      let t = -1; for (let i = 0; i < 40; i++) { tick(STEP); if ((setFxOf(h.move) as { i?: number } | null)?.i === 1) { t = i; break; } }
      expect(t).toBeGreaterThanOrEqual(0);
    });
    it('no stomp 0.8 s after the landing', () => {
      const h = hero(); meteorLand(); settle(); steps(0.85);
      expect(stompsLeft('meteor')).toBe(0);
      press('meteor'); steps(0.1);
      expect(setFxOf(h.move)).toBeNull();
    });
    it('4 件: no stomp at all', () => {
      fresh(); put(...NW.slice(0, 4)); const h = hero(); meteorLand();
      expect(stompsLeft('meteor')).toBe(0);
      press('meteor'); steps(0.3);
      expect(setFxOf(h.move)).toBeNull();
    });
    it('the rings: 110 then 150 (depth × 0.35); 0.97 in struck, 1.03 out not; each ring each enemy once; × 2.0 and 2.6', () => {
      fresh(null); put(...NW); setAttrs({ patk: 50000 }); const h = hero(); // no 连斩心得 between the two rings; big numbers, so rounding stays small
 meteorLand(); settle(); noWaves();
      const x0 = h.x, y0 = h.y;
      const at: [number, number][] = [[x0 + 0.97 * 110, y0], [x0 - 1.03 * 110, y0], [x0 + 0.97 * 150, y0], [x0 + 20, y0 + 0.97 * 110 * 0.35], [x0 + 20, y0 + 1.03 * 150 * 0.35]];
      const ms = at.map(([x, y]) => mon(x - h.x, 'skeleton', y - h.y)); pin(ms, at);
      W.nums = [];
      stomp(0); held(30, ms, at);
      expect(ms.map(hits)).toEqual([1, 0, 0, 1, 0]);
      const before = ms.map((m) => m.maxHp - m.hp);
      settle(); stomp(1); held(30, ms, at);
      expect(ms.map(hits)).toEqual([2, 1, 1, 2, 0]);
      // × 2.6 against × 2.0 on the same enemy (no defense, no crit)
      const d1 = before[0], d2 = ms[0].maxHp - ms[0].hp - d1;
      expect(d2 / d1).toBeCloseTo(2.6 / 2.0, 2);
    });
    it('the ring grows with 技能范围 (+50%: 0.97 × 165 struck)', () => {
      setAttrs({ range: 0.5 }); const h = hero(); meteorLand(); settle(); noWaves();
      const at: [number, number][] = [[h.x + 0.97 * 165, h.y], [h.x - 1.03 * 165, h.y]]; const ms = at.map(([x]) => mon(x - h.x)); pin(ms, at);
      stomp(0); held(30, ms, at);
      expect(ms.map(hits)).toEqual([1, 0]);
    });
    it('霸体 the whole stomp, as statusOf says (and at +50% attack and cast speed)', () => {
      for (const sp of [0, 0.5]) {
        fresh(); put(...NW); if (sp) setAttrs({ aspd: sp, cspd: sp });
        const h = hero(); meteorLand(); settle(); stomp(0);
        const st = SETS.nightwatch.bonus['5']!.stomp as { armor: [number, number] };
        let n = 0;
        while (h.state === 'move' && setFxOf(h.move)) { expect(statusOf(h)).toBe(inSpan(st.armor, h.mt) ? 'armor' : null); expect(statusOf(h)).toBe('armor'); n++; tick(STEP); }
        expect(n).toBeGreaterThan(sp ? 8 : 14);
      }
    });
    it('in 剑域 the ring sends flying swords; with 统领降临 he stomps his own (亡灵版本)', () => {
      const h = hero(); h.cds.swordField = 0; start('swordField'); settle(); expect(awakeInfo()?.id).toBe('swordField');
      meteorLand(); settle(); noWaves(); for (let i = 0; i < 60 && fieldLook().flying.length; i++) tick(STEP);
      const m = mon(80), at: [number, number][] = [[m.x, m.y]];
      expect(fieldLook().flying).toHaveLength(0);
      stomp(0); held(20, [m], at);
      expect(hits(m)).toBe(1);
      expect(fieldLook().flying.length).toBeGreaterThan(0);

      fresh('rune'); put(...NW); const g = hero(); g.cds.commander = 0; start('commander'); settle(); expect(awakeInfo()?.id).toBe('commander');
      meteorLand(); settle(); noWaves(); steps(0.3);
      const m2 = mon(80), at2: [number, number][] = [[m2.x, m2.y]];
      W.nums = [];
      stomp(0); held(60, [m2], at2);
      expect(W.nums.filter((x) => x.src === 'lord').length).toBeGreaterThan(0);
    });
    it('the bots press it again: after the landing stompPick names 坠星斩 until both stomps are used', () => {
      const h = hero(); expect(stompPick(h)).toBeNull();
      meteorLand(); expect(stompPick(h)).toBe('meteor');
      stomp(0); settle(); expect(stompPick(h)).toBe('meteor');
      stomp(1); settle(); expect(stompPick(h)).toBeNull();
    });
  });
});

describe('灰烬 (旋刃)', () => {
  it('2 件: the cooldown × 0.8 (7 → 5.6), in the fight and the info; 1 件 none', () => {
    put(ASH[0]); expect(skillCd('spin', 7)).toBe(7);
    put(ASH[1]); expect(skillCd('spin', 7)).toBeCloseTo(5.6, 9);
    start('spin'); expect(hero().cds.spin).toBeCloseTo(5.6, 1);
    expect(skillInfo('spin')!.cd).toBeCloseTo(5.6, 9);
  });
  it('3 件: the box × 1.25 front, back and depth (an enemy 21 px off the row: out with 2, in with 3)', () => {
    put(...ASH.slice(0, 2));
    for (const n of [2, 3]) {
      fresh(); put(...ASH.slice(0, n)); const h = hero();
      const m = mon(20, 'skeleton', 21), at: [number, number][] = [[m.x, m.y]];
      start('spin'); expect(h.move!.multi!.box).toEqual(n === 3 ? [-42.5, 47.5, 22.5, 0, 44] : [-34, 38, 18, 0, 44]);
      held(90, [m], at); expect(hits(m) > 0).toBe(n === 3);
    }
  });
  it('5 件: it walks at the hero\'s walk (and their movement speed); 4 件 at 60', () => {
    put(...ASH.slice(0, 4)); const h = hero();
    start('spin'); keys.ArrowRight = true; tick(STEP); tick(STEP); expect(h.vx).toBeCloseTo(60, 6);
    keys.ArrowRight = false; fresh(); put(...ASH); setAttrs({ ms: 0.3 }); const g = hero();
    start('spin'); keys.ArrowRight = true; tick(STEP); tick(STEP); keys.ArrowRight = false;
    expect(heroSpeeds().ms).toBeGreaterThanOrEqual(0.3);
    expect(g.vx).toBeCloseTo(W.D.hero.walk * (1 + heroSpeeds().ms), 6);
  });
  it('5 件: when it ends, the finisher pulls (a mob to 30 px in front, an elite half way, a boss not at all) and cuts', () => {
    put(...ASH); const h = hero();
    start('spin');
    const mob = mon(80), elite = mon(-80, 'golem'), boss = mon(85, 'boss', 10), far = mon(200); // inside the pull's range (90, BACKLOG 138)
    const ms = [mob, elite, boss, far], at = ms.map((m): [number, number] => [m.x, m.y]);
    for (let i = 0; i < 400 && !setFxOf(h.move); i++) { pin(ms, at); tick(STEP); }
    pin(ms, at); for (const m of ms) m.km = 0;
    expect(setFxOf(h.move)?.kind).toBe('finish');
    const x0 = h.x, ex = elite.x;
    W.nums = [];
    const tgt = x0 + h.face * 30;
    tick(STEP);
    expect(pulledNow().map((p) => [p.m, p.k])).toEqual([[mob, 1], [elite, 0.5], [boss, 0]]); // not the one 200 px off
    for (let i = 0; i < 9; i++) tick(STEP); // the pull's 0.15 s
    expect(Math.abs(mob.x - tgt)).toBeLessThan(3);
    expect(Math.abs(elite.x - (ex + (tgt - ex) * 0.5))).toBeLessThan(3);
    for (let i = 0; i < 40 && setFxOf(h.move); i++) tick(STEP);
    expect(hits(mob)).toBe(1);
    expect(runStats().moves.spin.uses).toBe(1);
  });
  it('5 件: cancelled into another skill, no finisher; 4 件 none', () => {
    put(...ASH); const h = hero(); start('spin');
    for (let i = 0; i < 400 && h.mt < 1.21; i++) tick(STEP);
    press('rise'); steps(0.05); expect(h.mkey).toBe('rise'); settle();
    expect(setFxOf(h.move)).toBeNull();
    fresh(); put(...ASH.slice(0, 4)); const g = hero(); start('spin');
    for (let i = 0; i < 400 && g.mkey === 'spin'; i++) { tick(STEP); expect(setFxOf(g.move)).toBeNull(); }
  });
  it('霸体 the whole finisher, as statusOf says (and at +50% attack and cast speed)', () => {
    for (const sp of [0, 0.5]) {
      fresh(); put(...ASH); if (sp) setAttrs({ aspd: sp, cspd: sp });
      const h = hero(); start('spin');
      for (let i = 0; i < 400 && !setFxOf(h.move); i++) tick(STEP);
      const f = SETS.ash.bonus['5']!.finish as { armor: [number, number] };
      let n = 0;
      while (h.state === 'move' && setFxOf(h.move)) { expect(statusOf(h)).toBe(inSpan(f.armor, h.mt) ? 'armor' : null); expect(statusOf(h)).toBe('armor'); n++; tick(STEP); }
      expect(n).toBeGreaterThan(sp ? 8 : 14);
    }
  });
  it('5 件 with 统领降临: the finisher\'s cut brings his 亡灵版本', () => {
    fresh('rune'); put(...ASH); const h = hero(); h.cds.commander = 0; start('commander'); settle();
    start('spin'); const m = mon(25);
    for (let i = 0; i < 400 && !setFxOf(h.move); i++) { tick(STEP); m.x = h.x + 25; m.y = h.y; }
    W.nums = [];
    for (let i = 0; i < 60; i++) { tick(STEP); m.y = h.y; }
    expect(W.nums.filter((x) => x.src === 'lord').length).toBeGreaterThan(0);
  });
});

describe('the skill info', () => {
  it('巡夜者 5 件: parts 第一圈 200%, 第二圈 260%; the set line; without the set none', () => {
    expect(setParts('meteor')).toEqual([]);
    put(...NW);
    const p = skillInfo('meteor')!.parts.map((x) => [x.part, x.mult]);
    expect(p).toContainEqual(['第一圈', 2.0]);
    expect(p).toContainEqual(['第二圈', 2.6]);
    expect(skillInfo('meteor')!.lines.some((l) => l.text.startsWith('第一圈：200%'))).toBe(true);
    expect(gearSkillLines('meteor').join()).toContain('「巡夜者」5 件');
  });
  it('灰烬 5 件: part 收尾 240%', () => {
    put(...ASH);
    expect(skillInfo('spin')!.parts.map((x) => [x.part, x.mult])).toContainEqual(['收尾', (DEFAULT_DATA.sets.ash.bonus['5'] as { finish: { mult: number } }).finish.mult]);
  });
});
