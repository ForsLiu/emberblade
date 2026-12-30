// BACKLOG 303 (SPEC M10 残光（刺客）, docs/CLASS.md 残光): the 刺客's six: 错身, 借影 (影舞者), 回味, 脏招 (毒牙), 连环, 散箭 (猎人). Each does its own with it and nothing without; whose they are and when; their words;
// what they strike with is the 残光's, sets nothing else off, and never goes on by itself.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { afflict, has, type FxTable } from '../../src/logic/afflict';
import { boonFits, boonLines, boonPool, boons, drawOffer } from '../../src/logic/boons';
import { bloomsNow, boonFell, boonKnifeTick, boonLeft, boonPast, boonSip, boonSorts, looseNow, passesNow, sipsNow, tricksNow, linksNow } from '../../src/logic/boonKnife';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { clearPosts, endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { mark } from '../../src/logic/hunt';
import { inp, press } from '../../src/logic/input';
import { stickIn, stuckIn } from '../../src/logic/knives';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { isExtra } from '../../src/logic/sets';
import { imprintsNow } from '../../src/logic/shade';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { lendTrap, trapsNow } from '../../src/logic/traps';
import { twinNow } from '../../src/logic/twinShade';
import { coat, layersOn, SORTS, sortsOn } from '../../src/logic/venom';
import { fixedHit } from '../../src/logic/ways';
import type { Mon } from '../../src/logic/types';

const WB = DEFAULT_DATA.well.boons as unknown as Record<string, Record<string, number>>, NAME = (id: string): string => DEFAULT_DATA.well.boons[id].name, HP = 1e8;
const OWN: Record<string, string[]> = { raven: ['slipPast', 'leftShade'], venom: ['aftertaste', 'dirtyTrick'], hunter: ['linkedTraps', 'looseArrows'] }, SIX = Object.values(OWN).flat();
const h = () => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => m.maxHp - m.hp;
const steps = (n: number, each?: () => void): void => { for (let i = 0; i < n; i++) { tick(STEP); each?.(); } }, until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
function fresh(branch: BranchId, on: string[] = []): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(303); startDojo('town', true); setClass('assassin'); setBranch(branch); setHeroLv(40); setHeroSw({ learnAll: true }); clearPosts(); W.ents = []; W.projs = []; boons.dojo = [...on]; boons.tally = {}; steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 });
}
beforeEach(() => { overrideRandom(() => 0.99); });
afterEach(() => { overrideRandom(null); fixSeed(null); boons.dojo = []; endDojo(); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
function foe(dx: number, dy = 0, hp = HP, kind: MonKind = 'skeleton'): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, 'hawk'); Object.assign(m, { inv: 0, hp, maxHp: hp, pdef: 0, mdef: 0, km: 0, lm: 0, cd: 999, face: -1, foe: { act: false } }); go(m, 'idle'); W.ents.push(m); return m; }
const cast = (k: string): void => { until(free); h().mp = h().maxMp; if (!save.bar.includes(k as SkillKey) && Object.hasOwn(W.D.skills, k)) save.bar[13] = k as SkillKey; h().cds[k] = 0; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); expect(h().mkey, k).toBe(k); };
const t = (id: string): { n: number; dmg: number } => boons.tally[id] ?? { n: 0, dmg: 0 }, row = (id: string): number => runStats().moves[NAME(id)]?.dmg ?? 0;
const leave = (): void => { game.dojo = null; enterRoom(0); };

