// BACKLOG 340 (SPEC M11 三派专属, docs/CLASS.md 龙骑士 专属装备): 红鳞, 缰绳, 龙牙 and 火种 by real presses: each count and each 剑盾, one piece short, what they may not do; 龙突 there and back in all five shapes; who uses up what; the words.
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SHAPES, type Equip, type ShapeId } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict, has, tickDmg } from '../../src/logic/afflict';
import { bellLit, dragonGearNow, popsNow, reinsFree, rushReady, teethNow } from '../../src/logic/dragonGear';
import { rideK } from '../../src/logic/mount';
import { bodySwaps } from '../../src/logic/oneBody';
import { petNow } from '../../src/logic/pet';
import { heroShape, setShape, takeShape } from '../../src/logic/shapes';
import { setBranch } from '../../src/logic/branch';
import { skillCd } from '../../src/logic/sets';
import { epicEffect, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { TXT } from '../../src/logic/text';
import { heroStats } from '../../src/logic/heroStats';
import { runStats } from '../../src/logic/stats';
import { dojoStats } from '../../src/logic/dojoStats';
import type { Hero, Mon } from '../../src/logic/types';

const D0 = DEFAULT_DATA, E = D0.equipment as Equip[], HP = 1e8, RED = E.filter((q) => q.set === 'redScales').map((q) => q.name), REINS = E.filter((q) => q.set === 'reins').map((q) => q.name);
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 6): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state) && h().z <= 0, lost = (m: Mon): number => HP - m.hp;
function hall(names: string[] = [], shape: ShapeId = 'free', branch: 'judge' | 'dragon' = 'dragon'): void {
  Object.assign(inp.held, { guard: false }); endDojo(); W.D = clone(D0); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true, infMp: true });
  for (const x of names) { const id = W.D.equipment.findIndex((q) => q.name === x); expect(id, x).toBeGreaterThan(0); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; }
  save.bar = ['oneBody', 'shape', 'dragonBreath', 'dragonRush', 'dragonMight', 'burnSin', 'chains', 'sunder', 'maul', 'bash', 'swath', 'lightHammer', 'verdict', 'guard'] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); setShape(shape); Object.assign(h(), { x: 400, y: 222, face: 1, inv: 0, maxHp: 1e6, hp: 1e6 });
}
function foe(dx: number, dy = 0, kind: MonKind = 'golem', bid?: string, soft = false): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9, pdef: 0, ...(soft ? {} : { km: 0, lm: 0 }) }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const ablaze = (m: Mon): void => { afflict(m, 'burn', 'bash', 60); m.fx!.burn!.n = 1e9; }; // (it takes nothing: the blows are weighed)
const start = (k: string): void => { until(free); h().cds[k as 'bash'] = 0; const c = h().cast; press(k as never); until(() => h().cast > c && (h().state === 'move' || h().state === 'charge' || h().state === 'guard')); }, cast = (k: string): void => { start(k); until(free); };
const went = (n: string): number => runStats().gear[n]?.n ?? 0, gear = (n: string): number => runStats().gear[n]?.dmg ?? 0;
/** A blow on a shield just raised. */
const perfect = (): void => { until(free); h().cds.guard = 0; inp.held.guard = true; press('guard'); until(() => h().state === 'guard'); const m = foe(40); expect(hitTarget(m, h(), { mult: 1 }, m.x)).toBe(false); m.remove = true; inp.held.guard = false; steps(2); };
const swap = (id: ShapeId): void => { until(free); takeShape(h(), id); until(free); };

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(D0); });

