// BACKLOG 308 (docs/CLASS.md 余毒, 缚链, 影杀, 撕裂; docs/STORY.md 技能信息（刺客）): what 五毒 goes on adding after a 引爆; one alone on the chain; whoever stares at the 影分身 is struck in the back; the way out of a 撕裂.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict } from '../../src/logic/afflict';
import { setBranch } from '../../src/logic/branch';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { pullOut, stickIn } from '../../src/logic/knives';
import { coat, count, fiveDot, fiveUp, restOf, snapped, SORTS } from '../../src/logic/venom';
import { chainNow, tied } from '../../src/logic/chain';
import { killed, lured } from '../../src/logic/decoy';
import { preyNow } from '../../src/logic/hunt';
import { behind } from '../../src/logic/back';
import type { BranchId } from '../../src/logic/data';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, F = DEFAULT_DATA.branches.venom.core!.venom!.five, R = S.rend.rend!, C = S.linkChain.chain!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(b: BranchId, bar: string[]): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(40); game.freeSkills = true; setHeroSw({ learnAll: true }); setBranch(b);
  for (const e of posts()) e.remove = true; run(STEP); save.bar = [...bar, ...Array(14 - bar.length).fill(null)] as typeof save.bar; Object.assign(h(), { x: 400, y: 236, face: 1 }); game.god = true;
}
function foe(dx: number, face = -1, kind: MonKind = 'skeleton', bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7, face, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp;
beforeEach(() => { overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('余毒', () => {
  const five = (m: Mon): void => { for (const s of SORTS) if (s === 'poison') coat(m, 3, 'atk1'); else afflict(m, s, 'fang', 30); };
  beforeEach(() => hall('venom', ['detonate', 'rend', 'nest', 'jabs']));
  it('after a 引爆 五毒 goes on adding as with what it took off, for so long; nothing is on them any more', () => {
    const m = foe(60); five(m); const up = fiveUp(m, 'atk1'), dot = fiveDot(m, 'coat'); expect(dot).toBeCloseTo((1 + 5 * F.up) * F.full); cast('detonate'); until(() => snapped()?.done != null); expect(count(m)).toBe(0); expect(fiveUp(m, 'atk1')).toBeCloseTo(up); expect(fiveDot(m, 'coat')).toBeCloseTo(dot);
    run(F.after - 0.1); expect(fiveUp(m, 'atk1')).toBeCloseTo(up); run(0.2); expect(fiveUp(m, 'atk1')).toBe(0); expect(fiveDot(m, 'coat')).toBe(1);
  });
  it('the next 引爆 goes by what is truly on them: its own blow, and the rest it settles; shorter than its cooldown', () => {
    const m = foe(60), o = foe(80); five(m); cast('detonate'); until(() => snapped()?.done != null); coat(m, 2, 'atk1'); coat(o, 2, 'atk1'); expect(count(m)).toBe(1); expect(fiveUp(m, 'detonate')).toBeCloseTo(fiveUp(o, 'detonate')); m.coat!.on = o.coat!.on.map((g) => ({ ...g })); expect(restOf(m)).toBeCloseTo(restOf(o)); expect(F.after).toBeLessThan(S.detonate.cd!);
  });
  it('the status of 淬毒 says how long yet and by how many, of the nearest; no more once as many are on again', () => {
    const said = (): string => JSON.stringify(statusInfo({ id: 'venom' })), m = foe(60); five(m); expect(said()).not.toContain('余毒还剩'); cast('detonate'); until(() => snapped()?.done != null); expect(said()).toMatch(/余毒还剩 [\d.]+ 秒，照 5 种加伤害。/); expect(said()).not.toContain('都没中毒'); coat(m, 2, 'atk1'); expect(said()).toContain('2 层毒'); expect(said()).toContain('余毒还剩'); five(m); expect(said()).not.toContain('余毒还剩');
  });
  it('fewer taken off, less goes on; nobody it did not strike has any; in 毒巢 nothing is taken off and nothing left', () => {
    const m = foe(60), o = foe(90); coat(m, 3, 'atk1'); cast('detonate'); until(() => snapped()?.done != null); expect(fiveUp(m, 'atk1')).toBeCloseTo(F.up); expect(fiveDot(m, 'coat')).toBeCloseTo(1 + F.up); expect(o.taint).toBeUndefined(); until(free); m.taint = undefined;
    five(m); cast('nest'); until(free, 5); h().cds.detonate = 0; const at = game.atime; cast('detonate'); until(() => (snapped()?.done ?? -1) > at); expect(m.taint).toBeUndefined();
  });
  it('the words: 引爆 says how long, not in 毒巢; 乱刺 that only its last stab leaves poison', () => {
    const l = (k: 'detonate' | 'jabs'): string[] => skillInfo(k)!.lines.map((q) => q.text); expect(l('detonate')).toContain(`余毒：引爆后 ${F.after} 秒内，伤害还照刚才那几种异常加。`); expect(l('jabs')).toContain('最后一刺叠 4 层毒。'); expect(l('jabs').join()).not.toContain('一下叠');
    cast('nest'); until(free, 5); expect(l('detonate').join()).not.toContain('余毒');
  });
});

describe('撕裂', () => {
  beforeEach(() => hall('venom', ['rend', 'detonate']));
  it('strikes whoever he stands over, a little behind him too', () => { const m = foe(-12, 1); cast('rend'); run(0.6); expect(lost(m)).toBeGreaterThan(0); });
  it.each(['back', 'roll'] as const)('%s does not cut the first four short, and breaks off those over them', (k) => {
    const m = foe(30); for (const s of SORTS) if (s === 'poison') coat(m, 3, 'atk1'); else afflict(m, s, 'fang', 30); cast('rend'); h().backCd = 0; run(0.2); press(k); run(0.05); expect(h().mkey).toBe('rend'); until(() => h().mt > R.from + (R.n - 1) * R.every + 0.02); press(k); tick(STEP); tick(STEP); expect(h().mkey).toBe(k); expect(S.rend.cancel).toBeGreaterThan(R.from + R.n * R.every);
  });
  it('and says so', () => { expect(skillInfo('rend')!.lines.map((q) => q.text)).toContain('撕满 4 刀，后跳、翻滚能断掉。'); });
});

describe('影舞者', () => {
  beforeEach(() => hall('raven', ['linkChain', 'decoy', 'shadowKill']));
  it('one alone on the chain takes the share itself, once a move; with another there it does not', () => {
    const b = foe(60, -1, 'boss', 'hawk'); cast('linkChain'); until(free); run(0.3); expect(chainNow()!.on).toEqual([b]); b.hp = 1e7; const n = h().cast + 50, was = b.hp; hitTarget(h(), b, { mult: 4, stop: 0, light: true }, h().x, 'atk1', n); const d = was - b.hp; run(0.3); expect(lost(b)).toBeGreaterThan(d); expect(Math.abs(lost(b) - d * (1 + C.share))).toBeLessThanOrEqual(1); const w = lost(b); run(0.5); expect(lost(b)).toBe(w);
    run(C.time); const c = foe(90), e = foe(60); b.remove = true; h().cds.linkChain = 0; cast('linkChain'); until(free); run(0.3); expect([c, e].every(tied)).toBe(true); e.hp = c.hp = 1e7; const x = e.hp; hitTarget(h(), e, { mult: 4, stop: 0, light: true }, h().x, 'atk1', h().cast + 60); const f = x - e.hp; run(0.3); expect(lost(e)).toBe(f); expect(lost(c)).toBeGreaterThan(0);
  });
  it('of two, the one that falls to the blow leaves nothing to the other it struck as well', () => {
    const a = foe(60), b = foe(90); cast('linkChain'); until(free); run(0.3); a.hp = 1; b.hp = 1e7; const n = h().cast + 50; for (const [m, k] of [[a, 9], [b, 1]] as const) hitTarget(h(), m, { mult: k, stop: 0, light: true }, h().x, 'atk1', n); const was = lost(b); expect(a.dead).toBe(true); run(0.5); expect(lost(b)).toBe(was);
  });
  it('影分身, then 影杀 on the spot: whoever stares at it is struck as from behind; a boss, who only glances, is not', () => {
    const l = [-70, -45, 45, 70].map((d) => foe(d, d < 0 ? 1 : -1, d === 70 ? 'golem' : 'skeleton')), b = foe(110, -1, 'boss', 'hawk'); cast('decoy'); until(free); expect(l.every(lured)).toBe(true); expect(behind(b, h())).toBe(false); for (const m of l) m.hp = 1e7; cast('shadowKill'); until(() => !!killed()); run(0.2); const on = killed()!.on; expect(on.map((q) => q.m).filter((m) => l.includes(m))).toHaveLength(4); expect(on.every((q) => q.back)).toBe(true); expect(on.map((q) => q.m)).not.toContain(b); const [a] = l.map(lost); for (const m of l) expect(lost(m)).toBe(a);
  });
  it('the words of both', () => { const l = (k: 'linkChain' | 'shadowKill'): string[] => skillInfo(k)!.lines.map((q) => q.text); expect(l('linkChain')).toContain('只拴住一个，它自己多挨 35%。'); expect(l('shadowKill')).toContain('被影分身引开的小怪和精英，也算背对你。'); });
});

it('猎人: with no arrow in the 猎物, and no trap on the floor for 终猎, how to come by them', () => {
  hall('hunter', ['brand', 'hunt', 'beartrap']); const m = foe(120); cast('brand'); until(() => !!preyNow()); const said = (id: 'prey' | 'awake'): string => JSON.stringify(statusInfo({ id })); hitTarget(h(), m, { mult: 1, pull: true }, h().x, 'atk3', h().cast); pullOut(h()); expect(said('prey')).toContain('猎物身上还没有箭。'); stickIn(m, 2, true); expect(said('prey')).toContain('插着 2 支箭'); h().cds.hunt = 0; cast('hunt'); until(free, 5); expect(said('awake')).toContain('地上没有陷阱。'); expect(said('awake')).not.toContain('0 个');
});
