// BACKLOG 325 (SPEC M11 9., 验收·龙骑士): 火花 a drill in his hand: three blows of several hops each, one number on each enemy, the last with what the shield has taken; 钻地 comes up under whoever is nearest, wherever that is;
// 螺旋突刺 goes through; what the boxes of words say; her name: six characters, none, signs, an old save.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { has } from '../../src/logic/afflict';
import { setBranch, skillSpec } from '../../src/logic/branch';
import { under } from '../../src/logic/burrow';
import { giftNow, giftStore } from '../../src/logic/gift';
import { heroMoves } from '../../src/logic/heroClass';
import { petNow } from '../../src/logic/pet';
import { heroShape, petName, resetShapes, setShape } from '../../src/logic/shapes';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { tidyLayout } from '../../src/logic/skillbar';
import { shieldPick } from '../../src/logic/shieldBot';
import { aimSwap, closeSwap, swapOpen, swapWish } from '../../src/logic/swap';
import { skillInfo } from '../../src/logic/skillInfo';
import { panelInfo } from '../../src/logic/optionInfo';
import { countChars, STORY, storyLine } from '../../src/logic/story';
import { upgrade } from '../../src/logic/saveVersion';
import { DOOR_STOP } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, K = D.moves.knight.drill, HP = 1e7, KEYS = ['shape', 'dragonBreath', 'dragonRush'], DIG = D.skills.dragonBreath.forms!.drill!, RUSH = D.skills.dragonRush.forms!.drill!;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, lost = (m: Mon): number => HP - m.hp, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), key = (k: string): void => press(k as never);
function hall(branch: 'dragon' | 'judge' | null = 'dragon'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(20); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true }); save.bar = tidyLayout().map((k) => (k === 'oneBody' /* BACKLOG 337: tests/sim/body337rules.test.ts */ ? null : k)) as typeof save.bar;
  for (const k of KEYS) if (!save.bar.includes(k)) save.bar[save.bar.findIndex((q) => ![...KEYS, 'guard'].includes(q as string))] = k;
  for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 300, inv: 0, maxHp: 1e6, hp: 1e6, maxMp: 1e4, mp: 1e4 }); if (branch === 'dragon') setShape('drill'); W.nums = [];
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const still = (m: Mon): Mon => { m.km = 0; return m; };
/** One round of 普攻: what it took off `m`, by blow, and how long the three took. */
function round(m: Mon): { by: number[]; t: number; nums: number } {
  const by = [0, 0, 0]; let t = 0, was = lost(m); W.nums = []; const seen = new Set<object>(); inp.held.atk = true; key('atk'); until(() => h().mkey === 'atk1');
  while (h().mkey?.startsWith('atk')) { const i = Number(h().mkey!.slice(3)) - 1; if (i === 2) inp.held.atk = false; for (const n of W.nums) if (n.ref === m && n.kind === 'dmg') seen.add(n); tick(STEP); t += STEP; by[i] += lost(m) - was; was = lost(m); if (t > 5) break; } inp.held.atk = false; return { by, t, nums: seen.size };
}

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); setBranch(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('三下钻', () => {
  it('in the place of 普攻, and only with her a drill; 冲锋 and 坠盾 stay his shield\'s', () => {
    expect(['atk1', 'atk2', 'atk3', 'dash', 'air'].map((k) => heroMoves()[k as 'atk1'].name)).toEqual(['钻', '反钻', '长钻', '冲锋', '坠盾']); expect(petNow()).toBe(null); setShape('free'); expect(heroMoves().atk1.name).toBe('直劈'); hall('judge'); expect(heroMoves().atk1.name).toBe('直劈');
  });
  it('three, three and five hops, every one of them lands, each blow one number; farther than the sword', () => {
    const m = still(foe(60)), r = round(m), one = r.by[0] / (3 * 0.4); expect(r.by[1] / one).toBeCloseTo(3 * 0.42, 1); expect(r.by[2] / one).toBeCloseTo(5 * 0.5, 1); expect(r.nums).toBe(3); expect(K.atk1.hits![0].box[1]).toBeGreaterThan(D.moves.knight.atk2.hits![0].box[1]);
  });
  it('its hops do not hold the game up: hardly longer than the sword\'s three blows do, whoever stands in it', () => {
    const t = (n: number, id: 'free' | 'drill' = 'drill'): number => { hall(); setShape(id); const on = Array.from({ length: n }, (_, i) => still(foe(36 + i * 4, 'golem', i - 2))); return on.length ? round(on[0]).t : 0; }, one = t(1), five = t(5); expect(five - one).toBeLessThan(0.05); const len = (m: { atk1: { cancel: number }; atk2: { cancel: number }; atk3: { dur: number } }): number => m.atk1.cancel + m.atk2.cancel + m.atk3.dur; expect(one - len(K)).toBeLessThan(t(1, 'free') - len(D.moves.knight) + 0.12);
  });
  it('the last hop of the third gives what the shield has taken, once', () => {
    const m = still(foe(50)), bare = round(m).by[2]; until(free); giftStore(3, true); const more = giftNow()!.more, r = round(m), one = bare / 2.5; expect((r.by[2] - bare) / one).toBeCloseTo(more, 1); expect([giftNow()!.v, runStats().branch.gifts]).toEqual([0, 1]);
  });
  it('as quick as he may be, no hop is lost', () => { setAttrs({ patk: 1000, aspd: 2 }); const m = still(foe(60)), r = round(m); expect(r.by[2] / r.by[0]).toBeCloseTo(2.5 / 1.2, 1); });
});

describe('钻地', () => {
  const dig = (): void => { h().cds.dragonBreath = 0; key('dragonBreath'); until(() => h().mkey === 'dragonBreath', 1); };
  it('under the floor nothing touches him; he is up at the feet of the nearest; a 重击 that throws them up and burns', () => {
    const m = foe(150, 'skeleton', 30), far = still(foe(-180)); dig(); until(() => under(h()) !== null, 1); expect(statusOf(h())).toBe('inv'); const hp = h().hp; hitTarget({ team: 1, atk: 1000, lv: 20, hit: 1e9 }, h(), { mult: 1, knock: 40 }, 0); expect([h().hp, h().mkey]).toEqual([hp, 'dragonBreath']);
    until(() => lost(m) > 0, 1); expect(Math.abs(h().x - m.x)).toBeLessThan(6); expect(Math.abs(h().y - m.y)).toBeLessThan(4); expect(m.state).toBe('air'); expect(has(m, 'burn')).toBe(true); expect(lost(far)).toBe(0); steps(12); expect(statusOf(h())).toBe(null); until(free);
  });
  it('nobody there: 120 px on; against either wall and the shut door he comes up before it', () => {
    const x = h().x; dig(); until(free); expect(h().x - x).toBeCloseTo(120, -1);
    for (const [at, f] of [[20, -1], [ROOM.w - 20, 1]] as const) { hall(); game.doorOpen = false; Object.assign(h(), { x: at, face: f }); dig(); until(free); expect(h().x).toBeGreaterThan(0); expect(h().x).toBeLessThanOrEqual(f > 0 ? Math.min(ROOM.w, DOOR_STOP) : ROOM.w); const m = still(foe(-f * 90)); dig(); until(() => lost(m) > 0, 1); until(free); } // (and out of the corner again)
  });
  it('whoever he went for walks: he follows; falls meanwhile: he comes up where it lay; lies on the floor: it is struck all the same', () => {
    const m = still(foe(120)); dig(); until(() => under(h()) !== null, 1); m.x += 60; until(() => lost(m) > 0, 1); until(free);
    hall(); const a = foe(120), b = still(foe(150)); dig(); until(() => under(h()) !== null, 1); const at = a.x; a.dead = true; a.hp = 0; a.remove = true; until(free); expect(Math.abs(h().x - at)).toBeLessThan(6); expect(lost(b)).toBeGreaterThan(0);
    hall(); const c = foe(100, 'skeleton'); go(c, 'down'); dig(); until(() => lost(c) > 0, 1);
  });
  it('a boss: up at its feet, its blow broken; he is not stuck in it after', () => { const b = foe(140, 'boss', 0, 'hawk'); b.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; go(b, 'wind'); dig(); until(() => b.state === 'interrupted', 1); until(free); const x = h().x; inp.pad = { x: -1, y: 0, run: false }; secs(0.5); inp.pad = null; expect(x - h().x).toBeGreaterThan(20); });
  it('into another room in the middle of it: up where he comes in, not where he was going', () => { h().x = 400; dig(); until(() => (under(h()) ?? 0) > 0.3, 1); enterRoom(0); const x = h().x; until(() => h().mkey === null, 1); expect(Math.abs(h().x - x)).toBeLessThan(3); expect(under(h())).toBe(null); });
  it('as fast as his casting: still never struck between going down and coming up', () => { setAttrs({ patk: 1000, cspd: 1 }); still(foe(150)); dig(); let in_ = 0; while (h().mkey === 'dragonBreath') { const u = under(h()); if (u !== null) { in_++; expect(statusOf(h())).toBe('inv'); } tick(STEP); } expect(in_).toBeGreaterThan(5); });
});

describe('螺旋突刺', () => {
  it('220 px through all of them, 霸体 on the way; the last blow reaches everybody he has gone through; one number each', () => {
    const on = [60, 110, 160].map((d) => still(foe(d, 'skeleton'))), x = h().x; key('dragonRush'); until(() => h().mkey === 'dragonRush'); W.nums = []; secs(0.2); expect(statusOf(h())).toBe('armor'); const seen = new Set<object>(); let t = 0; while (h().mkey === 'dragonRush' && t < 3) { for (const n of W.nums) if (n.kind === 'dmg') seen.add(n); tick(STEP); t += STEP; } expect(h().x - x).toBeGreaterThan(200); expect(h().x - x).toBeLessThan(245); expect(seen.size).toBe(3); expect(t).toBeLessThan(0.9); const last = RUSH.hits![0].mult!; for (const m of on) expect(lost(m)).toBeGreaterThan(0); expect(last).toBe(1.6);
  });
  it('against the wall: six hops and the last', () => { h().x = ROOM.w - 60; const m = still(foe(30)); key('dragonRush'); until(() => h().mkey === 'dragonRush'); until(free); const all = lost(m); hall(); const n = still(foe(50)), r = round(n); expect(all / (r.by[0] / 1.2)).toBeCloseTo(6 * 0.5 + 1.6, 0); });
});

describe('换形 by its way, as fingers do it', () => {
  it.each([0, 2, 4, 7])('the way %i steps before the key, both let go soon: he does not turn', (lead) => {
    for (const [f, x, id] of [[1, -1, 'ward'], [-1, 1, 'drill']] as const) { hall(); setShape('free'); h().face = f; inp.pad = { x, y: 0, run: false }; steps(lead); key('shape'); steps(3); inp.pad = null; until(free, 1); expect([heroShape(), h().face], `${id} ${lead}`).toEqual([id, f]); }
  });
  it('a way he has walked for a while is the way he faces', () => { setShape('free'); h().face = 1; inp.pad = { x: -1, y: 0, run: false }; secs(0.5); key('shape'); steps(3); inp.pad = null; until(free, 1); expect([heroShape(), h().face]).toEqual(['ward', -1]); });
  it.each(['atk', 'bash', 'dragonRush'])('tapped with its way in the middle of %s: no panel, that shape, as soon as he is free', (from) => {
    setShape('ward'); still(foe(40)); key(from); until(() => h().state === 'move', 1); const end = h().move!.cancel; until(() => h().mt > end - 0.12, 1); const face = h().face; inp.pad = { x: 1, y: 0, run: false }; key('shape'); steps(4); inp.pad = null; until(() => heroShape() === 'drill' || swapOpen(), 1); expect([swapOpen(), heroShape(), h().face]).toEqual([false, 'drill', face]);
    hall(); setShape('ward'); inp.pad = { x: 1, y: 0, run: false }; steps(30); inp.pad = null; steps(5); key('shape'); until(swapOpen, 1); closeSwap(); // a way of before is none
  });
});

it('a new run begins its clock again: no way of the last one\'s, nor how he faced in it', () => {
  const again = (): void => { game.atime = 0; resetShapes(); setShape('free'); }; again(); secs(0.35); inp.pad = { x: -1, y: 0, run: false }; key('shape'); until(() => heroShape() === 'ward', 1); inp.pad = null; until(free, 1); hall(); again(); secs(0.35); key('shape'); until(swapOpen, 1); expect(heroShape()).toBe('free'); closeSwap();
  hall(); setShape('free'); h().face = -1; secs(2); inp.pad = { x: 1, y: 0, run: false }; secs(0.3); again(); secs(0.5); expect(h().face).toBe(1); key('shape'); until(() => heroShape() === 'drill', 1); expect(h().face).toBe(1); inp.pad = null;
});

describe('between', () => {
  it('the bots: his shield for a boss\'s blow, then a drill with what it has taken; else one and the other by turns, each time both 龙技 are spent', () => {
    setShape('free'); const m = foe(40); for (const k of ['shape', 'bash', 'maul', 'swath', 'sunder', 'chains']) h().cds[k] = 0; expect(shieldPick(h())).not.toBe('shape'); giftStore(2, true); expect(shieldPick(h())).toBe('shape'); expect(swapWish()).toBe('drill'); const b = foe(60, 'boss', 0, 'hawk'); go(b, 'wind'); expect(shieldPick(h())).toBe('shape'); expect(swapWish()).toBe('ward'); b.remove = true; b.dead = true; secs(9); expect(giftNow()!.v).toBe(0);
    Object.assign(h().cds, { dragonBreath: 6.5, dragonRush: 8.5, shape: 0 }); h().x = m.x - 40; expect([shieldPick(h()), swapWish()]).toEqual(['shape', 'drill']); setShape('drill'); aimSwap('free'); swapWish(); secs(3.1); Object.assign(h().cds, { dragonBreath: 6.5, dragonRush: 8.5, shape: 0 }); expect([shieldPick(h()), swapWish()]).toEqual(['shape', 'wing']); /* (332) */
  });
  it('the words: the panel, 龙息, 龙突, every number in its place', () => {
    const say = (ls: { text: string }[]): string => ls.map((l) => l.text).join('\n'), info = (k: string): string => say(skillInfo(k)!.lines), p = panelInfo('drill'); expect(p.name).toBe('剑形（现在的样子）'); for (const t of ['一轮 11 下', '龙息：钻地，300%', '龙突：螺旋突刺，50% × 6 段', '灼烧']) expect(say(p.lines)).toContain(t); expect(say(panelInfo('free').lines)).toContain('一轮 3 下');
    expect(info('dragonBreath')).toContain('剑形：钻地，300%'); expect(info('dragonRush')).toContain('剑形：螺旋突刺，50% × 6 段'); for (const k of ['shape', 'dragonBreath', 'dragonRush', 'guard']) expect(info(k), k).not.toMatch(/[{}]|undefined|NaN/); expect(say(p.lines)).not.toMatch(/[{}]|undefined|NaN/); expect(skillInfo('dragonBreath')!.inv).toEqual(DIG.inv); expect(skillInfo('dragonRush')!.parts.map((q) => [q.mult, q.n])).toEqual([[0.5, 6], [1.6, 1]]); expect(skillSpec('dragonBreath')!.multi).toBe(undefined);
  });
});

describe('her name', () => {
  it.each([['', '火花'], ['   ', '火花'], ['小红', '小红'], ['一二三四五六七八', '一二三四五六'], ['<b>&"{名字}', '<b>&"{'], [undefined, '火花'], [7, '火花'], ['🐉🐉🐉🐉🐉🐉🐉', '🐉🐉🐉🐉🐉🐉']])('%j: %s', (raw, name) => { Object.assign(save, newSave('knight'), { pet: raw }); fixSave(); expect(petName()).toBe(name); });
  it('a save of before has none: 火花, and it can be read', () => { const r = upgrade({ v: 63, slots: [{ ...newSave('knight'), pet: undefined }] }, 63); expect(r.v).toBeGreaterThanOrEqual(64); Object.assign(save, newSave('knight'), (r.slots as object[])[0]); fixSave(); expect([save.pet, petName()]).toEqual([undefined, '火花']); });
  it('in the boxes of words and in whoever speaks of her; six characters fit a bubble', () => {
    save.pet = '一二三四五六'; expect(skillInfo('shape')!.lines.some((l) => l.text.includes('让一二三四五六换一个样子'))).toBe(true);
    const own = Object.entries(STORY.lines).filter(([, l]) => l[1].includes('{龙名}')); for (const [k] of own) { const t = storyLine(k)!.text; expect(t).not.toContain('{龙名}'); expect(countChars(t), k).toBeLessThanOrEqual(20); }
    const was = STORY.lines['d1.lit']; STORY.lines['d1.lit'] = ['hock', '{龙名}的饭，做了两份。']; expect(storyLine('d1.lit')!.text).toBe('一二三四五六的饭，做了两份。'); save.pet = '$&'; expect(storyLine('d1.lit')!.text).toBe('$&的饭，做了两份。'); STORY.lines['d1.lit'] = was;
  });
});
it('heroShape is the drill here', () => expect(heroShape()).toBe('drill'));
