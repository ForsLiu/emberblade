// BACKLOG 289 (SPEC M10 9., 总表, docs/CLASS.md 猎人): the bow in place of the 飞刀; one 猎物 at a time; what it takes more of; the trap it treads on, everything that sticks in it driven in; it walks faster and strikes as it did; a boss's weak spot lit early.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { breakable, go, hitTarget, makeMon } from '../../src/logic/combat';
import { directDmg, heroTerms } from '../../src/logic/damage';
import { has } from '../../src/logic/afflict';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { arrowsIn, beltNow, knivesLeave, pinDeep, pullOut, stickIn, stuckIn } from '../../src/logic/knives';
import { arrowUp, isPrey, litEarly, mark, preyNow, roused, trapK } from '../../src/logic/hunt';
import { trapsNow } from '../../src/logic/traps';
import { runStats } from '../../src/logic/stats';
import { ownMoves, setBranch } from '../../src/logic/branch';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const C = DEFAULT_DATA.branches.hunter.core!.hunt!, A = DEFAULT_DATA.moves.assassin, HP = 1e7;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
function hall(branch: 'hunter' | 'raven' | null = 'hunter'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(20); game.freeSkills = true; setHeroSw({ learnAll: true }); setBranch(branch);
  for (const e of posts()) e.remove = true; run(STEP); for (const [k, i] of [['brand', 13], ['beartrap', 12], ['arrowRain', 11]] as const) if (!save.bar.includes(k)) save.bar[i] = k; Object.assign(h(), { x: 400, y: 222, face: 1 });
}
function foe(dx: number, kind: MonKind = 'skeleton', act = false, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, face: -1, pdef: 0, mdef: 0, ...(act ? {} : { foe: { act: false } }) }); W.ents.push(m); return m; }
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
/** What one blow of `mult` by move `key` takes off `m`. */
const blow = (m: Mon, mult: number, key: string, k = 1, sting = 0): number => directDmg({ ...heroTerms(m, mult * k, key, undefined, false, 0, sting), crit: 1 });

beforeEach(() => { hall(); overrideRandom(() => 0.999); }); // no crit of its own
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('长弓', () => {
  it('from afar an arrow, farther than a 飞刀 goes, by real keys; it sticks, ten to the quiver; the third is a 满弓', () => {
    const m = foe(230); expect(beltNow()).toMatchObject({ left: 10, n: 10 }); inp.held.atk = true; press('atk'); until(() => stuckIn(m) === 3); inp.held.atk = false; expect(arrowsIn(m)).toEqual([true, true, true]); expect(beltNow()!.left).toBeLessThanOrEqual(7);
    expect(lost(m)).toBeGreaterThanOrEqual(2 * blow(m, 0.55, 'atk1') + blow(m, 1.2, 'atk3') - 2); hall(null); expect(beltNow()!.n).toBe(6); const far = foe(230); press('atk'); run(1); expect(lost(far)).toBe(0);
  });
  it('close by the blades at its ends: 拧刀 draws every arrow out, and they are back in the quiver', () => {
    const m = foe(100); for (let i = 0; i < 4; i++) { until(free); press('atk'); until(() => stuckIn(m) === i + 1); } until(free); expect(beltNow()!.left).toBe(6); m.x = h().x + 30; const was = lost(m); hitTarget(h(), m, A.atk3.hits![0], h().x, 'atk3', h().cast); pullOut(h()); expect(stuckIn(m)).toBe(0); expect(beltNow()!.left).toBe(10);
    expect(lost(m) - was).toBe(blow(m, 1.6, 'atk3') + 4 * blow(m, A.pull.mult, 'pull')); m.x = h().x + 30; run(A.keep + 0.1); /* (the next of the three is no longer kept, BACKLOG 293) */ press('atk'); until(() => h().state === 'move'); expect(h().move!.name).toBe('快刺');
  });
  it('not drawn out it is back by itself; the quiver empty, a rush ahead', () => { const m = foe(150); for (let i = 0; i < 10; i++) { until(free); press('atk'); until(() => h().state === 'move'); } run(0.4); expect(beltNow()!.left).toBeLessThanOrEqual(1); expect(stuckIn(m)).toBeGreaterThan(5); until(free); if (beltNow()!.left) { press('atk'); run(0.5); } press('atk'); run(0.05); expect(h().move?.lunge).toEqual(A.empty); until(free); run(A.quiver.back); expect(beltNow()!.left).toBe(10); });
  it('an arrow in the face of somebody at work breaks nothing off; a 满弓 is no 重击', () => { for (const k of ['bow1', 'bow2'] as const) expect(A[k].knives![0]).toMatchObject({ light: true, arrow: true }); expect(A.bow3.knives![0].heavy).toBeUndefined(); expect(A.bow3.knives![0].arrow).toBe(true); });
});

