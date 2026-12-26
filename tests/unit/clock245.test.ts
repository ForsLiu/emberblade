// BACKLOG 245 (SPEC M9 3., docs/CLASS.md 发条师 · 上发条): the looser its spring the slower a machine works; only one with an enemy at its side is
// wound; 总动员 stops the springs but leaves them as loose as they are; the words; the bot; its numbers.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { WindCore } from '../../src/logic/branchSchema';
import { asksWind, machinesOut, runsLow, paceOf, springLeft, windable, type Machine } from '../../src/logic/machines';
import { musterNow } from '../../src/logic/muster';
import { windRoll } from '../../src/logic/gunBot';
import { statusInfo } from '../../src/logic/statusInfo';
import type { Mon } from '../../src/logic/types';

const WIND = DEFAULT_DATA.branches.clock.core!.wind!, [SLOW, HALF, FULL] = WIND.pace;
const hero = () => W.hero!, run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId | null = 'clock'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b); setHeroLv(40);
  W.ents.length = 0; W.projs.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1, mp: 1e5, maxMp: 1e5 }); overrideRandom(() => 0.5);
}
function foe(x: number, y = 224): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0, speed: 0 }); W.ents.push(m); return m; }
function cast(k: string): Machine { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); expect(hero().mkey, k).toBe(k); for (let i = 0; i < 300 && hero().mkey === k; i++) tick(STEP); return machinesOut()[machinesOut().length - 1]; }
/** The hero, from `x`, rolls to the right. */
function roll(x: number): void { Object.assign(hero(), { x, y: 224, face: 1, backCd: 0, z: 0, state: 'idle', move: null, mkey: null }); press('roll'); for (let i = 0; i < 40; i++) tick(STEP); }

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('越松越慢', () => {
  it('× 1.4 on a full spring, 0.9 on half, 0.25 at its end, evenly in between; faster still just after it was wound', () => {
    expect([SLOW, HALF, FULL]).toEqual([0.25, 0.9, 1.4]); const q = cast('turret');
    for (const [u, k] of [[1, FULL], [0.75, (HALF + FULL) / 2], [0.5, HALF], [0.25, (SLOW + HALF) / 2], [0, SLOW]]) { q.left = q.life * u; expect(paceOf(q), `${u}`).toBeCloseTo(k, 9); }
    q.left = q.life; q.quick = 1; expect(paceOf(q)).toBeCloseTo(FULL * WIND.rate, 9);
  });
  it('goes by what is left of what it was last wound to: a loosened one starts at full again; one a roll leaves alone is over 0.65', () => {
    const q = cast('turret'); foe(q.x + 30); q.left = q.life * (WIND.loose + 0.02); expect(windable(q)).toBe(false); q.left = q.life * (WIND.loose - 0.02); expect(windable(q)).toBe(true);
    roll(q.x - 30); expect(q.loose).toBe(1); q.left = q.life; expect(springLeft(q)).toBe(1); q.quick = 0; expect(paceOf(q)).toBe(FULL);
  });
  it('it really is slower: a 炮台 fires so many times fewer, a 铁卫 and a 旋翼蜂 get ready so much slower; 齐射 is as quick as ever', () => {
    const go1 = (u: number): number => { fresh(); const q = cast('turret'); q.life = 1000; q.left = 1000 * u; const at = q.go; run(1); return q.go - at; };
    expect(go1(1)).toBeCloseTo(FULL, 1); expect(go1(0.5)).toBeCloseTo(HALF, 1); expect(go1(0.01)).toBeCloseTo(SLOW, 1);
    for (const k of ['turret', 'ironGuard', 'bees']) { const next = (u: number): number => { fresh(); const q = cast(k); q.life = 1000; q.left = 1000 * u; q.next = 9; run(1); return 9 - q.next; }; expect(next(1) / next(0.5), k).toBeCloseTo(FULL / HALF, 1); }
    const burst = (u: number): number => { fresh(); const q = cast('turret'), m = foe(420); q.life = 1000; q.left = 1000 * u; hero().cds.rally = 0; if (!save.bar.includes('rally')) save.bar[13] = 'rally'; press('rally' as 'atk'); let n = 0; for (; n < 200 && (n < 20 || q.burst); n++) tick(STEP); expect(m.hp).toBeLessThan(1e9); return n; }; expect(burst(0.05)).toBe(burst(1));
  });
  it('nobody else\'s: before 拜师 and for 重炮手 a machine works as ever; so do 发条工坊\'s little ones and 吉莉\'s never loosen', () => {
    for (const b of [null, 'cannon'] as const) { fresh(b); const q = cast('turret'); q.left = q.life * 0.1; expect(paceOf(q)).toBe(1); }
    fresh(); const q = cast('turret'); q.left = 1; expect(paceOf({ ...q, gear: true })).toBe(1); expect(paceOf({ ...q, stay: true })).toBe(FULL);
  });
  it('总动员: no spring runs down, but a loose one stays loose and slow, till the hero rolls past it', () => {
    const q = cast('turret'); foe(q.x + 30); q.left = q.life * 0.4; cast('muster'); expect(musterNow()).not.toBeNull(); const left = q.left, was = paceOf(q); expect(was).toBeLessThan(HALF); run(3); expect(q.left).toBe(left); expect(paceOf(q)).toBe(was);
    roll(q.x - 30); expect(q.loose).toBe(1); expect(springLeft(q)).toBe(1); expect(musterNow()).not.toBeNull();
  });
  it('asks to be wound in its last seconds; in 总动员 with less than half its spring, a 发条兵 never', () => {
    const q = cast('turret'); q.left = q.life * 0.4; expect([runsLow(q), asksWind(q)]).toEqual([false, false]); q.left = 2; expect(asksWind(q)).toBe(true); q.left = q.life * 0.4; cast('muster');
    expect([runsLow(q), asksWind(q)]).toEqual([false, true]); q.left = q.life * 0.6; expect(asksWind(q)).toBe(false); expect(asksWind({ ...q, left: 1, joined: true })).toBe(false); expect(asksWind({ ...q, left: 1, M: DEFAULT_DATA.skills.windup.machine! })).toBe(false);
  });
  it('the numbers must fall as the spring loosens', () => { expect(WindCore.safeParse({ ...WIND, pace: [0.9, 0.9, 1.4] }).success).toBe(false); expect(WindCore.safeParse(WIND).success).toBe(true); });
});

