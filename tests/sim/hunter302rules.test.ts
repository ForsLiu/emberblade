// BACKLOG 302 (SPEC M10 刺客的套装和史诗, docs/CLASS.md 猎人 专属装备): 灰林猎人, 诱饵, 追星 and 罗网: each count and each bow, one piece short, another branch, what they may not do; a small trap is none of his 陷阱; a kicked
// one stays in the room; an arrow that cannot turn in time goes by; a net holds no boss.
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type CastNet, type Equip, type StarChaser } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { heroStats } from '../../src/logic/heroStats';
import { directDmg, faithTime, heroTerms } from '../../src/logic/damage';
import { afflict, has } from '../../src/logic/afflict';
import { fixSave } from '../../src/logic/gear';
import { epicEffect, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { stickIn, stuckIn } from '../../src/logic/knives';
import { mark, preyNow } from '../../src/logic/hunt';
import { armed, layTrap, lendTrap, trapsBack, trapsNow, type Trap } from '../../src/logic/traps';
import { lastTraps } from '../../src/logic/chase';
import { leaveSmall, netsNow, smallNow, starsNow } from '../../src/logic/hunterGear';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { TXT } from '../../src/logic/text';
import type { Hero, Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, T = S.beartrap.trap!, CORE = DEFAULT_DATA.branches.hunter.core!.hunt!, HP = 1e7;
const SMALL = DEFAULT_DATA.sets.greyWoods.bonus['5']!.small!, KICK = DEFAULT_DATA.sets.bait.bonus['3']!.kick!, STARS = DEFAULT_DATA.epics.starChaser as StarChaser, NET = DEFAULT_DATA.epics.castNet as CastNet;
const WOODS = E.filter((q) => q.set === 'greyWoods').map((q) => q.name), BAIT = E.filter((q) => q.set === 'bait').map((q) => q.name);
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), held = inp.held as Record<string, boolean>;
const BAR = ['beartrap', 'blastTrap', 'arrowRain', 'fullDraw', 'brand', 'campfire', 'hunt', 'sweep'];
function hall(names: string[] = [], branch: BranchId = 'hunter'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(40); setHeroSw({ learnAll: true, infMp: true, noCd: false }); setBranch(branch);
  for (const n of names) { const id = E.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[id].slot] = save.bag.length - 1; }
  for (const e of posts()) e.remove = true; run(STEP); save.bar = [...BAR, ...Array(14 - BAR.length).fill(null)] as typeof save.bar; Object.assign(h(), { x: 400, y: 222, face: 1 }); game.god = true;
}
const lost = (m: Mon): number => HP - m.hp, gear = (n: string): number => runStats().gear[n]?.n ?? 0, dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;
function foe(dx: number, dy = 0, kind: MonKind = 'skeleton', bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, pdef: 0, mdef: 0, km: 0, lm: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { until(free); h().cds[k] = 0; const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
/** An open one of either kind `dx` px before him. */
function lay(dx: number, dy = 0, k: 'beartrap' | 'blastTrap' = 'beartrap'): Trap { lendTrap(h(), h().x + dx, h().y + dy); const q = trapsNow().at(-1)!; Object.assign(q, { src: k, S: W.D.skills[k].trap! }); q.t = q.S.set; return q; }
/** 蓄力射击 held `s` seconds and let go. */
function draw(s = 1.2): void { until(free); h().cds.fullDraw = 0; held.fullDraw = true; press('fullDraw'); until(() => h().state === 'charge'); run(s); held.fullDraw = false; until(() => h().state === 'move'); }
const blow = (m: Mon, mult: number, key: string, up = 0): number => directDmg({ ...heroTerms(m, mult, key, undefined, false, 0, up), crit: 1 });
const roll = (): void => { until(free); h().backCd = 0; press('roll'); until(() => h().mkey === 'roll'); };
beforeEach(() => { overrideRandom(() => 0.999); });
afterEach(() => { overrideRandom(null); endDojo(); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); for (const k in held) held[k] = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('the pieces', () => {
  it('names, slots, affixes and words as CLASS.md\'s and STORY.md\'s tables have them; at the end of the list; the branch\'s own', () => {
    const mine = E.slice(518, 528); expect(mine.every((q) => q.branch === 'hunter' && q.lv === 40)).toBe(true); expect([WOODS.length, BAIT.length, mine.length]).toEqual([5, 3, 10]);
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 猎人').slice(1).join('').split('### 和以前那一版')[0], story = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（刺客）')[1], word: Record<string, (v: number) => string> = { agi: (v) => `敏捷 +${v}`, crit: (v) => `暴击率 +${v * 100}%`, aspd: (v) => `攻击速度 +${v * 100}%` };
    for (const q of mine) { const row = doc.split('\n').filter((l) => l.startsWith(`| ${q.set ? DEFAULT_DATA.sets[q.set].name : q.name} |`)).at(-1)!; expect(row).toContain(q.name); const fix = Object.entries(q.affix!).map(([k, v]) => word[k](v)).join('，'); expect(row, q.name).toContain(`| ${fix} |`); expect(row).toContain(`| ${q.desc} |`); }
    expect(E.find((q) => q.name === '诱饵的骨哨戒')!.ring).toBe('range'); hall();
    expect([2, 3, 5].map((n) => setEffect('greyWoods', n))).toEqual(['捕兽夹冷却 -25%。', '猎物踩陷阱从 ×2 提到 ×3.2。', '箭雨的每支箭，落地留一只小夹子。']); expect([2, 3].map((n) => setEffect('bait', n))).toEqual(['猎物吃箭从 +30% 提到 +100%。', '滚过自己的陷阱，把它踢到前面去。砸到谁，当场就响。']);
    expect([epicEffect('starChaser'), epicEffect('castNet')]).toEqual(['蓄力射击变成 3 支箭，追着猎物拐弯。', '捕兽夹咬住时弹出一张网。旁边的小怪一起罩住。咬住精英、首领，网也砸它一下。']); const G = TXT.gear; for (const t of [...Object.values(G.sets.greyWoods).flat(), ...Object.values(G.sets.bait).flat(), ...G.epics.starChaser, ...G.epics.castNet]) expect(story).toContain(t);
  });
  it('the skills say so, with the numbers the fight takes; without them not', () => {
    const all = (k: 'beartrap' | 'arrowRain' | 'fullDraw' | 'brand'): string => skillInfo(k)!.lines.map((l) => l.text).join('\n'), parts = (k: 'beartrap' | 'arrowRain' | 'fullDraw'): [string, number][] => skillInfo(k)!.parts.map((p) => [p.part, Math.round(p.mult * 100) / 100]);
    hall([...WOODS, ...BAIT, '罗网']); expect(parts('beartrap')).toEqual([['夹子', 2.7], ['网', 1.2]]); expect(parts('arrowRain')).toEqual([['箭', 0.8], ['小夹子', 0.7]]); expect(all('beartrap')).toContain('伤害 ×3.2'); expect(all('brand')).toContain('猎物吃箭 +100%，踩陷阱 ×3.2。'); expect(gearSkillLines('beartrap').join()).toMatch(/踩陷阱从.*把它踢到前面去.*弹出一张网/); expect(gearSkillLines('arrowRain').join()).toContain('小夹子'); expect(JSON.stringify(passiveInfo('hunter', '狩猎标记'))).toMatch(/100%.*3\.2/);
    hall(['追星']); expect(parts('fullDraw')).toEqual([['每支箭', 1.1], ['每支箭', 3]]); expect(all('fullDraw')).toContain('追着猎物拐弯'); expect(parts('beartrap')).toEqual([['夹子', 2.7]]); hall([...WOODS.slice(0, 2), BAIT[0]]); expect(parts('fullDraw')).toEqual([['箭', 2.2], ['箭', 6]]); expect(parts('arrowRain')).toEqual([['箭', 0.8]]); expect(all('beartrap')).toContain('伤害 ×2，'); expect(all('brand')).toContain('+30%');
  });
  it('the numbers in the data are SPEC\'s', () => { const spec = fs.readFileSync('SPEC.md', 'utf8'); for (const t of ['捕兽夹冷却 ×0.75 ／ 猎物踩陷阱 ×2 → ×3.2', '留 4 秒，0.7（309，原 0.6），夹 0.4 秒', '箭对猎物 +30% → +100%', '它往前飞 130', '分成三支，各 ×0.5，每秒最多转 160 度', '半径 70 的小怪一起夹住 1.2 秒、挨 1.2']) expect(spec, t).toContain(t); expect([SMALL.time, SMALL.hit.mult, SMALL.hold, KICK.dist, STARS.n, STARS.mult, STARS.turn, NET.r, NET.hold, NET.hit.mult]).toEqual([4, 0.7, 0.4, 130, 3, 0.5, 160, 70, 1.2, 1.2]); });
});

describe('灰林猎人', () => {
  it('2 件: 捕兽夹 comes back sooner, 爆炸陷阱 does not; one piece, or another branch: not', () => { hall(WOODS.slice(0, 1)); const cd = skillCd('beartrap', 5), b = skillCd('blastTrap', 9); hall(WOODS.slice(0, 2)); expect(skillCd('beartrap', 5)).toBeCloseTo(cd * 0.75); expect(skillCd('blastTrap', 9)).toBeCloseTo(b); hall(WOODS, 'venom'); expect(skillCd('beartrap', 5)).toBeCloseTo(cd); });
  it('3 件: the 猎物 on either trap × 3.2, anybody else as ever; two pieces: × 2', () => {
    for (const [n, k] of [[2, 2], [3, 3.2]] as const) for (const t of ['beartrap', 'blastTrap'] as const) { hall(WOODS.slice(0, n)); const mult = t === 'beartrap' ? T.mult! : S.blastTrap.trap!.blast!.mult!, m = foe(100), o = foe(260); mark(m); lay(100, 0, t); lay(260, 0, t); run(0.2); expect(lost(m), `${n} ${t}`).toBe(blow(m, mult * k, t)); expect(lost(o)).toBe(blow(o, mult, t)); }
  });
  it('5 件: ten small ones where the arrows came down, 4 s; one that treads is struck 0.6 and held 0.4 s, under the set\'s name; four pieces: none', () => {
    hall(WOODS); cast('arrowRain'); until(() => smallNow().length === S.arrowRain.rainOf!.n); expect(trapsNow()).toHaveLength(0); run(0.3); for (const q of smallNow()) expect(q.y >= ROOM.top && q.y <= ROOM.bot).toBe(true);
    const q = smallNow()[5], m = foe(0); Object.assign(m, { x: q.x, y: q.y }); const at = smallNow().filter((o) => Math.hypot(o.x - q.x, o.y - q.y) <= SMALL.reach).length; run(STEP); const n = gear('灰林猎人'); expect(n).toBeGreaterThanOrEqual(at); expect(lost(m)).toBe(n * blow(m, SMALL.hit.mult, '灰林猎人')); expect(has(m, 'bind')).toBe(true); m.x = 60; until(() => !has(m, 'bind'), 0.45); expect(at).toBeGreaterThan(0);
    until(() => smallNow().length === 0, 5); hall(WOODS.slice(0, 4)); cast('arrowRain'); run(2); expect(smallNow()).toHaveLength(0);
  });
  it('a small one: the 猎物 takes no more by it, nothing that sticks goes in; 终猎 does not count it, a 营火 does not lay it again, a 爆炸陷阱 does not light it', () => {
    hall([...WOODS, ...BAIT]); const m = foe(100); mark(m); stickIn(m, 2, true); leaveSmall(m.x, m.y, 1); expect(lastTraps()).toBe(0); run(0.25); expect(lost(m)).toBe(blow(m, SMALL.hit.mult, '灰林猎人')); expect(stuckIn(m)).toBe(2); expect(runStats().branch.traps).toBe(0);
    cast('campfire'); until(free); run(4.5); expect([trapsBack().length, smallNow().length]).toEqual([0, 0]); m.remove = true; leaveSmall(h().x + 60, h().y, 1); run(0.3); lay(60, 22, 'blastTrap'); const o = foe(60, 24); o.x += 20; /* (out of the small one's 22 px, in the blast's) */ until(() => lost(o) > 0); expect(smallNow().filter((s) => !s.bit)).toHaveLength(1);
  });
  it('somebody a 捕兽夹 holds is not let go sooner by a small one; one in the air treads on none; another room: none', () => {
    hall(WOODS); const m = foe(100); afflict(m, 'bind', 'beartrap', 1.5); leaveSmall(m.x, m.y, 1); run(0.3); expect(gear('灰林猎人')).toBe(1); run(0.7); expect(has(m, 'bind')).toBe(true); const up = foe(200); leaveSmall(up.x, up.y, 1); for (let i = 0; i < 40; i++) { up.z = 40; up.vz = 0; tick(STEP); } expect(lost(up)).toBe(0); expect(smallNow().length).toBeGreaterThan(0); game.dojo = null; game.dungeon = 0; enterRoom(0); expect(smallNow()).toHaveLength(0);
  });
});

describe('诱饵', () => {
  it('2 件: arrows hurt the 猎物 100% more; one piece: 30%; anybody else: as ever', () => { for (const [n, up] of [[1, 0.3], [2, 1]] as const) { hall(BAIT.slice(0, n)); const m = foe(100), o = foe(200); mark(m); for (const e of [m, o]) hitTarget(h(), e, { mult: 1, arrow: true, light: true, stop: 0 }, h().x, 'bow1', 900); expect(CORE.arrow).toBe(0.3); expect(lost(m)).toBe(blow(m, 1, 'bow1', up)); expect(lost(o)).toBe(blow(o, 1, 'bow1')); } });
  it('3 件: rolled over, it slides 130 px on and lies open there; two pieces: it stays', () => { hall(BAIT); const q = lay(30), x = q.x; roll(); until(() => !!q.slide); expect(armed(q)).toBe(false); run(0.5); expect(q.slide).toBeUndefined(); expect(q.x).toBeCloseTo(x + KICK.dist, 0); expect(armed(q)).toBe(true); expect(gear('诱饵（3 件）')).toBe(1); hall(BAIT.slice(0, 2)); const p = lay(30); roll(); run(0.5); expect(p.x).toBe(430); });
  it('it goes off on the first it meets, a 爆炸陷阱 up at once; the 猎物 as on any other; past somebody a row off', () => {
    hall(BAIT); const m = foe(120), far = foe(150); lay(30); foe(90, 30); roll(); until(() => lost(m) > 0, 0.6); expect(lost(m)).toBe(blow(m, T.mult!, 'beartrap')); expect(has(m, 'bind')).toBe(true); run(0.3); expect(lost(far)).toBe(0);
    hall(BAIT); const b = foe(120); mark(b); lay(30, 0, 'blastTrap'); roll(); until(() => lost(b) > 0, 0.5); expect(lost(b)).toBe(blow(b, S.blastTrap.trap!.blast!.mult! * 2, 'blastTrap')); expect(trapsNow()).toHaveLength(0);
  });
  it('one on the floor, a boss: it goes off on them too; one high up: it goes on below', () => { hall(BAIT); const d = foe(110); Object.assign(d, { state: 'down', st: 0 }); lay(30); roll(); until(() => lost(d) > 0, 0.5); hall(BAIT); const b = foe(150, 0, 'boss', 'hawk'); lay(30); roll(); until(() => lost(b) > 0, 0.6); expect(has(b, 'bind')).toBe(false); hall(BAIT); const u = foe(110), q = lay(30); roll(); for (let i = 0; i < 40; i++) { u.z = 60; u.vz = 0; tick(STEP); } expect(lost(u)).toBe(0); expect(armed(q)).toBe(true); });
  it('never out of the room nor into a wall, nor through a shut door; either way', () => {
    for (const [x, face] of [[ROOM.w - 160, 1], [50, -1]] as const) { hall(BAIT); game.doorOpen = true; Object.assign(h(), { x, face }); const q = lay(20 * face); inp.ax = face; roll(); until(() => !!q.slide); inp.ax = 0; run(0.6); expect(q.x).toBeGreaterThanOrEqual(8); expect(q.x).toBeLessThanOrEqual(ROOM.w - 8); expect(armed(q)).toBe(true); }
    hall(BAIT); game.doorOpen = false; Object.assign(h(), { x: DOOR_STOP - 70, face: 1 }); const q = lay(20); roll(); until(() => !!q.slide); run(0.6); expect(q.x).toBeLessThanOrEqual(DOOR_STOP); expect(q.x).toBeGreaterThan(DOOR_STOP - 60);
  });
  it('not one still opening, not one shut, not by a 后跳 nor walking; three at once all go', () => {
    hall(BAIT); layTrap(h(), h().x + 6, h().y); const q = trapsNow()[0]; roll(); run(0.15); expect(q.slide).toBeUndefined(); hall(BAIT); const p = lay(20); inp.ax = 1; run(0.5); inp.ax = 0; expect(p.slide).toBeUndefined(); Object.assign(h(), { x: 440, face: 1 }); p.x = 420; until(free); h().backCd = 0; press('back'); run(0.5); expect(p.x).toBe(420);
    hall(BAIT); const l = [lay(20), lay(30, 5), lay(40, -5, 'blastTrap')]; roll(); run(0.7); expect(l.map((o) => Math.round(o.x))).toEqual([550, 560, 570]);
  });
});

describe('追星', () => {
  it('three arrows in place of the line, each half as hard, bending together on the 猎物; all that sticks in it goes in; everybody on the way is struck by each once', () => {
    hall(['追星']); const m = foe(200); mark(m); stickIn(m, 3, true); draw(); until(() => starsNow().length === 3); expect(lost(m)).toBe(0); expect(new Set(starsNow().map((p) => p.dir)).size).toBe(3); until(() => starsNow().length === 0, 2); expect(gear('追星')).toBe(1); expect(stuckIn(m)).toBe(0); expect(dmg('fullDraw')).toBe(3 * blow(m, 3, 'fullDraw', CORE.arrow)); expect(dmg('pin')).toBeGreaterThan(0);
  });
  it('half drawn no 重击, full drawn it breaks a boss\'s wind-up', () => { for (const [s, want] of [[0.4, false], [1.2, true]] as const) { hall(['追星']); const b = foe(150, 0, 'boss', 'hawk'); draw(s); delete b.foe; go(b, 'wind'); b.mv = 'sweep'; let broke = false; for (let i = 0; i < 30; i++) { tick(STEP); if (b.state === 'interrupted') broke = true; } expect(lost(b)).toBeGreaterThan(0); expect(broke).toBe(want); } });
  it('wherever in front of him on his row the 猎物 stands, all three strike it', () => { for (const d of [40, 60, 75, 85, 110, 160, 240, 320]) { hall(['追星']); const m = foe(d); mark(m); draw(); run(1.2); expect(dmg('fullDraw'), String(d)).toBe(3 * blow(m, 3, 'fullDraw', CORE.arrow)); } });
  it('no 猎物: straight on, spread a little, on through all of them; off the row: nobody', () => { hall(['追星']); const l = [foe(60), foe(120)], off = foe(100, 34); draw(); until(() => starsNow().length === 3); const d = starsNow().map((p) => p.dir); run(0.2); expect(starsNow().map((p) => p.dir)).toEqual(d); until(() => starsNow().length === 0, 2); expect(l.map((m) => lost(m) / blow(m, 3, 'fullDraw')).every((k) => k === 3)).toBe(true); expect(lost(off)).toBe(0); });
  it('no quicker round than 160 degrees a second: one close by and well off the row is gone by', () => {
    hall(['追星']); const m = foe(60, 34); mark(m); draw(); until(() => starsNow().length === 3); let last = starsNow().map((p) => p.dir), most = 0; const mid = starsNow()[1]; while (mid.x < m.x + 12) { tick(STEP); const now = starsNow().map((p) => p.dir); if (now.length === last.length) now.forEach((v, i) => { most = Math.max(most, Math.abs(v - last[i])); }); last = now; } expect(mid.hit.has(m)).toBe(false); expect(most / STEP).toBeLessThanOrEqual((160 * Math.PI) / 180 + 1e-6); expect(most).toBeGreaterThan(0); for (let i = 0; i < 90; i++) { tick(STEP); for (const p of starsNow()) { expect(p.y >= ROOM.top && p.y <= ROOM.bot).toBe(true); expect(p.x > 0 && p.x < ROOM.w).toBe(true); } } expect(starsNow()).toHaveLength(0);
  });
  it('the 猎物 falls while they fly: straight on; another room, another branch: none left; the plain line without it', () => {
    hall(['追星']); const m = foe(300, 20); mark(m); draw(); until(() => starsNow().length === 3); run(0.1); m.remove = true; run(STEP * 2); expect(preyNow()).toBeNull(); const d = starsNow().map((p) => p.dir); run(0.1); expect(starsNow().map((p) => p.dir)).toEqual(d); setBranch('raven'); expect(starsNow()).toHaveLength(0); hall(['罗网']); const o = foe(200); draw(); run(0.1); expect(starsNow()).toHaveLength(0); expect(lost(o)).toBe(blow(o, 6, 'fullDraw'));
  });
  it('a 蓄力射击 broken off lets none go', () => { hall(['追星']); foe(200); held.fullDraw = true; press('fullDraw'); until(() => h().state === 'charge'); run(0.5); h().backCd = 0; press('back'); run(0.5); expect(starsNow()).toHaveLength(0); expect(gear('追星')).toBe(0); });
});

describe('罗网', () => {
  it('a 捕兽夹 shuts: the small ones within 70 px are struck 1.2 and held 1.2 s, one outside is not; the bitten one takes the bite alone; one net', () => {
    hall(['罗网']); const m = foe(100), a = foe(150), b = foe(60, 10), out = foe(190), row = foe(100, 36); mark(a); lay(100); run(0.05); expect(lost(m)).toBe(blow(m, T.mult!, 'beartrap')); for (const o of [a, b]) { expect(lost(o)).toBe(blow(o, NET.hit.mult, 'beartrap')); expect(o.fx!.bind!.time).toBeCloseTo(faithTime(NET.hold, heroStats().fai), 5); } expect([lost(out), lost(row)]).toEqual([0, 0]); expect(netsNow()).toHaveLength(1); expect(gear('罗网')).toBe(1);
  });
  it('an elite half as long, a boss neither struck nor held; a boss bitten: the net strikes it too, no more, and goes over the rest all the same (BACKLOG 309)', () => {
    hall(['罗网']); const g = foe(140, 0, 'golem'), b = foe(60, 0, 'boss', 'hawk'); foe(100); lay(100); run(0.05); expect(g.fx!.bind!.time).toBeCloseTo(faithTime(NET.hold, heroStats().fai) / 2, 5); expect(lost(b)).toBe(0); expect(has(b, 'bind')).toBe(false); hall(['罗网']); const c = foe(100, 0, 'boss', 'hawk'), s = foe(150); lay(100); run(0.05); expect(lost(c)).toBe(blow(c, T.mult!, 'beartrap') + blow(c, NET.hit.mult, 'beartrap')); expect(has(c, 'bind')).toBe(false); expect(has(s, 'bind')).toBe(true);
  });
  it('an elite bitten: the net strikes it too, and holds it no longer than the bite (BACKLOG 309)', () => {
    const held = (bow: string): [number, number, Mon] => { hall([bow]); const g = foe(100, 0, 'golem'); lay(100); run(0.05); return [lost(g), g.fx!.bind!.time, g]; }; const [, plain] = held('追星'), [got, time, g] = held('罗网'); expect(got).toBe(blow(g, T.mult!, 'beartrap') + blow(g, NET.hit.mult, 'beartrap')); expect(time).toBeCloseTo(plain, 2);
  });
  it('an elite in a trap already is not let go sooner, by a net nor by a small one', () => {
    hall([...WOODS, '罗网']); const left = (m: Mon): number => m.fx!.bind!.time - m.fx!.bind!.age; for (const net of [true, false]) { const g = foe(140, 0, 'golem'); lay(140); until(() => has(g, 'bind'), 0.5); run(0.05); const was = left(g); expect(was).toBeGreaterThan(0.5); if (net) { foe(100); lay(100); } else leaveSmall(g.x, g.y, 1); const n = gear(net ? '罗网' : '灰林猎人'); if (!net) run(0.2); run(0.05); expect(gear(net ? '罗网' : '灰林猎人')).toBeGreaterThan(n); expect(left(g)).toBeGreaterThan(was - (net ? 0.07 : 0.27)); for (const e of W.ents) if (e.kind !== 'post') e.remove = true; run(STEP); }
  });
  it('neither a 爆炸陷阱 nor a small one throws a net; nor one of another branch', () => { hall([...WOODS, '罗网']); foe(100); foe(130); lay(100, 0, 'blastTrap'); leaveSmall(h().x + 130, h().y, 1); run(0.5); expect(gear('灰林猎人')).toBeGreaterThan(0); expect(netsNow()).toHaveLength(0); hall(['罗网'], 'raven'); foe(100); foe(130); lay(100); run(0.1); expect(netsNow()).toHaveLength(0); });
  it('kicked into a pack: the net goes over them where it goes off', () => { hall([...BAIT, '罗网']); const l = [foe(130), foe(160), foe(185)]; lay(30); roll(); until(() => netsNow().length > 0, 0.6); expect(l.every((m) => has(m, 'bind'))).toBe(true); });
});