describe('狩猎标记', () => {
  it('whoever a 标记箭 strikes, by its key: a 重击, no arrow of the quiver, one at a time; gone with the room', () => {
    const b = foe(150, 'boss', false, 'hawk'); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.brkCd = 0; cast('brand'); until(() => !!preyNow()); expect(preyNow()!.m).toBe(b); expect(b.state).toBe('interrupted'); expect([beltNow()!.left, stuckIn(b)]).toEqual([10, 0]);
    const m = foe(60); h().cds.brand = 0; until(free); cast('brand'); until(() => isPrey(m)); expect(isPrey(b)).toBe(false); knivesLeave(); expect(preyNow()).toBeNull();
  });
  it('it falls, of whatever: 标记箭 is back at once; it leaves the room\'s other enemies unmarked', () => { const m = foe(100); foe(150); m.hp = 50000; cast('brand'); until(() => isPrey(m)); h().cds.brand = 3; m.hp = 1; until(free); m.x = h().x + 30; press('atk'); until(() => !!m.dead); run(0.2); expect(h().cds.brand).toBe(0); expect(preyNow()).toBeNull(); const w = foe(80); w.hp = 1; cast('brand'); h().cds.brand = 3; until(() => !!w.dead); run(0.2); expect(h().cds.brand).toBe(0); });
  it('arrows deal it 30 % more, added to the rest; a blow with the blades, somebody else, another class\'s way: nothing', () => {
    const m = foe(100), o = foe(140); mark(m); const D = A.bow1.knives![0]; hitTarget(h(), m, D, h().x, 'atk1', h().cast); hitTarget(h(), o, D, h().x, 'atk1', h().cast); expect(lost(m)).toBe(blow(m, 0.55, 'atk1', 1, C.arrow)); expect(lost(o)).toBe(blow(o, 0.55, 'atk1'));
    const was = lost(m); hitTarget(h(), m, A.atk1.hits![0], h().x, 'atk1', h().cast); expect(lost(m) - was).toBe(blow(m, 0.7, 'atk1')); expect(arrowUp(m, 'fang')).toBe(0); expect(arrowUp(m, 'arrowRain')).toBe(C.arrow); setBranch('raven'); expect([arrowUp(m, 'atk1'), trapK(m, 'beartrap'), roused(m), isPrey(m)]).toEqual([0, 1, 1, false]);
  });
  it('treading on a trap: twice as hard, and every arrow in it goes in deep; anybody else once, the arrows stay', () => {
    for (const prey of [true, false]) {
      hall(); const m = foe(200); if (prey) mark(m); stickIn(m, 3, true); stickIn(m, 1); cast('beartrap'); run(0.6); const q = trapsNow()[0]; m.x = q.x; until(() => !!q.bit); const bite = blow(m, W.D.skills.beartrap.trap!.mult!, 'beartrap', prey ? 2 : 1);
      expect(lost(m)).toBe(bite + (prey ? 3 * blow(m, A.pin.mult, 'pin', 1, C.arrow) + blow(m, A.pin.mult, 'pin') : 0)); expect(stuckIn(m)).toBe(prey ? 0 : 4); expect(has(m, 'bind')).toBe(true); expect(m.face).toBe(-1);
      const b = runStats().branch; expect(b).toMatchObject({ traps: 1, trapDmg: bite, pinned: prey ? 4 : 0, preyDmg: prey ? lost(m) : 0 }); if (prey) expect(runStats().moves.pin.name).toBe('扎深');
    }
  });
  it.each(['skeleton', 'slime', 'golem', 'echo'] as const)('he lays one and stands where he is: %s comes over it', (kind) => {
    const m = foe(230, kind, true); m.cd = 0.5; game.god = true; cast('beartrap'); until(() => trapsNow().some((q) => !!q.bit), 9); game.god = false; expect(trapsNow().find((q) => q.bit)!.bit!.m).toBe(m);
  });
  it('one number for all that is driven in; it can kill, and stops there', () => { const m = foe(100); mark(m); stickIn(m, 5, true); W.nums = []; pinDeep(h(), m, 1); expect(W.nums.filter((n) => n.ref === m)).toHaveLength(1); const w = foe(120); stickIn(w, 9, true); w.hp = 3; pinDeep(h(), w, 1); expect(w.dead).toBe(true); expect(pinDeep(h(), w, 1)).toBe(0); });
  it.each([['skeleton', undefined, 1.3], ['slime', undefined, 1.3], ['golem', undefined, 1.3], ['boss', 'hawk', 1.15]] as const)('%s walks so much faster, and its wind-up takes exactly as long', (kind, bid, k) => {
    const go1 = (prey: boolean): { way: number; wind: number } => { hall(); const m = foe(320, kind, true, bid); game.god = true; if (prey) mark(m); run(0.1); const x = m.x; run(1.6); const way = x - m.x; Object.assign(m, { x: h().x + 30, cd: 0 }); go(m, 'idle'); until(() => ['wind', 'throw', 'smash'].includes(m.state), 4); let n = 0; const s = m.state; while (m.state === s) { tick(STEP); n++; } return { way, wind: n }; };
    const a = go1(false), b = go1(true); game.god = false; expect(a.way).toBeGreaterThan(20); expect(b.way / a.way).toBeGreaterThan(1 + (k - 1) * 0.6); expect(b.way / a.way).toBeLessThan(k * 1.06); expect(b.wind).toBe(a.wind);
  });
});