describe('whose, when, what they say', () => {
  it('two for each branch, for nobody else; the skill each needs learned first', () => {
    for (const b of ['raven', 'venom', 'hunter', 'blood', 'rune', 'saint', 'cannon', 'clock', 'pistol', 'element', 'summon', 'chrono', null] as const) expect(boonPool([], b, () => true).filter((id) => SIX.includes(id)), `${b}`).toEqual(b ? OWN[b] ?? [] : []);
    const need: Record<string, SkillKey | undefined> = { leftShade: 'imprint', aftertaste: 'detonate', looseArrows: 'brand' };
    for (const [b, ids] of Object.entries(OWN)) for (const id of ids) { const k = need[id]; expect(DEFAULT_DATA.well.boons[id].need, id).toBe(k); expect(boonFits(id, b, (q) => q !== k), id).toBe(!k); expect(boonFits(id, b, (q) => q === k), id).toBe(true); }
  });
  it('the other three classes are offered the same three with the same seed as before they came', () => {
    fresh('raven'); for (const b of ['blood', 'rune', 'saint', 'cannon', 'clock', 'pistol', 'element', 'summon', 'chrono'] as const) for (let s = 1; s < 30; s++) for (const d of [1, 2, 3, 4]) { const now = drawOffer(s, d, [], b, () => true), keep = W.D.well.boons; W.D.well.boons = Object.fromEntries(Object.entries(keep).filter(([id]) => !SIX.includes(id))) as typeof keep; const was = drawOffer(s, d, [], b, () => true); W.D.well.boons = keep; expect(was).toEqual(now); }
  });
  it('their words are STORY.md\'s, the numbers SPEC.md\'s; the bot takes its own before any other', () => {
    fresh('raven'); const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('### 残光（刺客）')[1].split('\n### ')[0], FILL: Record<string, Record<string, string>> = { slipPast: { '{倍率}': '160' }, leftShade: { '{倍率}': '220' }, aftertaste: { '{层数}': '3' }, dirtyTrick: { '{倍率}': '120,180,260' }, looseArrows: { '{倍率}': '90' } };
    for (const [b, ids] of Object.entries(OWN)) { for (const id of ids) { const r = doc.split('\n').find((l) => l.startsWith(`| ${NAME(id)} |`))!.split('|').map((c) => c.trim()); expect(r[2]).toBe(DEFAULT_DATA.branches[b as BranchId].name); let i = 0; expect(boonLines(id).join(' / ')).toBe(r[3].replace(/\{.*?\}/g, (m) => FILL[id][m].split(',')[i++] ?? FILL[id][m])); } expect(DEFAULT_DATA.well.bot.boons[b].slice(0, 2).sort()).toEqual([...ids].sort()); }
    expect(WB.slipPast).toMatchObject({ mult: 1.6, gap: 1 }); expect(WB.leftShade).toMatchObject({ r: 60, mult: 2.2 }); expect(WB.dirtyTrick).toMatchObject({ from: 3, r: 40, mult: 1.2, four: 1.8, five: 2.6, gap: 4 }); expect(WB.looseArrows).toMatchObject({ r: 180, mult: 0.9 });
    for (const id of ['slipPast', 'leftShade', 'dirtyTrick', 'looseArrows']) expect(isExtra(NAME(id)), id).toBe(true);
  });
});

