// BACKLOG 263 (SPEC M9 三个觉醒, docs/CLASS.md 召唤师的觉醒技): 共鸣核心 — every line of its reaction table; what the 精灵 held pays for it and comes back; the end of it; a net of twenty; the words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { mpCost } from '../../src/logic/blood';
import { bonded, heldShare, heldSum, linesNow, linesOver, mpCap, NET, nextOut } from '../../src/logic/bond';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { magePick } from '../../src/logic/mageBot';
import { netNow, netWays, resonateSeen } from '../../src/logic/resonate';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { spiritsOut } from '../../src/logic/spirits';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { statusInfo } from '../../src/logic/statusInfo';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, N = S.resonate.awaken!.resonate!, C = DEFAULT_DATA.branches.summon.core!.bond!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(x: number, y = 222, kind: MonKind = 'skeleton'): Mon { const m = makeMon(kind, x, y, 'hawk'); m.inv = 0; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { until(free); h().mp = Math.max(h().mp, mpCap(h())); h().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); expect(h().mkey, k).toBe(k); };
const call = (k: string): void => { cast(k); until(free); };
/** The 精灵 stay where they are put and strike nobody of themselves: only the lines are looked at. */
const pin = (...at: [number, number][]): void => { spiritsOut().forEach((q, i) => { const [x, y] = at[i % at.length]; Object.assign(q, { x, y, z: 0, act: null, next: 99, again: null, M: { ...q.M, speed: 1e-9, blows: undefined, reach: 1, stand: 0, every: 99 } }); }); };
const open = (): void => { cast('resonate'); until(free); expect(netNow()).not.toBeNull(); };
const over = (): void => { awakeNow()!.left = 0.001; steps(2); expect(netNow()).toBeNull(); };
const lost = (m: Mon): number => m.maxHp - m.hp, dealt = (k: string): number => runStats().moves[k]?.dmg ?? 0, poke = (m: Mon): void => { hitTarget(h(), m, { mult: 0.01, light: true }, h().x, 'atk1', h().cast); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(40); setBranch('summon'); setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 }); game.god = true; heard.length = 0;
});
afterEach(() => { endDojo(); game.god = false; overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); for (const k in inp.held) inp.held[k] = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('共鸣核心', () => {
  it('the numbers of the table; 无敌 as it opens; pressed again: 星灵 (mage264.test.ts), at no price', () => {
    expect([S.resonate.mp, S.resonate.cd, S.resonate.lv, S.resonate.awaken!.time, S.resonate.dur, S.resonate.inv]).toEqual([100, 60, 35, 25, 0.64, [0, 0.6]]); expect([N.pair, N.near, N.wide, N.cd, N.again, N.flare.mult, N.guard.hit.mult]).toEqual([2, 2, 1.5, 0.35, 0.25, 0.3, 1.2]);
    cast('resonate'); steps(5); expect(statusOf(h())).toBe('inv'); expect(heard).toContain('resonate'); until(free); const mp = h().mp, n = h().cast; h().cds.resonate = 0; press('resonate'); steps(5); expect(h().cast).toBe(n + 1); expect(h().mp).toBeCloseTo(mp, -1); expect(awakeStats()).toMatchObject({ opens: 1, releases: 1 });
  });
  it('what they hold pays for it first, and the rest comes back; in it they hold nothing and nobody gives way', () => {
    const max = h().maxMp; for (let i = 0; i < 6; i++) call('salamander'); expect(heldShare()).toBeCloseTo(0.9); h().mp = 5; expect(mpCost('resonate')).toBe(0); h().cds.resonate = 0; press('resonate'); steps(2); expect(h().mkey).toBe('resonate');
    expect(Math.abs(h().mp - (5 + max * 0.9 - 100))).toBeLessThan(2); expect([heldShare(), mpCap(h()), nextOut()]).toEqual([0, max, null]); until(free); for (let i = 0; i < 4; i++) call('iceWolf'); expect(spiritsOut()).toHaveLength(14); expect(heardOf('partWays')).toBe(0);
    const mp = h().mp; awakeNow()!.left = 0.001; steps(2); expect(netNow()).toBeNull(); expect(h().mp).toBeGreaterThanOrEqual(Math.min(mp, mpCap(h())) - 1); expect(heldSum()).toBeLessThanOrEqual(N.keep + 1e-9); expect(mpCost('resonate')).toBe(Math.max(0, 100 - Math.round(max * heldShare())));
  });
  const heardOf = (k: SfxName): number => heard.filter((q) => q === k).length;
  it('with none out it costs all of its 100, and is not to be had for less', () => { expect(mpCost('resonate')).toBe(100); h().mp = 99; press('resonate'); steps(3); expect(awakeNow()).toBeNull(); h().mp = 150; press('resonate'); steps(3); expect(Math.abs(h().mp - 50)).toBeLessThan(2); });
  it.each([['salamander', 2], ['iceWolf', 2], ['thunderbird', 2], ['stoneGolem', 1]] as const)('%s: %i a call, on feet of their own; out of it one', (k, n) => { call(k); expect(spiritsOut()).toHaveLength(1); open(); call(k); expect(spiritsOut()).toHaveLength(1 + n); if (n > 1) { const [a, b] = spiritsOut().slice(-2); expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(3); } });
  it('the end: the first come go, until the rest hold 60 % at most; those are the latest', () => {
    open(); for (let i = 0; i < 5; i++) call(i % 2 ? 'iceWolf' : 'salamander'); call('stoneGolem'); const all = [...spiritsOut()]; expect(all).toHaveLength(11); expect(heldSum()).toBeCloseTo(1.75); over(); expect(heldSum()).toBeLessThanOrEqual(N.keep + 1e-9); expect(heldSum()).toBeGreaterThan(N.keep - 0.25); expect(mpCap(h())).toBeGreaterThanOrEqual(Math.floor(h().maxMp * 0.4)); expect(spiritsOut().length).toBeGreaterThan(bonded().length); /* one after another */ steps(90); const left = [...spiritsOut()]; expect(left).toEqual(bonded()); expect(left).toEqual(all.slice(-left.length)); expect(h().mp).toBeLessThanOrEqual(mpCap(h())); expect(heardOf('partWays')).toBe(all.length - left.length);
  });
});

describe('the net', () => {
  it('each to him and to its two nearest, no piece twice; half as wide again; kinds in one', () => {
    call('salamander'); call('iceWolf'); call('thunderbird'); expect(linesNow()).toHaveLength(3); open(); pin([340, 222], [360, 222], [500, 222]); const L = linesNow(); expect(L).toHaveLength(1); expect(L[0]).toMatchObject({ kind: NET, kinds: 3, n: 1, half: C.half * N.wide }); expect(L[0].ways).toHaveLength(3 + 3);
    call('salamander'); expect(linesNow()[0].n).toBe(3); expect(linesNow()[0].half).toBe((C.half + 2 * C.more) * N.wide);
    for (const n of [1, 2, 3, 20]) { const l = Array.from({ length: n }, (_, i) => ({ ...spiritsOut()[0], x: 300 + i * 13, y: 200 + (i * 7) % 40 })), w = netWays(h(), l, 2); expect(new Set(w.map(([a, b]) => [a, b].map((q) => l.indexOf(q as never)).sort().join())).size).toBe(w.length); expect(w.filter(([a]) => a === h())).toHaveLength(n); expect(w.length).toBeLessThanOrEqual(3 * n); }
  });
  it('it strikes an enemy once however many pieces lie over them, for as many lines as there are kinds: no less than the lines apart', () => {
    const at = (on: boolean): number => { for (const m of W.ents) m.remove = true; steps(1); if (on) open(); pin([420, 222], [440, 222], [430, 222]); const m = foe(370); poke(m); const n = runStats().branch.lineHits, hp = m.hp; steps(63); expect(runStats().branch.lineHits - n).toBe(on ? 3 : 9); return hp - m.hp; };
    call('salamander'); call('iceWolf'); call('thunderbird'); const apart = at(false), net = at(true); expect(net / apart).toBeGreaterThan(0.95); expect(net / apart).toBeLessThan(1.1);
  });
  it('a piece between two 精灵 strikes too; one too long is slack by itself, the others go on', () => {
    call('salamander'); call('iceWolf'); open(); pin([420, 200], [420, 250]); const between = foe(420, 226), far = foe(560); poke(between); const hp = between.hp; steps(30); expect(between.hp).toBeLessThan(hp);
    pin([420, 222], [300 + C.far + 30, 222]); const L = linesNow()[0]; expect(L.loose).toHaveLength(1); expect(L.slack).toBe(false); poke(between); const q = far.hp; steps(30); expect(far.hp).toBeLessThan(q); // held by the piece between the two
  });
  it('he runs past: it sweeps', () => { call('salamander'); call('iceWolf'); open(); pin([420, 222], [440, 222]); const m = foe(330, 222); h().y = 180; steps(2); poke(m); const n = runStats().branch.sweepHits; inp.pad = { x: 0, y: 1, run: false }; steps(40); inp.pad = null; expect(runStats().branch.sweepHits).toBeGreaterThan(n); });
  it('another room: they come along, the net with them; another branch: gone', () => { call('salamander'); call('iceWolf'); open(); enterRoom(0); steps(2); expect(linesNow()[0].kind).toBe(NET); setBranch('element'); steps(2); expect(netNow()).toBeNull(); expect(linesNow()).toEqual([]); });
  it('he falls in it: they are gone, no error', () => { call('salamander'); open(); call('salamander'); h().dead = true; steps(3); expect(bonded()).toHaveLength(0); h().dead = false; });
});

describe('the lines of the table', () => {
  it.each(['gust', 'starcall', 'ray', 'blink', 'salamander', 'trade', 'chord'] as const)('%s: every 精灵 strikes once more, × 0.25, and the net flares once', (k) => {
    call('salamander'); call('iceWolf'); open(); const m = foe(360); poke(m); steps(40); for (const q of spiritsOut()) Object.assign(q, { next: 99, act: null }); steps(40); const n = dealt('resonate'), a = dealt('salamander'), b = dealt('iceWolf'); for (const q of spiritsOut()) q.next = 99; cast(k); expect(resonateSeen().flare).toBeCloseTo(game.atime, 1); expect(dealt('resonate')).toBeGreaterThan(n); const one = dealt('resonate'), went = new Set<string>(); for (let i = 0; i < 100; i++) { steps(1); for (const q of spiritsOut()) if (q.act) went.add(q.src); }
    expect(dealt('resonate')).toBe(one); expect([...went].sort()).toEqual(['iceWolf', 'salamander']); if (k !== 'trade' /* it knocks them down: they strike at one who cannot be struck */) { expect(dealt('salamander')).toBeGreaterThan(a); expect(dealt('iceWolf')).toBeGreaterThan(b); } expect(awakeStats().reacts[k]).toBe(1);
  });
  it('its strength is × 0.25; 共鸣爆发 in it still asks for the double; out of the state nobody follows', () => {
    call('salamander'); const m = foe(360); poke(m); steps(40); spiritsOut()[0].next = 99; steps(40); cast('blink'); expect(spiritsOut()[0].again).toBeNull(); until(free); open(); spiritsOut()[0].next = 99; steps(5); cast('gust'); expect(spiritsOut()[0].again?.k ?? spiritsOut()[0].act?.k).toBe(0.25); until(free); steps(60); Object.assign(spiritsOut()[0], { act: { m, t: -1, k: 1, gone: 0, done: true, off: 0, from: { x: 0, y: 0, z: 0 } } }); cast('chord'); steps(14); expect(spiritsOut()[0].again?.k).toBe(S.chord.chord!.again);
  });
  it('普攻 sets nothing off', () => { call('salamander'); open(); poke(foe(360)); inp.held.atk = true; steps(60); inp.held.atk = false; expect(dealt('resonate')).toBe(0); });
  it('替身 and 共鸣爆发 come back in 0.35 of the time, as the skill page has it; the others as ever', () => { call('salamander'); open(); expect(skillInfo('trade')!.cd).toBeCloseTo(S.trade.cd * 0.35, 5); expect(skillInfo('chord')!.cd).toBeCloseTo(S.chord.cd * 0.35, 5); expect(skillInfo('gust')!.cd).toBe(S.gust.cd); cast('trade'); expect(h().cds.trade).toBeCloseTo(S.trade.cd * 0.35, 1); over(); expect(skillInfo('trade')!.cd).toBe(S.trade.cd); });
  it('替身 draws the whole net tight: one off to the side of the two is struck, and a boss there broken off', () => {
    const at = (on: boolean): number => { for (const m of W.ents) m.remove = true; steps(1); Object.assign(h(), { x: 300, y: 222, face: 1 }); if (on) open(); pin([460, 222], [380, 180]); foe(380, 184); cast('trade'); const d = dealt('trade'); steps(12); return dealt('trade') - d; };
    call('salamander'); call('iceWolf'); expect(at(false)).toBe(0); expect(at(true)).toBeGreaterThan(0);
  });
  it('共鸣爆发: no gap after it, and × for each kind', () => { call('salamander'); call('iceWolf'); open(); pin([420, 222], [430, 222]); const m = foe(370); expect(linesOver(m)).toBe(2); poke(m); cast('chord'); until(() => heard.includes('chord'), 1); expect(linesNow()[0].cut).toBe(false); const n = runStats().branch.lineHits; steps(25); expect(runStats().branch.lineHits).toBeGreaterThan(n); });
  it("完美格挡: the net draws in on whoever struck, the 精灵 near go for them, not for whom he fights; a bullet's: nothing", () => {
    call('iceWolf'); call('salamander'); open(); const other = foe(250), who = foe(380); poke(other); steps(20); for (const q of spiritsOut()) Object.assign(q, { next: 99, act: null, again: null, x: 340 }); until(free);
    const block = (by: object): void => { until(free); if (!save.bar.includes('guard')) save.bar[12] = 'guard'; h().cds.guard = 0; inp.held.guard = true; press('guard'); steps(1); expect(h().state).toBe('guard'); hitTarget(by as Mon, h(), { mult: 1, knock: 60, stun: 0.3 }, h().x + 100); inp.held.guard = false; };
    const hp = other.hp, d = dealt('resonate'), w = dealt('iceWolf'); block(who); expect(dealt('resonate')).toBeGreaterThan(d); expect(resonateSeen().pull!.m).toBe(who); expect(awakeStats().reacts.guard).toBe(1); steps(60); expect(dealt('iceWolf')).toBeGreaterThan(w); expect(lost(who)).toBeGreaterThan(0); expect(hp - other.hp).toBeLessThan(dealt('resonate')); const e = dealt('resonate'); block({ team: 1, atk: 10, lv: 1 }); expect(dealt('resonate')).toBe(e);
  });
  it('its flare never keeps a boss from its move', () => { call('salamander'); open(); pin([420, 222]); const b = foe(360, 222, 'boss'); go(b, 'walk'); b.foe = { act: true } as Mon['foe']; cast('blink'); expect(dealt('resonate')).toBeGreaterThan(0); expect(b.state).not.toBe('flinch'); });
});

it('twenty of them in one net, fifty enemies: a step takes 4 ms at most', () => {
  open(); for (let i = 0; i < 10; i++) call(['salamander', 'iceWolf', 'thunderbird'][i % 3]); expect(spiritsOut()).toHaveLength(20); for (let i = 0; i < 50; i++) foe(340 + (i % 10) * 16, 190 + Math.floor(i / 10) * 14); poke(W.ents.at(-1)!); steps(30);
  const t: number[] = []; for (let i = 0; i < 90; i++) { if (i % 20 === 0) poke(W.ents.at(-1)!); const a = performance.now(); tick(STEP); t.push(performance.now() - a); } t.sort((a, b) => a - b); console.log(`[263] 20 精灵, 50 enemies: median ${t[45].toFixed(2)} ms, 95 % ${t[85].toFixed(2)} ms`); expect(t[45]).toBeLessThan(4);
});
it('both bots open it by a crowd, then call on past what they would hold', () => { for (const x of [360, 380, 400]) foe(x); h().mp = h().maxMp; save.bar[13] = 'resonate'; expect(magePick(h())).toBe('resonate'); open(); awakeNow()!.released = true; /* 星灵: mage264.test.ts */ for (let i = 0; i < 6; i++) call('salamander'); h().cds.salamander = h().cds.chord = 0; h().cds.trade = 9; h().mp = 300; for (const k of ['thunderbird', 'stoneGolem', 'iceWolf']) h().cds[k] = 9; expect(magePick(h())).toBe('salamander'); });
it('the words: the skill page, the 精灵 on the HUD, the state itself', () => {
  const t = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text); expect(skillInfo('resonate')!.parts.map((p) => p.part)).toEqual(['网亮', '收网', '鹿蹄', '鹿角']); for (const l of ['占着的魔力，也能拿来开它。', '精灵一次来两只，石魔像一尊。', '你放一个技能，精灵都跟着来一下，伤害 ×0.25。', '替身、共鸣爆发的冷却只剩 35%。', '结束时，精灵最多占 60% 的魔力，先来的先走。']) expect(t('resonate')).toContain(l); expect(t('resonate')).toContain('觉醒里再按一次：解放「星灵」。');
  call('salamander'); expect(t('salamander')).toContain('占着 15% 的魔力'); expect(t('chord').join()).toContain('线自己接上'); open(); expect(t('salamander').join()).not.toContain('占着'); expect(t('chord').join()).not.toContain('线自己接上'); expect(statusInfo({ id: 'spirits' })!.lines.map((l) => l.text)).toContain('共鸣核心：都不占魔力。'); const a = statusInfo({ id: 'awake' })!; expect(a.name).toBe('共鸣核心'); expect(a.lines.map((l) => l.text).join()).toContain('星灵');
});
