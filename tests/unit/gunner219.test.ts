// BACKLOG 219 (SPEC M8 三个觉醒的数, docs/CLASS.md 发条师的觉醒技): 总动员 — no spring runs down, the arcs (who is joined, whom they strike, only at a
// skill), the little 发条兵, every line of the reaction table; 总装巨像 — put together, one punch a move, harder the more went into it, everyone
// back where they stood with a full spring; the bots, the words. (The 修炼场's sequence, a minute of anything: tests/sim/.)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { has } from '../../src/logic/afflict';
import { statusOf } from '../../src/logic/status';
import { castable } from '../../src/logic/possess';
import { legionNow, machinesOut, machinesUp, runsLow, type Machine } from '../../src/logic/machines';
import { arcAge, arcs, musterNow } from '../../src/logic/muster';
import { colossusNow, punchBy, punchMult } from '../../src/logic/colossus';
import { awakeNow, awakeOpen, awakeStats } from '../../src/logic/awake';
import { gunPick } from '../../src/logic/gunBot';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { skillCd } from '../../src/logic/sets';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, U = S.muster.awaken!.muster!, C = S.muster.unleash!.colossus!;
const hero = () => W.hero!, run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0, says = (part: string): number => skillInfo('muster')!.parts.find((p) => p.part === part)!.dmg;
const of = (kind: string): Machine[] => machinesOut().filter((q) => q.M.kind === kind), small = (): Machine[] => machinesOut().filter((q) => q.small);
function fresh(b: BranchId = 'clock'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b); setHeroLv(40);
  W.ents.length = 0; W.projs.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1, mp: 1e5, maxMp: 1e5 }); overrideRandom(() => 0.5);
}
function foe(x: number, y = 224, over: Partial<Mon> = {}): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0, speed: 0, ...over }); W.ents.push(m); return m; }
function boss(x: number): Mon { const b = makeMon('boss', x, 224, 'hawk'); go(b, 'wind'); Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9, pdef: 0, mv: Object.keys(W.D.bosses.hawk.attacks)[0] }); W.ents.push(b); return b; }
const lost = (m: Mon): number => 1e9 - m.hp;
function tap(k: string): void { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); }
/** Presses `k` and plays its whole move. */
function cast(k: string): void { tap(k); expect(hero().mkey, k).toBe(k); for (let i = 0; i < 300 && hero().mkey === k; i++) tick(STEP); }
function muster(): void { cast('muster'); run(0.1); expect(musterNow()).not.toBeNull(); }
/** Two 炮台 at `a` and `b` that fire at nobody, in the state; no 发条兵 about. */
function pair(a: [number, number], b: [number, number]): Machine[] { cast('turret'); cast('turret'); const l = of('turret'); [a, b].forEach(([x, y], i) => Object.assign(l[i], { x, y })); muster(); W.D.moves.gunner.active = 0; return l; }

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('总动员', () => {
  it('no spring runs down while it is on, none is called low; once it is over they run again from where they were', () => {
    cast('turret'); const [q] = of('turret'); q.left = 1; muster(); const l = q.left; expect(l).toBeLessThan(1); expect(runsLow(q)).toBe(false); run(10); expect(q.left).toBe(l); awakeNow()!.left = 0.01; run(0.1); expect(musterNow()).toBeNull(); expect(runsLow(q)).toBe(true); run(l); expect(of('turret')).toHaveLength(0);
  });
  it('an arc joins each to the two nearest within 150 px; none farther off, none to a 发条兵 or one in pieces, none without the state', () => {
    const l = pair([300, 224], [440, 224]); expect(arcs()).toHaveLength(1); l[1].x = 451; expect(arcs()).toHaveLength(0); l[1].x = 440; l[1].off = 1; expect(arcs()).toHaveLength(0); l[1].off = null;
    cast('windup'); expect(of('windup').length).toBeGreaterThan(0); expect(arcs()).toHaveLength(1); for (let i = 0; i < 4; i++) cast('turret'); of('turret').forEach((q, i) => { q.x = 300 + i * 10; }); expect(arcs().length).toBeLessThanOrEqual(12); expect(arcs().length).toBeGreaterThanOrEqual(5);
    awakeNow()!.left = 0.01; run(0.1); expect(arcs()).toHaveLength(0);
  });
  it('nothing on the line is struck until a skill is used; then everyone within 14 px of it, once, for what the skill page says; no one off it or past its ends', () => {
    pair([400, 224], [540, 224]); const on = foe(470), edge = foe(470, 224 + 13), miss = foe(470, 224 + 17), past = foe(575), all = [on, edge, miss, past]; run(3); expect(all.map(lost)).toEqual([0, 0, 0, 0]); expect(arcAge()).toBeGreaterThan(1);
    press('atk'); run(0.02); expect(arcAge()).toBeGreaterThan(1); [[470, 224], [470, 237], [470, 241], [575, 224]].forEach(([x, y], i) => Object.assign(all[i], { x, y, hp: 1e9 })); W.projs.length = 0; hero().state = 'idle'; hero().face = -1;
    const d = says('电弧'); tap('grenade'); expect(all.map(lost)).toEqual([d, d, 0, 0]); expect(arcAge()).toBeLessThan(1); run(0.2); expect(arcAge()).toBeGreaterThan(1);
  });
  it('each skill sends one little 发条兵 that runs and goes up; 普攻, 后跳, 前滚翻 and the 觉醒技 send none', () => {
    muster(); expect(small()).toHaveLength(0); for (const k of ['kick', 'scatter', 'grenade', 'fanfire', 'turret']) { tap(k); expect(small(), k).toHaveLength(1); expect(awakeStats().reacts[k], k).toBe(1); run(3); expect(small(), k).toHaveLength(0); }
    for (const k of ['atk', 'back', 'roll']) { hero().backCd = 0; press(k as 'atk'); run(0.1); expect(small(), k).toHaveLength(0); run(0.8); }
    fresh(); muster(); const m = foe(420); tap('grenade'); hero().x = 100; const d = says('小发条兵'); let n = 0; for (let i = 0; i < 90 && small().length; i++) { n = lost(m); tick(STEP); } expect(lost(m) - n).toBe(d);
  });
  it('what they deal is the 觉醒技\'s, a machine\'s (发条军团 counts), and brings no more of them', () => { const l = pair([400, 224], [540, 224]); foe(470); tap('kick'); run(1.5); expect(dmg('muster')).toBeGreaterThan(0); expect(small()).toHaveLength(0); expect(awakeStats().reacts).toEqual({ kick: 1 }); expect(l).toHaveLength(2); const d = says('巨像'); W.D.branches.clock.core!.legion = 0; expect(says('巨像')).toBeLessThan(d); });
  it('is 发条师\'s alone; another branch taken, it is over', () => { muster(); setBranch('cannon'); tick(STEP); expect(musterNow()).toBeNull(); expect(machinesOut()).toHaveLength(0); });
});