describe('上发条只认敌人身边的机械', () => {
  it('within 60 px of an enemy\'s edge, along and across; a dead one, one coming in or a prop is nobody', () => {
    const q = cast('turret'); q.left = 1; expect(windable(q)).toBe(false); const m = foe(0);
    m.x = q.x + m.w / 2 + WIND.near - 0.5; expect(windable(q)).toBe(true); m.x += 1; expect(windable(q)).toBe(false);
    m.x = q.x; m.y = q.y - WIND.near + 0.5; expect(windable(q)).toBe(true); m.y -= 1; expect(windable(q)).toBe(false);
    m.y = q.y; m.dead = true; expect(windable(q)).toBe(false); m.dead = false; m.state = 'spawn'; expect(windable(q)).toBe(false); m.state = 'idle'; expect(windable(q)).toBe(true);
    m.kind = 'prop'; expect(windable(q)).toBe(false);
  });
  it('a roll past one with nobody by winds nothing; with one by, it does', () => {
    for (const near of [false, true]) { fresh(); const q = cast('turret'); q.left = 2; foe(near ? q.x + 40 : q.x + 200); roll(q.x - 30); expect(q.loose, `${near}`).toBe(near ? 1 : 0); }
  });
  it('a 旋翼蜂 goes by who is near the hero, not near itself', () => {
    const q = cast('bees'); q.left = 1; const m = foe(0); m.x = hero().x + m.w / 2 + WIND.near - 1; q.x = m.x - 300; expect(windable(q)).toBe(true); m.x += 300; q.x = m.x; expect(windable(q)).toBe(false);
  });
  it('吉莉\'s in the 训练场 answer a roll with nobody about', () => { const q = cast('turret'); q.stay = true; expect(windable(q)).toBe(true); roll(q.x - 30); expect(q.quick).toBeGreaterThan(0); expect(q.loose).toBe(0); });
  it('the bot rolls for one under six tenths only, and only where it can be wound', () => {
    const q = cast('turret'); hero().x = q.x - 40; foe(q.x + 40); q.left = q.life * 0.62; expect(windRoll(hero())).toBe(0); q.left = q.life * 0.55; expect(windRoll(hero())).toBe(1); W.ents[0].x = q.x + 200; expect(windRoll(hero())).toBe(0);
  });
  it('the tip on the machines says both', () => { cast('turret'); const l = statusInfo({ id: 'machines' })!.lines.map((x) => x.text); expect(l).toEqual(expect.arrayContaining(['发条越松，它打得越慢。', '机械身边有敌人，才上得了发条。'])); });
});