describe('影舞者', () => {
  /** A 前滚翻 through whoever stands there. */
  const through = (): void => { until(free); h().cds.roll = 0; inp.ax = 1; press('roll'); for (let i = 0; i < 6 && h().mkey !== 'roll'; i++) steps(1); expect(h().mkey).toBe('roll'); until(free); inp.ax = 0; };
  it('错身: past somebody in a 前滚翻, a stab of 1.6 at its back, once; without it, none', () => {
    for (const on of [true, false]) { fresh('raven', on ? ['slipPast'] : []); const m = foe(45); through(); expect(h().x).toBeGreaterThan(m.x); steps(15); expect(t('slipPast').n).toBe(on ? 1 : 0); expect(lost(m) > 0).toBe(on); expect(row('slipPast')).toBe(t('slipPast').dmg); expect(t('slipPast').dmg).toBe(lost(m)); }
  });
  it('错身: everybody he goes past, each of them; the same one not again within a second; 影步 as well; a roll that goes past nobody: nothing', () => {
    fresh('raven', ['slipPast']); foe(35); foe(50, 4); through(); steps(15); expect(t('slipPast').n).toBe(2); h().face = -1; h().x = 300; W.ents.forEach((m) => { m.x -= 60; }); inp.ax = 0; steps(1); for (const m of W.ents) m.x = 270; until(free); h().face = -1; h().cds.roll = 0; inp.ax = -1; press('roll'); steps(25); expect(h().x).toBeLessThan(270); inp.ax = 0; expect(t('slipPast').n).toBe(2);
    fresh('raven', ['slipPast']); const m = foe(60); cast('slipBehind'); steps(20); expect(h().x).toBeGreaterThan(m.x); expect(t('slipPast').n).toBe(1); expect(runStats().moves.slipBehind.dmg).toBeGreaterThan(0);
    fresh('raven', ['slipPast']); foe(200); through(); steps(15); expect(t('slipPast').n).toBe(0); fresh('venom', ['slipPast']); expect(boonFits('slipPast', 'venom', () => true)).toBe(false);
  });
  it('错身: no 背刺 (no more for it, none counted), nobody turns round for it; down or gone before it comes: none; another room: none', () => {
    fresh('raven', ['slipPast']); const m = foe(45); through(); steps(3); const face = m.face; steps(12); expect(m.face).toBe(face); expect(runStats().branch.backDmg).toBe(0);
    fresh('raven', ['slipPast']); const d = foe(30); h().cds.roll = 0; inp.ax = 1; press('roll'); until(() => passesNow().length > 0); d.dead = true; d.remove = true; steps(20); expect(t('slipPast').n).toBe(0);
    fresh('raven', ['slipPast']); foe(30); inp.ax = 1; press('roll'); until(() => passesNow().length > 0); leave(); expect(passesNow()).toHaveLength(0);
  });
  it('错身: a 突袭 past somebody, a jump back to an 影印 past somebody: it stares, no stab', () => {
    fresh('raven', ['slipPast']); const m = foe(75); inp.pad = { x: 1, y: 0, run: true }; h().state = 'run'; steps(1); press('atk'); let dash = false; steps(40, () => { if (!dash && h().mkey === 'dash') { dash = true; m.x = h().x + 30; /* (nearer than that at the start it is a 普攻) */ } }); inp.pad = null; expect(dash).toBe(true); expect(h().x).toBeGreaterThan(m.x); expect(runStats().branch.stared).toBe(1); steps(20); expect(t('slipPast').n).toBe(0);
    fresh('raven', ['slipPast']); cast('imprint'); until(free); const o = foe(100); h().x = 500; steps(2); cast('imprint'); until(() => h().x < 400); steps(3); expect(o.stare).toBeDefined(); steps(20); expect(t('slipPast').n).toBe(0);
  });
  it('借影: back on the 影印, where he was goes off: 60 px, 2.2; laying one: nothing; without it, nothing', () => {
    for (const on of [true, false]) {
      fresh('raven', on ? ['leftShade'] : []); cast('imprint'); until(free); expect(imprintsNow()).toHaveLength(1); expect(t('leftShade').n).toBe(0); h().x = 620; const by = foe(-45), out = foe(-75), row2 = foe(10, -30); cast('imprint'); until(() => h().x < 400); steps(2);
      expect(t('leftShade').n).toBe(on ? 1 : 0); expect(lost(by) > 0).toBe(on); expect([lost(out), lost(row2)]).toEqual([0, 0]); expect(bloomsNow()).toHaveLength(on ? 1 : 0); if (on) { expect(bloomsNow()[0].x).toBeCloseTo(620, 0); expect(row('leftShade')).toBe(lost(by)); }
    }
  });
  it('借影: changing places with his shadow in 影缚 is no jump back', () => { fresh('raven', ['leftShade']); foe(60); cast('twinShade'); until(free); until(() => !!twinNow()); steps(30); const x = h().x; cast('imprint'); until(() => Math.abs(h().x - x) > 5); steps(3); expect(t('leftShade').n).toBe(0); });
});