describe('红鳞', () => {
  it('2 件: 换形 ready sooner; one short, another branch: not', () => { const cd = (l: string[], b?: 'judge'): number => { hall(l, 'free', b); return skillCd('shape', 3) / (1 - heroStats().cdr); }; expect(cd(RED.slice(0, 2))).toBeCloseTo(2.1, 6); expect(cd(RED.slice(0, 1))).toBeCloseTo(3, 6); expect(cd(RED, 'judge')).toBeCloseTo(3, 6); });
  it('3 件: her fire burns 1.35 times as hard, 龙技, teeth and 人龙一体; the fire of others and what bleeds as ever; 2 件: not', () => {
    for (const [src, k, n, up] of [['dragonBreath', 'burn', 3, 1.35], ['dragonMight', 'burn', 3, 1.35], ['pet', 'burn', 3, 1.35], ['oneBody', 'burn', 3, 1.35], ['burnSin', 'burn', 3, 1], ['dragonBreath', 'bleed', 3, 1], ['dragonBreath', 'burn', 2, 1]] as const) { hall(RED.slice(0, n)); const a = tickDmg(null, k, src); W.D.sets.redScales.bonus['3'] = {}; expect(a / tickDmg(null, k, src), `${src} ${k} ${n}`).toBeCloseTo(up, 2); }
    hall([...RED, '龙牙']); const a = tickDmg(null, 'burn', '龙牙'); W.D.sets.redScales.bonus['3'] = {}; expect(a / tickDmg(null, 'burn', '龙牙')).toBeCloseTo(1.35, 2);
  });
  it('5 件: a 完美举盾 has 换形 ready and the next 龙突 within 8 s goes twice; 4 件: neither; a shield merely held: neither', () => {
    hall(RED, 'ward'); h().cds.shape = 2; perfect(); expect(h().cds.shape).toBe(0); expect(rushReady()).toBeGreaterThan(7.8); secs(7); expect(rushReady()).toBeGreaterThan(0); secs(1.3); expect(rushReady()).toBe(0);
    hall(RED.slice(0, 4), 'ward'); h().cds.shape = 2; perfect(); expect(h().cds.shape).toBeGreaterThan(1.5); expect(rushReady()).toBe(0);
    hall(RED, 'ward'); inp.held.guard = true; press('guard'); secs(1); expect(h().state).toBe('guard'); const m = foe(40); hitTarget(m, h(), { mult: 1 }, m.x); expect(rushReady()).toBe(0);
  });
  /** One 龙突 as `id` at one that stands, 100 px off: what it took, how often, how long he was at it, where he ended. */
  const rush = (id: ShapeId, twice: boolean, kind: MonKind = 'golem', bid?: string): { dmg: number; t: number; x: number; face: number; cd: number; uses: number } => {
    hall(RED, 'ward'); if (twice) { perfect(); secs(0.5); /* (the fire out of the shield is none of it) */ } setShape(id); h().x = 400; const m = foe(100, 0, kind, bid), t0 = game.atime; if (kind === 'boss') m.km = 1; start('dragonRush'); const cd = h().cds.dragonRush!; until(free); const t = game.atime - t0; secs(0.8); if (m.fx?.burn) delete m.fx.burn;
    return { dmg: lost(m), t, x: h().x, face: h().face, cd, uses: runStats().moves.dragonRush.uses };
  };
  it.each([...SHAPES])('5 件 as %s: there and back, twice as hard each way, one use and one cooldown; he ends as he faced', (id) => {
    const a = rush(id, false), b = rush(id, true); expect(b.dmg / a.dmg, id).toBeGreaterThan(id === 'drill' ? 3.2 : 3.9); expect(b.dmg / a.dmg, id).toBeLessThan(id === 'drill' ? 5 : 4.1); expect([b.cd, b.uses, b.face]).toEqual([a.cd, 1, 1]); expect(went('红鳞（5 件）')).toBe(1); expect(rushReady()).toBe(0);
    if (id === 'free') expect(b.x).toBe(a.x); else { expect(b.t).toBeGreaterThan(a.t + 0.2); expect(Math.abs(b.x - 400), id).toBeLessThan(25); if (id !== 'ward') expect(a.x).toBeGreaterThan(500); }
    cast('dragonRush'); expect(went('红鳞（5 件）')).toBe(1);
  });
  it.each([...SHAPES])('5 件 as %s: a boss gets both, each a 重击', (id) => { const a = rush(id, false, 'boss', 'hawk'), b = rush(id, true, 'boss', 'hawk'); expect(b.dmg / a.dmg).toBeGreaterThan(id === 'drill' ? 3 : 3.9); });
  it('5 件 as 盾形: whoever small he ran into comes back with him, an elite half the way', () => { hall(RED, 'ward'); perfect(); h().x = 400; const a = foe(60, 0, 'skeleton', undefined, true), b = foe(80, 5, 'skeleton', undefined, true); start('dragonRush'); until(() => h().x > 530); expect(a.x).toBeGreaterThan(h().x); until(free); expect(h().x).toBeLessThan(430); for (const m of [a, b]) { expect(m.x - h().x).toBeGreaterThan(8); expect(m.x - h().x).toBeLessThan(90); } });
  it('5 件 as 解放: she comes back at it; it fell to the first leap: at the next one', () => { hall(RED, 'ward'); perfect(); setShape('free'); const a = foe(80), b = foe(140); a.hp = 1; cast('dragonRush'); secs(0.8); expect(a.dead || a.remove).toBe(true); expect(lost(b)).toBeGreaterThan(0); });
  it.each(['drill', 'wing', 'mount'] as const)('5 件 as %s: against the end of the room he still comes back no farther than he began', (id) => { hall(RED, 'ward'); perfect(); setShape(id); game.doorOpen = false; h().x = 60; h().face = -1; cast('dragonRush'); expect(Math.abs(h().x - 60)).toBeLessThan(30); });
  it('5 件: rolled out of it on the way back, struck out of it: over; another room: still to come', () => {
    hall(RED, 'ward'); perfect(); setShape('wing'); start('dragonRush'); until(() => dragonGearNow().back); h().state = 'hurt'; h().move = null; h().mkey = null; h().stun = 0.1; until(free); secs(0.5); expect(dragonGearNow().back).toBe(false); hall(RED, 'ward'); perfect(); game.dojo = null; game.dungeon = 0; enterRoom(0); expect(rushReady()).toBeGreaterThan(7);
  });
  it('5 件 in 人龙一体: 换形 pressed on the way there waits till she is back', () => { hall(RED, 'ward'); cast('oneBody'); perfect(); setShape('drill'); foe(100); start('dragonRush'); until(() => h().mt > 0.3); h().cds.shape = 0; inp.pad = { x: 0, y: -1, run: false }; steps(1); press('shape'); steps(1); inp.pad = null; let back = false; until(() => { back ||= dragonGearNow().back; return bodySwaps() === 1; }); expect(back).toBe(true); expect(heroShape()).toBe('wing'); });
  it.each(['ward', 'drill', 'wing', 'mount'] as const)('5 件 in 人龙一体 as %s: 换形 pressed on the way there comes when he is back, facing them, and what she was goes off at them', (id) => {
    hall(RED, 'ward'); cast('oneBody'); perfect(); secs(0.5); setShape(id); h().x = 400; start('dragonRush'); until(() => h().mt > 0.12); h().cds.shape = 0; inp.pad = id === 'drill' ? { x: -1, y: 0, run: false } : { x: 1, y: 0, run: false }; steps(1); press('shape'); steps(1); inp.pad = null; const m = foe(400 + 60 - h().x); until(() => bodySwaps() === 1); expect([h().face, Math.abs(h().x - 400) < 25], `${h().x}`).toEqual([1, true]); const was = lost(m); secs(0.5); expect(lost(m)).toBeGreaterThan(was);
  });
  it('5 件 in 人龙一体 as 剑形: the way for 换形 kept down till he is back does not turn him from them', () => { hall(RED, 'ward'); cast('oneBody'); perfect(); secs(0.5); setShape('drill'); h().x = 400; start('dragonRush'); until(() => h().mt > 0.12); h().cds.shape = 0; inp.pad = { x: -1, y: 0, run: false }; steps(1); press('shape'); const m = foe(460 - h().x); until(() => bodySwaps() === 1); const was = lost(m); expect(heroShape()).toBe('ward'); secs(0.4); inp.pad = null; expect(lost(m)).toBeGreaterThan(was); });
  it('5 件 as 翼形: 普攻, a jump or 龙息 pressed on the way back: he faces them again first', () => { for (const k of ['atk', 'jump', 'dragonBreath']) { hall(RED, 'ward'); perfect(); setShape('wing'); h().x = 400; foe(100); start('dragonRush'); until(() => dragonGearNow().back && h().mt > 0.12); h().cds.dragonBreath = 0; press(k as never); until(() => h().mkey !== 'dragonRush'); expect(h().face, k).toBe(1); expect(Math.abs(h().x - 400), k).toBeLessThan(25); } });
  it('5 件 as 解放: it was gone before she came: she goes on to the next', () => { hall(RED, 'ward'); perfect(); setShape('free'); const a = foe(80), b = foe(140); start('dragonRush'); until(() => petNow()?.act === 'leap'); a.hp = 1; hitTarget(h(), a, { mult: 1 }, h().x, 'bash', 9000); secs(1.2); expect(lost(b)).toBeGreaterThan(0); });
});