describe('the weak spot lit early', () => {
  const boss = (cd: number): Mon => { const b = foe(60, 'boss', true, 'hawk'); Object.assign(b, { cd, brkCd: 0, x: h().x + 60 }); return b; };
  it('only for the last 0.25 s before it starts something, only the 猎物, only with its cooldown over', () => {
    const b = boss(0.2); expect(litEarly(b)).toBe(false); mark(b); expect([litEarly(b), breakable(b)]).toEqual([true, true]); for (const [k, v] of [['cd', 0.3], ['cd', 0], ['brkCd', 1], ['state', 'recover'], ['ghost', true]] as const) { const was = (b as unknown as Record<string, unknown>)[k]; (b as unknown as Record<string, unknown>)[k] = v; expect(litEarly(b), `${k} ${v}`).toBe(false); (b as unknown as Record<string, unknown>)[k] = was; }
    const m = foe(90, 'golem', true); Object.assign(m, { cd: 0.1, brkCd: 0 }); mark(m); expect(litEarly(m)).toBe(false);
  });
  it('a 重击 then breaks it off, with the usual cooldown after; a light one, and one a moment too soon, do not', () => {
    const b = boss(0.2); mark(b); hitTarget(h(), b, { mult: 1, light: true }, h().x, 'atk1', h().cast); expect(b.state).toBe('idle'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; const n = runStats().bossMoves; hitTarget(h(), b, { mult: 1, heavy: true }, h().x, 'atk3', h().cast); expect(b.state).toBe('interrupted'); expect(b.brkCd).toBe(W.D.bosses.hawk.brkCd); expect(Object.values(runStats().bossMoves).reduce((a, q) => a + q.interrupts, 0)).toBe(Object.values(n).reduce((a, q) => a + q.interrupts, 0)); // (no move of its was broken: it had not begun one)
    until(() => b.state === 'idle', 4); b.cd = 0.2; expect(breakable(b)).toBe(false); hall(); const c = boss(0.4); mark(c); hitTarget(h(), c, { mult: 1, heavy: true }, h().x, 'atk3', h().cast); expect(c.state).not.toBe('interrupted');
  });
  it('赛勒斯, his 倒转 over and done with, broken off early: no sand spilt, the hourglass not jammed', () => {
    const b = foe(60, 'boss', true, 'cyrus'); Object.assign(b, { cd: 0.2, brkCd: 0, mv: 'rewind' }); expect(W.D.bosses.cyrus.attacks.rewind.do).toBe('rewind'); mark(b); hitTarget(h(), b, { mult: 1, heavy: true }, h().x, 'atk3', h().cast); expect([b.state, b.mv]).toEqual(['interrupted', '']);
  });
});

describe('what the info says', () => {
  it('标记箭, the trap, 拧刀\'s arrows, the two passives, the quiver and the 猎物 on the HUD, the first line of the help', () => {
    const say = (k: string, b: 'hunter' | 'raven' | null = 'hunter'): string => skillInfo(k as never, b)!.lines.map((l) => l.text).join('\n'); for (const t of ['箭：150%', '猎物吃箭 +30%，踩陷阱 ×2。', '更快地朝你走过来', '冷却马上转好', '艾薇']) expect(say('brand'), t).toContain(t);
    expect(say('beartrap')).toContain('猎物踩中，伤害 ×2，箭全扎深。'); expect(say('beartrap', null)).not.toContain('猎物'); expect(say('jabs')).toContain('拔出插着的箭，每支再加 100%。'); expect(say('jabs', null)).toContain('拔出插着的飞刀');
    const told = (n: string): string => passiveInfo('hunter', n)!.lines.map((l) => l.text).join(''); expect(told('长弓')).toContain('箭袋 10 支'); expect(told('狩猎标记')).toContain('早亮 0.25 秒'); expect(told('狩猎标记')).toContain('踩陷阱 ×2');
    const st = (id: 'knives' | 'prey'): string => { const s = statusInfo({ id })!; return [s.name, ...s.lines.map((l) => l.text)].join('\n'); }; expect(st('knives')).toContain('箭袋里还有 10 支。'); expect(st('prey')).toContain('没有猎物。'); const m = foe(100); mark(m); stickIn(m, 2, true); cast('beartrap'); run(0.5); expect(st('prey')).toContain('插着 2 支箭'); expect(st('prey')).toContain('摆着 1 个陷阱'); expect(ownMoves()![0]).toContain('弓梢的刀'); setBranch(null); expect(ownMoves()![0]).toContain('匕首'); expect(statusInfo({ id: 'prey' })).toBeNull();
  });
});