describe('毒牙', () => {
  it('回味: whoever a 引爆 has struck has three layers on again at once; without it none; nobody who had nothing on', () => {
    for (const on of [true, false]) { fresh('venom', on ? ['aftertaste'] : []); const m = foe(60), o = foe(80); coat(m, 5, 'atk1'); afflict(m, 'blind', 'sand'); cast('detonate'); until(() => lost(m) > 0); expect(layersOn(m)).toBe(on ? 3 : 0); expect(has(m, 'blind')).toBe(false); expect(layersOn(o)).toBe(0); expect(t('aftertaste').n).toBe(on ? 1 : 0); }
  });
  it('回味: whom the 引爆 felled has none; it is his own 淬毒 that ticks, counted there', () => {
    fresh('venom', ['aftertaste']); const d = foe(60, 0, 10); coat(d, 5, 'atk1'); cast('detonate'); until(() => !!d.dead); expect(t('aftertaste').n).toBe(0);
    const m = foe(60); coat(m, 1, 'atk1'); cast('detonate'); until(() => t('aftertaste').n > 0); const was = runStats().moves.coat?.dmg ?? 0; steps(60); expect(runStats().moves.coat.dmg).toBeGreaterThan(was); expect(runStats().moves[NAME('aftertaste')]).toBeUndefined();
  });
  it('脏招: the third, the fourth, the fifth to go on each go off: 1.2, 1.8, 2.6; the first two do not; one put on again does not; without it, none', () => {
    for (const on of [true, false]) {
      fresh('venom', on ? ['dirtyTrick'] : []); const m = foe(60), by = foe(90), out = foe(60 + 60), got: number[] = []; m.maxHp = m.hp = 1e9;
      SORTS.forEach((s, i) => { by.fx = {}; if (s === 'poison') coat(m, 1, 'atk1'); else afflict(m, s, 'acid'); const was = lost(by); steps(3); got.push(lost(by) - was); if (i === 2) { afflict(m, 'burn', 'acid'); coat(m, 1, 'atk1'); steps(3); } });
      expect(sortsOn(m)).toHaveLength(5); expect(got.slice(0, 2)).toEqual([0, 0]); expect(t('dirtyTrick').n).toBe(on ? 3 : 0); expect(lost(out)).toBe(0); if (!on) { expect(got).toEqual([0, 0, 0, 0, 0]); continue; }
      expect(got[2]).toBeGreaterThan(0); expect(got[3] / got[2]).toBeCloseTo(1.5, 1); expect(got[4] / got[2]).toBeCloseTo(2.6 / 1.2, 1); expect(row('dirtyTrick')).toBe(t('dirtyTrick').dmg);
    }
  });
  it('脏招: the same one each of the three once in 4 s, however often they go off and on', () => {
    fresh('venom', ['dirtyTrick']); const m = foe(60), all = (): void => { m.fx = {} as FxTable; m.coat = undefined; for (const s of ['blind', 'numb', 'burn', 'bleed'] as const) afflict(m, s, 'acid'); coat(m, 1, 'atk1'); }; all(); steps(12); expect(t('dirtyTrick').n).toBe(3); steps(60, all); expect(t('dirtyTrick').n).toBe(3); steps(200); all(); steps(12); expect(t('dirtyTrick').n).toBe(6);
  });
  it('脏招: a heap of fifty with all five put on at once: each of them takes each of the three once; it puts nothing on anybody; then it is over', () => {
    fresh('venom', ['dirtyTrick']); const l = Array.from({ length: 50 }, (_, i) => foe(50 + i * 0.4)), clean = foe(75); for (const m of l) { for (const s of ['blind', 'numb', 'burn', 'bleed'] as const) { afflict(m, s, 'acid'); m.fx![s]!.per = 0; } coat(m, 1, 'atk1'); }
    expect(tricksNow()).toHaveLength(150); let hits = 0, was = clean.hp; steps(30, () => { if (clean.hp < was) { hits++; was = clean.hp; } }); expect(hits).toBe(3); expect(sortsOn(clean)).toHaveLength(0); expect(t('dirtyTrick').n).toBe(150); steps(60); expect(tricksNow()).toHaveLength(0); expect(t('dirtyTrick').n).toBe(150);
  });
  it('回味 and 脏招 together, 引爆 over and over: it comes to rest by itself', () => { fresh('venom', ['aftertaste', 'dirtyTrick']); const m = foe(60); for (const s of ['blind', 'numb', 'burn', 'bleed'] as const) afflict(m, s, 'acid'); coat(m, 1, 'atk1'); cast('detonate'); steps(40); const n = t('dirtyTrick').n, k = t('aftertaste').n; expect([n, k]).toEqual([3, 1]); steps(420); expect([t('dirtyTrick').n, t('aftertaste').n]).toEqual([n, k]); expect(layersOn(m)).toBe(0); });
  it('another room: none on its way', () => { fresh('venom', ['dirtyTrick']); const m = foe(60); for (const s of ['blind', 'numb', 'burn'] as const) afflict(m, s, 'acid'); expect(tricksNow()).toHaveLength(1); leave(); expect(tricksNow()).toHaveLength(0); });
});

