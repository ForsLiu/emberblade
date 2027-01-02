// BACKLOG 268 (SPEC M9 魔法师的套装和史诗, docs/CLASS.md 奇术师 专属装备): 钟楼, 怀表, 倒悬沙漏 and 回音: each count and each staff, one piece short, what they may not do, another branch, a new
// room; every spell that goes through a 传送门 in two, one by one.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { awakeNow } from '../../src/logic/awake';
import { mpCap } from '../../src/logic/bond';
import { booksNow, ledgerNow, openBook } from '../../src/logic/ledger';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { crystalNow, setCrystal } from '../../src/logic/crystal';
import { clearPosts, endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { epicEffect, setEffect } from '../../src/logic/gearInfo';
import { inp, press } from '../../src/logic/input';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { pastBase, pastCore, pastsNow } from '../../src/logic/past';
import { portalNow } from '../../src/logic/portal';
import { resetSaint } from '../../src/logic/saint';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { startChoice } from '../../src/logic/choice';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import { undoLeft } from '../../src/logic/turnBack';
import { glassFor } from '../../src/logic/chronoGear';
import type { BallProj, BoltProj, DartProj, Mon, SlitProj } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, h = () => W.hero!;
const TOWER = E.filter((q) => q.set === 'belfry').map((q) => q.name), WATCH = E.filter((q) => q.set === 'pocketWatch').map((q) => q.name), SPLIT = DEFAULT_DATA.sets.belfry.bonus['5']!.split!;
const wear = (name: string): void => { const id = E.findIndex((q) => q.name === name); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[id].slot] = save.bag.length - 1; };
const off = (slot: string): void => { delete (save.worn as Record<string, number | undefined>)[slot]; };
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function fresh(names: string[], branch: BranchId = 'chrono', noCd = true): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(268); startDojo('town', true); setClass('mage'); setBranch(branch); setHeroLv(40); setHeroSw({ learnAll: true, noCd }); clearPosts(); W.ents = []; W.projs = []; names.forEach(wear); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 });
}
beforeEach(() => { overrideRandom(() => 0.99); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); game.choice = null; game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
function foe(x: number, y = 222, kind: MonKind = 'skeleton'): Mon { const m = makeMon(kind, x, y, 'hawk'); m.inv = 0; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.km = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
/** The key of `k` pressed (whatever its cooldown was) and its move under way. */
const cast = (k: string, cds = true): void => { until(free); h().mp = Math.max(h().mp, mpCap(h())); if (!save.bar.includes(k)) save.bar[13] = k; if (cds) h().cds[k] = 0; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); expect(h().mkey, k).toBe(k); };
const gear = (n: string): number => runStats().gear[n]?.n ?? 0, lost = (m: Mon): number => 1e9 - m.hp;
/** What one blow × `mult` under `key` takes off somebody clean. */
const plain = (mult: number, key: string): number => { const m = foe(900, 200); hitTarget(h(), m, { mult, stop: 0, light: true }, 0, key); m.remove = true; return lost(m); };
/** Doors at 300 and 470, the hero 60 px before the first, no 旧我. */
const doors = (names: string[]): void => { fresh(names); W.D.branches.chrono.core!.past!.after = 60; cast('portal'); until(free); expect(portalNow()!.doors.map((q) => q.x)).toEqual([300, 470]); h().x = 240; steps(30); };

describe('the pieces', () => {
  it('names, slots, affixes and words as CLASS.md\'s and STORY.md\'s tables have them; at the end of the list; the branch\'s own', () => {
    const mine = E.slice(453, 463); expect(mine).toHaveLength(10); expect(E.filter((q) => q.cls !== 'assassin' && q.cls !== 'knight' && q.branch !== 'raven' && q.branch !== 'venom' && q.branch !== 'hunter' && q.branch !== 'paladin' && q.branch !== 'judge' && q.branch !== 'dragon')).toHaveLength(463); /* the 刺客's come after them: BACKLOG 283 */ expect(mine.every((q) => q.branch === 'chrono' && q.lv === 40)).toBe(true); expect([TOWER.length, WATCH.length]).toEqual([5, 3]);
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 奇术师')[1].split('\n### ')[0], story = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（魔法师）')[1];
    const affix = (q: Equip): string => Object.entries(q.affix!).map(([k, v]) => (k === 'int' ? `智力 +${v}` : `施放速度 +${v * 100}%`)).join('，'), rowOf = (n: string): string => doc.split('\n').filter((l) => l.startsWith(`| ${n} |`)).at(-1)!;
    for (const q of mine) { const row = rowOf(q.set ? DEFAULT_DATA.sets[q.set].name : q.name); expect(row).toContain(q.name); expect(row, q.name).toContain(`| ${affix(q)} |`); expect(row).toContain(`| ${q.desc} |`); } expect(E.find((q) => q.name === '怀表的发条戒')!.ring).toBe('cdr');
    fresh([]); expect([2, 3, 5].map((n) => setEffect('belfry', n))).toEqual(['引力井冷却 -25%。', '旧我的力道从 80% 提到 100%。回廊里从 46% 提到 50%。', '传送门开着，法术穿过门变成两道。每道是原来的 70%。']);
    expect([2, 3].map((n) => setEffect('pocketWatch', n))).toEqual(['时停多记 0.5 秒，结账再多掉 5%。', '逆转后 3 秒内再按，又回到刚才。']);
    expect(epicEffect('hourglass')).toBe('逆转以后，下一个技能不进冷却。逆转冷却 -30%。'); expect(epicEffect('seashell')).toBe(`大飞弹也留旧我。水晶亮满时放的技能，旧我力道 ×${DEFAULT_DATA.epics.seashell.mult}。`);
    const T = TXT.gear; for (const t of [...Object.values(T.sets.belfry).flat(), ...Object.values(T.sets.pocketWatch).flat(), ...T.epics.hourglass, ...T.epics.seashell]) expect(story).toContain(t);
  });
});

describe('钟楼', () => {
  it('2 件: 引力井 comes back sooner; one piece, or another branch: not', () => {
    fresh(TOWER.slice(0, 1)); const cd = skillCd('gravity', 8); fresh(TOWER.slice(0, 2)); expect(skillCd('gravity', 8)).toBeCloseTo(cd * 0.75); fresh(TOWER, 'summon'); expect(skillCd('gravity', 8)).toBeCloseTo(cd);
  });
  it('3 件: a 旧我 strikes as hard as he does himself, in 时空回廊 0.5; wherever it is told; two pieces: 0.8', () => {
    const again = (names: string[]): number => { fresh(names); const m = foe(380); cast('slit'); until(() => lost(m) > 0); const own = lost(m); until(() => lost(m) > own, 4); return (lost(m) - own) / own; };
    expect(again(TOWER.slice(0, 2))).toBeCloseTo(0.8, 2); expect(again(TOWER.slice(0, 3))).toBeCloseTo(1, 2);
    expect(JSON.stringify(passiveInfo('chrono', '旧我'))).toContain('100%'); expect(JSON.stringify(skillInfo('slit'))).toContain('100%'); cast('corridor'); until(free); expect(pastBase()).toBe(0.5); expect(JSON.stringify(skillInfo('slit'))).toContain('50%'); off('head'); steps(1); expect(pastBase()).toBe(0.46);
  });
  it('5 件, 空间切割: to its end as ever, and the rest of it from the door on out of the other in two, 0.7 each, slanting apart; four pieces: straight on', () => {
    const run = (names: string[]): number[] => { doors(names); const l = [foe(275), foe(360), foe(500), foe(630, 222 - 16), foe(630, 222 + 16), foe(690, 248), foe(655, 245)]; cast('slit'); steps(40); return l.map(lost); };
    const four = run(TOWER.slice(0, 4)); expect(four.map((v) => v > 0)).toEqual([true, true, true, false, false, false, false]); // (to 500, and no door takes it)
    const l = run(TOWER), one = plain(4, 'slit'); expect(l[0] / one).toBeCloseTo(1, 1); expect(l[1] / one).toBeCloseTo(1, 1); expect(l[2] / one).toBeCloseTo(1, 1); /* 500: his own line takes it, once */ expect(l[3] / one).toBeCloseTo(SPLIT.mult, 1); expect(l[4] / one).toBeCloseTo(SPLIT.mult, 1); expect(l[5]).toBe(0); expect(l[6]).toBeGreaterThan(0); // 260 px in all: 60 to the door, 200 out of the other
    expect(gear('钟楼（5 件）')).toBe(1);
  });
  it('5 件, standing in the near door as he does when he has just opened them: to its end as ever, and out of the far one in two; wherever he stands nobody is struck less than without, nobody twice', () => {
    for (const k of ['slit', 'ray']) for (const x of [300, 306, 280, 430, 470, 560]) for (const face of [1, -1]) {
      const run = (open: boolean): number[] => { fresh(TOWER); W.D.branches.chrono.core!.past!.after = 2; if (open) { cast('portal'); until(free); } Object.assign(h(), { x, y: 222, face }); steps(30); const l = [100, 180, 260, 326, 400, 450, 500, 600, 680].map((q) => foe(q)); cast(k); until(free); steps(200); return l.map(lost); };
      const shut = run(false), open = run(true); shut.forEach((v, i) => { if (!v) return; const at = `${k} ${x} ${face} ${i}`; if (k === 'ray' && i > 5) { /* at its very end the light pushes him out of reach, half-way through: then the two take him */ expect(open[i], at).toBeGreaterThanOrEqual(v); expect(open[i], at).toBeLessThan(v * 1.5); } else expect(open[i], at).toBe(v); }); if (x === 300 && face === 1) expect(k === 'slit' ? open[7] : open[6]).toBeGreaterThan(0);
    }
  });
  it('5 件: a spot of the story only the two out of the far door reach is struck by them; four pieces: not (BACKLOG 272)', () => {
    for (const k of ['slit', 'ray']) for (const n of [4, 5]) {
      doors(TOWER.slice(0, n)); const e = foe(900, 200, 'boss'); startChoice(e); const r = game.choice!, far = r.spots.filter((s) => s.id !== 'star'), star = r.spots.find((s) => s.id === 'star')!;
      far.forEach((s) => { s.x = 5000; }); Object.assign(star, { x: 600, y: 222 + (k === 'slit' ? 16 : 0), z: 0, w: 20, h: 60 }); Object.assign(r, { phase: 'lit', cast: 0 });
      cast(k); steps(60); expect([r.end, r.phase], `${k} ${n}`).toEqual(n === 5 ? ['star', 'show'] : [null, 'lit']);
    }
  });
  it('5 件, 扫光: the same at each stroke, until he has gone out of the door\'s row', () => {
    doors(TOWER); const near = foe(280), between = foe(400), far = foe(500), past = foe(660); cast('ray'); until(free); expect(lost(near)).toBeGreaterThan(0); expect(lost(between)).toBe(lost(near)); expect(lost(past)).toBe(0); expect(Math.abs(lost(far) / lost(near) - SPLIT.mult * 2)).toBeLessThan(0.08); // (small numbers, rounded each)
   
    doors(TOWER); const b2 = foe(560, 245); h().y = 245; cast('ray'); until(free); expect(lost(b2)).toBe(0);
    doors(TOWER.slice(0, 4)); const b3 = foe(400), f3 = foe(500); cast('ray'); until(free); expect(lost(b3)).toBeGreaterThan(0); expect(lost(f3)).toBe(0);
  });
  it('5 件, 火球 and 冰锥 (another branch\'s): two of each out of the far door, one up the room and one down; whoever the 冰锥 went through before is not struck again', () => {
    doors(TOWER); const m = foe(280); cast('icicle'); until(() => W.projs.some((p) => p.k === 'dart' && p.ported)); steps(3); const d = W.projs.filter((p): p is DartProj => p.k === 'dart'); expect(d).toHaveLength(S.icicle.darts!.n * 2); expect(d.filter((p) => p.half === 1)).toHaveLength(S.icicle.darts!.n); for (const p of d) { expect(p.D.mult).toBeCloseTo(S.icicle.darts!.mult! * 0.7); expect(p.hit.has(m)).toBe(true); expect([-1, 0, 1].some((i) => Math.abs(p.vy - (i * p.D.spread + p.half! * SPLIT.slant) * p.D.speed) < 1e-6)).toBe(true); } expect(new Set(d.map((p) => p.hit)).size).toBe(d.length);
    doors(TOWER); const a = foe(560, 215), b = foe(560, 229); cast('fireball'); until(() => W.projs.some((p) => p.k === 'ball' && p.ported)); const l = W.projs.filter((p): p is BallProj => p.k === 'ball'); expect(l.map((p) => p.vy! / p.B.speed).sort()).toEqual([-SPLIT.slant, SPLIT.slant].sort()); expect(l.every((p) => Math.abs(p.B.blast.mult! - S.fireball.ball!.blast.mult! * 0.7) < 1e-9)).toBe(true); until(() => W.projs.every((p) => p.k !== 'ball' || p.out !== null)); expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBeGreaterThan(0);
    doors(TOWER.slice(0, 4)); cast('fireball'); until(() => W.projs.some((p) => p.k === 'ball' && p.ported)); expect(W.projs.filter((p) => p.k === 'ball')).toHaveLength(1);
  });
  it('5 件, 飞弹: two that go after whoever it was after, 0.7 each; only when the door brings it nearer', () => {
    const shot = (names: string[], x: number): { n: number; dmg: number; out: number } => { doors(names); const m = foe(x); press('atk'); until(() => W.projs.some((p) => p.k === 'bolt')); let out = 0; for (let i = 0; i < 90; i++) { steps(1); if (!out) { const two = W.projs.filter((p): p is BoltProj => p.k === 'bolt' && !!p.half); if (two.length) { expect(Math.max(...two.map((p) => Math.sin(p.dir)))).toBeGreaterThan(0.2); expect(Math.min(...two.map((p) => Math.sin(p.dir)))).toBeLessThan(-0.2); } } out = Math.max(out, W.projs.filter((p): p is BoltProj => p.k === 'bolt' && !!p.half).length); } return { n: W.projs.length, dmg: lost(m), out }; };
    const four = shot(TOWER.slice(0, 4), 560), five = shot(TOWER, 560); expect([four.out, five.out]).toEqual([0, 2]); expect(Math.abs(five.dmg / four.dmg - 1.4)).toBeLessThan(0.08); expect(shot(TOWER, 330).out).toBe(0);
  });
  it('5 件, a 旧我\'s too: his 空间切割, 扫光 and 火球 (in 时空回廊) as his own were', () => {
    fresh(TOWER); cast('portal'); until(free); h().x = 240; steps(30); const m = foe(500); cast('slit'); until(() => lost(m) > 0); const own = lost(m); until(() => lost(m) > own * 1.5, 4); expect((lost(m) - own) / own).toBeCloseTo(1, 1); expect(W.projs.filter((p): p is SlitProj => p.k === 'slit' && !!p.past && !!p.via)).toHaveLength(1);
    fresh(TOWER); cast('portal'); until(free); h().x = 240; steps(30); const r = foe(500), b = foe(400); cast('ray'); until(free); const o2 = lost(r); expect(o2).toBeGreaterThan(0); until(() => !pastsNow().length, 5); expect((lost(r) - o2) / o2).toBeCloseTo(1, 1); expect(lost(b)).toBeGreaterThan(0);
    fresh(TOWER); cast('corridor'); until(free); cast('portal'); until(free); h().x = 240; steps(30); cast('fireball'); until(() => W.projs.some((p) => p.k === 'ball' && !!p.past && !!p.half), 4);
  });
  it('no door, none in his row, one behind him, none any more: every spell as ever', () => {
    fresh(TOWER); const m = foe(500); cast('slit'); steps(40); expect(lost(m)).toBeGreaterThan(0); expect(gear('钟楼（5 件）')).toBe(0);
    doors(TOWER); const b = foe(400); h().y = 240; b.y = 240; cast('slit'); steps(40); expect(lost(b)).toBeGreaterThan(0); doors(TOWER); h().x = 520; const c = foe(600); cast('slit'); steps(40); expect(lost(c)).toBeGreaterThan(0); expect(gear('钟楼（5 件）')).toBe(0);
    doors(TOWER); const d = foe(400); cast('slit'); steps(8); enterRoom(0); expect(portalNow()).toBeNull(); void d;
  });
});

describe('怀表', () => {
  it('2 件: a book open 3.5 s, settled × 1.8, and the skill says so; one piece: 3 s, × 1.75', () => {
    const run = (names: string[]): { t: number; k: number } => { fresh(names); const m = foe(360); cast('halt'); until(() => booksNow().length > 0); const t = booksNow()[0].left; expect(ledgerNow()!.k).toBeCloseTo(0, 5); hitTarget(h(), m, { mult: 1, light: true }, h().x, 'atk1', h().cast); const sum = booksNow()[0].sum; expect(sum).toBeGreaterThan(0); until(() => !booksNow().length, 5); return { t, k: lost(m) / sum }; };
    const a = run(WATCH.slice(0, 1)), b = run(WATCH.slice(0, 2)); expect(a.t).toBeCloseTo(3, 1); expect(a.k).toBeCloseTo(1.75, 1); expect(b.t).toBeCloseTo(3.5, 1); expect(b.k).toBeCloseTo(1.8, 1); expect(JSON.stringify(skillInfo('halt'))).toContain('80%');
  });
  it('2 件: the book a 完美格挡 opens in 时空回廊 as well', () => { fresh(WATCH); const m = foe(360); expect(openBook(h(), m)).toBe(true); expect(booksNow()[0].left).toBe(3.5); expect(booksNow()[0].K.more).toBeCloseTo(1.8); });
  /** Back 3 s, from x 420 to 300; 100 HP lost on the way there. */
  const back = (names: string[], noCd = false): void => { fresh(names, 'chrono', noCd); game.god = false; h().x = 300; steps(150); for (let i = 0; i < 60; i++) { h().x += 2; steps(1); } h().hp -= 100; steps(1); cast('turnBack'); until(free); expect(h().x).toBeCloseTo(300, 0); expect(h().hp).toBe(h().maxHp); };
  const again = (): void => { press('turnBack'); steps(2); };
  it('3 件: pressed again he is where he was, for no MP, on its cooldown, with the better HP of the two, and nobody he passes is struck', () => {
    back(WATCH); expect(undoLeft()).toBeGreaterThan(0.9); steps(60); cast('gust', false); until(free); const waits = pastsNow()[0]; expect(waits.fire - game.atime).toBeGreaterThan(1); const due = waits.fire, mp0 = (h().mp = 5), cd = h().cds.turnBack!, m = foe(360); expect(cd).toBeGreaterThan(5); h().hp -= 50; const hp = h().hp; again(); expect(h().mkey).toBe('turnBack'); until(free); expect(h().x).toBeCloseTo(420, 0); expect(h().mp).toBeGreaterThanOrEqual(mp0); expect(h().cds.turnBack!).toBeLessThan(cd); expect(h().hp).toBe(hp); expect(lost(m)).toBe(0); expect(waits.fire).toBe(due); expect(undoLeft()).toBe(0); expect(gear('怀表（3 件）')).toBe(1);
    steps(10); again(); expect(h().mkey).not.toBe('turnBack'); // once
    back(WATCH); h().hp = 30; again(); until(free); expect(h().hp).toBe(h().maxHp - 100); // the HP he had as he pressed it the first time
  });
  it('3 件: too late, two pieces only, a new room, or tapped twice at once: not', () => {
    back(WATCH); steps(185); again(); expect(h().state).not.toBe('move'); expect(h().x).toBeCloseTo(300, 0); back(WATCH.slice(0, 2)); again(); expect(h().state).not.toBe('move'); back(WATCH); enterRoom(0); again(); expect(h().state).not.toBe('move');
    fresh(WATCH, 'chrono', false); steps(200); h().x = 420; steps(20); cast('turnBack'); steps(3); press('turnBack'); until(free); steps(20); expect(h().x).toBeCloseTo(300, 0); expect(undoLeft()).toBeGreaterThan(0);
  });
  it('3 件, no cooldowns (时空回廊, the 修炼场): one more press after the undoing is a 逆转 again', () => { back(WATCH, true); again(); until(free); steps(30); cast('turnBack'); until(free); expect(undoLeft()).toBeGreaterThan(0.9); });
});

describe('what 逆转 says', () => {
  it('倒悬沙漏 and 怀表 3 件 stand with 逆转, 怀表 2 件 with 时停', () => { fresh([...WATCH, '倒悬沙漏']); const t = JSON.stringify(skillInfo('turnBack')), u = JSON.stringify(skillInfo('halt')); expect(t).toContain('又回到刚才'); expect(t).toContain('下一个技能不进冷却'); expect(u).toContain('结账再多掉 5%'); expect(u).not.toContain('又回到刚才'); });
});
describe('倒悬沙漏', () => {
  const go1 = (k: string): number => { cast(k); return h().cds[k] ?? 0; };
  const up = (names = ['倒悬沙漏']): void => { fresh(names, 'chrono', false); steps(60); cast('turnBack'); until(free); };
  it('the first skill after a 逆转 goes on no cooldown, the second does; 逆转 itself × 0.7; another staff: nothing', () => {
    up([]); const cd = skillCd('turnBack', 20); expect(go1('slit')).toBeGreaterThan(3); up(); expect(skillCd('turnBack', 20)).toBeCloseTo(cd * 0.7); expect(go1('slit')).toBe(0); expect(go1('gravity')).toBeGreaterThan(3); expect(gear('倒悬沙漏')).toBe(1);
  });
  it('6 s, no more; a 觉醒技, 格挡 and 逆转 are not the one, and do not use it up', () => {
    up(); steps(350); expect(glassFor('slit')).toBe(true); steps(20); expect(glassFor('slit')).toBe(false); expect(go1('slit')).toBeGreaterThan(3);
    up(); expect([glassFor('corridor'), glassFor('guard'), glassFor('turnBack'), glassFor('drift')]).toEqual([false, false, false, true]); expect(go1('corridor')).toBeGreaterThan(30); expect(awakeNow()).not.toBeNull(); until(free); expect(go1('drift')).toBe(0);
    up(); expect(go1('turnBack')).toBeGreaterThan(3); until(free); expect(go1('slit')).toBe(0); expect(go1('gravity')).toBeGreaterThan(3);
  });
  it('一键复位, a new run: gone', () => { up(); expect(glassFor('slit')).toBe(true); resetSaint(); expect(glassFor('slit')).toBe(false); });
  it('with 怀表 3 件: going back once more does not make the next one free as well', () => { up(['倒悬沙漏', ...WATCH]); expect(go1('slit')).toBe(0); until(free); press('turnBack'); steps(2); expect(h().mkey).toBe('turnBack'); until(free); expect(glassFor('slit')).toBe(false); expect(go1('gravity')).toBeGreaterThan(3); });
});

describe('回音', () => {
  const third = (): void => { inp.held.atk = true; until(() => h().mkey === 'atk3'); inp.held.atk = false; until(() => h().mkey !== 'atk3'); };
  it('a 大飞弹 leaves a 旧我, who throws one 2 s later; he lights no 水晶, leaves none himself: it ends; the plain 法杖: none', () => {
    fresh([]); foe(420); third(); expect(pastsNow()).toHaveLength(0);
    fresh(['回音']); const m = foe(420); third(); expect(pastsNow()).toHaveLength(1); steps(60); const lit = crystalNow()!.lit, had = lost(m); until(() => W.projs.some((p) => p.k === 'bolt' && !!p.past)); until(() => lost(m) > had); steps(40); expect(crystalNow()!.lit).toBe(lit); expect(pastsNow()).toHaveLength(0); expect(W.projs).toHaveLength(0);
    const own = plain(DEFAULT_DATA.moves.mage.atk3.bolts!.find((b) => b.heavy)!.mult!, 'atk3'); expect((lost(m) - had) / own).toBeCloseTo(pastCore()!.mult, 1);
  });
  it('a skill the full 水晶 paid for: its 旧我 harder; not full, or the plain 法杖: as ever; with 钟楼 3 件 on top of that', () => {
    const K = DEFAULT_DATA.epics.seashell.mult as number, run = (names: string[], lit: number): number => { fresh(names); const m = foe(380); setCrystal(lit); cast('slit'); until(() => lost(m) > 0); const own = lost(m); setCrystal(0); until(() => lost(m) > own, 4); return (lost(m) - own) / own; };
    expect(run(['回音'], 3)).toBeCloseTo(0.8 * K, 1); expect(gear('回音')).toBe(1); expect(run(['回音'], 2)).toBeCloseTo(0.8, 1); expect(run([], 3)).toBeCloseTo(0.8, 1); expect(run(['回音', ...TOWER.slice(0, 3)], 3)).toBeCloseTo(K, 1);
  });
});
