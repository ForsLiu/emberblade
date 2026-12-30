// BACKLOG 287 (SPEC M10 9., 总表, docs/CLASS.md 影舞者): 背刺 from the hero, a 飞刀 and a shadow; 影印 left, gone back to, over a wall, in a doorway, with somebody on it, another room.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { heroTerms } from '../../src/logic/damage';
import { heroStats } from '../../src/logic/heroStats';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { atBackOf, backstab, behind, stares } from '../../src/logic/back';
import { knivesLeave, pullOut, stickIn, stuckIn } from '../../src/logic/knives';
import { imprintHud, imprintNow, leaping } from '../../src/logic/shade';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { statusOf } from '../../src/logic/status';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { mpCost } from '../../src/logic/blood';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills.imprint, K = S.imprint!, UP = DEFAULT_DATA.branches.raven.core!.back!.up;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(branch: 'raven' | null = 'raven'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(20); game.freeSkills = true; setHeroSw({ learnAll: true }); setBranch(branch);
  for (const e of posts()) e.remove = true; run(STEP); if (!save.bar.includes('imprint')) save.bar[13] = 'imprint'; Object.assign(h(), { x: 400, y: 236, face: 1 });
}
function foe(dx: number, face = -1, kind: MonKind = 'skeleton', bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7, face, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp;
/** Leaves one here, then stands at `x`. */
function leave(x: number, y = h().y): void { cast('imprint'); until(free); Object.assign(h(), { x, y }); tick(STEP); tick(STEP); }

beforeEach(() => { hall(); overrideRandom(() => 0.999); }); // no crit of its own
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('背刺', () => {
  const hit = (m: Mon, x: number, key = 'atk1', o = {}): number => { const was = m.hp; hitTarget(h(), m, { mult: 10, stop: 0, ...o }, x, key, h().cast); return was - m.hp; };
  it('a blow from behind: so much more, a crit for certain, the crit rate on top of the crit damage; from the front none of it', () => {
    const m = foe(30, 1), s = heroStats(), T = heroTerms(m, 1, 'atk1'), B = heroTerms(m, 1, 'atk1', undefined, false, UP); expect([T.crit, T.up]).toEqual([1, 0]); expect(B.up).toBeCloseTo(UP); expect(s.crit).toBeGreaterThan(0); expect(B.crit).toBeCloseTo(s.critDmg + s.crit);
    expect(behind(m, h())).toBe(true); const back = hit(m, h().x), f = foe(30, -1), front = hit(f, h().x); expect(back / front).toBeCloseTo((1 + UP) * (s.critDmg + s.crit), 1);
    expect(runStats().branch).toMatchObject({ backHits: 1, backDmg: back }); expect(W.nums.filter((n) => n.back)).toHaveLength(1);
  });
  it('it is the side the blow comes from: the hero, a 飞刀 flown in, a shadow on the other side while he stands in front', () => {
    const own = foe(30, 1); press('atk'); until(() => lost(own) > 0); expect(runStats().branch.backHits).toBe(1); until(free); own.remove = true; tick(STEP);
    const far = foe(140, 1); press('atk'); until(() => stuckIn(far) > 0); expect(runStats().branch.backHits).toBe(2); far.remove = true; until(free);
    const m = foe(30, -1), front = hit(m, h().x); expect(runStats().branch.backHits).toBe(2); expect(hit(m, m.x + 30)).toBeGreaterThan(front * 1.5); expect(runStats().branch.backHits).toBe(3);
  });
  it.each([['skeleton', 1], ['golem', 1], ['skeleton', -1]] as const)('six 飞刀 drawn out of a %s facing %d: each as the blow that draws them, though that one turns it round', (kind, face) => {
    for (const k of ['atk3', 'jabs']) { hall(); overrideRandom(() => 0.999); const m = foe(30, face, kind); stickIn(m, 6); const M = k === 'jabs' ? W.D.skills.jabs : W.D.moves.assassin.atk3, hit = M.hits![0]; Object.assign(h(), { state: 'move', mkey: k, cast: h().cast + 1 });
      hitTarget(h(), m, hit, h().x); expect(m.face, k).toBe(-1); pullOut(h()); expect(stuckIn(m)).toBe(0); expect(runStats().branch.backHits, k).toBe(face > 0 ? 7 : 0); }
  });
  it('not for other branches\' skills, a trap, a 史诗\'s blow, an 异常, a 刺客 of no branch or another class', () => {
    const m = foe(30, 1), epic = DEFAULT_DATA.equipment.find((q) => q.fx)!.name; for (const k of ['fang', 'sand', 'beartrap', 'arrowRain']) expect(backstab(m, k, h()), k).toBe(0); for (const k of ['atk3', 'pull', 'sweep', 'knifeFan', 'jabs', 'smoke', 'slipBehind', 'hookChain', 'imprint', 'air', 'dash']) expect(backstab(m, k, h()), k).toBe(UP);
    hit(m, h().x, epic); hit(m, h().x, 'atk1', { trap: true }); expect(runStats().branch.backHits).toBe(0);
    setBranch(null); expect([backstab(m, 'atk1', h()), atBackOf(h(), m)]).toEqual([0, false]); setClass('swordsman'); setBranch('blood'); expect(backstab(m, 'atk1', h())).toBe(0);
  });
  it('up in the air or on the floor it goes by the way it faces', () => { const m = foe(30, 1); for (const s of ['air', 'down']) { m.state = s; expect(backstab(m, 'atk1', h())).toBe(UP); m.face = -1; expect(backstab(m, 'atk1', h())).toBe(0); m.face = 1; } });
});

describe('影印', () => {
  it('one at his feet for its time, no cooldown for that; pressed again he is on it, one lies where he was, the cooldown from then on', () => {
    const x0 = h().x; cast('imprint'); expect(imprintNow()).toBeNull(); until(() => !!imprintNow()); expect(imprintNow()).toMatchObject({ x: x0, y: h().y, of: K.time }); until(free); expect(h().cds.imprint).toBe(0); expect(statusOf(h())).not.toBe('inv');
    Object.assign(h(), { x: 700, y: 210 }); cast('imprint'); expect(leaping(h())).toMatchObject({ x1: x0 }); expect(h().cds.imprint).toBe(0); until(() => h().x === x0); expect(h().y).toBe(236); expect(h().cds.imprint).toBeGreaterThan(S.cd * 0.9); expect(imprintNow()).toMatchObject({ x: 700, y: 210 }); expect(imprintNow()!.left).toBeCloseTo(K.time, 1);
    expect(runStats().branch.jumps).toBe(1); until(() => h().cds.imprint <= 0); cast('imprint'); until(() => h().x === 700); expect(runStats().branch.jumps).toBe(2);
  });
  it('unused it is gone after its time; each press costs the same', () => {
    game.freeSkills = false; const mp = h().mp; cast('imprint'); expect(mp - h().mp).toBeCloseTo(mpCost('imprint'), 0); until(() => !!imprintNow()); run(K.time - 0.1); expect(imprintNow()).not.toBeNull(); run(0.2); expect(imprintNow()).toBeNull();
  });
  it.each([0, 0.5])('nothing touches him on the jump, till its time and no longer, at +%d speeds too; leaving one he can be struck', (up) => {
    setAttrs({ aspd: up, cspd: up }); const m = foe(60), strike = (): boolean => { const was = h().hp; hitTarget(m, h(), { mult: 1 }, m.x); return h().hp < was; }; overrideRandom(() => 0.5);
    cast('imprint'); expect(statusOf(h())).toBeNull(); expect(strike()).toBe(true); run(1); hall(); setAttrs({ aspd: up, cspd: up }); foe(60);
    leave(700); cast('imprint'); until(() => h().mt >= K.jump.inv[1] - 0.04); expect(h().mkey).toBe('imprint'); expect(statusOf(h())).toBe('inv'); expect(strike()).toBe(false); until(() => h().mt >= K.jump.inv[1] + 0.05 || free()); expect(statusOf(h())).toBeNull(); expect(strike()).toBe(true);
  });
  it('it goes off about where he lands: near ones take it, farther ones not; whoever has its back to him takes it as a 背刺', () => {
    leave(700); const x = 400, near = foe(x + 30 - 700, 1), front = foe(x + 25 - 700, -1), off = foe(x + 90 - 700, 1); front.y += 4; cast('imprint'); until(() => h().x === x); expect(lost(near)).toBeGreaterThan(lost(front)); expect(lost(front)).toBeGreaterThan(0); expect(lost(off)).toBe(0);
  });
  it('whoever is between is gone past: it stares, his face is to its back, 普攻 at once is a 背刺', () => {
    leave(520); const m = foe(-90, 1); /* at 430, looking at him */ expect(behind(m, h())).toBe(false); cast('imprint'); until(() => h().x === 400); expect(stares(m)).toBe(true); expect(behind(m, h())).toBe(true); expect(h().face).toBe(1);
    const n = runStats().branch.backHits; press('atk'); until(() => h().mkey === 'atk1'); until(() => h().mt > 0.1); expect(runStats().branch.backHits).toBeGreaterThan(n); expect(m.face).toBe(1);
  });
  it('from one row to another it passes those in between too; leaving one makes nobody stare', () => {
    leave(520, ROOM.top + 4); const m = foe(-60, 1); m.y = (ROOM.top + 240) / 2; cast('imprint'); expect(stares(m)).toBe(false); until(() => h().x === 400); expect(stares(m)).toBe(true);
    hall(); const o = foe(6); cast('imprint'); o.x = h().x - 10; until(free); expect(stares(o)).toBe(false);
  });
  it('the way held is kept: still 普攻 goes back at whom he passed', () => { leave(520); const m = foe(-90, 1); inp.ax = -1; keysOf(-1); cast('imprint'); until(() => h().x <= 401); press('atk'); until(() => h().mkey === 'atk1'); expect(h().face).toBe(Math.sign(m.x - h().x)); keysOf(0); });
  it('at the wall, in a shut doorway, in the middle, somebody standing on each: he comes down there', () => {
    for (const x of [14, DOOR_STOP, 400]) { hall(); h().x = x; leave(x > 480 ? 200 : 760); const at = imprintNow()!; const on = foe(0); Object.assign(on, { x: at.x, y: at.y }); cast('imprint'); until(() => runStats().branch.jumps === 1); expect([h().x, h().y]).toEqual([at.x, at.y]); expect(lost(on)).toBeGreaterThan(0); until(free); run(0.3); expect(h().x).toBeGreaterThan(0); expect(h().x).toBeLessThan(ROOM.w); expect(Number.isFinite(h().x)).toBe(true); }
  });
  it('a boss in between turns a little later, no more', () => { leave(560); const b = foe(-90, 1, 'boss', 'hawk'); cast('imprint'); until(() => h().x === 400); expect(b.stare!.left).toBeLessThanOrEqual(DEFAULT_DATA.moves.assassin.turn.boss); });
  it('another room, another branch, a fall: gone; none for whoever has not learned it', () => {
    leave(500); expect(imprintHud()!.mark).not.toBeNull(); knivesLeave(); expect(imprintHud()).toEqual({ mark: null }); leave(600); setBranch(null); expect([imprintNow(), imprintHud()]).toEqual([null, null]);
    hall(); leave(500); h().dead = true; tick(STEP); expect(imprintNow()).toBeNull();
  });
});

describe('what the info says', () => {
  it('影印: how long, the jump, the new one; 背刺 last of what each skill of his that hurts does', () => {
    const say = (k: string, b: 'raven' | null = 'raven'): string => skillInfo(k as never, b)!.lines.map((l) => l.text).join('\n'), line = `从背后打中，伤害 +${Math.round(UP * 100)}%，必定暴击。`; expect(say('imprint')).toContain(`留 ${K.time} 秒。`); for (const t of ['跳的那一下无敌', '又留一个新的', '落地', '渡鸦夫人', `${S.cd} 秒`]) expect(say('imprint'), t).toContain(t);
    for (const k of ['imprint', 'slipBehind', 'hookChain', 'knifeFan', 'jabs', 'sweep']) expect(say(k), k).toContain(line); for (const k of ['fang', 'arrowRain', 'guard']) expect(say(k), k).not.toContain(line); setBranch(null); expect(say('slipBehind', null)).not.toContain(line);
    expect(passiveInfo('raven', '背刺')!.lines.map((l) => l.text).join('')).toContain(`+${Math.round(UP * 100)}%`);
  });
});
function keysOf(ax: number): void { inp.ax = ax; }
