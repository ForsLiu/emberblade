// BACKLOG 298 (SPEC M10 三个觉醒, docs/CLASS.md 毒牙的觉醒技): 毒巢 — a line of its reaction table each; what is missing, in its order; what is handed on is never handed on again; 引爆 leaves it all on and does not
// snowball; 瘟疫之潮 — three waves over the picture, all five on everybody, the next 引爆 ready and harder, once; the words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, resetDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { awakeInfo, awakeNow, awakeStats } from '../../src/logic/awake';
import { afflict, has } from '../../src/logic/afflict';
import { handOn, nestDrops, nestPuffs, nestSpec, nextSnap, tideNow } from '../../src/logic/nest';
import { coat, layersOn, ownSorts, restOf, snapped, snapReach, sortsOn, SORTS } from '../../src/logic/venom';
import { acidPools, rendNow } from '../../src/logic/venomArts';
import { clouds } from '../../src/logic/smoke';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { statusOf } from '../../src/logic/status';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = S.nest.awaken!.nest!, U = S.nest.unleash!, R = U.tide!, K = S.detonate.snap!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(40); setHeroSw({ learnAll: true, infMp: true, noCd: false }); setBranch('venom');
  for (const e of posts()) e.remove = true; run(STEP); bar('acid', 'numbDart', 'rend', 'sweep', 'sand', 'jabs', 'smoke', 'slipBehind', 'hookChain', 'fang', 'guard'); Object.assign(h(), { x: 400, y: 236, face: 1 }); game.god = true;
}
function bar(...l: string[]): void { const q = ['nest', 'detonate', ...l]; save.bar = [...q, ...Array(14 - q.length).fill(null)] as typeof save.bar; }
/** One that stands and does nothing. */
function foe(dx: number, dy = 0, kind: MonKind = 'skeleton', bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7, pdef: 0, mdef: 0, km: 0, lm: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { until(free); h().cds[k] = 0; const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp, dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;
const clean = (m: Mon): void => { m.fx = {}; m.coat = undefined; m.nested = undefined; };
function open(): void { cast('nest'); until(free); expect(nestSpec()).not.toBeNull(); }
/** Every drop on its way is there. */
const landed = (): void => until(() => nestDrops().length === 0);
/** All five on `m`, his own. */
const all = (m: Mon): void => { coat(m, 3, 'fang'); for (const s of SORTS) if (s !== 'poison') afflict(m, s, 'rend'); };

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('毒巢', () => {
  it('the numbers of the table; opened: invincible for 0.6 s, 25 s and more by 信仰', () => {
    expect([S.nest.mp, S.nest.cd, S.nest.lv, S.nest.awaken!.time, S.nest.dur, S.nest.inv]).toEqual([100, 60, 35, 25, 0.64, [0, 0.6]]); expect([C.order, C.gap, C.near, C.cd, C.coat, C.wide, C.puff.r, C.puff.time]).toEqual([['poison', 'bleed', 'burn', 'blind', 'numb'], 0.5, 110, { detonate: 0.5 }, { fang: 2 }, { sand: 1.3, acid: 1.3, numbDart: 1.3 }, 44, 2.5]); expect([U.dur, U.armor, U.inv, R.waves, R.every, R.hit.mult, R.coat, R.more]).toEqual([2.4, [0, 2.4], [0, 0.2], 3, 0.6, 12, 1, 2]);
    cast('nest'); tick(STEP); expect(statusOf(h())).toBe('inv'); expect(awakeInfo()).toMatchObject({ id: 'nest', released: false }); expect(awakeNow()!.time).toBeGreaterThanOrEqual(25); expect(h().cds.nest).toBeGreaterThan(50); awakeNow()!.left = 0.01; run(0.1); expect(nestSpec()).toBeNull();
  });
  it('普攻: what is missing, in its order, one in half a second on the same one; out of the state none of it', () => {
    const m = foe(30), hit = (): boolean => hitTarget(h(), m, { mult: 0.1, stop: 0 }, h().x, 'atk1', 900); hit(); expect(sortsOn(m)).toEqual([]); open(); const got: string[] = [];
    for (let i = 0; i < 5; i++) { const was = sortsOn(m); hit(); hit(); const l = sortsOn(m).filter((s) => !was.includes(s)); expect(l, `${i}`).toHaveLength(1); got.push(l[0]); m.fx!.burn && (m.fx!.burn.time = 99); run(C.gap - 0.05); hit(); expect(sortsOn(m).length).toBe(i + 1); run(0.07); } expect(got).toEqual(C.order);
    const by = foe(40); hit(); expect(sortsOn(by)).toEqual([]); hitTarget(h(), by, { mult: 0.1 }, h().x, 'atk1', 901); expect(sortsOn(by)).toEqual(['poison']); // (each one its own half second)
  });
  it.each([['sweep', 30], ['knifeFan', 60], ['jabs', 30], ['slipBehind', 80], ['hookChain', 120], ['beartrap', 36], ['arrowRain', 120], ['atk', 30]] as const)('%s, whoever\'s school it is: one more on whom it strikes', (k, dx) => {
    bar('sweep', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'beartrap', 'arrowRain'); open(); const m = foe(dx); m.km = 1; clean(m); coat(m, 1, 'fang'); if (k === 'atk') { press('atk'); until(() => h().state === 'move'); } else cast(k); until(() => has(m, 'bleed'), 4); expect(m.fx!.bleed!.src).toBe('nest');
  });
  it('突袭 and 坠刺 as well', () => {
    open(); const m = foe(60); coat(m, 1, 'fang'); h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; run(0.05); press('atk'); until(() => h().mkey === 'dash'); inp.pad = null; until(free); expect(has(m, 'bleed')).toBe(true);
    clean(m); coat(m, 1, 'fang'); Object.assign(h(), { x: m.x - 30, face: 1 }); press('jump'); until(() => h().z > 20); press('atk'); until(() => h().mkey === 'air'); until(free); expect(has(m, 'bleed')).toBe(true);
  });
  it('蛇吻: twice the layers; 撒沙, 酸液瓶, 麻痹针: their own and one it lacks, over 1.3 × the reach', () => {
    const m = foe(30); cast('fang'); until(free); const n = layersOn(m); clean(m); open(); cast('fang'); until(free); expect([n, layersOn(m)]).toEqual([7, 14]);
    for (const [k, own] of [['sand', 'blind'], ['acid', 'burn'], ['numbDart', 'numb']] as const) { clean(m); m.x = h().x + 60; cast(k); until(() => has(m, own)); expect(sortsOn(m).sort(), k).toEqual([own, 'poison'].sort()); until(free); }
    expect(acidPools()[0].r).toBeCloseTo(S.acid.acid!.r * 1.3); const far = foe(90 * 1.2); cast('sand'); until(free); expect(has(far, 'blind')).toBe(true); awakeNow()!.left = 0.001; run(0.1); clean(far); h().x = far.x - 90 * 1.2 - 2; h().face = 1; cast('sand'); until(free); expect(has(far, 'blind')).toBe(false);
  });
  it('撕裂 on somebody with nothing on: one more with every cut, all five by the third, nine cuts in all, within its move', () => {
    open(); const m = foe(26); clean(m); cast('rend'); const n: number[] = []; let cuts = 0; until(() => { const r = rendNow(h()); if (r && r.cuts.length > cuts) { cuts = r.cuts.length; n.push(sortsOn(m).length); } return free(); }); expect(n.slice(0, 3)).toEqual([3, 4, 5]); /* (the first: a layer, its own 流血, one more) */ expect(n).toHaveLength(S.rend.rend!.n + 5);
  });
  it('撕裂 on one that has two of them already: the first cut one more, not two', () => { open(); const m = foe(26); clean(m); coat(m, 1, 'fang'); afflict(m, 'bleed', 'rend'); cast('rend'); until(() => (rendNow(h())?.cuts.length ?? 0) === 1); expect(sortsOn(m)).toHaveLength(3); });
  it('麻痹针 as far as 1.3 ×', () => { const hit = (): boolean => { const m = foe(300); cast('numbDart'); until(free); m.remove = true; return has(m, 'numb'); }; expect(hit()).toBe(false); open(); expect(hit()).toBe(true); });
  it('烟雾弹: the fog goes with him; out of the state it stays', () => {
    cast('smoke'); until(free); const x = clouds()[0].x; h().x += 60; run(0.1); expect(clouds()[0].x).toBe(x); hall(); open(); cast('smoke'); until(free); h().x += 60; run(0.1); expect(clouds()[0].x).toBeCloseTo(h().x, 0); const m = foe(20); run(0.6); expect(layersOn(m)).toBeGreaterThan(0);
  });
  it('后跳, 前滚翻: a little fog where he was, 2.5 s, a layer every half second on whoever is in it; it hides nobody', () => {
    open(); const x = h().x; press('back'); until(() => h().mkey === 'back'); expect(nestPuffs()).toHaveLength(1); expect(nestPuffs()[0].x).toBeCloseTo(x, 0); until(free); expect(clouds()).toHaveLength(0); const m = foe(0); m.x = x; clean(m); run(1.05); expect(layersOn(m)).toBeGreaterThanOrEqual(2); run(2); expect(nestPuffs()).toHaveLength(0);
    h().backCd = 0; h().face = 1; inp.ax = 1; press('roll'); until(() => h().mkey === 'roll'); inp.ax = 0; expect(nestPuffs()).toHaveLength(1);
  });
  it('a 完美格挡: all five on whoever struck, at once', () => {
    open(); const m = foe(30); press('guard'); inp.held.guard = true; until(() => h().state === 'guard'); expect(hitTarget(m, h(), { mult: 1 }, m.x)).toBe(false); inp.held.guard = false; expect(sortsOn(m)).toEqual([...SORTS]); expect(awakeStats().reacts.guard).toBe(1); expect(() => hitTarget({ team: 1, atk: 1 } as never, h(), { mult: 1 }, 0)).not.toThrow();
  });
});

describe('handed on', () => {
  it('whoever falls hands on what it had, a drop each, to those within 110 px that lack it; what was handed on is not handed on again', () => {
    open(); const a = foe(40), b = foe(120), c = foe(210), far = foe(300); all(a); a.hp = 1; hitTarget(h(), a, { mult: 1 }, h().x, 'sweep', 950); expect(a.dead).toBe(true); expect(nestDrops()).toHaveLength(5); expect(sortsOn(b)).toEqual([]); landed(); expect(sortsOn(b)).toEqual([...SORTS]); expect(ownSorts(b)).toEqual([]); expect(sortsOn(c)).toEqual([]);
    b.hp = 1; run(1); expect(b.dead).toBe(true); expect(nestDrops()).toHaveLength(0); run(1); expect(sortsOn(c)).toEqual([]); expect(sortsOn(far)).toEqual([]);
  });
  it('one that falls to its own poison hands on as well, the last layer\'s last tick too', () => {
    open(); const a = foe(40), b = foe(100); coat(a, 1, 'fang'); a.coat!.on[0].n = 1; a.hp = 1; until(() => !!a.dead); landed(); expect(sortsOn(b)).toEqual(['poison']); const c = foe(-60), d = foe(-100); afflict(c, 'burn', 'acid'); c.hp = 1; until(() => !!c.dead); landed(); expect(has(d, 'burn')).toBe(true);
  });
  it('his own hand puts the same on again: then it is its own, and is handed on', () => { open(); const a = foe(40), b = foe(100), c = foe(180); afflict(a, 'bleed', 'rend'); handOn(a); landed(); expect(ownSorts(b)).toEqual([]); afflict(b, 'bleed', 'rend'); expect(ownSorts(b)).toEqual(['bleed']); handOn(b); landed(); expect(has(c, 'bleed')).toBe(true); });
  it('out of the state nobody hands anything on', () => { const a = foe(40), b = foe(100); all(a); a.hp = 1; hitTarget(h(), a, { mult: 1 }, h().x, 'sweep', 950); run(0.5); expect(sortsOn(b)).toEqual([]); });
  it('fifty in a heap, all with some on, all gone off at once, again and again: at most five drops each, it comes to rest', () => {
    open(); const l = Array.from({ length: 50 }, (_, i) => foe(20 + (i % 10) * 9, (i % 5) * 4 - 8)); l.forEach((m, i) => { afflict(m, SORTS[1 + (i % 4)], 'rend'); if (i % 5 === 0) m.hp = 30; }); const t0 = performance.now(); let most = 0; for (let k = 0; k < 4; k++) { cast('detonate'); for (let i = 0; i < 40; i++) { tick(STEP); most = Math.max(most, nestDrops().length); } } expect(most).toBeGreaterThan(20); expect(most).toBeLessThanOrEqual(250); expect(performance.now() - t0).toBeLessThan(3000);
    expect(l.some((m) => m.dead)).toBe(true); until(() => nestDrops().length === 0, 1); const alive = l.filter((m) => !m.dead); expect(alive.length).toBeGreaterThan(0); expect(alive.some((m) => ownSorts(m).length < sortsOn(m).length)).toBe(true);
  });
});

describe('引爆 in it', () => {
  it('half its cooldown; all is left on, and handed on', () => {
    expect(skillCd('detonate', 10)).toBe(10); open(); expect(skillCd('detonate', 10)).toBeCloseTo(5); const m = foe(60), by = foe(150); all(m); expect(snapReach(h())).toContain(m); const n = layersOn(m); cast('detonate'); until(() => dmg('detonate') > 0); expect(sortsOn(m)).toEqual([...SORTS]); expect(layersOn(m)).toBe(n); landed(); expect(sortsOn(by)).toEqual([...SORTS]);
  });
  it('snapped over and over with nothing new put on: the number never grows', () => {
    open(); const m = foe(60); all(m); for (const s of SORTS) if (m.fx![s]) m.fx![s]!.time = 60; const got: number[] = [], rest: number[] = []; for (let i = 0; i < 6; i++) { m.fx!.bleed!.time = m.fx!.bleed!.age + 3; m.fx!.burn!.time = m.fx!.burn!.age + 1; rest.push(restOf(m)); const a = dmg('detonate'); cast('detonate'); until(() => dmg('detonate') > a); got.push(dmg('detonate') - a); until(free); } /* (a tick more or less is still to come, by when it is pressed) */ const tick1 = Math.max(m.fx!.bleed!.per, m.fx!.burn!.per) * 4; expect(Math.max(...rest)).toBeLessThanOrEqual(rest[0] + tick1); expect(Math.max(...got)).toBeLessThanOrEqual(got[0] + tick1 * K.more);
  });
  it('the state ends between the fingers and the burst: it takes them off, as ever', () => { open(); const m = foe(60); all(m); cast('detonate'); until(() => h().mt > K.t + 0.02); awakeNow()!.left = 0.001; until(() => dmg('detonate') > 0); expect(sortsOn(m)).toEqual([]); });
});

describe('瘟疫之潮', () => {
  it('three waves, each once over everybody in the picture, before him and behind; all five on, four layers each; the first a 重击 that breaks a boss; nobody out of the picture', () => {
    const l = [foe(60), foe(-90), foe(130)], b = foe(40, 0, 'boss', 'hawk'), out = foe(0); open(); for (const m of l) clean(m); out.x = game.camX + 700; Object.assign(b, { state: 'wind', st: 0, mv: 'sweep', brkCd: 0, foe: undefined }); cast('nest'); const hp = l.map((m) => m.hp), hits = l.map(() => [] as number[]); let t = 0, broke = false, layers = 0; until(() => { t += STEP; if (b.state === 'interrupted') broke = true; l.forEach((m, i) => { if (hp[i] - m.hp > 40) hits[i].push(t); hp[i] = m.hp; }); layers = Math.max(layers, layersOn(l[0])); return !tideNow() && t > 1; });
    expect(broke).toBe(true); expect(layers).toBe(R.waves * R.coat); for (const m of l) expect(sortsOn(m)).toEqual([...SORTS]); expect(lost(out)).toBe(0); expect(runStats().moves['nest.unleash']).toMatchObject({ uses: 1 }); expect(hits[1][0]).toBeLessThan(hits[2][0]); // (from behind him on)
  });
  it('then 引爆 is ready, and the next of them, once, deals twice as much for each sort (what was still to come no more than ever, BACKLOG 301); one that reaches nobody does not use it up', () => {
    const snap = (tide: boolean): number[] => { hall(); const m = foe(60); open(); h().cds.detonate = 5; if (tide) { cast('nest'); until(() => !!nextSnap()); expect(h().cds.detonate).toBe(0); until(free); const x = m.x; m.x = 1000; h().cds.detonate = 0; cast('detonate'); until(free); expect(nextSnap()).toBe(R.more); m.x = x; } let again = 0; return [0, 1].map(() => { clean(m); all(m); for (const s of ['bleed', 'burn'] as const) m.fx![s]!.time = 1e-3 + m.fx![s]!.age; m.coat = undefined; coat(m, 1, 'fang'); m.coat!.on[0].per = 1e-9; /* nothing still to come: that is not doubled */ m.fx!.poison = undefined; const a = dmg('detonate'); cast('detonate'); until(() => dmg('detonate') > a); expect(snapped()!.more).toBe(tide && !again++ ? R.more : 1); until(free); return dmg('detonate') - a; }); };
    const a = snap(false), b = snap(true); expect(b[0] / a[0]).toBeGreaterThan(R.more * 0.925); expect(b[0] / a[0]).toBeLessThan(R.more * 1.075); expect(b[1] / a[1]).toBeGreaterThan(0.93); expect(b[1] / a[1]).toBeLessThan(1.07); expect(nextSnap()).toBeNull();
  });
  it('what was still to come is dealt no harder for it (BACKLOG 301)', () => {
    const snap = (tide: boolean): number => { hall(); const m = foe(60); open(); if (tide) { cast('nest'); until(() => !!nextSnap()); until(free); } clean(m); coat(m, 400, 'fang'); h().cds.detonate = 0; const a = dmg('detonate'); cast('detonate'); until(() => dmg('detonate') > a); return dmg('detonate') - a; }; const a = snap(false), b = snap(true); expect(b / a).toBeGreaterThan(1); expect(b / a).toBeLessThan(1.15);
  });
  it('霸体 the whole move, the first 0.2 s 无敌, as statusOf has it; the state goes on to its time; one 解放 a state', () => {
    foe(60); open(); const left = awakeNow()!.left; cast('nest'); const seen = new Set<string | null>(); for (let i = 0; i < 130; i++) { tick(STEP); if (h().mkey === 'nest') seen.add(`${h().mt < 0.19 ? 'early' : h().mt > 0.27 ? 'late' : 'edge'} ${statusOf(h())}`); } expect([...seen].filter((x) => !x!.startsWith('edge'))).toEqual(['early inv', 'late armor']); expect(awakeNow()!.left).toBeGreaterThan(left - 3.5); until(free); const c = h().cast; press('nest'); run(0.4); expect(h().cast).toBe(c); expect(awakeStats().releases).toBe(1);
  });
  it('he falls in the middle of it: no more of it', () => { const m = foe(60); open(); cast('nest'); until(() => tideNow()?.i === 2); game.god = false; h().dead = true; run(0.05); m.fx = {}; m.coat = undefined; const was = lost(m); run(1.5); expect(tideNow()).toBeNull(); expect(lost(m)).toBe(was); expect(nextSnap()).toBeNull(); });
  it('the state over, the next 引爆 is still harder, in the next room too; 一键复位, another branch: gone', () => {
    const tide = (): void => { foe(60); open(); cast('nest'); until(() => !!nextSnap()); until(free); }; tide(); expect(tideNow()?.done ?? true).toBe(true); awakeNow()!.left = 0.01; run(1); expect(nestSpec()).toBeNull(); expect(nextSnap()).toBe(R.more); expect(statusInfo({ id: 'venom' })!.lines.map((q) => q.text)).toContain('下一次引爆，每种异常加的伤害 ×2。'); /* the 淬毒 says it from then on (BACKLOG 305d) */ enterRoom(0); expect(nextSnap()).toBe(R.more);
    hall(); expect(nextSnap()).toBeNull(); tide(); resetDojo(); expect(nextSnap()).toBeNull(); hall(); tide(); setBranch('raven'); expect(nextSnap()).toBeNull();
  });
  it('another room: drops and fog are gone, what the tide left for the next 引爆 is kept with the state', () => { open(); foe(40); cast('nest'); until(() => !!nextSnap()); until(free); press('back'); until(() => nestPuffs().length > 0); game.dojo = null; game.dungeon = 0; enterRoom(0); expect(nestPuffs()).toHaveLength(0); expect(nextSnap()).toBe(R.more); expect(nestSpec()).not.toBeNull(); });
});

describe('the words', () => {
  it('the skill page: its lines and part; the HUD: how hard the next 引爆 is, after the tide only', () => {
    const t = skillInfo('nest')!, l = t.lines.map((q) => q.text); for (const s of ['你每打中一下，补一种它还没有的异常。', '引爆不清掉异常，冷却只剩 50%。', '撒沙、酸液瓶、麻痹针，范围大 30%。', '完美格挡时，它当场挂满五种。', '瘟疫之潮：所有敌人挂满五种，引爆转好。', '潮水过后，下一次引爆，每种异常加的伤害 ×2。']) expect(l, s).toContain(s); expect(t.parts.map((p) => [p.part, p.n])).toEqual([['瘟疫之潮', 3]]);
    foe(60); open(); const line = '下一次引爆，每种异常加的伤害 ×2。', hud = (): string[] => statusInfo({ id: 'awake' })!.lines.map((q) => q.text); expect(hud()).not.toContain(line); expect(skillInfo('detonate')!.lines.map((q) => q.text)).toContain('毒巢里，引爆不清掉异常。'); expect(skillInfo('fang')!.lines.map((q) => q.text).join()).toContain('14'); cast('nest'); until(() => !!nextSnap()); expect(hud()).toContain(line); expect(skillInfo('detonate')!.lines.map((q) => q.text)).toContain(line);
  });
});
