// BACKLOG 294 (SPEC M10 总表, docs/CLASS.md 影舞者): 缚链 shares the heaviest blow of a move once and no farther; 影分身 draws the small ones off and strikes with him; 影杀 strikes whoever has their back to him.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { behind, stares } from '../../src/logic/back';
import { aimOf } from '../../src/logic/face';
import { knivesLeave } from '../../src/logic/knives';
import { chainNow, tied } from '../../src/logic/chain';
import { decoyHud, decoyNow, killMarks, killed, lured } from '../../src/logic/decoy';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { statusOf } from '../../src/logic/status';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = S.linkChain.chain!, D = S.decoy.decoy!, K = S.shadowKill.kill!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(30); game.freeSkills = true; setHeroSw({ learnAll: true }); setBranch('raven');
  for (const e of posts()) e.remove = true; run(STEP); save.bar = ['linkChain', 'decoy', 'shadowKill', 'sweep', 'imprint', 'jabs', 'smoke', 'slipBehind', ...Array(6).fill(null)] as typeof save.bar; Object.assign(h(), { x: 400, y: 236, face: 1 }); game.god = true;
}
/** One that stands and does nothing (`act`: it fights). */
function foe(dx: number, face = -1, kind: MonKind = 'skeleton', act = false, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: act ? 0.2 : 99, hp: 1e7, maxHp: 1e7, face, pdef: 0, mdef: 0, ...(act ? {} : { foe: { act: false } }) }); W.ents.push(m); return m; }
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp;
/** The hero's hand on `m`, as move number `n`. */
const blow = (m: Mon, mult: number, n: number, o = {}): number => { const was = m.hp; hitTarget(h(), m, { mult, stop: 0, light: true, ...o }, h().x, 'atk1', n); return was - m.hp; };

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('缚链', () => {
  /** `n` of them tied, from `x0` px in front on, all hauled in; what they lost to that forgotten. */
  function chain(n: number, step = 12, kind: MonKind = 'skeleton'): Mon[] { const l = Array.from({ length: n }, (_, i) => foe(30 + i * step, -1, kind)); cast('linkChain'); until(free); run(0.2); expect(l.every(tied)).toBe(true); for (const m of l) m.hp = 1e7; return l; }
  it('ties everybody it strikes, near and far, the small ones hauled together; one out of its reach is not', () => {
    const a = foe(30), b = foe(130), off = foe(200), low = foe(60); low.y = h().y - 60; const x = [a.x, b.x]; cast('linkChain'); until(() => !!chainNow()); expect(statusOf(h())).toBe('armor'); expect([a, b, off, low].map(tied)).toEqual([true, true, false, false]); expect(lost(a)).toBeGreaterThan(0); until(free);
    expect(a.x - x[0]).toBeCloseTo(C.pull.px, 0); expect(x[1] - b.x).toBeCloseTo(C.pull.px, 0); run(C.time); expect(chainNow()).toBeNull();
  });
  it('a blow on one: the others take the share of the heaviest of that move, once, a moment later; those the move struck itself nothing more', () => {
    const [a, b, c] = chain(3); const n = h().cast + 50, one = blow(a, 1, n), big = blow(a, 3, n), beside = blow(b, 1, n); expect(big).toBeGreaterThan(one * 2.5); expect(lost(c)).toBe(0); run(C.beat + 0.05);
    expect(lost(c)).toBeCloseTo(big * C.share, -0.5); expect(lost(b)).toBe(beside); expect(lost(a)).toBe(one + big); const was = lost(c); blow(a, 5, n); run(0.3); expect(lost(c)).toBe(was); blow(a, 1, n + 1); run(0.3); expect(lost(c)).toBeGreaterThan(was);
  });
  it('by his own keys: 乱刺, whose heaviest is its last, is shared once it is over', () => {
    const [a, , c] = chain(3, 60); Object.assign(h(), { x: a.x - 24 }); c.x = a.x + 200; const from = lost(c); cast('jabs'); let shares = 0, was = from; for (let i = 0; i < 150; i++) { tick(STEP); if (lost(c) > was) { shares++; was = lost(c); } } expect(shares).toBe(1); expect(runStats().moves.linkChain.dmg).toBeGreaterThan(0);
  });
  it('what comes down the chain is not shared again; twenty tied and one struck: no more than half of the move on all twenty', () => {
    const l = chain(20, 5), n = h().cast + 50, d = blow(l[0], 4, n); run(1); const sum = l.reduce((s, m) => s + lost(m), 0); expect(sum).toBeGreaterThan(d * 5); expect(sum).toBeLessThanOrEqual(d * 20 / 2); for (const m of l.slice(1)) expect(lost(m)).toBe(lost(l[1]));
  });
  it('one that falls is off it, its blow still goes to the rest; nobody is turned round by it', () => {
    const [a, b, c] = chain(3); a.hp = 1; b.face = c.face = 1; const n = h().cast + 50; hitTarget(h(), a, { mult: 3, stop: 0 }, h().x, 'atk1', n); expect(a.dead).toBe(true); run(0.3); expect(tied(a)).toBe(false); expect(lost(b)).toBeGreaterThan(0); expect([b.face, c.face]).toEqual([1, 1]); expect(chainNow()!.on).not.toContain(a); b.remove = c.remove = true; run(0.05); expect(chainNow()).toBeNull();
  });
  it('a boss and an elite are tied and not moved; tied, they stare twice as long', () => {
    for (const [kind, bid, tier] of [['boss', 'hawk', 'boss'], ['golem', undefined, 'elite'], ['skeleton', undefined, 'mob']] as const) for (const on of [false, true]) {
      hall(); const m = foe(60, -1, kind, false, bid); if (on) { const o = foe(110); cast('linkChain'); until(free); if (tier !== 'mob') expect(Math.abs(m.x - 460), `${kind}: no more than its blow does`).toBeLessThan(8); expect(tied(m)).toBe(true); o.remove = true; run(0.1); }
      Object.assign(h(), { x: m.x - 40 }); m.face = -1; run(0.05); h().cds.slipBehind = 0; cast('slipBehind'); until(() => stares(m)); expect(m.stare!.left, `${kind} ${on}`).toBeCloseTo(DEFAULT_DATA.moves.assassin.turn[tier] * (on ? C.stare : 1), 1);
    }
  });
  it('another room, his fall, or its time: gone', () => { chain(2); knivesLeave(); expect(chainNow()).toBeNull(); hall(); chain(2); h().dead = true; tick(STEP); expect(chainNow()).toBeNull(); });
});