describe('猎人', () => {
  /** The 猎物 at 100 on a trap; two more, 60 and 200 px farther on. */
  const treadOn = (on: boolean, prey = true): Mon => { fresh('hunter', on ? ['linkedTraps'] : []); const m = foe(100); if (prey) mark(m); lendTrap(h(), h().x + 160, h().y); lendTrap(h(), h().x + 300, h().y); lendTrap(h(), h().x + 100, h().y); steps(1); return m; };
  it('连环: the 猎物 treads on one, the nearest other flies at it, no third; whoever is no 猎物, or without it: none', () => {
    const near = (): boolean => trapsNow().some((q) => !q.bit && Math.abs(q.x - (h().x + 160)) < 1), far = (): boolean => trapsNow().some((q) => !q.bit && Math.abs(q.x - (h().x + 300)) < 1), bites = (): number => runStats().branch.traps;
    treadOn(true); expect(trapsNow().filter((q) => q.leap)).toHaveLength(1); expect(linksNow().map((l) => Math.abs(l.x1 - l.x0))).toEqual([60]); /* the chain drawn between the two (BACKLOG 305c) */ steps(40); expect([near(), far(), bites(), t('linkedTraps').n]).toEqual([false, true, 2, 1]); expect(runStats().moves[NAME('linkedTraps')]).toBeUndefined(); expect(runStats().moves.beartrap.dmg).toBeGreaterThan(0);
    for (const [on, prey] of [[true, false], [false, true]] as const) { treadOn(on, prey); steps(40); expect([near(), far(), bites(), t('linkedTraps').n]).toEqual([true, true, 1, 0]); }
  });
  it('连环: a 爆炸陷阱 trodden on calls the next as well; the last one lying calls none', () => {
    fresh('hunter', ['linkedTraps']); const m = foe(55); mark(m); cast('blastTrap'); lendTrap(h(), h().x + 260, h().y); until(() => t('linkedTraps').n === 1, 4); expect(trapsNow().some((q) => q.leap && !q.S.blast)).toBe(true); steps(60); expect(trapsNow().filter((q) => !q.bit)).toHaveLength(0);
    lendTrap(h(), m.x, m.y); steps(30); expect(t('linkedTraps').n).toBe(1);
  });
  const fell = (on: boolean, arrows: number, prey = true): { m: Mon; l: Mon[]; out: Mon } => { fresh('hunter', on ? ['looseArrows'] : []); const m = foe(80, 0, 100), l = [foe(120), foe(180)], out = foe(80 + 200); if (prey) mark(m); stickIn(m, arrows, true); stickIn(m, 2); hitTarget(h(), m, { mult: 9 }, h().x, 'sweep'); expect(m.dead).toBe(true); return { m, l, out }; };
  it('散箭: the 猎物 falls: each arrow in it (no 飞刀) flies at one within 180, by turns; none sticks; nobody farther; without it, or no 猎物, or none in it: nothing', () => {
    const { l, out } = fell(true, 3); expect(looseNow()).toHaveLength(3); steps(60); expect(lost(l[0]) / lost(l[1])).toBeCloseTo(2, 1); expect(lost(out)).toBe(0); expect(l.map(stuckIn)).toEqual([0, 0]); expect(t('looseArrows')).toEqual({ n: 1, dmg: lost(l[0]) + lost(l[1]) }); expect(row('looseArrows')).toBe(t('looseArrows').dmg);
    for (const [on, n, prey] of [[false, 3, true], [true, 3, false], [true, 0, true]] as const) { const q = fell(on, n, prey); steps(60); expect(q.l.map(lost), `${on} ${n} ${prey}`).toEqual([0, 0]); }
  });
  it('散箭: felled by a trap that drives them in, by fire on it: they fly all the same', () => {
    fresh('hunter', ['looseArrows']); const m = foe(80), o = foe(130); mark(m); stickIn(m, 4, true); m.maxHp = 1e8; lendTrap(h(), m.x, m.y); const bite = ((): number => { const D = W.D.skills.beartrap.trap!; return D.mult! * 2; })(); expect(bite).toBeGreaterThan(0); m.hp = 1; steps(3); expect(m.dead).toBe(true); steps(60); expect(lost(o)).toBeGreaterThan(0);
    fresh('hunter', ['looseArrows']); const f = foe(80, 0, 50), b = foe(130); mark(f); stickIn(f, 2, true); fixedHit(f, 60, 'dot', 'acid', 'burn'); expect(f.dead).toBe(true); steps(60); expect(lost(b)).toBeGreaterThan(0);
  });
  it('散箭: driven in (扎深) and dead of that very moment: those count; whom it was for is down before it comes: the next, or nobody; one it fells itself lets none go', () => {
    fresh('hunter', ['looseArrows']); const m = foe(80), o = foe(130); mark(m); stickIn(m, 5, true); lendTrap(h(), m.x, m.y); W.D.skills.beartrap.trap!.mult = 0.01; m.hp = 40; steps(2); expect(m.dead).toBe(true); expect(looseNow()).toHaveLength(5); steps(60); expect(lost(o)).toBeGreaterThan(0);
    const q = fell(true, 2); q.l[0].dead = true; q.l[0].remove = true; steps(60); expect(lost(q.l[1])).toBeGreaterThan(0); const r = fell(true, 2); for (const e of [...r.l, r.out]) { e.dead = true; e.remove = true; } steps(60); expect(looseNow()).toHaveLength(0);
    const s = fell(true, 1); s.l[0].hp = 1; mark(s.l[0]); stickIn(s.l[0], 3, true); steps(60); expect(s.l[0].dead).toBe(true); expect(t('looseArrows').n).toBe(1); expect(lost(s.l[1])).toBe(0);
  });
  it('散箭: felled by the very 标记箭 that marks it: it was the 猎物 for that moment, they fly; once, if it was marked before', () => {
    for (const before of [false, true]) { fresh('hunter', ['looseArrows']); const m = foe(80, 0, 5), o = foe(150, 0); if (before) mark(m); stickIn(m, 3, true); cast('brand'); until(() => !!m.dead); steps(60); expect(t('looseArrows').n, `${before}`).toBe(1); expect(lost(o)).toBeGreaterThan(0); }
  });
  it('another room: none on its way', () => { fell(true, 3); expect(looseNow()).toHaveLength(3); leave(); expect(looseNow()).toHaveLength(0); });
});

