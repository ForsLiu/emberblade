// BACKLOG 297 (SPEC M10 三个觉醒, docs/CLASS.md 影舞者的觉醒技): 影缚 — his shadow at the other end does as he does, a line of its reaction table each; an enemy's face goes by him alone; 影葬 — as many waves as
// his 背刺 come to, those left over by themselves; 霸体 as statusOf has it; the words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { awakeInfo, awakeNow, awakeStats } from '../../src/logic/awake';
import { behind } from '../../src/logic/back';
import { chainNow, tied } from '../../src/logic/chain';
import { decoyNow, killFoes } from '../../src/logic/decoy';
import { clouds } from '../../src/logic/smoke';
import { trapsNow } from '../../src/logic/traps';
import { imprintNow } from '../../src/logic/shade';
import { burialNow, burialWaves, twinNow, twinSeen } from '../../src/logic/twinShade';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { startChoice } from '../../src/logic/choice';
import { statusOf } from '../../src/logic/status';
import { stuckIn } from '../../src/logic/knives';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = S.twinShade.awaken!.twin!, U = S.twinShade.unleash!, R = U.burial!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
const BAR = ['twinShade', 'linkChain', 'decoy', 'shadowKill', 'sweep', 'imprint', 'jabs', 'smoke', 'slipBehind', 'hookChain', 'knifeFan', 'guard'];
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(40); setHeroSw({ learnAll: true, infMp: true, noCd: false }); setBranch('raven');
  for (const e of posts()) e.remove = true; run(STEP); save.bar = [...BAR, null, null] as typeof save.bar; Object.assign(h(), { x: 400, y: 236, face: 1 }); game.god = true;
}
/** One that stands and does nothing (`act`: it fights). */
function foe(dx: number, face = -1, kind: MonKind = 'skeleton', act = false, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: act ? 0.2 : 99, hp: 1e7, maxHp: 1e7, face, pdef: 0, mdef: 0, ...(act ? {} : { foe: { act: false } }) }); W.ents.push(m); return m; }
function cast(k: string): void { until(free); h().cds[k] = 0; const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp, dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0, T = () => twinNow()!;
/** The state on, his hands free, it in its place. */
function open(): void { cast('twinShade'); until(free); run(0.3); expect(twinNow()).not.toBeNull(); }
const still = (m: Mon): void => { Object.assign(m, { state: 'idle', stun: 0, vx: 0, z: 0, vz: 0, juggle: 0 }); };

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('影缚', () => {
  it('the numbers of the table; opened: invincible for 0.6 s, 25 s and more by 信仰, its cooldown from then', () => {
    expect([S.twinShade.mp, S.twinShade.cd, S.twinShade.lv, S.twinShade.awaken!.time, S.twinShade.dur, S.twinShade.inv]).toEqual([100, 60, 35, 25, 0.64, [0, 0.6]]); expect([C.k, C.more, C.off, C.go, C.swap, C.cd]).toEqual([0.4, 0.25, 34, 0.2, 0.4, { slipBehind: 0.2, shadowKill: 0.25, decoy: 0.25 }]); expect([U.dur, U.armor, U.inv, R.t, R.every, R.waves, R.hit.mult]).toEqual([2.2, [0, 2.2], [0, 0.2], 0.4, 0.25, 3, 5]);
    cast('twinShade'); tick(STEP); expect(statusOf(h())).toBe('inv'); expect(awakeInfo()).toMatchObject({ id: 'twinShade', released: false, store: 0 }); expect(awakeNow()!.time).toBeGreaterThanOrEqual(25); expect(h().cds.twinShade).toBeGreaterThan(50); awakeNow()!.left = 0.1; run(0.2); expect(twinNow()).toBeNull(); expect(twinSeen().gone).not.toBeNull();
  });
  it('it stands on the other side of whom he fights, looking at him; round the other way within 0.2 s; with nobody about, back to back with him', () => {
    open(); expect(T()).toMatchObject({ on: 'hero', x: h().x - C.off, face: -1 }); const m = foe(40); run(0.3); expect(T()).toMatchObject({ on: 'foe', face: -1 }); expect(T().x - m.x).toBeCloseTo(C.off); h().x = m.x + 40; run(0.1); expect(T().x).toBeGreaterThan(m.x - C.off); run(C.go); expect(m.x - T().x).toBeCloseTo(C.off); expect(T().face).toBe(1);
    const big = foe(100, -1, 'boss', false, 'hawk'); m.remove = true; run(0.4); expect(T().x - big.x).toBeCloseTo(Math.max(C.off, big.w / 2 + C.body));
  });
  it('on the 影印 while it is near whom he fights; gone too far from it, on the other side again', () => {
    cast('imprint'); until(free); const at = imprintNow()!.x; h().x += 80; const m = foe(-40); open(); expect(T()).toMatchObject({ on: 'mark', x: at }); m.x = at + C.stay + 30; h().x = m.x + 30; run(0.4); expect(T().on).toBe('foe');
  });
  it('an 影印 on his own side of them holds it to nothing: it is on the other', () => { cast('imprint'); until(free); h().x += 20; h().face = 1; const m = foe(34); open(); expect(T().on).toBe('foe'); expect(T().x).toBeGreaterThan(m.x); });
  it('普攻, 扫腿, 甩刀, 乱刺, 突袭, 坠刺: once more from the other side, × 0.4, a row of its own, its numbers no 重击 and no push', () => {
    const m = foe(34, -1); m.km = 0; m.lm = 0; open();
    for (const k of ['atk', 'sweep', 'knifeFan', 'jabs']) { still(m); m.x = h().x + 34; m.face = 1; run(0.3); m.face = 1; m.stare = undefined; const a = dmg('twinShade'), n = runStats().direct.hits; if (k === 'atk') { press('atk'); until(() => h().state === 'move'); } else cast(k); until(free); expect(dmg('twinShade'), k).toBeGreaterThan(a); expect(runStats().direct.hits - n, k).toBeGreaterThan(1); }
    still(m); h().x = m.x - 70; h().face = 1; run(0.3); const a = dmg('twinShade'); h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; run(0.05); press('atk'); until(() => h().mkey === 'dash'); inp.pad = null; until(free); expect(dmg('twinShade'), 'dash').toBeGreaterThan(a);
    still(m); h().x = m.x - 30; h().face = 1; run(0.3); const b = dmg('twinShade'); press('jump'); until(() => h().z > 20); press('atk'); until(() => h().mkey === 'air'); until(free); expect(dmg('twinShade'), 'air').toBeGreaterThan(b);
  });
  it('exactly 0.4 of his: 快刺 on one he is before, it is at the back of: its own is a 背刺, his is not', () => {
    const m = foe(34, -1); open(); still(m); m.face = -1; m.stare = undefined; h().x = m.x - 34; run(0.3); const s0 = awakeNow()!.store, a = dmg('atk1'), b = dmg('twinShade'); press('atk'); until(() => dmg('atk1') > a); const his = dmg('atk1') - a, its = dmg('twinShade') - b; expect(awakeNow()!.store).toBe(s0 + 1);
    const up = 1 + W.D.branches.raven.core!.back!.up; expect(its / his).toBeGreaterThan(C.k); expect(its / his).toBeLessThan(C.k * up * 2.6); /* the 背刺 and its sure crit */ expect(behind(m, h())).toBe(false);
  });
  it('飞刀: it throws one too, none off the belt, and it sticks in nobody', () => {
    const m = foe(120, -1); open(); Object.assign(h(), { x: m.x - 120, face: 1 }); run(0.3); const a = dmg('twinShade'), n = stuckIn(m); press('atk'); until(() => W.projs.some((p) => p.k === 'knife' && p.shade)); expect(W.projs.filter((p) => p.k === 'knife')).toHaveLength(2); run(0.6); expect(dmg('twinShade')).toBeGreaterThan(a); expect(stuckIn(m)).toBe(n + 1);
  });
  it('烟雾弹, 捕兽夹, 箭雨, 蛇吻, 撒沙: where it stands as well', () => {
    const m = foe(40, -1); open(); cast('smoke'); until(() => clouds().length > 0); expect(clouds()).toHaveLength(2); expect(Math.abs(clouds()[0].x - clouds()[1].x)).toBeGreaterThan(40); until(free);
    save.bar.splice(1, 4, 'beartrap', 'arrowRain', 'fang', 'sand'); still(m); cast('beartrap'); until(() => trapsNow().length > 0); expect(trapsNow()).toHaveLength(2); expect(trapsNow()[1].S.mult).toBeCloseTo(S.beartrap.trap!.mult! * C.k); until(free); cast('arrowRain'); until(() => W.projs.filter((p) => p.k === 'arrows').length === 2); until(free); run(2);
    for (const k of ['fang', 'sand']) { still(m); m.x = h().x + 34; run(0.3); const a = dmg('twinShade'); cast(k); until(free); expect(dmg('twinShade'), k).toBeGreaterThan(a); }
  });
  it('影步: a fifth of its cooldown; as he comes out behind it, his shadow is before it', () => {
    const m = foe(80, -1); m.km = 0; expect(skillCd('slipBehind', 10)).toBe(10); open(); expect(skillCd('slipBehind', 10)).toBeCloseTo(2); cast('slipBehind'); until(() => h().x > m.x); expect(T().x).toBeLessThan(m.x); expect(T()).toMatchObject({ on: 'foe', face: 1 }); expect(h().face).toBe(-1); const a = dmg('twinShade'); until(free); expect(dmg('twinShade')).toBeGreaterThan(a);
  });
  it('影印: at once, every 0.4 s, they change places; both look at whom they have between them', () => {
    const m = foe(40, -1); m.km = 0; open(); const x = h().x, there = T().x; cast('imprint'); until(() => h().x !== x); expect(h().x).toBeCloseTo(there); expect(T().x).toBeCloseTo(x); expect([h().face, T().face]).toEqual([-1, 1]); expect(h().cds.imprint).toBeLessThanOrEqual(C.swap); expect(h().cds.imprint).toBeGreaterThan(C.swap - 0.05);
    until(() => h().cds.imprint <= 0); press('imprint'); until(() => Math.abs(h().x - x) < 2); expect(T().x).toBeCloseTo(there); expect([h().face, T().face]).toEqual([1, -1]); awakeNow()!.left = 0.01; run(0.1); expect(skillCd('imprint', 2)).toBe(2);
  });
  it('锁链钩: both hook the same one; it ends up between them', () => {
    const m = foe(150, -1); open(); cast('hookChain'); const a = dmg('twinShade'); until(free); expect(dmg('twinShade')).toBeGreaterThan(a); run(0.3); expect(m.x - h().x).toBeCloseTo(S.hookChain.hook!.to, -1); expect(T().x).toBeGreaterThan(m.x);
    hall(); const n = foe(200, -1); open(); cast('imprint'); until(free); const at = imprintNow()!.x; Object.assign(h(), { x: at - 200, face: 1 }); n.x = at - 60; run(0.4); expect(T().on).toBe('mark'); cast('hookChain'); until(free); expect(n.x).toBeCloseTo((h().x + T().x) / 2, -1);
  });
  it('缚链: whoever is on the line from him to it is tied, far as it is', () => {
    cast('imprint'); until(free); h().x += 190; h().face = -1; const near = foe(-85), far = foe(-175), off = foe(120); open(); expect(T().on).toBe('mark'); cast('linkChain'); until(() => !!chainNow()); expect([near, far, off].map(tied)).toEqual([true, true, false]);
  });
  it('影分身: with 缚链 and 锁链钩 as well', () => { for (const k of ['linkChain', 'hookChain']) { hall(); const m = foe(60, -1); m.km = 0; open(); cast('decoy'); until(free); run(0.2); h().face = 1; const a = dmg('decoy'); cast(k); until(free); expect(dmg('decoy'), k).toBeGreaterThan(a); } });
  it('影分身: that one strikes with his skills too, × 0.25', () => { const m = foe(30, -1); open(); cast('decoy'); until(free); expect(decoyNow()).not.toBeNull(); Object.assign(h(), { x: m.x - 34, face: 1 }); m.x = decoyNow()!.x + 30; h().x = m.x + 34; h().face = -1; run(0.3); const a = dmg('decoy'); cast('sweep'); until(free); expect(dmg('decoy')).toBeGreaterThan(a); });
  it('影杀, 影分身: a quarter of their cooldown; whoever faces him is struck from behind all the same', () => {
    const l = [foe(50, -1), foe(-60, 1), foe(90, 1)]; expect(killFoes(h(), S.shadowKill.kill!, 1).map((q) => q.m)).toEqual([l[2]]); open(); for (const k of ['shadowKill', 'decoy']) expect(skillCd(k, 10)).toBeCloseTo(2.5); l.forEach((m) => { m.stare = undefined; }); const b = runStats().branch.backHits; cast('shadowKill'); until(() => dmg('shadowKill') > 0); expect(l.every((m) => lost(m) > 0)).toBe(true); expect(runStats().branch.backHits - b).toBe(3);
  });
  it('a 完美格挡: it stabs whoever struck, in the back', () => {
    const m = foe(30, -1); open(); press('guard'); inp.held.guard = true; until(() => h().state === 'guard'); const b = runStats().branch.backHits; expect(hitTarget(m, h(), { mult: 1 }, m.x)).toBe(false); inp.held.guard = false; expect(lost(m)).toBeGreaterThan(0); expect(runStats().branch.backHits - b).toBe(1); expect(twinSeen().stabs!.on[0].m).toBe(m); expect(awakeStats().reacts.guard).toBe(1);
  });
  it('one before, one behind, by turns: its face goes by him alone and does not flip', () => {
    const m = foe(34, -1, 'skeleton', true); m.cd = 99; open(); let flips = 0, was = m.face; for (let i = 0; i < 60 * 6; i++) { if (free() || h().mt > (h().move?.cancel ?? 9)) press('atk'); m.cd = 99; Object.assign(m, { x: h().x + 34 }); tick(STEP); if (m.face !== was) { flips++; was = m.face; } } expect(dmg('twinShade')).toBeGreaterThan(0); expect(flips).toBeLessThanOrEqual(1); expect(m.face).toBe(-1);
  });
  it('in a pack it stays by whom he fights, however many its blows reach', () => {
    const l = [30, 70, 110, 150, 190, 230].map((d) => foe(d)); for (const m of l) { m.km = 0; m.lm = 0; } open(); for (let i = 0; i < 240; i++) { if (free() || h().mt > (h().move?.cancel ?? 9)) press('atk'); tick(STEP); expect(T().foe).toBe(l[0]); } expect(lost(l[1])).toBeGreaterThan(0); awakeNow()!.store = 0; cast('twinShade'); until(free); run(0.3); expect(T().foe).toBe(l[0]);
  });
  it.each([['arrowRain', 160], ['smoke', 90]] as const)('天洞: %s from too far off does not choose for him, whatever its own reaches', (k, far) => {
    save.bar[1] = 'arrowRain' as (typeof save.bar)[1]; const b = foe(60, -1, 'boss', false, 'shadow'); open(); startChoice(b); const c = game.choice!, x = c.spots[2].x; Object.assign(h(), { x: x + far, face: 1 }); run(0.4); Object.assign(c, { phase: 'lit', t: 5, cast: h().cast }); cast(k); run(2); expect(c.end).toBeNull(); game.choice = null;
  });
  it.each(['boss', 'skeleton'] as const)('he turns to another, a %s farther off: it goes over to that one, though the first is nearer', (kind) => {
    const a = foe(-34, 1); a.km = 0; open(); expect(T().foe).toBe(a); const b = kind === 'boss' ? foe(48, -1, 'boss', false, 'hawk') : foe(42, -1); b.km = 0; const at = [h().x, a.x, b.x]; for (let i = 0; i < 90; i++) { [h().x, a.x, b.x] = at; h().face = 1; if (free() || h().mt > (h().move?.cancel ?? 9)) press('atk'); tick(STEP); } expect(T().foe).toBe(b); expect(T().x).toBeGreaterThan(b.x);
  });
  it('the one it is by falls to a blow through several: on to the nearest of the rest', () => { const l = [30, 60, 110, 160].map((d) => foe(d)); for (const m of l) { m.km = 0; m.lm = 0; } open(); l[0].hp = 1; cast('knifeFan'); until(free); expect(l[0].dead).toBe(true); expect(T().foe).toBe(l[1]); });
  it('they change places in a pack: it stays where he was, not off beyond the next one', () => { const l = [40, 90, 140].map((d) => foe(d)); for (const m of l) { m.km = 0; m.lm = 0; } open(); cast('sweep'); until(free); run(0.3); const x = h().x; cast('imprint'); until(free); run(0.4); expect(h().x).toBeGreaterThan(l[0].x); expect(T()).toMatchObject({ on: 'mark', foe: l[0] }); expect(T().x).toBeCloseTo(x, 0); });
  it('its smoke turns nobody round to it; a 飞刀 of its lands as hard after the state is over', () => {
    const m = foe(80, -1); m.km = 0; open(); m.face = -1; m.stare = undefined; cast('smoke'); until(free); expect(lost(m)).toBeGreaterThan(0); expect(m.face).toBe(-1);
    const thrown = (over: boolean): number => { hall(); const n = foe(150, -1); n.km = 0; open(); Object.assign(h(), { x: n.x - 150, face: 1 }); cast('imprint'); until(free); h().x = n.x - 100; n.face = -1; run(0.3); const a = dmg('twinShade'); press('atk'); until(() => W.projs.some((p) => p.k === 'knife' && p.shade)); if (over) awakeNow()!.left = 0.001; run(0.5); return dmg('twinShade') - a; }, on = thrown(false); expect(on).toBeGreaterThan(0); expect(Math.abs(thrown(true) - on)).toBeLessThanOrEqual(1);
  });
  it('he falls in the middle of 影葬: no more of it, no shadow', () => { const m = foe(60); open(); awakeNow()!.store = 120; cast('twinShade'); until(() => burialNow()?.i === 2); game.god = false; h().dead = true; run(0.1); const was = lost(m); run(1); expect(burialNow()).toBeNull(); expect(twinNow()).toBeNull(); expect(lost(m)).toBe(was); });
  it('a boss is not held off by it, nor broken', () => {
    const b = foe(40, -1, 'boss', false, 'hawk'); open(); go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; const near = h().x; h().x = b.x - 200; run(0.3); h().y = b.y; Object.assign(b, { state: 'wind', st: 0 }); hitTarget({ team: 0 }, b, { mult: 1, shade: true, quick: true }, T().x, 'twinShade', h().cast); expect(b.state).toBe('wind'); expect(near).toBeLessThan(b.x);
  });
  it('another room: it is by him again, the 背刺 counted stay', () => { open(); awakeNow()!.store = 30; const a = awakeNow(); game.dojo = null; game.dungeon = 0; enterRoom(0); expect(awakeNow()).toBe(a); expect(twinSeen().state).toBeNull(); tick(STEP); expect(twinNow()).not.toBeNull(); expect(awakeNow()!.store).toBe(30); });
});

describe('影葬', () => {
  /** Pressed with `n` 背刺 counted: when each wave struck `m`, s after the press. */
  function bury(n: number, m: Mon): { at: number[]; freeAt: number } { awakeNow()!.store = n; cast('twinShade'); const at: number[] = []; let was = m.hp, t = 0, freeAt = 0; for (let i = 0; i < 60 * 12 && (burialNow() || !freeAt); i++) { tick(STEP); t += STEP; if (m.hp < was) at.push(t); was = m.hp; if (!freeAt && free()) freeAt = t; } return { at, freeAt }; }
  it('three waves from 0.4 s on, a quarter of a second apart; one more for each `per` 背刺; those left over come by themselves', () => {
    const m = foe(60, -1); m.km = 0; open(); expect(burialWaves(R, 0)).toBe(3); expect(burialWaves(R, R.per - 1)).toBe(3); expect(burialWaves(R, R.per * 9)).toBe(12); const few = bury(0, m); expect(few.at).toHaveLength(3); expect(awakeNow()!.released).toBe(true); expect(few.freeAt).toBeGreaterThan(2);
    hall(); const n = foe(60, -1); n.km = 0; open(); const many = bury(R.per * 9 + 3, n); expect(many.at).toHaveLength(12); expect(many.at.at(-1)! - many.at[2]).toBeCloseTo(9 * R.later, 0); hall(); const o = foe(60, -1); o.km = 0; open(); const most = bury(R.per * 15, o); expect(most.at).toHaveLength(18); expect(most.at.at(-1)!).toBeGreaterThan(most.freeAt);
  });
  it('everybody in the picture, whichever way they face, all of it 背刺; the first a 重击 that breaks a boss, the rest not; nobody out of the picture', () => {
    const l = [foe(60, 1), foe(-60, 1), foe(90, -1)], b = foe(40, -1, 'boss', false, 'hawk'), out = foe(0, 1); open(); out.x = game.camX + 700; go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; b.hp = b.maxHp = 1e7; const back = runStats().branch.backHits, s = runStats().moves; void s; awakeNow()!.store = 0; Object.assign(b, { state: 'wind', st: 0 }); cast('twinShade'); until(() => burialNow()?.i === 1); expect(b.state).toBe('interrupted'); expect(runStats().branch.backHits - back).toBe(4); expect(l.every((m) => lost(m) > 0)).toBe(true); expect(lost(out)).toBe(0); expect(runStats().moves['twinShade.unleash']?.uses).toBe(1);
  });
  it('霸体 the whole move, the first 0.2 s 无敌, as statusOf has it; the state goes on to its time; one 解放 a state', () => {
    foe(60); open(); const left = awakeNow()!.left; cast('twinShade'); const seen = new Set<string | null>(); for (let i = 0; i < 125; i++) { tick(STEP); if (h().mkey === 'twinShade') seen.add(`${h().mt < 0.19 ? 'early' : h().mt > 0.27 ? 'late' : 'edge'} ${statusOf(h())}`); } expect([...seen].filter((x) => !x!.startsWith('edge'))).toEqual(['early inv', 'late armor']); expect(awakeNow()!.left).toBeGreaterThan(left - 3.5);
    until(free); const c = h().cast; press('twinShade'); run(0.4); expect(h().cast).toBe(c); expect(awakeStats().releases).toBe(1); awakeNow()!.store = 5; expect(awakeNow()!.store).toBe(5);
  });
  it('they are gone before it comes, or nobody is there: no error', () => { const m = foe(60); open(); awakeNow()!.store = 60; cast('twinShade'); until(() => burialNow()?.i === 2); m.remove = true; run(4); expect(burialNow()).toBeNull(); });
});

describe('the words', () => {
  it('the skill page: its lines and parts; the HUD: how many waves now', () => {
    const t = skillInfo('twinShade')!, l = t.lines.map((q) => q.text); for (const s of ['你出什么招，影子跟着出，伤害是 40%。', '影印没有冷却，和影子换位置。', '影步冷却只剩 20%，影杀、影分身 25%。', '影杀不管它朝哪边。', '完美格挡时，影子从背后捅它。', `影葬：每背刺 ${R.per} 下，多来一波影子。`]) expect(l, s).toContain(s);
    expect(t.parts.map((p) => [p.part, p.n])).toEqual([['回捅', 1], ['影葬', 3]]); open(); awakeNow()!.store = R.per * 2; expect(statusInfo({ id: 'awake' })!.lines.map((q) => q.text)).toContain('影葬现在来 5 波。');
  });
});