describe('影分身', () => {
  const stand = (): void => { cast('decoy'); until(() => !!decoyNow()); until(free); };
  it('stands where he stood for its time; small ones walk to it and strike at it, not at him, and stay in the room', () => {
    for (const kind of ['skeleton', 'slime', 'imp', 'bandit', 'gunner', 'wolf', 'bat', 'inkshade'] as const) {
      hall(); const m = foe(140, -1, kind, true); stand(); const d = decoyNow()!; expect([d.x, d.y]).toEqual([400, 236]); expect(lured(m), kind).toBe(true); Object.assign(h(), { x: 640, y: 236 }); let struck = 0; const x0 = m.x;
      for (let i = 0; i < 60 * (D.time - 1); i++) { h().hp = h().maxHp; tick(STEP); if (h().hp < h().maxHp && Math.abs(m.x - 640) > 90) struck++; expect(m.x, kind).toBeGreaterThan(0); expect(m.x, kind).toBeLessThan(ROOM.w); if (['idle', 'walk'].includes(m.state)) expect(aimOf(m), kind).toBe(decoyNow()); }
      expect(struck, kind).toBe(0); expect(Math.abs(m.x - 400), `${kind} went over to it`).toBeLessThanOrEqual(Math.abs(x0 - 400) + 60); run(1.2); expect(decoyNow()).toBeNull(); expect(aimOf(m), kind).toBe(h());
      const at = m.x; run(4); expect(Math.abs(m.x - h().x), `${kind} is not stuck`).toBeLessThan(Math.abs(at - 640) + 60);
    }
  });
  it('they have their backs to him, however he strikes them; an elite for less long; a boss only looks round, what it starts is at him', () => {
    const m = foe(60, -1, 'skeleton', true); stand(); Object.assign(h(), { x: m.x + 40 }); run(0.4); expect(behind(m, h())).toBe(true); for (let i = 0; i < 4; i++) { hitTarget(h(), m, { mult: 1, stop: 0, knock: 0, stun: 0.1 }, h().x, 'atk1', h().cast + 10 + i); expect(m.face).toBe(-1); run(0.15); } expect(runStats().branch.backHits).toBeGreaterThanOrEqual(4);
    hall(); const e = foe(150, -1, 'golem', true); stand(); expect(lured(e)).toBe(true); run(D.hold.elite - 0.5); expect(lured(e)).toBe(true); run(0.7); expect([lured(e), aimOf(e) === h()]).toEqual([false, true]);
    hall(); const b = foe(120, -1, 'boss', true, 'hawk'); b.cd = 0.8; cast('decoy'); until(() => !!decoyNow()); h().x = b.x + 60; expect(aimOf(b)).toBe(h()); const bx = b.x; run(0.1); expect(b.face).toBe(-1); expect(b.x).toBeLessThanOrEqual(bx); until(() => b.state === 'wind'); expect(b.face).toBe(1); run(D.hold.boss + 0.2); expect(lured(b)).toBe(false);
  });
  it('strikes with each blow of his 普攻, by the share, whoever is nearest to it; turns nobody round; no 普攻, no blow', () => {
    const m = foe(30, -1); stand(); run(0.5); expect(lost(m)).toBe(0); const own = foe(300, -1); Object.assign(h(), { x: own.x - 30 }); own.hp = 1e7; press('atk'); until(() => lost(m) > 0); until(() => lost(own) > 0); expect(lost(m) / lost(own)).toBeCloseTo(D.k, 1); expect(runStats().moves.decoy.dmg).toBe(lost(m)); expect(m.face).toBe(-1);
    until(free); const was = lost(m); h().cds.sweep = 0; cast('sweep'); until(free); expect(lost(m)).toBe(was); own.remove = true; tick(STEP); Object.assign(h(), { x: 700 }); press('atk'); run(0.3); expect(lost(m)).toBeGreaterThan(was); // (a 飞刀 thrown at nobody: it strikes all the same)
  });
  it('only takes their HP: a small one, an elite, a boss stay just where they stand', () => {
    for (const [kind, bid] of [['skeleton', undefined], ['golem', undefined], ['boss', 'hawk']] as const) { hall(); const m = foe(40, -1, kind, false, bid); stand(); h().x = 800; m.kb = 0; const x = m.x; for (let i = 0; i < 6; i++) { press('atk'); run(0.35); } expect(lost(m), kind).toBeGreaterThan(0); expect([m.x, m.kb], kind).toEqual([x, 0]); }
  });
  it('gone with its time, his fall, another room; one press more is another in its place', () => {
    stand(); expect(decoyHud()!.left).toBeGreaterThan(D.time - 0.6); run(D.time); expect([decoyNow(), decoyHud()]).toEqual([null, null]); hall(); const m = foe(80); stand(); h().dead = true; tick(STEP); expect([decoyNow(), lured(m)]).toEqual([null, false]); hall(); stand(); knivesLeave(); expect(decoyNow()).toBeNull();
    hall(); stand(); h().x = 700; h().cds.decoy = 0; stand(); expect(decoyNow()!.x).toBe(700);
  });
});

