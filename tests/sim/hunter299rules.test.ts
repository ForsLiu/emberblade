// BACKLOG 299 (SPEC M10 三个觉醒, docs/CLASS.md 猎人的觉醒技): 围猎 — a line of its reaction table each; a trap on its way whose 猎物 falls, none, one across the room; thirty at once; 终猎 — heavier for each trap, all that
// sticks in deep, every trap off where it lies; the words.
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
import { has } from '../../src/logic/afflict';
import { chaseAll, chaseNext, chaseSpec, lastMult, lastShot, lastTraps } from '../../src/logic/chase';
import { preyNow } from '../../src/logic/hunt';
import { stickIn, stuckIn } from '../../src/logic/knives';
import { armed, boomsNow, layTrap, trapsNow } from '../../src/logic/traps';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { statusOf } from '../../src/logic/status';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = S.hunt.awaken!.hunt!, U = S.hunt.unleash!, R = U.last!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(40); setHeroSw({ learnAll: true, infMp: true, noCd: false }); setBranch('hunter');
  for (const e of posts()) e.remove = true; run(STEP); const q = ['hunt', 'brand', 'beartrap', 'blastTrap', 'arrowRain', 'fullDraw', 'campfire', 'sweep', 'smoke', 'guard']; save.bar = [...q, ...Array(14 - q.length).fill(null)] as typeof save.bar; Object.assign(h(), { x: 400, y: 236, face: 1 }); game.god = true;
}
/** One that stands and does nothing. */
function foe(dx: number, dy = 0, kind: MonKind = 'skeleton', bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7, pdef: 0, mdef: 0, km: 0, lm: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { until(free); h().cds[k] = 0; const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp;
function open(): void { cast('hunt'); until(free); expect(chaseSpec()).not.toBeNull(); }
/** `m` is the 猎物, nothing owed, nothing sticking. */
function mark(m: Mon): void { hitTarget(h(), m, { mult: 0.1, arrow: true, stop: 0 }, h().x, 'bow1', 900); expect(preyNow()!.m).toBe(m); }
/** One lying open `dx` px off him. */
const lay = (dx: number, dy = 0): void => { layTrap(h(), h().x + dx, h().y + dy); };
const flying = (): number => trapsNow().filter((q) => q.leap).length;

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; inp.held.guard = false; (inp.held as Record<string, boolean>).fullDraw = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('围猎', () => {
  it('the numbers of the table; opened: invincible for 0.6 s, 25 s and more by 信仰', () => {
    expect([S.hunt.mp, S.hunt.cd, S.hunt.lv, S.hunt.awaken!.time, S.hunt.dur, S.hunt.inv]).toEqual([100, 60, 35, 25, 0.64, [0, 0.6]]); expect([C.fly, C.gap, C.arrows, C.cd, C.roll]).toEqual([0.25, 0.4, 3, { beartrap: 0.4, blastTrap: 0.4 }, 1]); expect([U.dur, U.armor, U.inv, R.t, R.hit.mult, R.per, R.pin]).toEqual([2.2, [0, 2.2], [0, 0.2], 1.2, 22, 0.18, 1.2]);
    cast('hunt'); tick(STEP); expect(statusOf(h())).toBe('inv'); expect(awakeInfo()).toMatchObject({ id: 'hunt', released: false }); expect(awakeNow()!.time).toBeGreaterThanOrEqual(25); awakeNow()!.left = 0.01; run(0.1); expect(chaseSpec()).toBeNull();
  });
  it.each(['sweep', 'smoke', 'campfire', 'arrowRain'])('%s: the trap nearest to the 猎物 flies at it and goes off, a quarter of a second later; the other stays', (k) => {
    open(); const m = foe(200); mark(m); lay(100); lay(-60); run(0.3); const near = trapsNow()[0]; cast(k); until(() => flying() > 0); expect(near.leap?.m).toBe(m); const t0 = game.atime; until(() => !!near.bit); expect(game.atime - t0).toBeLessThan(C.fly + 0.05); expect(near.bit!.m).toBe(m); expect(has(m, 'bind')).toBe(true); expect(trapsNow().filter(armed).length).toBeGreaterThanOrEqual(1); expect(awakeStats().reacts[k]).toBe(1);
  });
  it('out of the state none of it: no trap leaves its place, no 猎物 by an arrow, one trap a cast, no trap by a 前滚翻', () => {
    const m = foe(200); hitTarget(h(), m, { mult: 0.1, arrow: true }, h().x, 'bow1', 900); expect(preyNow()).toBeNull(); lay(100); run(0.3); cast('sweep'); run(1); expect(flying()).toBe(0); expect(trapsNow()).toHaveLength(1); cast('beartrap'); until(free); expect(trapsNow()).toHaveLength(2); inp.ax = 1; press('roll'); until(() => h().mkey === 'roll'); inp.ax = 0; expect(trapsNow()).toHaveLength(2); expect(skillCd('beartrap', 10)).toBe(10);
  });
  it('three arrows into the 猎物 bring one, by real shots; into anybody else, and what is drawn out or driven in, none', () => {
    open(); const m = foe(150), o = foe(60, 60); mark(m); lay(20, 40); run(0.3); for (let i = 0; i < 5; i++) hitTarget(h(), o, { mult: 0.1, arrow: true }, h().x, 'bow1', 910 + i); run(0.1); expect(flying()).toBe(0); hitTarget(h(), m, { mult: 0.1, arrow: true, still: true }, h().x, 'pin', 920); hitTarget(h(), m, { mult: 0.1, arrow: true, still: true }, h().x, 'pull', 921); run(0.1); expect(flying()).toBe(0);
    inp.held.atk = true; until(() => flying() > 0, 4); inp.held.atk = false; expect(awakeStats().reacts.arrows).toBe(1);
  });
  it('one in 0.4 s, however fast they are called; each of them comes in its turn', () => {
    open(); const m = foe(200); mark(m); for (let i = 0; i < 6; i++) lay(60 + i * 6, 50); run(0.3); for (let i = 0; i < 9; i++) hitTarget(h(), m, { mult: 0.1, arrow: true, stop: 0 }, h().x, 'bow1', 930 + i); const at: number[] = []; let was = 6; for (let i = 0; i < 120; i++) { tick(STEP); const n = trapsNow().filter(armed).length; if (n < was) { at.push(game.atime); was = n; } } expect(at).toHaveLength(3); expect(at[1] - at[0]).toBeGreaterThanOrEqual(C.gap - STEP - 1e-6); expect(at[2] - at[1]).toBeGreaterThanOrEqual(C.gap - STEP - 1e-6);
  });
  it.each(['beartrap', 'blastTrap'])('%s: two at a time, apart, in 0.4 of its cooldown; with his face to the wall too', (k) => {
    open(); cast(k); until(free); let l = trapsNow(); expect(l).toHaveLength(2); expect(Math.abs(l[0].x - l[1].x)).toBeCloseTo(C.apart, 0); expect(skillCd(k, 10)).toBeCloseTo(4); hall(); open(); h().x = 1e4; run(0.1); h().face = 1; cast(k); until(free); l = trapsNow(); expect(l).toHaveLength(2); expect(Math.abs(l[0].x - l[1].x)).toBeGreaterThan(C.apart / 2);
  });
  it('箭雨 over: a 捕兽夹 under everybody with an arrow in them, and nobody else', () => {
    open(); const l = [foe(120), foe(140, 6), foe(160, -6)], o = foe(-150); cast('arrowRain'); until(() => trapsNow().length > 0, 4); const stuck = l.filter((m) => stuckIn(m) > 0); expect(stuck.length).toBeGreaterThan(0); expect(trapsNow()).toHaveLength(stuck.length); for (const m of stuck) expect(trapsNow().some((q) => Math.abs(q.x - m.x) < 2)).toBe(true); expect(trapsNow().some((q) => Math.abs(q.x - o.x) < 20)).toBe(false); until(() => stuck.every((m) => has(m, 'bind')));
  });
  it('标记箭 into somebody else: what sticks in the last 猎物 goes in deep; into the same one again: not', () => {
    open(); const a = foe(100, 40), b = foe(200); cast('brand'); until(() => preyNow()?.m === b); stickIn(b, 4, true); until(free); cast('brand'); until(free); run(0.3); expect(stuckIn(b)).toBe(4); h().y = a.y; const was = lost(b); cast('brand'); until(() => preyNow()?.m === a); expect(stuckIn(b)).toBe(0); expect(lost(b)).toBeGreaterThan(was); expect(awakeStats().reacts.swap).toBe(1);
  });
  it('… the last one dying of it: 标记箭 is ready at once', () => { open(); const a = foe(100, 40), b = foe(200); mark(b); stickIn(b, 4, true); b.hp = 1; h().y = a.y; cast('brand'); until(() => preyNow()?.m === a); expect(b.dead).toBe(true); expect(h().cds.brand).toBe(0); });
  it('营火: the one that leaves its side leaves another in its place, at once; not a third for having gone off by it', () => {
    open(); const m = foe(60); m.y += 0; cast('campfire'); until(free); run(1); mark(m); lay(20, 30); run(0.3); expect(trapsNow()).toHaveLength(1); const x = trapsNow()[0].x; cast('sweep'); until(() => flying() > 0); expect(trapsNow()).toHaveLength(2); expect(trapsNow()[1].x).toBeCloseTo(x, 5); until(() => flying() === 0); run(4.5); expect(trapsNow().filter((q) => !q.bit)).toHaveLength(1);
  });
  it('蓄力射击 into the 猎物: all of them at once; past it: only the one', () => {
    const shoot = (): void => { until(free); h().cds.fullDraw = 0; press('fullDraw'); (inp.held as Record<string, boolean>).fullDraw = true; until(() => h().state === 'charge'); run(0.5); (inp.held as Record<string, boolean>).fullDraw = false; until(() => h().mkey === 'fullDraw'); };
    open(); const m = foe(200); mark(m); for (let i = 0; i < 5; i++) lay(-40 - i * 12, 40); run(0.3); shoot(); until(() => flying() >= 4); expect(flying()).toBe(5); until(() => flying() === 0); expect(trapsNow().every((q) => !!q.bit)).toBe(true); m.y -= 45; for (let i = 0; i < 5; i++) lay(-40 - i * 12, 40); run(0.6); shoot(); let most = 0; for (let i = 0; i < 40; i++) { tick(STEP); most = Math.max(most, flying()); } expect(most).toBe(1);
  });
  it('前滚翻: a 捕兽夹 where he was, one a second; 后跳: none', () => {
    const roll = (): void => { until(free); h().backCd = 0; inp.ax = 1; press('roll'); until(() => h().mkey === 'roll'); inp.ax = 0; }; open(); const x = h().x; roll(); expect(trapsNow()).toHaveLength(1); expect(trapsNow()[0].x).toBeCloseTo(x, 0); roll(); expect(trapsNow()).toHaveLength(1); run(1); roll(); expect(trapsNow()).toHaveLength(2); until(free); h().backCd = 0; press('back'); until(() => h().mkey === 'back'); expect(trapsNow()).toHaveLength(2);
  });
  it('a 完美格挡: one up from under whoever struck, shut on it at once', () => {
    open(); const m = foe(30); press('guard'); inp.held.guard = true; until(() => h().state === 'guard'); expect(hitTarget(m, h(), { mult: 1 }, m.x)).toBe(false); inp.held.guard = false; expect(has(m, 'bind')).toBe(true); expect(trapsNow()[0].bit!.m).toBe(m); expect(awakeStats().reacts.guard).toBe(1); expect(() => hitTarget({ team: 1, atk: 1 } as never, h(), { mult: 1 }, 0)).not.toThrow();
  });
  it('no 猎物: the first an arrow strikes is it; there is one: another arrow changes nothing', () => { open(); const a = foe(90), b = foe(150); inp.held.atk = true; until(() => !!preyNow()); inp.held.atk = false; expect(preyNow()!.m).toBe(a); hitTarget(h(), b, { mult: 0.1, arrow: true }, h().x, 'bow1', 950); expect(preyNow()!.m).toBe(a); });
});

describe('on its way', () => {
  it('the 猎物 falls meanwhile: it comes down where it is and lies open; the next one treads on it', () => {
    open(); const m = foe(200); mark(m); lay(40, 20); run(0.3); cast('sweep'); until(() => flying() > 0); run(0.1); const q = trapsNow()[0]; m.hp = 0; m.dead = true; run(0.05); expect(q.leap).toBeUndefined(); expect(armed(q)).toBe(true); expect(q.x).toBeGreaterThan(h().x + 40); expect(q.x).toBeLessThan(m.x); const o = foe(0); o.x = q.x; o.y = q.y; run(0.05); expect(q.bit?.m).toBe(o);
  });
  it('gone from the room, or not to be struck as it comes: it lies open', () => {
    for (const f of [(m: Mon) => { m.remove = true; }, (m: Mon) => { m.inv = 9; }]) { hall(); open(); const m = foe(200); mark(m); lay(40, 20); run(0.3); cast('sweep'); until(() => flying() > 0); f(m); run(0.4); expect(trapsNow()).toHaveLength(1); expect(armed(trapsNow()[0])).toBe(true); }
  });
  it.each(['beartrap', 'blastTrap', 'sweep'])('no 猎物 yet: %s and at once a 标记箭 from afar: a trap for each of them that lays none; what the last state still owed is not in the next', (k) => {
    open(); const m = foe(260); lay(-60); lay(-90); run(0.3); const n0 = trapsNow().length; cast(k); until(() => h().mt >= h().move!.cancel); h().cds.brand = 0; press('brand'); until(() => preyNow()?.m === m); run(1.2); expect(trapsNow().filter(armed).length).toBe(n0 + (k === 'sweep' ? -2 : 2 - 1));
    m.remove = true; run(0.1); cast('sweep'); run(0.3); awakeNow()!.left = 0.001; run(0.2); expect(chaseSpec()).toBeNull(); until(free); h().cds.hunt = 0; open(); mark(foe(200)); run(0.5); expect(flying()).toBe(0);
  });
  it('by a 营火, all of them up at once and the 猎物 falls meanwhile: no more lie there than before', () => {
    open(); const m = foe(200); cast('campfire'); until(free); mark(m); run(0.5); for (let i = 0; i < 10; i++) lay(-40 + i * 6, 40); run(0.3); const n = trapsNow().length; chaseAll(m); expect(flying()).toBe(n); run(0.1); m.dead = true; run(0.4); expect(trapsNow()).toHaveLength(n);
  });
  it('一键复位, another branch: no trap, no 终猎 under way', () => { for (const f of [() => resetDojo(), () => setBranch('raven')]) { hall(); open(); mark(foe(200)); lay(60); run(0.2); cast('hunt'); run(0.3); f(); run(1.5); expect(trapsNow()).toHaveLength(0); expect(lastShot()).toBeNull(); expect(chaseSpec()).toBeNull(); } });
  it('no 猎物, or no trap: nothing flies, and what was owed is soon forgotten', () => {
    open(); lay(60); run(0.3); cast('sweep'); run(1.4); const m = foe(200); mark(m); run(1); expect(flying()).toBe(0); expect(trapsNow()).toHaveLength(1); hall(); open(); mark(foe(200)); cast('sweep'); run(1.4); lay(60); run(1); expect(armed(trapsNow()[0])).toBe(true);
  });
  it('from the far end of the room, up against either wall: it is there in its time, never outside', () => {
    for (const [a, b] of [[-1e4, 1e4], [1e4, -1e4]]) { hall(); open(); const m = foe(0); m.x = Math.max(20, Math.min(b, 940)); mark(m); lay(a); run(0.3); const q = trapsNow()[0]; cast('sweep'); until(() => flying() > 0); until(() => !!q.bit, C.fly + 0.1); expect(Math.abs(q.x - m.x)).toBeLessThan(12); }
  });
  it('a trap laid sends none, whichever it is', () => { for (const k of ['beartrap', 'blastTrap']) { hall(); open(); mark(foe(260)); lay(-60); run(0.3); cast(k); run(1); expect(flying()).toBe(0); expect(trapsNow().filter(armed)).toHaveLength(3); } });
  it('a 爆炸陷阱 goes off on it, and lights those it lands among', () => { open(); const m = foe(220); mark(m); cast('blastTrap'); until(free); run(0.3); cast('sweep'); until(() => flying() > 0); layTrap(h(), m.x + 40, m.y); const by = trapsNow().at(-1)!, was = lost(m); until(() => boomsNow().length > 0, 1); expect(lost(m)).toBeGreaterThan(was); until(() => !!by.bit, 0.5); expect(by.bit!.m).toBe(m); });
  it('thirty called at once: all there, quick to reckon', () => {
    open(); const m = foe(200); mark(m); for (let i = 0; i < 30; i++) lay(-80 + i * 5, 30 - (i % 4) * 4); run(0.3); (h() as { cds: Record<string, number> }).cds.fullDraw = 0; const t0 = performance.now(); press('fullDraw'); (inp.held as Record<string, boolean>).fullDraw = true; until(() => h().state === 'charge'); run(0.3); (inp.held as Record<string, boolean>).fullDraw = false; until(() => flying() >= 29); run(0.4); expect(trapsNow().filter(armed)).toHaveLength(0); expect(performance.now() - t0).toBeLessThan(1500);
  });
  it('another room: no trap, nothing owed, the state goes on', () => { open(); mark(foe(200)); lay(60); run(0.3); cast('sweep'); game.dojo = null; game.dungeon = 0; enterRoom(0); expect(trapsNow()).toHaveLength(0); expect(chaseSpec()).not.toBeNull(); expect(chaseNext()).toBeNull(); });
});

describe('终猎', () => {
  /** Lets it go with `n` traps far from everybody; what it took off each of `l`. */
  function shot(n: number, l: Mon[]): number[] { for (let i = 0; i < n; i++) lay(-120 - i * 6, 40); run(0.3); const was = l.map(lost); cast('hunt'); until(() => !!lastShot()); return l.map((m, i) => lost(m) - was[i]); }
  it('everybody in the picture, before him and behind, once, as a 重击 that breaks a boss; nobody out of it; each trap makes it so much heavier', () => {
    const l = [foe(60), foe(160, 20), foe(-90)], b = foe(100, 0, 'boss', 'hawk'), out = foe(0); open(); mark(l[0]); out.x = game.camX + 700; Object.assign(b, { state: 'wind', st: 0, mv: 'sweep', brkCd: 0, foe: undefined }); b.cd = 0; cast('hunt'); until(() => h().mt > R.t - 0.05); go(b, 'wind'); until(() => !!lastShot()); expect(b.state).toBe('interrupted'); for (const m of l) expect(lost(m)).toBeGreaterThan(100); expect(lost(out)).toBe(0); expect(runStats().moves['hunt.unleash']).toMatchObject({ uses: 1 });
    const one = (n: number): number => { hall(); const m = foe(80, 0), p = foe(200, 10); open(); mark(p); return shot(n, [m])[0]; }, a = one(0), c = one(8); expect(c / a).toBeCloseTo((R.hit.mult! + 8 * R.per) / R.hit.mult!, 1);
  });
  it('all that sticks in anybody goes in, 1.6 × as deep; then every trap goes off where it lies, the near ones first', () => {
    open(); const p = foe(60), m = foe(150, 10); mark(p); stickIn(m, 5, true); const far = foe(-40, 50); lay(-80, 50); lay(-150, -30); lay(150, -20); cast('hunt'); until(() => !!lastShot()); expect(stuckIn(m)).toBe(0); const D = runStats().moves; expect(D.pin.dmg).toBeGreaterThan(0); until(() => trapsNow().every((q) => !!q.bit) || trapsNow().length === 0, 1); run(1); expect(trapsNow().filter((q) => !q.bit)).toHaveLength(0); expect(has(far, 'bind')).toBe(true);
    const pins = (k: boolean): number => { hall(); const e = foe(80), q = foe(200, 10); open(); mark(q); stickIn(e, 5, true); const a = runStats().moves.pin?.dmg ?? 0; if (k) { cast('hunt'); until(() => !!lastShot()); } else { hitTarget(h(), e, { mult: 0.1, arrow: true }, h().x, 'brand', 1); h().y = e.y; Object.assign(e, { x: h().x + 60 }); cast('brand'); until(() => preyNow()!.m === e); q.x = h().x + 50; until(free); cast('brand'); until(() => stuckIn(e) === 0); } return (runStats().moves.pin?.dmg ?? 0) - a; }; expect(pins(true) / pins(false)).toBeCloseTo(R.pin, 0);
  });
  it('霸体 the whole move, the first 0.2 s 无敌, as statusOf has it; the state goes on to its time; one 解放 a state', () => {
    foe(60); open(); const left = awakeNow()!.left; cast('hunt'); const seen = new Set<string>(); for (let i = 0; i < 130; i++) { tick(STEP); if (h().mkey === 'hunt') seen.add(`${h().mt < 0.19 ? 'early' : h().mt > 0.27 ? 'late' : 'edge'} ${statusOf(h())}`); } expect([...seen].filter((x) => !x.startsWith('edge'))).toEqual(['early inv', 'late armor']); expect(awakeNow()!.left).toBeGreaterThan(left - 3.5); until(free); const c = h().cast; press('hunt'); run(0.4); expect(h().cast).toBe(c); expect(awakeStats().releases).toBe(1);
  });
  it('he falls before he lets go: none of it; the state over in the middle: it goes off all the same', () => {
    const m = foe(60); open(); cast('hunt'); run(0.5); game.god = false; h().dead = true; const was = lost(m); run(1.5); expect(lost(m)).toBe(was); expect(lastShot()).toBeNull(); hall(); const e = foe(60); open(); cast('hunt'); run(0.5); awakeNow()!.left = 0.01; until(() => !!lastShot()); expect(lost(e)).toBeGreaterThan(0);
  });
  it('thirty 爆炸陷阱 and 捕兽夹 on the floor: every one goes off once, none is left, quick to reckon', () => {
    open(); const l = Array.from({ length: 12 }, (_, i) => foe(-140 + i * 25, 30)); mark(l[0]); for (let i = 0; i < 15; i++) lay(-140 + i * 18, -20); preyNow()!.m.remove = true; run(0.1); /* (nobody for them to leap at) */ for (let i = 0; i < 8; i++) { Object.assign(h(), { x: 400 - 60 + i * 12, y: 222 }); cast('blastTrap'); until(free); } expect(lastTraps()).toBe(31); const n0 = runStats().branch.traps, n = lastTraps(), t0 = performance.now(); cast('hunt'); until(() => !!lastShot()); const k = lastShot()!.n; run(1.5); expect(k).toBeGreaterThan(n - 8); expect(trapsNow().filter((q) => !q.bit)).toHaveLength(0); expect(runStats().branch.traps - n0).toBeGreaterThanOrEqual(k); expect(performance.now() - t0).toBeLessThan(2500);
  });
});

describe('the words', () => {
  it('the skill page: its lines and part; the HUD: how many traps 终猎 would take along', () => {
    const t = skillInfo('hunt')!, l = t.lines.map((q) => q.text); for (const s of ['陷阱以外的技能，每放一个，一个陷阱扑向猎物。', '每射中猎物 3 箭，也扑一个。', '陷阱一次放两个，冷却只剩 40%。', '翻滚留下一只捕兽夹。', '完美格挡时，它脚下弹出一只夹子。', '终猎：场上每个陷阱，让这一箭多 18%。']) expect(l, s).toContain(s); expect(t.parts.map((p) => p.part)).toEqual(['终猎']);
    open(); lay(60, 40); lay(80, 40); expect(statusInfo({ id: 'awake' })!.lines.map((q) => q.text)).toContain('终猎现在能带 2 个陷阱。'); expect(lastMult(R)).toBeCloseTo(22.36);
  });
});