describe('the reaction table, line by line', () => {
  it('the 机械 skills come back sooner in it, as the skill page has it; no other skill, and not outside it (BACKLOG 228)', () => {
    const l = ['windup', 'turret', 'bees', 'ironGuard', 'overload']; for (const k of l) expect(skillCd(k, 10), k).toBeCloseTo(10, 9);
    muster(); for (const k of l) expect(skillCd(k, 10), k).toBeCloseTo(10 * musterNow()!.cd, 9); for (const k of ['kick', 'grenade', 'rally', 'muster']) expect(skillCd(k, 10), k).toBeCloseTo(10, 9);
    expect(skillInfo('turret')!.cd).toBeCloseTo(W.D.skills.turret.cd * musterNow()!.cd, 9); tap('turret'); expect(hero().cds.turret).toBeCloseTo(W.D.skills.turret.cd * musterNow()!.cd, 1);
  });
  it('发条兵: two at once, side by side; 旋翼蜂: three; 炮台 and 铁卫: one', () => {
    for (const [k, kind, a, b] of [['windup', 'windup', 1, 2], ['bees', 'bee', 2, 3], ['turret', 'turret', 1, 1], ['ironGuard', 'guard', 1, 1]] as const) { fresh(); cast(k); expect(of(kind).length, k).toBe(a); fresh(); muster(); tap(k); run(0.3); const l = of(kind).filter((q) => !q.small); expect(l.length, k).toBe(b); if (k === 'windup') expect(Math.abs(l[0].y - l[1].y)).toBeGreaterThan(8); }
  });
  it('哨戒炮台: comes down with a blow', () => { const at = (on: boolean): number => { fresh(); if (on) muster(); W.D.moves.gunner.active = 0; const m = foe(300 + 44 + 20); m.z = 0; tap('turret'); for (const q of small()) q.left = 0; run(0.25); return lost(m); }; expect(at(false)).toBe(0); expect(at(true)).toBe((fresh(), muster(), cast('turret'), small().forEach((q) => { q.left = 0; }), tick(STEP), says('落地'))); });
  it('铁卫: those behind it are struck, held and dragged in too', () => {
    const at = (on: boolean): [number, boolean, number] => { fresh(); if (on) muster(); cast('ironGuard'); for (const q of small()) q.left = 0; run(0.5); const q = of('guard')[0], m = foe(q.x - 70, 224, { km: 1 }); q.next = 0; tap('grenade'); for (const s of small()) s.left = 0; run(0.35); return [lost(m), has(m, 'bind'), m.x - (q.x - 70)]; };
    expect(at(false).slice(0, 2)).toEqual([0, false]); const [d, b, x] = at(true); expect(d).toBeGreaterThan(0); expect(b).toBe(true); expect(x).toBeGreaterThan(30);
  });
  it('齐射: each goes for the one nearest to it, behind the hero too, and each enemy\'s first blow is a 重击', () => {
    const at = (on: boolean): [number, number] => { fresh(); const l = [[200, 224], [420, 224]]; cast('turret'); cast('turret'); of('turret').forEach((q, i) => Object.assign(q, { x: l[i][0] })); if (on) muster(); W.D.moves.gunner.active = 0; const a = foe(150), b = foe(470); tap('rally'); for (const s of small()) s.left = 0; run(0.5); return [lost(a), lost(b)]; };
    const [a0, b0] = at(false); expect(a0).toBe(0); expect(b0).toBeGreaterThan(0); const [a1, b1] = at(true); expect(a1).toBeGreaterThan(0); expect(b1).toBeGreaterThan(0); expect(a1).toBe(b1);
    fresh(); cast('turret'); cast('turret'); of('turret').forEach((q, i) => Object.assign(q, { x: [200, 420][i] })); muster(); foe(180); const w = boss(480); tap('rally'); let broke = false; for (let i = 0; i < 30; i++) { tick(STEP); broke ||= w.state === 'interrupted'; } expect(broke).toBe(true);
  });
  it('超载: whole again at once, their springs as they were', () => { cast('turret'); cast('bees'); muster(); const n = machinesUp().length; tap('overload'); for (const s of small()) s.left = 0; run(0.22); expect(machinesUp().length).toBeLessThan(n); run(U.back + 0.05); expect(machinesUp()).toHaveLength(n); expect(U.back).toBeLessThan(0.2); });
  it('完美格挡: every machine goes for whoever struck, a 重击 first; a bullet\'s, or with none out: nothing', () => {
    const blow = (by: object): void => { inp.held.guard = true; tap('guard'); expect(hero().state).toBe('guard'); hitTarget(by as Mon, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); inp.held.guard = false; expect(runStats().guard.perfect).toBe(1); };
    cast('turret'); muster(); W.D.moves.gunner.active = 0; const near = foe(345 + 20), who = boss(480); blow(who); let broke = false; for (let i = 0; i < 60; i++) { tick(STEP); broke ||= who.state === 'interrupted'; } expect(broke).toBe(true); expect(lost(near)).toBe(0); expect(lost(who)).toBe(dmg('rally')); expect(dmg('rally')).toBeGreaterThan(0); expect(awakeStats().reacts.guard).toBe(1); expect(small()).toHaveLength(0);
    fresh(); cast('turret'); muster(); W.D.moves.gunner.active = 0; foe(400); blow({ team: 1, atk: 10, lv: 1 }); run(1); expect(dmg('rally')).toBe(0); fresh(); muster(); blow(foe(400)); run(1); expect(dmg('rally')).toBe(0); expect(awakeStats().reacts.guard).toBeUndefined();
  });
  it('普攻: no arc, nothing sent', () => { pair([400, 224], [540, 224]); const m = foe(470); for (const k of ['atk']) { press(k as 'atk'); run(0.05); } expect(arcAge()).toBeGreaterThan(1); expect(small()).toHaveLength(0); expect(dmg('muster')).toBe(0); expect(m.hp).toBeLessThanOrEqual(1e9); });
});

