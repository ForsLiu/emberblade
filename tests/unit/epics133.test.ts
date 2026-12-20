// BACKLOG 133 (SPEC M5 7. and 史诗总表): 流星雨 and 回旋, the 史诗 that hang on 收招. Each skill's 收招 brings one (also when
// cancelled, also 觉醒技's open and 解放; 拔刀术's charge and cut are one cast); 格挡 and 换剑 none; not worn, none. 流星雨's five
// swords: where (35 to 200 px in front since BACKLOG 145, near to far, 0.1 s apart) and their round (0.97 r struck, 1.03 r not). 回旋: three
// laps, each enemy once a lap, two blades at once. Both are 跟出来的伤害: no 剑域 sword, no 统领 version, no 饮血.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw, setAttrs } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { epicsNow, castWaiting } from '../../src/logic/epics';
import { awakeInfo } from '../../src/logic/awake';
import { fieldLook } from '../../src/logic/swordField';
import { swapOpen } from '../../src/logic/swap';
import { barNow } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';
import { GameDataSchema as DataSchema } from '../../src/logic/schema';
import type { Mon } from '../../src/logic/types';

const RAIN = DEFAULT_DATA.epics.meteorRain as { n: number; from: number; to: number; time: number; r: number; mult: number };
/** The gap between two swords and where the third lands, px in front (BACKLOG 145: from 35, not 60). */
const GAP = (RAIN.to - RAIN.from) / (RAIN.n - 1), THIRD = RAIN.from + 2 * GAP;
const ORBIT = DEFAULT_DATA.epics.orbit as { r: number; depth: number; laps: number; lap: number };
const hero = () => W.hero!;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function wear(name: string): void { save.bag.push({ id: id(name), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; }
function fresh(b: BranchId | null = 'saint', epic: string | null = '流星雨'): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(133); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  if (epic) wear(epic);
  const h = hero(); h.x = 600; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge; the swords on the hero's row
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; });