describe('缰绳', () => {
  it('2 件: with wings and on her back 1.15 times as fast, as the others no faster; 1 件: not', () => { for (const id of SHAPES) { hall(REINS.slice(0, 2), id); const a = rideK(); hall(REINS.slice(0, 1), id); expect(a / rideK(), id).toBeCloseTo(id === 'wing' || id === 'mount' ? 1.15 : 1, 6); } });
  it('2 件: 俯冲\'s ring and 践踏 reach a quarter farther; 龙突, 振翼 do not', () => {
    const hits = (l: string[], id: ShapeId, k: string, dx: number): boolean => { hall(l, id); if (k === 'dragonBreath') { foe(70); } const m = foe(dx, 0); cast(k); secs(0.3); return lost(m) > 0; }, two = REINS.slice(0, 2), w = makeMon('golem', 0, 0).w / 2;
    expect([hits(two, 'mount', 'dragonMight', -(122 + w)), hits([], 'mount', 'dragonMight', -(122 + w)), hits(two, 'mount', 'dragonMight', -(145 + w))]).toEqual([true, false, false]); const at = 70 - D0.branches.dragon.core!.shapes!.wing.air.short + 64 + w; expect([hits(two, 'wing', 'dragonBreath', at), hits([], 'wing', 'dragonBreath', at)]).toEqual([true, false]);
  });
  it('3 件: the first 龙技 within 2 s of a 换形 does not cool down; the second does; once in 6 s; 2 件: not', () => {
    hall(REINS); expect(bellLit()).toBe(0); swap('drill'); expect(bellLit()).toBeGreaterThan(1.5); start('dragonRush'); expect(h().cds.dragonRush).toBe(0); expect(went('缰绳（3 件）')).toBe(1); until(free); start('dragonBreath'); expect(h().cds.dragonBreath).toBeGreaterThan(0); until(free);
    swap('free'); expect(bellLit()).toBe(0); start('dragonRush'); expect(h().cds.dragonRush).toBeGreaterThan(0); until(free); secs(6); swap('drill'); expect(bellLit()).toBeGreaterThan(0); secs(2); expect(bellLit()).toBe(0); start('dragonRush'); expect(h().cds.dragonRush).toBeGreaterThan(0);
    hall(REINS.slice(0, 2)); swap('drill'); start('dragonRush'); expect(h().cds.dragonRush).toBeGreaterThan(0);
  });
  it('3 件: any 龙技, the two that are held too; 盾击 uses nothing up; it is paid for', () => { for (const [id, k] of [['ward', 'dragonBreath'], ['ward', 'dragonMight'], ['mount', 'dragonMight'], ['wing', 'dragonBreath']] as [ShapeId, string][]) { hall(REINS, id === 'mount' ? 'free' : 'mount'); setHeroSw({ learnAll: true, infMp: false }); h().mp = h().maxMp; swap(id); if (id !== 'mount') { cast('bash'); } const mp = h().mp; start(k); expect(h().mp, id).toBeLessThan(mp - 20); until(free, 9); expect(h().cds[k as 'bash'] ?? 0, `${id} ${k}`).toBe(0); } });
  it('with 红鳞 5 件: one 龙突 has both, and the next has neither', () => { hall([...RED, ...REINS], 'ward'); perfect(); swap('drill'); foe(100); start('dragonRush'); expect(h().cds.dragonRush).toBe(0); expect([rushReady(), bellLit(), went('红鳞（5 件）'), went('缰绳（3 件）')]).toEqual([0, 0, 1, 1]); until(free); start('dragonRush'); expect(h().cds.dragonRush).toBeGreaterThan(0); until(free); expect([went('红鳞（5 件）'), went('缰绳（3 件）')]).toEqual([1, 1]);
    hall([...RED, ...REINS], 'ward'); perfect(); swap('drill'); start('dragonBreath'); expect(h().cds.dragonBreath).toBe(0); expect(rushReady()).toBeGreaterThan(0); }); // (each for itself: 龙息 takes the bell, the way there and back waits for its 龙突)
});