describe('all of them', () => {
  /** One of each on its way or just seen. */
  const busy = (): Mon => { fresh('raven', SIX); const m = foe(60); h().mkey = 'roll'; boonPast(h(), m); h().mkey = null; boonLeft(700, 222, 1); setBranch('venom'); boonSip(m, 'detonate'); boonSorts(m, 2, 3); setBranch('hunter'); const q = foe(90); mark(q); stickIn(q, 2, true); boonFell(q, 'atk1'); expect([passesNow(), bloomsNow(), sipsNow(), tricksNow(), looseNow()].map((l) => l.length)).toEqual([1, 1, 1, 1, 2]); return m; };
  it('he falls: nothing is left of them, on its way or seen', () => { const m = busy(); h().dead = true; boonKnifeTick(STEP); expect([passesNow(), bloomsNow(), sipsNow(), tricksNow(), looseNow()].flat()).toHaveLength(0); expect(lost(m)).toBe(0); });
  it('whoever cannot be struck just then (无敌) loses nothing by them', () => { const m = busy(), was = W.ents.map((e) => e.hp); for (const e of W.ents) { e.inv = 1; e.coat = undefined; /* (what ticks is no blow) */ } steps(40, () => { for (const e of W.ents) e.inv = 1; }); expect(W.ents.map((e) => e.hp)).toEqual(was); expect(statusOf(m)).toBe('inv'); expect([passesNow(), tricksNow(), looseNow()].flat()).toHaveLength(0); for (const id of ['slipPast', 'dirtyTrick', 'looseArrows']) expect(t(id).dmg).toBe(0); });
});
