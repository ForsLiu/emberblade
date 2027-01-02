// BACKLOG 315 (SPEC M11 5., 验收·职业的底子): the 骑士's numbers, his 普攻, 冲锋 and 坠盾 by real presses, what he takes from in front; no other class has any of it.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, ROOM_EDGE, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { CLASSES, isShut } from '../../src/logic/classes';
import { game, newSave, save, W } from '../../src/logic/state';
import { addPost, endDojo, posts, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { afflict } from '../../src/logic/afflict';
import { fixSave } from '../../src/logic/gear';
import { classStats } from '../../src/logic/heroStats';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { ramNow } from '../../src/logic/shieldman';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { learnedSkills } from '../../src/logic/absorb';
import type { Hero, Mon } from '../../src/logic/types';

const K = DEFAULT_DATA.moves.knight, HP = 1e7, R = K.dash.ram!;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!;
function hall(cls = 'knight', lv = 20): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass(cls); setHeroLv(lv); setAttrs({ patk: 1000 }); // (empty hands: no 剑盾 before BACKLOG 317)
  for (const e of posts()) e.remove = true; steps(1); h().x = 300; h().inv = 0;
}
function foe(kind: MonKind, dx: number, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
/** What `m` has taken, as so many times the attack. */
function took(m: Mon): number { const o = makeMon(m.kind as MonKind, m.x, m.y, m.bid || undefined); Object.assign(o, { inv: 0, hp: HP, maxHp: HP, state: 'idle' }); hitTarget(h(), o, { mult: 1, stop: 0 }, h().x, 'dash'); return (HP - m.hp) / (HP - o.hp); }
const ONE = K.dash.hits![0].mult!;
/** A 冲锋 `face` ward: run, then 普攻; `seen` each step of it. */
function ram(face = 1, seen: () => void = () => {}): void {
  Object.assign(inp, { pad: { x: face, y: 0, run: true } }); until(() => h().state === 'run'); press('atk'); until(() => h().mkey === 'dash'); inp.pad = null;
  while (h().state === 'move' && h().mkey === 'dash') { seen(); steps(1); }
}

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('the class', () => {
  it('grows by strength and faith, open to everybody (BACKLOG 329), the 镜湖 is shut, chapter two open (BACKLOG 334); it knows nobody\'s skills', () => {
    expect(classStats(20, 'knight', null)).toEqual({ str: 75, int: 25, agi: 27, fai: 75 }); expect(CLASSES.find((c) => c.id === 'knight')).toMatchObject({ open: true /* BACKLOG 329 */, branches: ['paladin', 'judge', 'dragon'] /* BACKLOG 321, 322, 324 */ });
    expect(isShut('knight', 'lake')).toBe(true); for (const d of ['ch2' /* BACKLOG 334 */, 'well' /* 328 */] as const) expect(isShut('knight', d)).toBe(false);
    expect(learnedSkills()).toEqual(['guard', 'bash', 'maul', 'swath', 'lightHammer', 'revive', 'sunder', 'chains', 'dragonBreath', 'dragonRush']); // (学会全部技能 is on: everyone's, and none of another class's)
  });
});

describe('普攻', () => {
  it('直劈, 反削, 盾砸; only the third is a 重击; two and a rest of less than `keep` s, and the third is still next', () => {
    const names: string[] = []; foe('skeleton', 30); for (let i = 0; i < 3; i++) { const c = h().cast; press('atk'); until(() => h().cast > c); names.push(h().move!.name!); until(() => h().state !== 'move' || h().mt >= h().move!.cancel); } expect(names).toEqual(['直劈', '反削', '盾砸']);
    expect([K.atk1, K.atk2, K.atk3, K.dash].map((m) => !!m.hits![0].heavy)).toEqual([false, false, true, false]); until(free);
    const rest = (s: number): string => { hall(); foe('skeleton', 30); press('atk'); until(() => h().mkey === 'atk1' && h().mt >= K.atk1.cancel); press('atk'); until(() => h().mkey === 'atk2'); until(free); steps(Math.round(s / STEP)); press('atk'); until(() => h().state === 'move'); return h().mkey!; };
    expect([rest(K.keep - 0.1), rest(K.keep + 0.1)]).toEqual(['atk3', 'atk1']);
  });
  it('盾砸 breaks a boss\'s wind-up', () => {
    const b = foe('boss', 34, 'hawk'); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; hitTarget(h(), b, K.atk3.hits![0], h().x, 'atk3'); expect(b.state).toBe('interrupted');
  });
});

it.each([16, 20, 28])('普攻 on somebody who is not to be moved, from %i px: he stays before them, and all three are felt (BACKLOG 320)', (gap) => {
  addPost({ size: 'mob' }); const p = posts().at(-1)!; Object.assign(p, { x: h().x + gap, y: h().y }); p.post!.hx = p.x; p.post!.hy = p.y; const felt: string[] = [];
  const hits = (k: string): number => runStats().moves[k]?.dmg ?? 0; for (const k of ['atk1', 'atk2', 'atk3']) { const was = hits(k); press('atk'); until(() => h().mkey === k); until(() => h().state !== 'move' || h().mt >= h().move!.cancel); if (hits(k) > was) felt.push(k); expect(h().x, k).toBeLessThan(p.x - 8); } expect(felt).toEqual(['atk1', 'atk2', 'atk3']);
});

describe('冲锋', () => {
  it('a small one goes along before the shield and can do nothing; then one blow, no wall', () => {
    const m = foe('skeleton', 50), x0 = m.x; let on = 0; ram(1, () => { if (ramNow()?.on) { on++; expect(m.state).toBe('hurt'); expect(m.x - h().x).toBeGreaterThan(R.at); } });
    expect(on).toBeGreaterThan(5); expect(m.x - x0).toBeGreaterThan(40); expect(took(m)).toBeCloseTo(ONE, 1); expect(runStats().branch.walls).toBe(0);
  });
  it('霸体 on the way, by the same rule as the outline; none after', () => {
    const at: [number, string | null][] = []; ram(1, () => at.push([h().mt, statusOf(h())])); for (const [t, s] of at) expect(s, String(t)).toBe(t <= 0.28 ? 'armor' : null);
    Object.assign(inp, { pad: { x: 1, y: 0, run: true } }); steps(1); press('atk'); until(() => h().mkey === 'dash' && h().mt > 0.05); inp.pad = null; const s = foe('skeleton', 60); hitTarget(s, h(), { mult: 1, stun: 0.5 }, s.x); expect(h().state).toBe('move');
  });
  it.each([[1], [-1]])('three into the wall (%i): each takes the wall\'s once more, nobody goes through it, he neither', (face) => {
    h().x = face > 0 ? ROOM.w - 110 : 90; /* (on the right the shut door is before the wall) */ const l = [34, 38, 44].map((d) => foe('skeleton', d * face)), lo = ROOM_EDGE, hi = ROOM.w - ROOM_EDGE; l[1].y += 6; l[2].y -= 6;
    ram(face, () => { for (const e of [h(), ...l]) { expect(e.x).toBeGreaterThanOrEqual(lo); expect(e.x).toBeLessThanOrEqual(hi); } for (const m of l) expect((m.x - h().x) * face).toBeGreaterThan(0); });
    for (const m of l) expect(took(m)).toBeCloseTo(ONE + R.wall.mult!, 1); expect(runStats().branch.walls).toBe(1);
  });
  it('the shut door is a wall', () => {
    h().x = DOOR_STOP - 40; game.doorOpen = false; const m = foe('skeleton', 30); ram(1, () => expect(h().x).toBeLessThanOrEqual(DOOR_STOP)); expect(runStats().branch.walls).toBe(1); expect(m.hp).toBeLessThan(HP);
  });
  it('against the wall with nobody on the shield: no more than a blow in the air', () => { h().x = ROOM_EDGE + 20; ram(-1); expect(runStats().branch.walls).toBe(0); });
  it('several on the shield stand one behind another, no more than three steps of it; each is struck all the same (BACKLOG 320)', () => {
    for (const n of [3, 8]) { hall(); const l = Array.from({ length: n }, (_, i) => foe('skeleton', 40 + i)); let gaps: number[] = []; ram(1, () => { if (ramNow()!.on >= 3 && !ramNow()!.stop) { const x = l.map((m) => m.x).sort((a, b) => a - b); gaps = x.slice(1).map((v, i) => v - x[i]); } }); expect(gaps[0], String(n)).toBeGreaterThan(3); expect(gaps[1], String(n)).toBeGreaterThan(3); for (const m of l) expect(took(m), String(n)).toBeCloseTo(ONE, 1); }
  });
  it('an elite goes half as far; a boss stops him and takes the blow there, once', () => {
    const far = (kind: MonKind): number => { hall(); const m = foe(kind, 30 + makeMon(kind, 0, 0).w / 2); const x = m.x; let last = x; ram(1, () => { if (h().mt <= 0.28) last = m.x; }); expect(m.hp).toBeLessThan(HP); return last - x; };
    const a = far('skeleton'), b = far('golem'); expect(b / a).toBeGreaterThan(0.35); expect(b / a).toBeLessThan(0.65);
    hall(); const B = foe('boss', 60, 'hawk'), x = B.x; ram(1, () => { expect(h().x + R.at).toBeLessThanOrEqual(B.x - B.w / 2 + 1e-6); expect(Math.abs(B.x - x)).toBeLessThan(6); /* his own push from the blow */ }); expect(took(B)).toBeCloseTo(ONE, 1); expect(runStats().branch.walls).toBe(0);
    // from right up against it: no sooner over for that
    hall(); const C = foe('boss', 20, 'hawk'); let n = 0; ram(1, () => n++); expect(n * STEP).toBeGreaterThan(K.dash.dur - 0.05); expect(took(C)).toBeCloseTo(ONE, 1);
  });
  it('two elites at once go as fast as one; one that has left the shield is not hurt by the wall', () => {
    const go1 = (n: number): number => { hall(); const x = h().x; for (let i = 0; i < n; i++) foe('golem', 50).y += i * 8; /* (not in one another's way) */ ram(1); return h().x - x; }; const one = go1(1); expect(go1(0)).toBeGreaterThan(one + 10); expect(Math.abs(go1(2) - one)).toBeLessThan(4);
    hall(); h().x = 90; const a = foe('skeleton', -34), b = foe('skeleton', -34); let off = false; ram(-1, () => { if (!off && (ramNow()?.on ?? 0) > 1) { off = true; b.y += R.deep + 20; } }); expect(off).toBe(true); expect(took(a)).toBeCloseTo(ONE + R.wall.mult!, 1); expect(b.hp).toBe(HP);
  });
  it('whoever is tied to the floor is not moved; one behind him, in another row or high up is left alone', () => {
    const t = foe('skeleton', 50); afflict(t, 'bind', 'x', 5); const x = t.x; ram(1, () => expect(t.x).toBeCloseTo(x, 3));
    hall(); const l = [foe('skeleton', -30), foe('skeleton', 50), foe('skeleton', 50)]; l[1].y -= R.deep + 6; Object.assign(l[2], { z: 90, vz: 0, state: 'air' }); const xs = l.slice(0, 2).map((m) => m.x); ram(1, () => expect(ramNow()?.on ?? 0).toBe(0)); expect(l.slice(0, 2).map((m) => m.x)).toEqual(xs); expect(l[0].hp).toBe(HP); expect(l[1].hp).toBe(HP);
  });
  it('at any attack speed as far, nobody slips past the shield', () => {
    const go1 = (aspd: number): number => { hall(); setAttrs({ patk: 1000, aspd }); const m = foe('skeleton', 50), x = h().x; ram(1, () => expect(m.x).toBeGreaterThan(h().x)); expect(took(m), String(aspd)).toBeCloseTo(ONE, 1); return h().x - x; };
    const a = go1(0); for (const s of [0.5, 3, 10]) expect(Math.abs(go1(s) - a), String(s)).toBeLessThan(16);
  });
  it('the room emptied in the middle of it, he struck down in the middle of it: nothing goes wrong', () => {
    const m = foe('skeleton', 40); ram(1, () => { if (ramNow()?.on) m.remove = true; }); hall(); foe('skeleton', 40); Object.assign(inp, { pad: { x: 1, y: 0, run: true } }); steps(1); press('atk'); until(() => !!ramNow()?.on); inp.pad = null; go(h() as unknown as Mon, 'hurt'); h().move = null; h().mkey = null; h().stun = 0.2; expect(ramNow()).toBeNull(); until(free); ram();
  });
  it('a 修炼场 post goes along once it can be moved', () => {
    for (const juggle of [false, true]) { hall(); addPost({ size: 'mob', juggle }); const p = posts().at(-1)!; Object.assign(p, { x: h().x + 50, y: h().y }); p.post!.hx = p.x; p.post!.hy = p.y; const x = p.x; let top = x; ram(1, () => { top = Math.max(top, p.x); }); if (juggle) expect(top - x).toBeGreaterThan(30); else expect(top).toBe(x); }
  });
});

describe('坠盾', () => {
  it('straight down from a jump, one ring where it lands', () => {
    const near = foe('skeleton', 30), far = foe('skeleton', 80), x = h().x; press('jump'); until(() => h().z > 30); press('atk'); until(() => h().mkey === 'air'); until(() => h().slammed); expect(Math.abs(h().x - x)).toBeLessThan(8); steps(2); expect(near.state).toBe('air'); expect(far.hp).toBe(HP); until(free); expect(took(near)).toBeCloseTo(K.air.plunge!.blast.mult!, 1);
  });
});

describe('from in front a little less', () => {
  const taken = (cls: string, dx: number): number => { hall(cls); overrideRandom(() => 0); const m = foe('skeleton', dx); m.atk = 1000; m.hit = 9999; h().maxHp = h().hp = 1e6; hitTarget(m, h(), { mult: 1 }, m.x); return 1e6 - h().hp; };
  it('× `front` from before him, all of it from behind; another class takes all of it from both', () => {
    const front = taken('knight', 30), back = taken('knight', -30); expect(front / back).toBeCloseTo(K.front, 2); for (const c of ['swordsman', 'gunner', 'mage', 'assassin']) expect(taken(c, 30), c).toBe(taken(c, -30));
  });
});