describe('影杀', () => {
  it('everybody near with their back to him, one 背刺 each and a 重击; nobody else; their feet are lit before', () => {
    const l = [foe(60, 1), foe(150, 1), foe(-90, -1)], front = foe(80, -1), far = foe(230, 1); cast('shadowKill'); until(() => h().mt > K.t / 2); expect(killMarks(h())!.on.map((q) => q.m)).toEqual(l); expect(statusOf(h())).toBe('armor'); until(() => !!killed()); run(0.05);
    expect(killMarks(h())).toBeNull(); expect(runStats().branch.backHits).toBe(3); for (const m of l) { expect(lost(m)).toBeGreaterThan(0); expect(lost(m)).toBe(lost(l[0])); } expect([lost(front), lost(far)]).toEqual([0, 0]); expect(l.map((m) => m.face)).toEqual([1, 1, -1]);
  });
  it('nobody has their back to him: the nearest alone, half of it, no 背刺, no 重击', () => {
    const near = foe(50, -1), o = foe(90, -1); cast('shadowKill'); until(() => lost(near) > 0); expect(lost(o)).toBe(0); expect(runStats().branch.backHits).toBe(0); const one = lost(near); hall(); overrideRandom(() => 0.999); const b = foe(50, 1); cast('shadowKill'); until(() => lost(b) > 0); expect(lost(b)).toBeGreaterThan(one * 3);
    for (const face of [-1, 1]) { hall(); const boss = foe(60, face, 'boss', false, 'hawk'); go(boss, 'wind'); boss.mv = 'sweep'; boss.brkCd = 0; cast('shadowKill'); Object.assign(boss, { face, state: 'wind', st: 0 }); until(() => lost(boss) > 0); expect(boss.state === 'interrupted', `face ${face}`).toBe(face > 0); }
  });
  it('nobody about: nothing, and no error', () => { cast('shadowKill'); until(free); expect(killed()!.on).toEqual([]); });
});

describe('together, and what the skill page says', () => {
  it('影分身, then 影杀: the whole pack has its back to him', () => { const l = [60, 90, 120].map((d) => foe(d, -1, 'skeleton', true)); cast('decoy'); until(free); Object.assign(h(), { x: 580 }); run(1); cast('shadowKill'); until(() => !!killed()); expect(killed()!.on.filter((q) => q.back)).toHaveLength(l.length); });
  it('every number from the data', () => {
    const say = (k: string): string => skillInfo(k as never, 'raven')!.lines.map((l) => l.text).join('\n'); for (const t of [`${C.time} 秒`, `别的也挨 ${C.share * 100}%。`, '愣得更久', '小怪往中间拽近', '王道关', '从背后打中']) expect(say('linkChain'), t).toContain(t);
    for (const t of [`${D.time} 秒`, `伤害是 ${D.k * 100}%。`, '首领只回头看一眼', '星塔']) expect(say('decoy'), t).toContain(t); for (const t of ['挨一刀重的', '能打断首领', '轻得多', '审判庭地牢', '从背后打中']) expect(say('shadowKill'), t).toContain(t);
  });
});