describe('总装巨像', () => {
  /** Turrets and bees out, the state on, the 解放 pressed and over; no little ones. */
  function build(): Machine[] { cast('turret'); cast('bees'); cast('ironGuard'); muster(); W.D.moves.gunner.active = 0; const l = [...machinesOut()]; tap('muster'); tick(STEP); return l; }
  const hits = (m: Mon, secs: number, each?: () => void): number => { let n = 0, hp = m.hp; for (let i = 0; i < Math.round(secs / STEP); i++) { each?.(); tick(STEP); if (m.hp < hp) n++; hp = m.hp; } return n; };
  it('all but a 发条兵 go into it; they count but do nothing and cannot be called; 霸体 the whole move', () => {
    const l = build(), n = l.length; expect(n).toBe(4); expect(colossusNow()!.n).toBe(4); expect(l.every((q) => q.joined)).toBe(true); expect(machinesUp()).toHaveLength(0); expect(legionNow()).toBe(4); expect([castable('rally'), castable('overload')]).toEqual([false, false]); expect(arcs()).toHaveLength(0);
    let k = 0; while (hero().mkey === 'muster') { expect(statusOf(hero())).toBe('armor'); tick(STEP); if (++k > 200) throw new Error('never ends'); } expect(k * STEP).toBeGreaterThan(0.75); run(0.1); expect(statusOf(hero())).toBeNull(); tap('turret'); run(0.3); expect(machinesUp().filter((q) => !q.small)).toHaveLength(1); expect(colossusNow()!.n).toBe(4);
  });
  it('one punch as it stands, then one for each skill and third 普攻, 0.8 s apart at most, none for standing about; 重击, on the nearest ahead', () => {
    build(); const m = foe(420), far = foe(300 + 260), back = foe(200); expect(hits(m, 2)).toBe(1); expect(lost(m)).toBe(says('巨像')); expect(says('巨像')).toBe(skillInfo('muster')!.parts.find((p) => p.part === '巨像')!.dmg); expect([lost(far), lost(back)]).toEqual([0, 0]);
    expect(runStats().moves['muster.unleash']?.uses).toBe(1); m.hp = 1e9; tap('turret'); for (const s of small()) s.left = 0; m.hp = 1e9; const big = says('巨像'); let n = 0; for (let i = 0; i < 40; i++) { const hp = m.hp; tick(STEP); if (hp - m.hp >= big) n++; } expect(n).toBe(1);
    fresh(); build(); run(0.9); const b = boss(420); b.brkCd = 0; tap('kick'); let broke = false; for (let i = 0; i < 70; i++) { if (b.state === 'wind') b.st = 0; tick(STEP); broke ||= b.state === 'interrupted'; } expect(broke).toBe(true);
    fresh(); build(); run(1); const at: number[] = []; let last = colossusNow()!.hit; for (let i = 0; i < 200; i++) { if (i % 10 === 0) { hero().state = 'idle'; tap('kick'); } tick(STEP); const c = colossusNow(); if (c?.hit && c.hit !== last) { last = c.hit; at.push(c.hit.at); } } expect(at.length).toBeGreaterThan(2); for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(C.every - 2 * STEP);
  });
  it('the third 普攻 calls one too, the first two do not', () => { build(); run(1); const c = colossusNow()!; hero().state = 'idle'; press('atk'); tick(STEP); expect(hero().mkey).toBe('atk1'); expect(c.want || !!c.fist).toBe(false); inp.held.atk = true; let k = 0; while (hero().mkey !== 'atk3' && k++ < 200) { expect(c.want || !!c.fist).toBe(false); tick(STEP); } inp.held.atk = false; run(0.05); expect(c.want || !!c.fist).toBe(true); });
  it('the more went into it the harder it strikes; with none it stands all the same', () => {
    expect(punchMult(C, 6)).toBeCloseTo(3 + 3, 6); const at = (n: number): number => { fresh(); W.D.branches.clock.core!.legion = 0; for (let i = 0; i < n; i++) cast('turret'); muster(); W.D.moves.gunner.active = 0; tap('muster'); const m = foe(420); run(1); return lost(m); }; const [a, b, c] = [0, 1, 4].map(at); expect(a).toBeGreaterThan(0); expect(b / a).toBeCloseTo(3.5 / 3, 1); expect(c / a).toBeCloseTo(5 / 3, 1);
  });
  it('5 s on it comes apart: every one where it stood, its spring full; 总动员 goes on as long as it would have; once a state', () => {
    cast('turret'); const [q] = of('turret'), at = [q.x, q.y]; q.left = 2; muster(); const left = awakeNow()!.left, t = game.atime; hero().x = 600; tap('muster'); run(C.join + C.time - 0.1); expect(colossusNow()).not.toBeNull(); run(0.2); expect(colossusNow()).toBeNull(); expect([q.x, q.y]).toEqual(at); expect(q.left).toBe(q.life); expect(q.joined).toBeUndefined(); expect(machinesUp()).toContain(q); expect(awakeNow()!.left).toBeCloseTo(left - (game.atime - t), 4);
    tap('muster'); run(0.1); expect(colossusNow()).toBeNull(); expect(awakeStats()).toMatchObject({ opens: 1, releases: 1 });
  });
  it('the state over first: it stands its 5 s out; a new room, it comes along; the hero down, it comes apart; another branch, gone', () => {
    let l = build(); awakeNow()!.left = 0.9; run(3); expect(musterNow()).toBeNull(); expect(colossusNow()).not.toBeNull(); run(3); expect(colossusNow()).toBeNull(); expect(l.every((q) => q.left > q.life - 1 && !q.joined)).toBe(true);
    fresh(); l = build(); run(1); hero().hp = 0; hero().dead = true; tick(STEP); expect(colossusNow()).toBeNull(); expect(l.every((q) => !q.joined)).toBe(true); hero().dead = false; fresh(); build(); setBranch('cannon'); run(0.1); expect(colossusNow()).toBeNull();
    fresh(); endDojo(); Object.assign(save, newSave('gunner'), { started: true, lv: 40, cleared: 5, branch: 'clock' }); game.dungeon = 0; resetRun(); W.ents.length = 0; Object.assign(save, { skills: undefined }); W.hero!.maxMp = 1e5; W.hero!.mp = 1e5; for (const k of ['turret', 'muster']) save.bar[k === 'turret' ? 12 : 13] = k; save.flags.awakened = true;
    cast('turret'); awakeOpen('muster'); W.D.moves.gunner.active = 0; tap('muster'); tick(STEP); expect(colossusNow()).not.toBeNull(); run(1); const [t] = of('turret'); colossusNow()!.fist = { t: 0, by: 1, m: null, x: 999, y: 224 }; W.hero!.x = 700; enterRoom(1);
    const c = colossusNow()!; expect(c).not.toBeNull(); expect(Math.abs(c.x - W.hero!.x)).toBeLessThanOrEqual(C.behind); expect([c.fist, c.want]).toEqual([null, true]); expect(t.joined).toBe(true); W.ents.length = 0; hero().inv = 99; run(5); expect(colossusNow()).toBeNull(); expect(machinesUp()).toContain(t); expect(t.left).toBeGreaterThan(t.life - 1);
  });
});

