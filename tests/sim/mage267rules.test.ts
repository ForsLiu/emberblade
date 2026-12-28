// BACKLOG 267 (SPEC M9 魔法师的套装和史诗, docs/CLASS.md 召唤师 专属装备): 立约人, 音叉, 共鸣宝珠 and 引路灯: each count and each staff, one piece short, what they may not do, another
// branch, a new room; three that become one, come apart as they give way, and come together again in 共鸣核心.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { ROOM, ROOM_EDGE, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { awakeNow } from '../../src/logic/awake';
import { bondMoved, bondName, bondUp, bonded, firstOut, heads, heldShare, heldSum, linesNow, mpCap, nextOut } from '../../src/logic/bond';
import { plainDmg } from '../../src/logic/damage';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { clearPosts, endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { epicEffect, setEffect } from '../../src/logic/gearInfo';
import { inp, press } from '../../src/logic/input';
import { magePick } from '../../src/logic/mageBot';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { netNow } from '../../src/logic/resonate';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { isExtra, skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { MEET, spiritFalls, spiritsOut, type Spirit } from '../../src/logic/spirits';
import { runStats } from '../../src/logic/stats';
import { statusInfo } from '../../src/logic/statusInfo';
import { TXT } from '../../src/logic/text';
import { crossings, dragged, lampNow } from '../../src/logic/summonGear';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, h = () => W.hero!;
const KIN = E.filter((q) => q.set === 'covenant').map((q) => q.name), FORK = E.filter((q) => q.set === 'tuningFork').map((q) => q.name), ONE = DEFAULT_DATA.sets.covenant.bonus['5']!.one!, DRAG = DEFAULT_DATA.sets.tuningFork.bonus['3']!.drag!;
const wear = (name: string): void => { const id = E.findIndex((q) => q.name === name); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[id].slot] = save.bag.length - 1; };
const off = (slot: string): void => { delete (save.worn as Record<string, number | undefined>)[slot]; };
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function fresh(names: string[], branch: BranchId = 'summon'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(267); startDojo('town', true); setClass('mage'); setBranch(branch); setHeroLv(40); setHeroSw({ learnAll: true, noCd: true }); clearPosts(); W.ents = []; W.projs = []; names.forEach(wear); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 });
}
beforeEach(() => { overrideRandom(() => 0.99); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
function foe(x: number, y = 222, kind: MonKind = 'skeleton'): Mon { const m = makeMon(kind, x, y, 'hawk'); m.inv = 0; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { until(free); h().mp = Math.max(h().mp, mpCap(h())); if (!save.bar.includes(k)) save.bar[13] = k; h().cds[k] = 0; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); expect(h().mkey, k).toBe(k); };
const call = (k: string, n = 1): void => { for (let i = 0; i < n; i++) { cast(k); until(free); steps(30); } };
const poke = (m: Mon): void => { hitTarget(h(), m, { mult: 0.01, light: true }, h().x, 'atk1', h().cast); };
/** They stand where they are told and strike nobody of themselves. */
const pin = (l: readonly Spirit[], ...at: [number, number][]): void => { at.forEach(([x, y], i) => Object.assign(l[i], { x, y, z: 0, act: null, again: null, next: 99, rest: true, M: { ...l[i].M, speed: 1e-9, blows: undefined, reach: 1, every: 99, stand: 0 } })); };
const gear = (n: string): number => runStats().gear[n]?.n ?? 0, by = (n: string): number => runStats().moves[n]?.dmg ?? 0;
/** What one blow × `mult` under `key` takes off somebody clean. */
const plain = (mult: number, key: string): number => { const m = foe(700, 200); hitTarget(h(), m, { mult, stop: 0, light: true }, 0, key); m.remove = true; return 1e9 - m.hp; };

describe('the pieces', () => {
  it('names, slots, affixes and words as CLASS.md\'s and STORY.md\'s tables have them; at the end of the list; the branch\'s own', () => {
    const mine = E.slice(443, 453); expect(mine).toHaveLength(10); expect(mine.every((q) => q.branch === 'summon' && q.lv === 40)).toBe(true); expect([KIN.length, FORK.length]).toEqual([5, 3]);
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 召唤师')[1].split('\n### ')[0], story = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（魔法师）')[1];
    const says: Record<string, string> = { int: '智力', fai: '信仰' }, affix = (q: Equip): string => Object.entries(q.affix!).map(([k, v]) => `${says[k]} +${v}`).join('，'), rowOf = (n: string): string => doc.split('\n').filter((l) => l.startsWith(`| ${n} |`)).at(-1)!;
    for (const q of mine) { const row = rowOf(q.set ? DEFAULT_DATA.sets[q.set].name : q.name); expect(row).toContain(q.name); expect(row, q.name).toContain(`| ${affix(q)} |`); expect(row).toContain(`| ${q.desc} |`); } expect(E.find((q) => q.name === '音叉的嗡鸣戒')!.ring).toBe('range');
    fresh([]); expect([2, 3, 5].map((n) => setEffect('covenant', n))).toEqual(['每只精灵只占 12% 魔力。石魔像占 20%。', '替身冷却 -40%。', '同一种满三只，合成一只大的。占的还是三只的魔力。']);
    expect([2, 3].map((n) => setEffect('tuningFork', n))).toEqual(['同一种多一只，伤害 +24%。', '线扫到的小怪，跟着线走。精英只走一半，首领不动。']);
    expect([epicEffect('chorusOrb'), epicEffect('guideLamp')]).toEqual(['共鸣线粗一倍。你每放一个技能，线交叉的地方炸一下。', '肩上多一只光精灵，不占魔力。线每扫过 15 回，回 4% 生命。一回扫中几个，都只算一回。生命不到一半时，8 回就回。']);
    const T = TXT.gear; for (const t of [...Object.values(T.sets.covenant).flat(), ...Object.values(T.sets.tuningFork).flat(), ...T.epics.chorusOrb, ...T.epics.guideLamp]) expect(story).toContain(t); expect(isExtra('共鸣宝珠')).toBe(true);
  });
});

describe('立约人', () => {
  it('2 件: 12% each and 20% for a 石魔像, wherever it is told; one piece: 15%; put away: whoever has no room goes', () => {
    fresh(KIN.slice(0, 1)); call('salamander'); expect(heldShare()).toBeCloseTo(0.15); fresh(KIN.slice(0, 2)); call('salamander'); expect(heldShare()).toBeCloseTo(0.12); call('stoneGolem'); expect(heldShare()).toBeCloseTo(0.32);
    expect(JSON.stringify(skillInfo('salamander'))).toContain('12%'); expect(JSON.stringify(passiveInfo('summon', '立约'))).toContain('12%'); call('salamander', 5); expect(spiritsOut()).toHaveLength(7); expect(heldSum()).toBeCloseTo(0.92); expect(spiritsOut().every((q) => q.n === 1)).toBe(true);
    off('top'); steps(2); expect(heldSum()).toBeLessThanOrEqual(1); expect(spiritsOut()).toHaveLength(6); expect(spiritsOut().some((q) => q.src === 'stoneGolem')).toBe(true);
  });
  it('3 件: 替身 comes back sooner; two pieces: not; another branch in all five has none of it', () => {
    fresh(KIN.slice(0, 2)); const cd = skillCd('trade', 10); fresh(KIN.slice(0, 3)); expect(skillCd('trade', 10)).toBeCloseTo(cd * 0.6); fresh(KIN, 'chrono'); expect(skillCd('trade', 10)).toBeCloseTo(cd); call('salamander', 3); expect(spiritsOut()).toHaveLength(3); expect(heldShare()).toBe(0);
  });
  it('5 件: the third makes one of them: it counts and holds for three, its line is as strong and 6 px wider; four pieces: three small ones', () => {
    fresh(KIN.slice(0, 4)); call('salamander', 3); expect(spiritsOut()).toHaveLength(3); const small = linesNow()[0].half, up = bondUp('salamander');
    fresh(KIN); call('salamander', 2); expect(spiritsOut()).toHaveLength(2); call('salamander'); expect(spiritsOut()).toHaveLength(1); const q = spiritsOut()[0]; expect([q.n, heads(bonded())]).toEqual([3, 3]); expect(heldShare()).toBeCloseTo(0.36); expect(bondUp('salamander')).toBeCloseTo(up); expect(linesNow()[0].half).toBe(small + ONE.half);
    expect(JSON.stringify(statusInfo({ id: 'spirits' } as never))).toContain('身边 3 只'); expect(JSON.stringify(statusInfo({ id: 'spirits' } as never))).toContain('火蜥蜴 3 只：伤害 +24%'); call('iceWolf', 2); expect(spiritsOut()).toHaveLength(3); call('salamander', 1); expect(spiritsOut().filter((o) => o.src === 'salamander').map((o) => o.n)).toEqual([3, 1]);
  });
  it('5 件: it strikes 3.6 × as hard as one of three, and reaches as far as it is large', () => {
    const blow = (names: string[]): number => { fresh(names); W.D.skills.salamander.spirit!.hit.mult! *= 100; /* the rounding not to show */ const m = foe(360); call('salamander', 3); const q = spiritsOut()[0]; for (const o of spiritsOut().slice(1)) o.next = 99; delete W.D.skills.salamander.spirit!.hit.status; q.M = { ...q.M, hit: { ...q.M.hit, status: undefined } }; until(() => q.next < 0.1 || !q.act); Object.assign(q, { act: null, next: 0 }); const d0 = by('salamander'); poke(m); until(() => by('salamander') > d0); return (by('salamander') - d0) / plainDmg(1000, 'mag', 0) /* the fifth piece makes the hero himself stronger */; };
    const a = blow(KIN.slice(0, 4)), b = blow(KIN); expect(b / a).toBeCloseTo(ONE.mult, 1); const q = spiritsOut()[0]; expect(q.big).toBeCloseTo(ONE.big); // (12%, so no 技能范围)
  });
  it('5 件: three 石魔像 stand as one where the last was put, and it comes down the wider', () => {
    fresh(KIN); call('stoneGolem', 2); h().x = 420; call('stoneGolem'); const l = spiritsOut(); expect(l).toHaveLength(1); expect([l[0].n, l[0].x]).toEqual([3, 420 + S.stoneGolem.spirit!.ahead]); expect(heldShare()).toBeCloseTo(0.6);
    const m = foe(l[0].x + S.stoneGolem.spirit!.land!.r * 1.4, 222); spiritFalls(l[0], 1); steps(20); expect(m.hp).toBeLessThan(1e9); h().hp = h().maxHp;
  });
  it('no room: the small ones go first, whoever came first; with none left a big one comes apart and one of its three goes', () => {
    fresh(KIN); call('salamander', 3); call('iceWolf', 3); call('thunderbird', 2); expect(spiritsOut().map((q) => q.n)).toEqual([3, 3, 1, 1]); expect(heldSum()).toBeCloseTo(0.96); expect(nextOut()!.src).toBe('thunderbird'); call('salamander'); expect(spiritsOut().map((q) => [q.src, q.n])).toEqual([['salamander', 3], ['iceWolf', 3], ['thunderbird', 1], ['salamander', 1]]);
    fresh(KIN); W.D.skills.stoneGolem.spirit!.hold = 0.4; call('salamander', 3); call('iceWolf', 3); expect(firstOut()!.src).toBe('salamander'); call('stoneGolem'); expect(heldSum()).toBeLessThanOrEqual(1 + 1e-9); expect(spiritsOut().map((q) => [q.src, q.n])).toEqual([['salamander', 1], ['salamander', 1], ['iceWolf', 3], ['stoneGolem', 1]]);
    call('salamander'); expect(heads(spiritsOut().filter((q) => q.src === 'salamander'))).toBe(2); // full: one goes, one comes
  });
  it('a pack of big 冰狼 in the state: every one of them gets to bite; a crowd of small ones with 技能范围 as well', () => {
    for (const names of [KIN, ['音叉的嗡鸣戒']]) { fresh(names); cast('resonate'); until(free); call('iceWolf', names === KIN ? 6 : 4); const l = [...spiritsOut()], m = foe(420), bit = new Set<Spirit>(); m.km = 0; expect(l.length).toBeGreaterThanOrEqual(names === KIN ? 4 : 8); for (let i = 0; i < 480; i++) { if (i % 30 === 0) poke(m); steps(1); m.x = 420; awakeNow()!.left = 9; if (i >= 240) /* where they have come to stand, not on the way there */ for (const q of l) if (q.act?.done) bit.add(q); } expect(bit.size).toBe(l.length); }
  });
  it('as three become one it strikes nobody; the blow they owe goes along; one still falling is not taken', () => {
    fresh(KIN); call('salamander', 2); const m = foe(330); poke(m); spiritsOut()[0].again = { k: 2, until: game.atime + 9, at: null }; spiritsOut()[1].due = true; spiritsOut().forEach((q) => { q.M = { ...q.M, reach: 1 }; }); cast('salamander'); until(() => spiritsOut().length === 1); const q = spiritsOut()[0]; expect([q.again?.k, q.due]).toEqual([2, true]); q.M = S.salamander.spirit!; let t = 0; while (!q.act && t < 90) { if (t % 20 === 0) poke(m); steps(1); t++; } expect(game.atime - q.met!.at).toBeGreaterThanOrEqual(MEET - 1e-6); expect(q.act?.k).toBe(2);
    fresh(KIN); call('stoneGolem', 2); spiritFalls(spiritsOut()[0], 1); spiritsOut()[0].fall!.left = 9; call('stoneGolem'); expect(spiritsOut()).toHaveLength(3); spiritsOut()[0].fall!.left = 0.01; steps(3); expect(spiritsOut()).toHaveLength(1);
  });
  it('the set put away: they are three again', () => { fresh(KIN); call('iceWolf', 3); expect(spiritsOut()).toHaveLength(1); off('top'); steps(2); expect(spiritsOut().map((q) => q.n)).toEqual([1, 1, 1]); expect(spiritsOut().every((q) => Math.abs(q.big - 1) < 1e-9)).toBe(true); expect(new Set(spiritsOut().map((q) => Math.round(q.x))).size).toBe(3); });
  it('共鸣核心: two a call, so big ones by twos and threes; at the end small ones go first and what is left holds 60 % at most, nobody lost on the way', () => {
    fresh(KIN); cast('resonate'); until(free); expect(netNow()).not.toBeNull(); call('salamander', 6); expect(spiritsOut().map((q) => q.n)).toEqual([3, 3, 3, 3]); expect(linesNow()[0].n).toBe(12); call('iceWolf', 2); expect(heads(spiritsOut())).toBe(16); expect(heldShare()).toBe(0);
    awakeNow()!.left = 0.001; steps(3); expect(netNow()).toBeNull(); expect(heldSum()).toBeLessThanOrEqual(0.6 + 1e-9); expect(heldSum()).toBeGreaterThan(0.6 - 0.13); expect(heads(bonded())).toBe(5); steps(120); expect(heads(spiritsOut())).toBe(5); expect(spiritsOut().some((q) => q.n === 3)).toBe(true); expect(bonded().map((q) => [q.src, q.n])).toEqual([['salamander', 1], ['salamander', 1], ['iceWolf', 3]]); // the first come of the big ones goes first
  });
  it('through a door it is as big as before; the bot fills a kind at a time', () => {
    fresh(KIN); call('salamander', 3); game.dojo = null; enterRoom(0); expect(spiritsOut().map((q) => q.n)).toEqual([3]);
    fresh(KIN); foe(380); const got: string[] = []; for (let i = 0; i < 5; i++) { for (const k in h().cds) h().cds[k] = 0; for (const k of ['resonate', 'chord', 'trade']) h().cds[k] = 9; const k = magePick(h()); if (!k) break; if (S[k].spirit) got.push(k); call(k); } expect(got.slice(0, 5)).toEqual(['thunderbird', 'thunderbird', 'thunderbird', 'iceWolf', 'iceWolf']);
  });
});

/** Two 精灵 of one kind held at the far end of a line that has somebody on it, lit; he runs up and down the room beside it. */
function swing(names: string[], ...foes: [number, number, MonKind?][]): Mon[] {
  fresh(names); call('salamander'); pin(spiritsOut(), [440, 215]); Object.assign(h(), { x: 300, y: ROOM.top + 4 }); steps(2); const l = foes.map(([x, y, k]) => foe(x, y, k)); poke(l[0]); return l;
}
/** He walks down the room, 1.5 px a step. */
const down = (): void => { h().y = Math.min(ROOM.bot, h().y + 1.5); }, reel = (m: Mon): void => { for (let i = 0; i < 60 && !dragged(m); i++) { down(); steps(1); } expect(dragged(m)).not.toBeNull(); };
describe('音叉', () => {
  it('2 件: each more of a kind 24%; one piece: 12%', () => { fresh(FORK.slice(0, 1)); call('salamander', 3); expect(bondUp('salamander')).toBeCloseTo(0.24); fresh(FORK.slice(0, 2)); call('salamander', 3); expect(bondUp('salamander')).toBeCloseTo(0.48); expect(JSON.stringify(passiveInfo('summon', '共鸣'))).toContain('24%'); });
  /** How far down the room each went in the first `n` steps of a sweep. */
  const drawn = (names: string[], kind: MonKind, n = 40): { m: Mon; line: number; went: number; long: number } => {
    const [m] = swing(names, [330, ROOM.top + 14, kind]); m.km = 0; m.stun = 9; let long = 0, hy = h().y, on = false, line = 0; const was = m.y; for (let i = 0; i < n; i++) { hy = h().y; down(); steps(1); if (dragged(m)) { long++; if (on) line += h().y - hy; on = true; } m.vx = m.vy = 0; } return { m, line, went: m.y - was, long };
  };
  it('3 件: a small one goes as far as he does; with two pieces it stays', () => {
    const three = drawn(FORK, 'skeleton'); expect(three.long).toBeGreaterThan(3); expect(three.went / three.line).toBeGreaterThan(0.95); expect(three.went / three.line).toBeLessThan(1.15); /* (his way before the clock went on after the hit-stop is not in `line`) */ expect(gear('音叉（3 件）')).toBe(1); const two = drawn(FORK.slice(0, 2), 'skeleton'); expect([two.long, Math.round(two.went)]).toEqual([0, 0]);
  });
  it('3 件: an elite half as far, a boss not at all', () => {
    const E1 = Object.entries(DEFAULT_DATA.monsters).find(([, q]) => (q as { elite?: boolean }).elite)?.[0] as MonKind; expect(E1).toBeTruthy(); const e = drawn(FORK, E1), b = drawn(FORK, 'boss'); expect(e.long).toBeGreaterThan(3); expect(e.went / drawn(FORK, 'skeleton').went).toBeCloseTo(DRAG.elite, 1); expect([b.long, Math.round(b.went)]).toEqual([0, 0]);
  });
  it('3 件: he stands still, so does it, however the 精灵 run about; he walks off to the left, it comes along, not the other way (playtest 267)', () => {
    for (const go of [0, -1.5, 1.5]) { fresh(FORK); call('salamander', 2); call('iceWolf', 2); const m = foe(340); m.km = 0; poke(m); for (let i = 0; i < 90 && !dragged(m); i++) { h().y = 222 + Math.sin(i / 4) * 16; if (i % 30 === 0) poke(m); steps(1); } expect(dragged(m)).not.toBeNull(); const x = m.x, y = m.y, hx = h().x; for (let i = 0; i < 24; i++) { h().x += go; m.vx = m.vy = 0; m.stun = 9; steps(1); } expect(m.x - x).toBeCloseTo(h().x - hx, 0); expect(Math.sign(Math.round(m.x - x))).toBe(Math.sign(go)); expect(Math.abs(m.y - y)).toBeLessThan(1); }
  });
  it('3 件: one second at most, then a second let be, and never out of the room', () => {
    const [m] = swing(FORK, [330, ROOM.top + 14]); let run = 0, most = 0, off = 0, least = 99, had = false; for (let i = 0; i < 600; i++) { h().y = (ROOM.top + ROOM.bot) / 2 + Math.sin(i / 7) * ((ROOM.bot - ROOM.top) / 2 - 1); if (i % 60 === 0) poke(m); steps(1); if (dragged(m)) { if (had && off) least = Math.min(least, off); off = 0; run++; had = true; most = Math.max(most, run); } else { off++; run = 0; } expect(m.y).toBeGreaterThanOrEqual(ROOM.top); expect(m.y).toBeLessThanOrEqual(ROOM.bot); }
    expect(had).toBe(true); expect(most * STEP).toBeLessThanOrEqual(DRAG.time + 6 * STEP) /* (the clock stands still at a hit-stop) */; expect(least * STEP).toBeGreaterThanOrEqual(DRAG.rest - 2 * STEP);
    for (const side of [-1, 1]) {
      const [w] = swing(FORK, [330, ROOM.top + 14]); reel(w); const edge = side < 0 ? ROOM_EDGE : ROOM.w - ROOM_EDGE, q = spiritsOut()[0], by0 = q.x - h().x; w.x = edge - side * 15;
      h().x = side < 0 ? edge + 60 : edge - 20 - by0; q.x = h().x + by0; bondMoved(); steps(1); let n = 0; for (let i = 0; i < 30; i++) { h().x += side * 4; q.x += side * 4; w.stun = 9; steps(1); if (dragged(w)) n++; expect(w.x).toBeGreaterThanOrEqual(ROOM_EDGE); expect(w.x).toBeLessThanOrEqual(ROOM.w - ROOM_EDGE); } expect(n).toBeGreaterThan(5); expect(Math.abs(w.x - edge)).toBeLessThan(12);
    }
  });
  it('a line cut, a 精灵 gone, a new room: it lets go', () => {
    const held = (): Mon => { const [m] = swing(FORK, [330, ROOM.top + 14]); reel(m); return m; };
    for (const k of ['chord', 'trade']) { const c = held(); until(free); cast(k); until(() => !dragged(c), 0.4); expect(dragged(c), k).toBeNull(); }
    let m = held(); spiritsOut()[0].left = 0; steps(2); expect(dragged(m)).toBeNull(); m = held(); game.dojo = null; enterRoom(0); expect(dragged(m)).toBeNull(); m = held(); off('ring'); steps(2); expect(dragged(m)).toBeNull();
  });
});

describe('共鸣宝珠', () => {
  /** Two lines that cross at about (380, 222): one kind behind and before, the other the other way round. */
  const crossed = (names: string[]): void => { fresh(names); call('salamander', 2); call('iceWolf', 2); const l = [...spiritsOut()], s = l.filter((q) => q.src === 'salamander'), w = l.filter((q) => q.src === 'iceWolf'); Object.assign(h(), { x: 300, y: 222 }); pin(s, [340, 202], [420, 242]); pin(w, [340, 242], [420, 202]); };
  it('the lines are twice as wide; with another staff as ever; no crossing where they only hang together; one that stands in the other\'s line is one', () => {
    crossed([]); const a = linesNow().map((L) => L.half); expect(crossings(linesNow())).toHaveLength(1); crossed(['共鸣宝珠']); expect(linesNow().map((L) => L.half)).toEqual(a.map((x) => x * 2)); const [p] = crossings(linesNow()); expect([Math.round(p.x), Math.round(p.y)]).toEqual([380, 222]);
    fresh(['共鸣宝珠']); call('salamander'); call('iceWolf'); Object.assign(h(), { x: 300, y: 222 }); pin(spiritsOut(), [400, 192], [400, 252]); expect(crossings(linesNow())).toEqual([]); pin(spiritsOut(), [360, 222], [440, 224]); expect(crossings(linesNow())).toHaveLength(1); pin(spiritsOut(), [400, 192], [400, 252]); const m = foe(320); cast('gust'); steps(5); expect(gear('共鸣宝珠')).toBe(0); void m;
  });
  it('one line in the wide one\'s width is enough; three of a kind in a row do not cross themselves', () => {
    fresh(['共鸣宝珠']); call('salamander', 4); call('iceWolf', 1); Object.assign(h(), { x: 300, y: 190 }); const l = spiritsOut().filter((q) => q.src === 'salamander'), w = spiritsOut().filter((q) => q.src === 'iceWolf'), [a, b] = [linesNow().find((L) => L.kind === 'salamander')!.half, linesNow().find((L) => L.kind === 'iceWolf')!.half], ys = 0.35; expect(a).toBeGreaterThan(b);
    const at = (d: number): number => { pin(l, [400, 222], [440, 222], [480, 222], [520, 222]); pin(w, [460, 222 - d * ys]); /* from above, its end the nearest */ return crossings(linesNow()).length; }; expect(at((a + b) / 2)).toBeGreaterThan(0); expect(at(a + 6)).toBe(0); w.forEach((q) => { q.left = 0; }); steps(2); expect(crossings(linesNow())).toEqual([]);
  });
  it('each skill, whichever: whoever is at a crossing takes 1.0, once a cast however many crossings are over it; the others none; 普攻 none', () => {
    crossed(['共鸣宝珠']); const m = foe(380), off = foe(380 + 40 + 30, 222); W.D.branches.summon.core!.bond!.hit.mult = 1e-9; const d = plain(1, '共鸣宝珠'); cast('ray'); expect(gear('共鸣宝珠')).toBe(1); expect(1e9 - m.hp).toBeGreaterThanOrEqual(d); expect(by('共鸣宝珠')).toBe(2 * d) /* (and the plain one) */; expect(off.hp).toBe(1e9); expect(m.state).toBe('idle');
    until(free); const l = spiritsOut().filter((q) => q.src === 'iceWolf'); pin(l, [345, 242], [421, 203]); steps(1); call('thunderbird', 1); const n = gear('共鸣宝珠'); press('atk'); steps(20); expect(gear('共鸣宝珠')).toBe(n);
  });
  it('many crossings over one enemy: still one a cast; and it sets nothing off, and pushes no boss', () => {
    fresh(['共鸣宝珠']); cast('resonate'); until(free); call('salamander', 3); call('iceWolf', 3); const l = [...spiritsOut()]; pin(l, ...l.map((_, i): [number, number] => [380 + Math.round(Math.cos(i * 1.7) * 40), 222 + Math.round(Math.sin(i * 1.7) * 18)])); expect(crossings(linesNow()).length).toBeGreaterThan(5); const b = foe(380, 222, 'boss'); b.kb = 0; const f = spiritsOut().length; cast('gust'); expect(gear('共鸣宝珠')).toBe(1); expect(b.kb).toBe(0); expect(spiritsOut()).toHaveLength(f); expect(by('共鸣宝珠')).toBeGreaterThan(0);
  });
  it('another branch with it in hand: nothing', () => { fresh(['共鸣宝珠'], 'element'); call('salamander', 2); expect(linesNow()).toEqual([]); foe(330); cast('gust'); expect(gear('共鸣宝珠')).toBe(0); });
});

describe('引路灯', () => {
  /** He runs up and down with one line over `n` enemies until the lamp has counted `to` sweeps; how many steps between two, at least. */
  function sweeps(n: number, hp: number, to: number): { healed: number; count: number; least: number } {
    fresh(['引路灯']); call('salamander'); const l = Array.from({ length: n }, (_, i) => foe(330 + (i % 5) * 16, 214 + (i % 3) * 6)); l.forEach((m) => { m.km = 0; }); h().hp = h().maxHp * hp; const heal0 = runStats().branch.healed; let count = 0, least = 99, last = -1, was = 99;
    for (let i = 0; i < 4000 && count < to; i++) { pin(spiritsOut(), [440, 222]); h().x = 300; h().y = 222 + Math.sin(i / 9) * 17; h().hp = h().maxHp * hp; if (i % 60 === 0) poke(l[0]); steps(1); const s = lampNow(h())!.swept; if (s < was) { count++; if (last >= 0) least = Math.min(least, i - last); last = i; } was = s; } expect(count).toBe(to); return { healed: runStats().branch.healed - heal0, count, least };
  }
  it('fifteen sweeps: 4% of the most HP; fourteen: nothing; under half the HP, eight', () => { const a = sweeps(1, 0.8, 14); expect(a.healed).toBe(0); const b = sweeps(1, 0.8, 15); expect(b.healed).toBeCloseTo(h().maxHp * 0.04, 0); expect(gear('引路灯')).toBe(1); expect(sweeps(1, 0.3, 7).healed).toBe(0); expect(sweeps(1, 0.3, 8).healed).toBeCloseTo(h().maxHp * 0.04, 0); });
  it('ten enemies on the line: each sweep counts once, 0.4 s apart at least', () => { const a = sweeps(10, 0.8, 14); expect(a.healed).toBe(0); expect(a.least * STEP).toBeGreaterThanOrEqual(0.4 - 1e-6); expect(sweeps(10, 0.8, 15).healed).toBeCloseTo(h().maxHp * 0.04, 0); });
  it('it holds no MP and is no 精灵 of the table; with another staff there is no light; what it has gathered goes through a door', () => { fresh(['引路灯']); expect([heldShare(), spiritsOut().length]).toEqual([0, 0]); expect(lampNow(h())).not.toBeNull(); sweeps(1, 0.8, 10); const f = lampNow(h())!.full; game.dojo = null; enterRoom(0); expect(lampNow(h())!.full).toBeCloseTo(f); fresh([]); expect(lampNow(h())).toBeNull(); });
});

it('a big crowd in the state, all of it worn: a step stays short', () => {
  fresh([...KIN, ...FORK, '共鸣宝珠']); cast('resonate'); until(free); W.D.sets.covenant.bonus['5'] = {}; for (let i = 0; i < 10; i++) call('salamander'); for (let i = 0; i < 12; i++) foe(330 + i * 10, 210 + (i % 5) * 6); expect(spiritsOut().length).toBeGreaterThanOrEqual(20);
  const t: number[] = []; for (let i = 0; i < 60; i++) { if (i % 20 === 0) press('gust'); const a = performance.now(); steps(1); t.push(performance.now() - a); } expect(t.sort((a, b) => a - b)[30]).toBeLessThan(4); expect(by(bondName())).toBeGreaterThan(0);
});