describe('龙牙', () => {
  it('each 换形 a tooth, through all in its way, 1.8 and on fire; nobody beyond 260; its own row', () => {
    hall(['龙牙']); const a = foe(60), b = foe(200), far = foe(340), off = foe(120, 40); takeShape(h(), 'drill'); expect(teethNow()).toHaveLength(1); secs(0.6); expect(teethNow()).toHaveLength(0); expect([went('龙牙') >= 2, lost(far), lost(off)]).toEqual([true, 0, 0]); for (const m of [a, b]) { expect(lost(m)).toBeGreaterThan(0); expect(has(m, 'burn')).toBe(true); expect(m.fx!.burn!.src).toBe('龙牙'); } expect(dojoStats().moves['龙牙'].dmg).toBeGreaterThan(0);
    hall(['火种']); const c = foe(60); swap('drill'); secs(0.5); expect(lost(c)).toBe(0);
  });
  it('it goes to whom it is meant for off his row, and behind him if nobody is before him', () => { hall(['龙牙']); const a = foe(120, 40); takeShape(h(), 'drill'); secs(0.5); expect(lost(a)).toBeGreaterThan(0); hall(['龙牙']); const b = foe(-120); takeShape(h(), 'drill'); secs(0.5); expect(lost(b)).toBeGreaterThan(0); expect(h().face).toBe(1); });
  it('in 人龙一体 one in 0.6 s however fast he changes; getting off her back sends none', () => { hall(['龙牙']); foe(200); const t0 = game.atime; let n = 0, was = 0; for (let i = 0; i < 12; i++) { reinsFree('dragonBreath'); takeShape(h(), SHAPES[i % 4]); if (teethNow().length > was) n++; secs(0.2); was = teethNow().length; } expect(n).toBe(Math.ceil((game.atime - t0) / 0.6 - 1e-6)); hall(['龙牙'], 'mount'); cast('bash'); expect(heroShape()).toBe('free'); expect(teethNow()).toHaveLength(0); });
  it('the next only once he has used a 龙技; 普攻 and 盾击 are none', () => { hall(['龙牙']); foe(60); swap('drill'); secs(0.7); const n = went('龙牙'); expect(n).toBeGreaterThan(0); cast('atk'); cast('bash'); takeShape(h(), 'free'); expect(teethNow()).toHaveLength(0); until(free); cast('dragonRush'); secs(0.5); takeShape(h(), 'drill'); expect(teethNow()).toHaveLength(1); });
  it('no 龙技: it sets no 火种 off, is no blow of his; another room: gone', () => { hall(['龙牙']); const b = foe(100, 0, 'boss', 'reynard'); Object.assign(b, { state: 'pause', st: 5, pz: true, pc: h().cast, struck: false }); takeShape(h(), 'drill'); secs(0.3); expect(lost(b)).toBeGreaterThan(0); expect(b.struck).toBe(false); hall(['龙牙']); takeShape(h(), 'drill'); game.dojo = null; game.dungeon = 0; enterRoom(0); expect(teethNow()).toHaveLength(0); });
});