describe('a boss that stops to talk', () => {
  it('a punch counts as the move that called it: one owed from before does not, one called since does', () => {
    /** Whether the punch of a 上踢 (well short of him) before or after he stopped is an answer to him. */
    const at = (after: boolean): boolean => { fresh(); cast('turret'); muster(); W.D.moves.gunner.active = 0; tap('muster'); run(1.5); const b = boss(440); if (!after) tap('kick'); b.pc = hero().cast; if (after) tap('kick'); let hit = false; for (let i = 0; i < 40; i++) { for (const q of small()) q.left = 0; Object.assign(b, { state: 'pause', st: 1, x: 440 }); tick(STEP); hit ||= lost(b) > 0; } expect(hit).toBe(true); return !!b.struck; };
    expect(at(false)).toBe(false); expect(at(true)).toBe(true); expect(punchBy()).toBeNull();
  });
});

describe('the bots and the words', () => {
  it('the bots open it for a boss or a crowd, and put the colossus together with four out or the state nearly over', () => {
    for (const k of Object.keys(S)) hero().cds[k] = 99; hero().cds.muster = 0; if (!save.bar.includes('muster')) save.bar[13] = 'muster'; foe(380); expect(gunPick(hero())).toBeNull(); foe(400); foe(420); expect(gunPick(hero())).toBe('muster');
    cast('muster'); expect(gunPick(hero())).toBeNull(); awakeNow()!.left = 6; expect(gunPick(hero())).toBe('muster'); awakeNow()!.left = 20; cast('bees'); cast('turret'); for (const k of ['bees', 'turret']) hero().cds[k] = 99; for (const q of machinesOut()) q.next = 9; expect(gunPick(hero())).toBe('muster'); awakeNow()!.released = true; expect(gunPick(hero())).toBeNull();
  });
  it('the skill page says what docs/STORY.md says', () => {
    const l = skillInfo('muster')!.lines.map((q) => q.text); expect(l).toEqual(expect.arrayContaining(['零件从背包里飞出来，全员开工。', '场上的机械发条不走。', '机械技能的冷却少 20%。', '离得近的机械之间连着电弧。', '每放一个技能，电弧亮一次。', '每放一个技能，多一个小发条兵。', '完美格挡时，机械朝它打一轮。', '总装巨像：机械越多，砸得越重。', '觉醒里再按一次：解放「总装巨像」。']));
    expect(skillInfo('muster')!.parts.map((p) => p.part)).toEqual(['小发条兵', '电弧', '落地', '巨像']);
  });
});