function mon(dx: number, dy = 0): Mon {
  const h = hero(), m = makeMon('skeleton', h.x + dx, h.y + dy);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
/** Runs `sec` s holding `ms` where they are (no knockback drift, no fall). */
function held(sec: number, ms: Mon[]): void {
  const at = ms.map((m) => [m.x, m.y]);
  for (let i = 0; i < Math.round(sec / STEP); i++) { tick(STEP); ms.forEach((m, j) => { m.x = at[j][0]; m.y = at[j][1]; m.vx = 0; m.vy = 0; m.z = 0; m.vz = 0; if (!m.dead) m.state = 'idle'; m.cd = 99; }); }
}
function start(k: SkillKey, n = 30): void { press(k); for (let i = 0; i < n && hero().mkey !== k; i++) tick(STEP); }
/** Runs until the hero is free again. */
const settle = (): void => { for (let i = 0; i < 400 && hero().state === 'move'; i++) tick(STEP); };
/** 收招 that brought the 史诗 so far. */
const showers = (): number => epicsNow().ends;
const gearHits = (name: string): number => runStats().gear[name]?.n ?? 0;

describe('the data', () => {
  it('epics.json checks: meteorRain and orbit have their fields', () => {
    expect(DataSchema.safeParse(DEFAULT_DATA).success).toBe(true);
    const bad = clone(DEFAULT_DATA) as unknown as { epics: { meteorRain: Record<string, unknown> } }; delete bad.epics.meteorRain.r;
    expect(DataSchema.safeParse(bad).success).toBe(false);
  });
});

describe('收招', () => {
  it('a skill ends by itself: one 流星雨 when it ends, none before', () => {
    start('rise'); expect(castWaiting()).toBe('rise'); expect(epicsNow().rain).toHaveLength(0);
    settle(); tick(STEP); expect(showers()).toBe(1);
  });
  it('not worn (the 流星雨 in the bag only): none', () => {
    fresh('saint', null); save.bag.push({ id: id('流星雨'), lv: 0, fails: 0, new: false, lock: false });
    start('rise'); settle(); steps(0.2); expect(epicsNow().rain).toHaveLength(0);
  });
  it('cancelled into another skill: the first one\'s falls at once, the second\'s when it ends', () => {
    const h = hero(); start('rise');
    for (let i = 0; i < 200 && h.mkey === 'rise'; i++) { press('arc'); tick(STEP); }
    expect(h.mkey).toBe('arc'); expect(showers()).toBe(1);
    settle(); tick(STEP); expect(showers()).toBe(2);
  });
  it('hit out of a skill: it falls', () => {
    const h = hero(); start('meteor'); tick(STEP);
    h.state = 'hurt'; h.move = null; h.mkey = null; h.stun = 0.3; tick(STEP);
    expect(showers()).toBe(1);
  });
  it('every skill on each branch\'s bar (but 格挡, 换剑): one each, in the step the hero is free of it', () => {
    for (const b of ['blood', 'rune', 'saint'] as BranchId[]) {
      fresh(b); const h = hero(), keysOn = barNow().filter((k): k is SkillKey => !!k && k !== 'guard' && k !== 'swap');
      expect(keysOn.length, b).toBeGreaterThan(4);
      for (const k of keysOn) {
        for (let i = 0; i < 600 && h.state !== 'idle'; i++) tick(STEP);
        steps(0.1); for (const c in h.cds) h.cds[c] = 0; h.mp = h.maxMp; h.hp = h.maxHp;
        if (k === 'possess') { start('iceCircle'); settle(); steps(0.2); h.cds.iceCircle = 0; }
        const n0 = showers();
        if (k === 'draw') { inp.held.draw = true; press('draw'); tick(STEP); steps(0.2); inp.held.draw = false; }
        else press(k);
        let busy = false, i = 0;
        for (; i < 900; i++) { tick(STEP); const on = (h.state === 'move' && h.mkey === k) || h.state === 'charge'; if (on) busy = true; else if (busy) break; }
        expect(busy, `${b} ${k}`).toBe(true);
        expect(showers() - n0, `${b} ${k}`).toBe(1);
      }
    }
  });
  it('a 普攻, a jump, a 后跳: none', () => {
    press('atk'); steps(0.6); press('jump'); steps(0.8); press('back'); steps(0.8);
    expect(epicsNow().rain).toHaveLength(0);
  });
  it('格挡 and 换剑: none', () => {
    const h = hero(); inp.held.guard = true; press('guard'); tick(STEP); expect(h.state).toBe('guard');
    steps(0.3); inp.held.guard = false; steps(0.5);
    press('swap'); tick(STEP); expect(swapOpen()).toBe(true); press('swap'); steps(0.5);
    expect(epicsNow().rain).toHaveLength(0);
  });
  it('拔刀术: the charge and its cut are one cast, one 流星雨', () => {
    const h = hero(); inp.held.draw = true; press('draw'); tick(STEP); expect(h.state).toBe('charge');
    steps(0.3); expect(epicsNow().rain).toHaveLength(0);
    inp.held.draw = false; for (let i = 0; i < 30 && h.mkey !== 'draw'; i++) tick(STEP);
    expect(h.mkey).toBe('draw'); expect(epicsNow().rain).toHaveLength(0);
    settle(); tick(STEP); expect(showers()).toBe(1);
  });
  it('觉醒技: the open move brings one, the 解放 another', () => {
    start('swordField'); settle(); tick(STEP); expect(awakeInfo()?.id).toBe('swordField'); expect(showers()).toBe(1);
    steps(0.6); start('swordField'); expect(awakeInfo()?.released).toBe(true); settle(); tick(STEP); expect(showers()).toBe(2);
  });
});

describe('流星雨', () => {
  it('five swords `from` (35) to 200 px in front, near to far, one each 0.1 s', () => {
    const h = hero(); start('rise'); settle();
    const x0 = h.x, sw = epicsNow().rain;
    expect(sw).toHaveLength(RAIN.n);
    sw.forEach((s, i) => { expect(s.x - x0).toBeCloseTo(RAIN.from + ((RAIN.to - RAIN.from) * i) / (RAIN.n - 1), 1); expect(s.at).toBeCloseTo((RAIN.time * (i + 1)) / RAIN.n, 5); expect(s.y).toBe(h.y); });
    // facing left they fall to the left
    fresh(); const g = hero(); g.face = -1; start('rise'); settle(); tick(STEP);
    for (const s of epicsNow().rain) expect(s.x).toBeLessThan(g.x - RAIN.from + 1);
  });
  it('the depth: within ±20 of the row (random 0 and 1)', () => {
    overrideRandom(() => 0); fresh(); start('rise'); settle(); tick(STEP);
    for (const s of epicsNow().rain) expect(s.y).toBe(hero().y - 20);
    overrideRandom(() => 0.9999999); fresh(); start('rise'); settle(); tick(STEP);
    for (const s of epicsNow().rain) expect(s.y).toBeCloseTo(hero().y + 20, 3);
  });
  it('each sword strikes its round: 0.97 r off the row struck, 1.03 r not; under 流星雨\'s name', () => {
    start('rise'); settle(); // the third sword (BACKLOG 145: 117.5 px in front since 流星雨 falls from 35)
    const a = mon(THIRD, RAIN.r * 0.97), b = mon(THIRD, -RAIN.r * 1.03);
    W.nums = []; held(0.6, [a, b]);
    expect(a.hp).toBeLessThan(a.maxHp); expect(b.hp).toBe(b.maxHp);
    expect(gearHits('流星雨')).toBe(1);
    expect(runStats().gear['流星雨'].dmg).toBe(a.maxHp - a.hp);
  });
  it('an enemy between two swords (41.25 px apart, under two rounds) is struck by both', () => {
    const h = hero(); start('rise'); settle();
    expect(GAP).toBeLessThan(2 * RAIN.r);
    const m = mon(RAIN.from + GAP * 1.5); held(0.6, [m]);
    expect(gearHits('流星雨')).toBe(2);
    void h;
  });
  it('the round grows with 技能范围 (+50%: 1.03 r struck)', () => {
    setAttrs({ range: 0.5 } as never);
    start('rise'); settle();
    const m = mon(THIRD, RAIN.r * 1.03); held(0.6, [m]);
    expect(gearHits('流星雨')).toBe(1);
  });
  it('跟出来的: in 剑域 no flying swords from it', () => {
    start('swordField'); settle(); expect(awakeInfo()?.id).toBe('swordField');
    steps(1.2); for (let i = 0; i < 120 && fieldLook().flying.length; i++) tick(STEP);
    // the open move's own rain is over; put a skeleton under a sword of a 收招 with no skill hit (out of the skill's reach)
    const m = mon(200); start('rise'); settle(); W.projs = [];
    const before = fieldLook().flying.length; held(0.6, [m]);
    expect(gearHits('流星雨')).toBeGreaterThan(0);
    expect(fieldLook().flying.length).toBe(before);
  });
  it('跟出来的: no 统领 version, no 饮血', () => {
    fresh('rune'); start('commander'); settle(); expect(awakeInfo()?.id).toBe('commander'); steps(1);
    const m = mon(200); start('iceCircle'); settle(); W.nums = []; held(0.6, [m]);
    expect(gearHits('流星雨')).toBeGreaterThan(0);
    expect(W.nums.filter((x) => x.src === 'lord').length).toBe(0);

    fresh('blood'); const h = hero(); h.hp = h.maxHp / 2; const hp0 = h.hp;
    const n = mon(200); start('rise'); settle(); held(0.6, [n]);
    expect(gearHits('流星雨')).toBeGreaterThan(0);
    expect(h.hp).toBe(hp0);
  });
});

describe('回旋', () => {
  beforeEach(() => fresh('saint', '回旋'));
  it('three laps, each enemy struck once a lap; 0.97 r in, 1.03 r out; then gone', () => {
    start('rise'); settle();
    const a = mon(-ORBIT.r * 0.97), b = mon(0, -ORBIT.depth * 0.97), c = mon(-ORBIT.r * 1.03);
    expect(epicsNow().orbit).toHaveLength(1);
    held(ORBIT.lap * ORBIT.laps + 0.1, [a, b, c]);
    expect(gearHits('回旋')).toBe(6);
    expect(c.hp).toBe(c.maxHp);
    expect(epicsNow().orbit).toHaveLength(0);
  });
  it('one lap in, each has had one', () => {
    start('rise'); settle();
    const a = mon(-ORBIT.r * 0.5); held(ORBIT.lap, [a]);
    expect(gearHits('回旋')).toBe(1);
  });
  it('two skills one after the other: two blades going round at once, apart', () => {
    // a skeleton behind the hero (out of both skills' reach) from the start: each blade strikes it three times
    const m = mon(-ORBIT.r * 0.6), at: [number, number] = [m.x, m.y], keep = (): void => { m.x = at[0]; m.y = at[1]; m.vx = 0; m.z = 0; m.vz = 0; m.state = 'idle'; };
    start('rise'); for (let i = 0; i < 400 && hero().state === 'move'; i++) { tick(STEP); keep(); }
    start('arc'); for (let i = 0; i < 400 && hero().state === 'move'; i++) { tick(STEP); keep(); }
    const o = epicsNow().orbit; expect(o).toHaveLength(2);
    expect(Math.abs(Math.cos(o[0].a) - Math.cos(o[1].a)) + Math.abs(Math.sin(o[0].a) - Math.sin(o[1].a))).toBeGreaterThan(0.3);
    held(ORBIT.lap * ORBIT.laps + 0.1, [m]);
    expect(gearHits('回旋')).toBe(6);
  });
  it('it goes round with the hero: the blade stays on the hero', () => {
    const h = hero(); start('rise'); settle(); h.x += 100; tick(STEP);
    expect(epicsNow().orbit[0].x).toBe(h.x);
  });
  it('回旋 worn: no rain; 流星雨 worn: no blade; neither worn (回旋 in the bag): none', () => {
    start('rise'); settle(); tick(STEP);
    expect(epicsNow().rain).toHaveLength(0); expect(epicsNow().orbit).toHaveLength(1);
    fresh('saint', '流星雨'); start('rise'); settle(); tick(STEP);
    expect(epicsNow().rain).toHaveLength(RAIN.n); expect(epicsNow().orbit).toHaveLength(0);
    fresh('saint', null); save.bag.push({ id: id('回旋'), lv: 0, fails: 0, new: false, lock: false });
    start('rise'); settle(); steps(0.2); expect(epicsNow().orbit).toHaveLength(0); expect(epicsNow().ends).toBe(0);
  });
});