describe('火种', () => {
  it('a 龙技 on one that burns: 50 about it, 1.2, once a second; one not on fire: not for that blow; another 剑盾: none', () => {
    hall(['火种'], 'mount'); const a = foe(100), near = foe(130), far = foe(100 + 50 + 40, 30); ablaze(a); start('dragonRush'); until(() => popsNow().length > 0); expect(went('火种')).toBe(2); const one = gear('火种') / 2; expect(one).toBeGreaterThan(0); expect(lost(near)).toBeGreaterThan(0); until(free); expect(lost(far)).toBe(0); expect(went('火种')).toBe(2); expect(dojoStats().moves['火种'].hits).toBe(2);
    hall(['火种'], 'mount'); foe(100); cast('dragonRush'); secs(0.3); expect(went('火种')).toBe(0); hall(['龙牙'], 'mount'); ablaze(foe(100)); cast('dragonRush'); expect(popsNow()).toHaveLength(0);
  });
  it('火花\'s fire from above: one a second on each; what goes off sets nothing off, nor does any other blow', () => {
    hall(['火种']); const a = foe(90); cast('dragonBreath'); secs(1.6); expect(popsNow().length + went('火种')).toBeGreaterThan(0); expect(went('火种')).toBeLessThanOrEqual(2); hall(['火种'], 'drill'); const l = [60, 75, 90].map((x) => foe(x)); l.forEach(ablaze); for (const k of ['atk', 'bash', 'maul', 'sunder']) cast(k); expect(went('火种')).toBe(0); hall(['火种'], 'drill'); const q = [60, 75, 90].map((x) => foe(x)); q.forEach(ablaze); start('dragonRush'); until(free); secs(0.5); expect(went('火种')).toBe(9); expect(!!a.dead).toBe(false);
  });
  it('the blow that fells it sets it off as well; 人龙一体\'s goings-off do not', () => { hall(['火种'], 'mount'); const a = foe(100), b = foe(125); ablaze(a); a.hp = 1; cast('dragonRush'); expect(went('火种')).toBeGreaterThan(0); const at = lost(b); expect(at).toBeGreaterThan(0); hall(['火种'], 'ward'); cast('oneBody'); const c = foe(50); ablaze(c); takeShape(h(), 'drill'); secs(0.6); expect(lost(c)).toBeGreaterThan(0); expect(went('火种')).toBe(0); });
});

