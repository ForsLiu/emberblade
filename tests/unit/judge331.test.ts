// BACKLOG 331 (SPEC M11 9., 验收·惩戒骑士): 焚罪, 威压, 处刑 by real presses. Who burns, how much fiercer for each 罪状; who stands and shakes, for how long, what it had in hand finished; 处刑 with none to five against
// him, what it puts back in the box; the three as the 夜罚者, a third wider; all five from his own hands; what the boxes say.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict, fxLeft, has, held, tickDmg } from '../../src/logic/afflict';
import { boxNow, countSins, setBox, SINS, sinsOn } from '../../src/logic/sins';
import { cutNow, flameK, flamesNow, notches, waveNow } from '../../src/logic/sinArts';
import { nightOn } from '../../src/logic/night';
import { setBranch } from '../../src/logic/branch';
import { faithTime } from '../../src/logic/damage';
import { heroStats } from '../../src/logic/heroStats';
import { shieldPick } from '../../src/logic/shieldBot';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusOf } from '../../src/logic/status';
import { tidyLayout } from '../../src/logic/skillbar';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, F = D.skills.burnSin.sinFire!, V = D.skills.verdict.hits![0], C = D.branches.judge.core!.sins!, HP = 1e7, MINE = ['burnSin', 'dread', 'verdict', 'sunder', 'chains', 'bash', 'avatar', 'guard'];
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP)), long = (s: number): number => faithTime(s, heroStats().fai);
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, lost = (m: Mon): number => HP - m.hp, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(branch: 'judge' | 'paladin' = 'judge'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(30); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true }); save.bar = tidyLayout();
  save.bar = [...MINE, ...Array(14 - MINE.length).fill(null)] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 400, inv: 0, maxHp: 1e6, hp: 1e6, maxMp: 1e4, mp: 1e4 });
}
function foe(dx: number, kind: MonKind = 'skeleton', dy = 0, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9, pdef: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const start = (k: string): void => { h().cds[k] = 0; h().mp = 1e4; press(k as never); until(() => h().state === 'move'); }, cast = (k: string): void => { start(k); until(free); };
const give = (m: Mon, n: number): void => { for (const s of SINS.slice(0, n)) afflict(m, s, 'test', 60); };
const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); setBranch(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('焚罪', () => {
  it('whoever has something against him burns, before and behind; whoever has nothing, or is too far, does not', () => {
    const a = foe(120), b = foe(-120), clean = foe(60), far = foe(230); for (const m of [a, b, far]) give(m, 1); start('burnSin'); steps(3); expect(statusOf(h())).toBe('armor'); until(free);
    expect([a, b, clean, far].map((m) => has(m, 'burn'))).toEqual([true, true, false, false]); expect([lost(clean), lost(far)]).toEqual([0, 0]); expect(sinsOn(a)).toEqual(['feeble', 'burn']); expect(has(clean, 'feeble')).toBe(false);
  });
  it('for each after the first a fifth more, the blow and every tick of the burn', () => {
    const ms = [1, 2, 3, 4].map((n) => { const m = foe(40 + n * 12, 'golem', (n - 2) * 8); m.km = 0; for (const s of (['bind', 'fear', 'feeble', 'break'] as const).slice(0, n)) afflict(m, s, 'test', 60); return m; }); start('burnSin'); until(() => flamesNow().length > 0); expect(flamesNow().map((q) => q.n).sort()).toEqual([1, 2, 3, 4]);
    for (const [i, m] of ms.entries()) { const n = i + 1; expect(flameK(F, n)).toBeCloseTo(1 + F.more * i, 9); const per = m.fx!.burn!.per, one = tickDmg(m, 'burn', 'burnSin') * (1 + C.up * n) / (1 + C.up * (n + 1)); /* (its own fire was not yet against him as it was fixed) */ expect(Math.abs(per - one * flameK(F, n)), `tick ${n}`).toBeLessThanOrEqual(2); }
    const per = ms.map((m) => m.fx!.burn!.per); expect(per[3] / per[0]).toBeCloseTo(flameK(F, 4) * (1 + 4 * C.up) / (1 + C.up), 1); expect(fxLeft(ms[0]).burn!).toBeCloseTo(long(5), 1);
  });
  it('the burn is counted as 焚罪\'s; another fire put on after it burns as that one does', () => { const m = foe(50, 'golem'); m.km = 0; give(m, 3); cast('burnSin'); const per = m.fx!.burn!.per; afflict(m, 'burn', 'dragonBreath'); expect(m.fx!.burn!.per).toBeLessThan(per); expect(m.fx!.burn!.src).toBe('dragonBreath'); });
  it('nobody has anything: nothing burns, nothing breaks', () => { const m = foe(50); cast('burnSin'); expect([lost(m), flamesNow().length]).toEqual([0, 0]); });
});

describe('威压', () => {
  it('the small ones about him stand and begin nothing, not a step from him; an elite shorter; then they come on', () => {
    const a = foe(90), e = foe(-90, 'golem'), far = foe(170); start('dread'); until(() => waveNow() !== null); expect([has(a, 'fear'), has(e, 'fear'), has(far, 'fear')]).toEqual([true, true, false]); expect(fxLeft(a).fear!).toBeCloseTo(long(2.5), 1); expect(fxLeft(e).fear!).toBeCloseTo(long(1), 1);
    for (const m of [a, e]) { m.foe = undefined; m.cd = 0; } e.remove = true; until(free); until(() => a.state === 'idle'); const x = a.x; while (has(a, 'fear')) { expect([a.state, a.x]).toEqual(['idle', x]); steps(1); } expect(sinsOn(a)).toEqual(['fear']); /* (written down a little longer than he shakes) */ secs(0.6); expect(Math.abs(a.x - h().x)).toBeLessThan(Math.abs(x - h().x));
  });
  it('what one has in hand it finishes, and then stands', () => {
    for (const s of ['wind', 'slash']) { const m = foe(30); m.foe = undefined; m.cd = 0; h().hp = 1e6; h().inv = 0; until(() => m.state === s); afflict(m, 'fear', 'test'); expect(held(m), s).toBe(false); until(() => h().hp < 1e6 || h().inv > 0, 1.5); until(() => m.state === 'idle'); expect(has(m, 'fear')).toBe(true); expect(held(m)).toBe(true); m.cd = 0; secs(0.3); expect(m.state).toBe('idle'); m.remove = true; secs(1); }
  });
  it('a boss does not shake and goes on; written down for three seconds', () => {
    const b = foe(100, 'boss', 0, 'hawk'); cast('dread'); expect([has(b, 'fear'), held(b), sinsOn(b)]).toEqual([false, false, ['fear']]); secs(long(3)); expect(countSins(b)).toBe(0);
    b.foe = undefined; b.cd = 0; until(() => b.state === 'wind', 8); const st = b.st; afflict(b, 'fear', 'dread'); steps(3); expect(b.st).toBeGreaterThan(st);
  });
});

describe('处刑', () => {
  it('none to five against him: half a part more for each, and what 惩戒 and 罪状 add', () => {
    let base = 0; for (let n = 0; n <= 5; n++) { const m = foe(40, 'golem'); m.km = 0; give(m, n); afflict(m, 'break', 'x', 60); if (n < 2) delete m.fx!.break; m.pdef = 0; start('verdict'); const was = cutNow(); let v = 0; while (cutNow() === was) { const q = m.hp; steps(1); v = q - m.hp; } /* (the blow alone, no tick of a fire) */ until(free); if (!n) base = v; expect(v / base, String(n)).toBeCloseTo(((V.mult! + V.sin! * n) / V.mult!) * (1 + (C.up + C.more) * n), 1); expect(has(m, 'feeble')).toBe(n > 0); m.remove = true; }
  });
  it('held over his head in 霸体, a notch lit for each; straight down, a 重击; it reaches no farther than the blade', () => {
    const m = foe(40, 'golem'), far = foe(110, 'golem'); m.km = far.km = 0; give(m, 3); start('verdict'); until(() => h().mt > 0.2); expect(statusOf(h())).toBe('armor'); expect(notches(h())).toBe(1); until(() => h().mt > 0.45); expect(notches(h())).toBe(3); expect(lost(m)).toBe(0); until(() => cutNow() !== null); expect(lost(m)).toBeGreaterThan(0); expect(lost(far)).toBe(0); expect(V.heavy).toBe(true); until(free); expect(statusOf(h())).toBeNull(); expect(notches(h())).toBe(0);
  });
  it('whom it fells puts so much into the box, on top of what it draws; no more than full', () => {
    const E = C.box.each, m = foe(40); give(m, 2); cast('verdict'); expect(boxNow()!.v).toBeCloseTo(2 * E, 6); m.remove = true; setBox(0); const q = foe(40); give(q, 2); q.hp = 1; cast('verdict'); expect(q.dead).toBe(true); expect(boxNow()!.v).toBeCloseTo(2 * E + D.skills.verdict.fells!.box, 6);
    setBox(95); const r = foe(40); r.hp = 1; cast('verdict'); expect(boxNow()).toMatchObject({ v: 100, full: true });
  });
  it('a 圣骑士\'s, should he have it: no heavier for them, no box', () => { hall('paladin'); const a = foe(40, 'golem'), d = { ...V }; a.km = 0; give(a, 1); const hit = (m: Mon): number => { const was = m.hp; hitTarget(h(), m, d, h().x, 'verdict', ++h().cast); return was - m.hp; }, one = hit(a), b = foe(40, 'golem'); b.km = 0; expect(one).toBe(hit(b)); expect(boxNow()).toBeNull(); });
});

it('all five against one of them by his own hand alone', () => { const m = foe(40, 'golem'); m.km = 0; for (const k of ['bash', 'sunder', 'chains', 'dread', 'burnSin']) { Object.assign(m, { x: h().x + 40, y: h().y }); cast(k); } expect(sinsOn(m)).toEqual([...SINS]); });
it('as the 夜罚者 each of the three reaches three tenths farther', () => {
  for (const [k, near, wide] of [['burnSin', 170, 221], ['dread', 130, 169], ['verdict', 86, 111]] as const) {
    hall(); const at = (near + wide) / 2 + 8 /* half its body */; let m = foe(at); give(m, 1); cast(k); expect(lost(m), k).toBe(0); m.remove = true; setBox(100); cast('avatar'); expect(nightOn()).toBe(true); setBox(100); m = foe(at); give(m, 1); cast(k); expect(nightOn()).toBe(true); expect(lost(m), k).toBeGreaterThan(0);
  }
});

it('威压 starts with no 化身 and is heard as the boot comes down; 处刑 makes no sound till the blade is down', () => {
  const heard: string[] = [], was = hooks.sfx; hooks.sfx = (n) => { heard.push(n); }; const m = foe(40, 'golem'); m.km = 0; give(m, 3); start('dread'); expect(heard).not.toContain('avatar'); until(free); expect(heard).toContain('dread');
  heard.length = 0; start('verdict'); until(() => notches(h()) === 3); steps(3); expect(heard).toEqual([]); until(free); expect(heard).toContain('verdict'); hooks.sfx = was;
});

it('what the boxes say', () => {
  const t = (v: number): string => String(Number(v.toFixed(2))), one = (v: number): string => String(Number(long(v).toFixed(1)));
  expect(text('burnSin')).toEqual(expect.arrayContaining(['每多一条罪状，火高 20%。', '身上没有罪状的，不烧。', `记上灼罪，${one(5)} 秒。`])); expect(text('burnSin').some((l) => l.startsWith('灼烧：每跳') && l.endsWith(`跳 ${Math.floor(long(5) / 0.5 + 1e-6)} 次`))).toBe(true);
  expect(text('dread')).toEqual(expect.arrayContaining(['恐惧：站着发抖，起不了手。', `抖 ${t(long(2.5))} 秒，精英 ${t(long(2.5) * 0.4)} 秒。`, '首领不抖，照记一条罪状。', `记上恐惧，${one(3)} 秒。`])); expect(text('verdict')).toEqual(expect.arrayContaining(['算惩戒：每条罪状再多 10%，抽一口长夜。', '每条罪状，这一剑再重 15%。', '砍倒了，罪匣回 15%。'])); expect(text('verdict').join()).not.toContain('记上');
  for (const k of ['burnSin', 'dread', 'verdict']) expect(text(k).join(), k).not.toMatch(/[{}]|NaN|undefined/);
});
it('the bots: what is lacking first, 处刑 once there is enough', () => {
  const m = foe(30, 'golem'); h().cds = {}; give(m, 3); expect(shieldPick(h())).toBe('dread'); afflict(m, 'fear', 'test', 60); expect(shieldPick(h())).toBe('burnSin'); afflict(m, 'burn', 'test', 60); expect(shieldPick(h())).toBe('verdict');
});
it('fifty of them on fire at once: a step of the game well under 4 ms', () => { for (let i = 0; i < 50; i++) give(foe(-150 + i * 6, 'skeleton', (i % 5) * 6 - 12), 4); start('burnSin'); const t = performance.now(), n = 60; steps(n); expect((performance.now() - t) / n).toBeLessThan(4); });
