// BACKLOG 296 (SPEC M10 总表, 陷阱; docs/CLASS.md 猎人): 爆炸陷阱 goes up a moment after it is trodden on and takes the others near by with it, twenty in a row; 营火 mends him, burns them, and lays again what has gone off by it as long
// as it burns; 蓄力射击 held, broken off, let go: how hard, a 重击 only when full, all that sticks in the 猎物 driven in.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { directDmg, heroTerms } from '../../src/logic/damage';
import { has } from '../../src/logic/afflict';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { knivesLeave, stickIn, stuckIn } from '../../src/logic/knives';
import { mark } from '../../src/logic/hunt';
import { chargeNow } from '../../src/logic/draw';
import { deepOut, firesNow, fireSide } from '../../src/logic/hunterArts';
import { armed, boomsNow, lendTrap, resetTraps, trapsBack, trapsNow, trapTick } from '../../src/logic/traps';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, T = S.blastTrap.trap!, B = T.blast!, F = S.campfire.fire!, C = S.fullDraw.charge!, D = S.fullDraw.release!.beam!, HUNT = DEFAULT_DATA.branches.hunter.core!.hunt!, HP = 1e7;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(30); game.freeSkills = true; setHeroSw({ learnAll: true }); setBranch('hunter');
  for (const e of posts()) e.remove = true; run(STEP); save.bar = ['blastTrap', 'campfire', 'fullDraw', 'beartrap', 'brand', 'sweep', ...Array(8).fill(null)] as typeof save.bar; Object.assign(h(), { x: 400, y: 236, face: 1 });
}
/** One that stands and does nothing. */
function foe(x: number, kind: MonKind = 'skeleton', bid?: string, y = h().y): Mon { const m = makeMon(kind, x, y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, face: -1, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const blow = (m: Mon, mult: number, key: string, k = 1, sting = 0): number => directDmg({ ...heroTerms(m, mult * k, key, undefined, false, 0, sting), crit: 1 });
/** One of either kind lying open at `x`, not thrown by him. */
function lay(k: 'beartrap' | 'blastTrap', x: number, y = h().y): void { const was = trapsNow().length; lendTrap(h(), x, y); const q = trapsNow()[was]; Object.assign(q, { src: k, S: W.D.skills[k].trap! }); q.t = q.S.set; }

beforeEach(() => { hall(); overrideRandom(() => 0.999); }); // no crit of its own
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); for (const k in inp.held) inp.held[k as 'atk'] = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('爆炸陷阱', () => {
  it('laid as a 捕兽夹 is, by its key; trodden on, a moment later everybody round it is struck hard and goes up, nobody farther off; it is gone', () => {
    cast('blastTrap'); until(() => trapsNow().length > 0); const q = trapsNow()[0]; expect(q.x).toBeCloseTo(h().x + T.ahead, 0); until(() => armed(q)); const m = foe(q.x), near = foe(q.x + 45), off = foe(q.x + B.r + 30), row = foe(q.x, 'skeleton', undefined, q.y - 32);
    run(STEP); expect([lost(m), q.lit! > 0]).toEqual([0, true]); run(T.fuse! + STEP); expect(lost(m)).toBe(blow(m, B.mult!, 'blastTrap')); expect(lost(near)).toBe(lost(m)); expect([lost(off), lost(row)]).toEqual([0, 0]); expect(m.vz).toBeGreaterThan(0); expect([m.state, near.state]).toEqual(['air', 'air']); expect(m.face).toBe(-1); // (nobody turns to him for it)
    expect(trapsNow()).toHaveLength(0); expect(boomsNow()).toHaveLength(1); expect(runStats().branch).toMatchObject({ traps: 1, trapDmg: 2 * lost(m) }); run(0.6); expect(boomsNow()).toHaveLength(0);
  });
  it('the 猎物 in it: twice as hard, and all that sticks in it goes in; anybody else as ever; a boss about to strike is broken off and stays on the floor', () => {
    lay('blastTrap', 600); const m = foe(600), o = foe(630); mark(m); stickIn(m, 2, true); stickIn(o, 2, true); run(0.2); expect(lost(m)).toBe(blow(m, B.mult!, 'blastTrap', HUNT.trap) + 2 * blow(m, W.D.moves.assassin.pin.mult, 'pin', 1, HUNT.arrow)); expect(lost(o)).toBe(blow(o, B.mult!, 'blastTrap')); expect([stuckIn(m), stuckIn(o)]).toEqual([0, 2]);
    hall(); lay('blastTrap', 600); const b = foe(600, 'boss', 'hawk'); delete b.foe; go(b, 'wind'); b.mv = 'sweep'; run(0.17); expect([b.state, b.z]).toEqual(['interrupted', 0]);
  });
  it('another near it goes up with it, one out of its reach does not; a 捕兽夹 near it shuts on the nearest there is, and stays open where nobody is', () => {
    lay('blastTrap', 600); lay('blastTrap', 645); lay('blastTrap', 760); foe(600); const b = foe(668); run(0.17); expect(boomsNow()).toHaveLength(1); expect(lost(b)).toBe(0); run(T.chain! + 0.03); expect(boomsNow()).toHaveLength(2); expect(lost(b)).toBeGreaterThan(0); run(1); expect(trapsNow().map((q) => q.x)).toEqual([760]);
    hall(); lay('blastTrap', 600); lay('beartrap', 640); const m = foe(600); run(0.4); expect(runStats().moves.beartrap?.dmg ?? 0).toBe(blow(m, S.beartrap.trap!.mult!, 'beartrap')); expect(trapsNow().find((q) => q.src === 'beartrap')!.bit!.m).toBe(m); expect(runStats().branch.traps).toBe(2);
    hall(); lay('blastTrap', 600); lay('beartrap', 645); W.D.skills.beartrap.trap!.leap = 10; const far = foe(600); run(0.4); expect(lost(far)).toBe(blow(far, B.mult!, 'blastTrap')); expect(trapsNow()).toHaveLength(1); expect(armed(trapsNow()[0])).toBe(true);
  });
  it('one still opening is not set off; one shut on somebody already is left be', () => { lay('blastTrap', 600); lay('blastTrap', 640); trapsNow()[1].t = -1; foe(600); run(0.5); expect([boomsNow().length, trapsNow().length]).toEqual([1, 1]); expect(trapsNow()[0].x).toBe(640); });
  it('twenty in a row, one after another, every one of them, in no time to speak of; twenty in one heap too', () => {
    for (const gap of [30, 0]) { let best = Infinity; for (let go = 0; go < 3 && best >= 4; go++) { // (the clock is the machine's: one rubbish collection in so few steps is no fault of the traps, so the best of three)
      hall(); for (let i = 0; i < 20; i++) lay('blastTrap', 250 + gap * i); foe(250); for (let i = 0; i < 12; i++) foe(300 + i * 45); let spent = 0, n = 0; const seen = new Set<number>();
      for (; trapsNow().length && n < 300; n++) { const t0 = performance.now(); trapTick(STEP); spent += performance.now() - t0; for (const b of boomsNow()) seen.add(b.x); }
      expect(n * STEP, `${gap}`).toBeLessThan(T.fuse! + 20 * (T.chain! + 2 * STEP)); expect(runStats().branch.traps).toBe(20); if (gap) expect(seen.size).toBeGreaterThan(5); best = Math.min(best, spent / n); }
      expect(best, 'ms a step').toBeLessThan(4);
    }
  });
  it('whoever sets it off is in it, however far off its row', () => { for (const dy of [-21.9, 0, 21.9]) { hall(); lay('blastTrap', 600); const m = foe(600, 'skeleton', undefined, h().y + dy); run(0.3); expect(lost(m), `${dy}`).toBeGreaterThan(0); } });
  it('left behind with the room, with those on their way back', () => { lay('blastTrap', 600); foe(600); run(0.05); knivesLeave(); run(0.5); expect(lost(W.ents.find((e) => e.kind === 'skeleton')!)).toBe(0); expect([trapsNow().length, trapsBack().length]).toEqual([0, 0]); });
});

describe('营火', () => {
  const lit = (): void => { cast('campfire'); until(() => firesNow().length > 0); };
  it('by its key: he by it gets back a share of his HP every second, away from it none; it burns out', () => {
    h().hp = Math.round(h().maxHp / 2); const a = h().hp, one = Math.round(h().maxHp * F.heal); lit(); expect(fireSide(h())).toBe(firesNow()[0]); run(1); expect(h().hp).toBe(a + one); run(2); expect(h().hp).toBe(a + 3 * one); h().x -= F.r + 40; expect(fireSide(h())).toBeNull(); run(2); expect(h().hp).toBe(a + 3 * one);
    h().x = firesNow()[0].x; h().hp = h().maxHp - 1; run(1); expect(h().hp).toBe(h().maxHp); run(F.time - 5.9); expect(firesNow()).toHaveLength(0);
  });
  it('by a wall it stays in the room', () => { h().x = ROOM.w - 16; lit(); expect(firesNow()[0].x).toBeLessThanOrEqual(ROOM.w - 14); });
  it('two at once mend him no more than one; nor does it a fallen one', () => { lit(); h().cds.campfire = 0; until(free); lit(); h().hp = 100; run(1); expect(h().hp).toBeLessThanOrEqual(100 + 2 * Math.round(h().maxHp * F.heal)); run(1); const a = h().hp; run(3); expect(h().hp - a).toBeLessThanOrEqual(4 * Math.round(h().maxHp * F.heal)); });
  it('whoever comes against it burns, as long as it stays there; a little farther off not; it holds nobody up', () => { lit(); const f = firesNow()[0], m = foe(f.x + 20), o = foe(f.x + 60); run(1.5); expect([has(m, 'burn'), has(o, 'burn')]).toEqual([true, false]); expect(lost(m)).toBeGreaterThan(0); expect(m.state).toBe('idle'); expect(runStats().moves.campfire).toBeDefined(); });
  it('a trap by it that has gone off is there again a while later, both kinds, again and again; one farther off is not', () => {
    lit(); const x = firesNow()[0].x; lay('beartrap', x + 60); lay('blastTrap', x - 90); lay('beartrap', x + F.traps + 20); const a = foe(x + 60), b = foe(x - 90), c = foe(x + F.traps + 20); run(0.3); for (const m of [a, b, c]) { expect(lost(m)).toBeGreaterThan(0); m.remove = true; } expect(trapsBack()).toHaveLength(2);
    run(F.again - 0.4); expect(trapsNow().filter(armed)).toHaveLength(0); run(0.7); expect(trapsNow().filter(armed).map((q) => [q.src, Math.round(q.x - x)]).sort()).toEqual([['beartrap', 60], ['blastTrap', -90]]); const d = foe(x + 60); run(0.2); expect(lost(d)).toBeGreaterThan(0); expect(trapsBack()).toHaveLength(1);
  });
  it('the fire out before its time: none comes back; what lies there already stays', () => { lit(); const f = firesNow()[0]; lay('beartrap', f.x + 60); lay('beartrap', f.x - 60); const m = foe(f.x + 60); f.t = F.time - F.again + 0.3; run(0.1); expect(lost(m)).toBeGreaterThan(0); expect(trapsBack()).toHaveLength(1); m.remove = true; run(F.again + 1); expect(firesNow()).toHaveLength(0); expect(trapsBack()).toHaveLength(0); expect(trapsNow().map((q) => Math.round(q.x - f.x))).toEqual([-60]); });
});

describe('蓄力射击', () => {
  /** Held for `s` and let go; till the arrow is gone. */
  function draw(s: number): void { inp.held.fullDraw = true; press('fullDraw' as Action); until(() => h().state === 'charge'); run(s); inp.held.fullDraw = false; until(() => h().mkey === 'fullDraw'); run(0.1); }
  it('tapped it is weak and no 重击, full it is hard and one; through the whole row to its end, nobody off it', () => {
    for (const [s, mult] of [[0, C.mult[0]], [C.full + 0.1, C.mult[1]]] as const) { hall(); const l = [30, 200, 430].map((d) => foe(400 + d)), off = [foe(400 + D.box[1] + 30), foe(500, 'skeleton', undefined, h().y - 30)], b = foe(550, 'boss', 'hawk'); delete b.foe; go(b, 'wind'); b.mv = 'sweep'; b.cd = 0; const x = b.st; expect(x).toBe(0); game.god = true; draw(s); game.god = false; for (const m of l) { expect(lost(m) / blow(m, mult, 'fullDraw'), `${s}`).toBeGreaterThan(0.99); expect(lost(m) / blow(m, mult, 'fullDraw')).toBeLessThan(1.05); } for (const m of off) expect(lost(m)).toBe(0); }
  });
  it('only a full one breaks off a boss about to strike', () => { for (const [p, st] of [[0.5, 'wind'], [1, 'interrupted']] as const) { hall(); const b = foe(560, 'boss', 'hawk'); inp.held.fullDraw = true; press('fullDraw' as Action); until(() => h().state === 'charge'); run(p * C.full + (p < 1 ? 0 : 0.05)); delete b.foe; go(b, 'wind'); b.mv = 'sweep'; inp.held.fullDraw = false; run(0.1); expect(lost(b)).toBeGreaterThan(0); expect(b.state, `${p}`).toBe(st); } });
  it('into the 猎物: arrows hurt it more, and all that sticks in it goes in; in anybody else, or of another branch, it stays', () => {
    const m = foe(500), o = foe(560); mark(m); stickIn(m, 3, true); stickIn(o, 3, true); draw(C.full + 0.1); expect(lost(m)).toBe(blow(m, C.mult[1], 'fullDraw', 1, HUNT.arrow) + 3 * blow(m, W.D.moves.assassin.pin.mult, 'pin', 1, HUNT.arrow)); expect(lost(o)).toBe(blow(o, C.mult[1], 'fullDraw')); expect([stuckIn(m), stuckIn(o)]).toEqual([0, 3]); expect(runStats().branch.pinned).toBe(3);
    hall(); const r = foe(500); mark(r); stickIn(r, 3); save.branch = 'raven'; hitTarget(h(), r, { ...D, mult: 2 }, h().x, 'fullDraw', h().cast); deepOut(h()); expect(stuckIn(r)).toBe(3); expect(lost(r)).toBeGreaterThan(0);
  });
  it('a 后跳 or 前滚翻 breaks it off, paid for and cooling down; so does a blow before it is full, not after: 霸体 then, till the arrow has left', () => {
    for (const k of ['back', 'roll'] as const) { hall(); const m = foe(500); game.freeSkills = false; h().mp = h().maxMp; inp.held.fullDraw = true; press('fullDraw' as Action); until(() => !!chargeNow()); run(0.4); press(k); run(0.05); expect(h().mkey, k).toBe(k); expect(chargeNow()).toBeNull(); expect(h().cds.fullDraw).toBeGreaterThan(5); inp.held.fullDraw = false; run(1); expect(lost(m)).toBe(0); }
    hall(); inp.held.fullDraw = true; press('fullDraw' as Action); until(() => !!chargeNow()); run(0.5); expect(statusOf(h())).toBeNull(); until(() => !!chargeNow()?.full); expect(statusOf(h())).toBe('armor'); inp.held.fullDraw = false; until(() => h().mkey === 'fullDraw'); while (h().mkey === 'fullDraw') { expect(statusOf(h()), `${h().mt}`).toBe(h().mt <= C.armed![1] ? 'armor' : null); tick(STEP); }
    hall(); inp.held.fullDraw = true; press('fullDraw' as Action); until(() => !!chargeNow()); run(0.2); inp.held.fullDraw = false; until(() => h().mkey === 'fullDraw'); expect(statusOf(h())).toBeNull();
  });
  it('held on, it lets go by itself', () => { const m = foe(500); inp.held.fullDraw = true; press('fullDraw' as Action); until(() => lost(m) > 0, C.full + C.over + 0.3); expect(lost(m)).toBe(blow(m, C.mult[1], 'fullDraw')); });
});

it('what the skill page says, every number from the data', () => {
  const say = (k: string): string => skillInfo(k as never, 'hunter')!.lines.map((l) => l.text).join('\n');
  for (const t of ['在身前埋一只，踩中就炸。', '炸开：330%', '炸到别的陷阱，一起响。', '炸开算重击', `没人踩，${T.time} 秒后`, '猎物踩中，伤害 ×2', '王道关']) expect(say('blastTrap'), t).toContain(t); expect(say('blastTrap')).not.toContain('夹'); for (const t of [`烧 ${F.time} 秒`, '每秒回 1% 生命', '敌人碰到火会灼烧', '灼烧：每跳', `响过，${F.again} 秒后又张开`, '星塔']) expect(say('campfire'), t).toContain(t);
  for (const t of ['箭：220%–600%', '拉满算重击，能打断首领。', '插着的箭全扎深', '霸体到箭离手', '后跳、翻滚能断掉蓄力', '松手放箭', '审判庭地牢']) expect(say('fullDraw'), t).toContain(t); resetTraps();
});