describe('together, another branch, the words', () => {
  it('a 惩戒骑士 in all of it: nothing of it works', () => { hall([...RED, ...REINS, '火种'], 'free', 'judge'); ablaze(foe(60)); perfect(); cast('dragonRush'); cast('dragonBreath'); expect([rushReady(), bellLit(), rideK()]).toEqual([0, 0, 1]); expect(Object.keys(runStats().gear)).toEqual([]); });
  it('fifty of them on fire, 螺旋绞杀 in the middle with 火种: a step of the game in time', () => { hall([...RED, ...REINS, '火种'], 'drill'); for (let i = 0; i < 50; i++) ablaze(foe(-60 + (i % 25) * 6, (i % 5) * 4 - 8)); let best = Infinity; for (let n = 0; n < 4 && best >= 4; n++) { const t: number[] = []; start('dragonMight'); for (let i = 0; i < 70; i++) { const a = performance.now(); tick(STEP); t.push(performance.now() - a); } t.sort((a, b) => a - b); best = Math.min(best, t[Math.floor(t.length / 2)]); until(free); } expect(best).toBeLessThan(4); });
  it('pieces, 词条, descriptions and effects as the documents have them', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), cls = fs.readFileSync('docs/CLASS.md', 'utf8'), own = E.filter((q) => q.branch === 'dragon'); expect(own).toHaveLength(10); expect(E.slice(583, 593)).toEqual(own); expect([RED.length, REINS.length]).toEqual([5, 3]);
    for (const q of own) { expect(cls, q.name).toContain(q.name); expect(cls, q.name).toContain(q.desc!); expect(q.lv).toBe(40); expect(q.affix).toEqual(q.set === 'redScales' ? { str: 14 } : q.set ? { ms: 0.01 } : q.fx === 'dragonTooth' ? { str: 20, crit: 0.04 } : { str: 16, fai: 10 }); } expect(E.find((q) => q.name === '缰绳的扣戒')!.ring).toBe('range');
    for (const l of [TXT.gear.sets.redScales, TXT.gear.sets.reins]) for (const r of Object.values(l)) for (const t of r as string[]) expect(story).toContain(t); for (const fx of ['dragonTooth', 'kindling']) for (const t of TXT.gear.epics[fx]) expect(story).toContain(t);
    expect([2, 3, 5].map((c) => setEffect('redScales', c))).toEqual(['换形冷却 -30%。', '龙火的灼烧 +35%。', '完美举盾后，换形当场转好。下一次龙突钻个来回，伤害 ×2。']); expect([2, 3].map((c) => setEffect('reins', c))).toEqual(['骑乘、翼形走得快 15%。坠落、践踏大一圈。', '换形后 2 秒里，第一个龙技不进冷却。6 秒一次。']); expect([epicEffect('dragonTooth'), epicEffect('kindling')]).toEqual(['每次换形，射出一枚燃烧的龙牙。放过龙技，才有下一枚。', '龙技打中灼烧的敌人，它身上的火炸开。同一个敌人，1 秒一次。']);
  });
  it('where they say so: each skill\'s lines', () => { hall([...RED, ...REINS, '龙牙']); const pg = (k: string): string => gearSkillLines(k).join(); expect(pg('shape')).toMatch(/「红鳞」2 件.*「缰绳」3 件.*「龙牙」/); expect(pg('dragonBreath')).toContain('「红鳞」3 件'); expect(pg('dragonRush')).toContain('「红鳞」5 件'); expect(pg('dragonMight')).toContain('「缰绳」2 件'); hall(['火种']); for (const k of ['dragonBreath', 'dragonRush', 'dragonMight']) expect(pg(k)).toContain('「火种」'); });
  it('she is at his shoulder again after her second leap', () => { hall(RED, 'ward'); perfect(); setShape('free'); foe(100); cast('dragonRush'); until(() => petNow()?.act === 'leap', 1); secs(2.5); expect(petNow()!.act).not.toBe('leap'); expect(Math.abs(petNow()!.x - h().x)).toBeLessThan(40); });
});
