// BACKLOG 221 (SPEC M8 枪手的套装和史诗, docs/CLASS.md 重炮手 专属装备): 攻城营 (加特林 turns, burns, 烧红 before the lock), 炮匠 (a second shell,
// the shell's hop), 焚城 (the fire on the floor), 闷雷 (the heat pressed into the next big shot). Each count and each gun does its own,
// one piece fewer does not; two worn together; their words, their numbers; the bots.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip, type FireTrail, type PentThunder, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { heatLocks, heatLook, heatNow, heatUp, setHeat } from '../../src/logic/heat';
import { awakeNow } from '../../src/logic/awake';
import { suitNow } from '../../src/logic/exosuit';
import { againShare, flamesNow, loadNow, shellReady } from '../../src/logic/cannonGear';
import { aimHold } from '../../src/logic/gatling';
import { aimCharge } from '../../src/logic/draw';
import { gunPick } from '../../src/logic/gunBot';
import { epicName, isExtra, ownPiece, setCounts, tierOf } from '../../src/logic/sets';
import { epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { heroUp } from '../../src/logic/damage';
import { rangeK } from '../../src/logic/pace';
import type { Mon, MortarProj, WaveProj } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, SETS = DEFAULT_DATA.sets, FT = DEFAULT_DATA.epics.fireTrail as FireTrail, PT = DEFAULT_DATA.epics.pentThunder as PentThunder;
const RED = SETS.siege.bonus['5']!.red!, AGAIN = SETS.gunsmith.bonus['2']!.again!, SKIP = SETS.gunsmith.bonus['3']!.skip!;
const h = () => W.hero!, heat = (): number => heatNow()!.v;
const steps = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s / STEP); i++) { tick(STEP); each?.(); } };
/** Puts on the first `n` pieces of each set and the gun named. */
function fresh(sets: Record<string, number> = {}, gun: string | null = null, b: BranchId | null = 'cannon'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40, cleared: 9 }); Object.assign(game, { god: false, freeSkills: false }); Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); for (const k in inp.held) inp.held[k] = false;
  fixSeed(221); startDojo('town', true); setBranch(b); setHeroLv(40); setHeroSw({ learnAll: true }); W.ents = []; W.projs = [];
  const put = (i: number): void => { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[i].slot] = save.bag.length - 1; };
  for (const [id, n] of Object.entries(sets)) E.flatMap((q, i) => (q.set === id ? [i] : [])).slice(0, n).forEach(put);
  if (gun) put(E.findIndex((q) => q.name === gun)); tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, buf: null }); });
/** One that neither moves nor strikes. */
function foe(dx: number, dy = 0): Mon {
  const m = makeMon('skeleton', h().x + dx, h().y + dy); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 1e9, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0 }); W.ents.push(m); return m;
}
const lost = (m: Mon): number => m.maxHp - m.hp, uses = (k: string): number => runStats().moves[k]?.uses ?? 0;
const shells = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave' && p.look === 'shell'), hops = (): MortarProj[] => W.projs.filter((p): p is MortarProj => p.k === 'mortar' && !!p.skip);
const gear = (n: string): number => runStats().gear[n]?.n ?? 0;

describe('the ten pieces', () => {
  it('at the end of the list, for 重炮手 alone: names, slots, affixes and words as CLASS.md\'s tables', () => {
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 重炮手')[1].split('\n### ')[0], own = E.slice(368, 378), row = (n: string): string[] => doc.split('\n').filter((l) => l.startsWith(`| ${n} |`)).at(-1)!.split('|').slice(1, -1).map((c) => c.trim());
    expect(own.map((q) => q.branch)).toEqual(Array(10).fill('cannon')); expect(own.every((q) => q.lv === 40)).toBe(true);
    for (const [name, id, af] of [['攻城营', 'siege', { str: 14 }], ['炮匠', 'gunsmith', { cspd: 0.01 }]] as const) {
      const r = row(name), l = own.filter((q) => q.set === id); expect(l.map((q) => q.name)).toEqual(r.slice(1, 6).filter(Boolean).map((c) => c.replace(/（.*）/, ''))); for (const q of l) { expect(q.desc).toBe(r[6]); expect(q.affix).toEqual(af); expect(q.tier).toBe(3); }
    }
    expect(own.find((q) => q.slot === 'ring')!.ring).toBe('range'); expect(row('攻城营')[7]).toBe('力量 +14'); expect(row('炮匠')[7]).toBe('施放速度 +1%');
    expect(own.slice(8).map((q) => [q.name, q.tier, q.affix, q.desc])).toEqual([['焚城', 4, { str: 20, crit: 0.04 }, row('焚城')[2]], ['闷雷', 4, { str: 24 }, row('闷雷')[2]]]);
    for (const q of own) { expect(ownPiece(q, 'cannon', 'gunner')).toBe(true); for (const b of ['clock', 'pistol', null]) expect(ownPiece(q, b, 'gunner')).toBe(false); expect(ownPiece(q, 'blood', 'swordsman')).toBe(false); }
  });
  it('their words are STORY.md\'s, on the piece and on the skill it changes', () => {
    const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（枪手）')[1].split('\n### ')[0], cell = (n: string): string[] => doc.split('\n').find((l) => l.startsWith(`| ${n} |`))!.split('|').slice(2, -1).map((c) => c.trim().split(' / ').join(''));
    fresh({ siege: 5, gunsmith: 3 }, '焚城');
    expect([2, 3, 5].map((c) => setEffect('siege', c))).toEqual(cell('攻城营').map((t) => t.replace('{秒}', '4'))); expect([2, 3].map((c) => setEffect('gunsmith', c))).toEqual(cell('炮匠').map((t) => t.replace('{秒}', '2')));
    expect(epicEffect('fireTrail')).toBe(cell('焚城')[0].replace('{秒}', '6')); expect(epicEffect('pentThunder')).toBe(cell('闷雷')[0]);
    expect(gearSkillLines('gatling')).toEqual([`「攻城营」5 件：${setEffect('siege', 5)}`]); expect(gearSkillLines('bigShot')).toEqual([`「炮匠」3 件：${setEffect('gunsmith', 3)}`]); expect(gearSkillLines('flamer')).toEqual([`「焚城」：${epicEffect('fireTrail')}`]);
    expect(gearInfo(E.find((q) => q.name === '闷雷')!).only!.text).toBe('重炮手专属');
    fresh({}, '闷雷'); for (const k of ['bigShot', 'starCannon']) expect(gearSkillLines(k)).toEqual([`「闷雷」：${epicEffect('pentThunder')}`]);
  });
  it('on another branch they count for nothing', () => { fresh({ siege: 5 }, '焚城', 'clock'); expect(tierOf('siege', setCounts().siege ?? 0)).toBe(0); expect(epicName('fireTrail')).toBeNull(); press('flamer'); steps(1); expect(flamesNow()).toHaveLength(0); });
});

describe('攻城营', () => {
  /** 加特林 held for `s` s, the way back held from 0.4 s on. */
  const spin = (s: number, ax = 0): void => { aimHold(s); press('gatling'); steps(0.4); inp.pad = ax ? { x: ax, y: 0, run: false } : null; steps(s - 0.4); inp.pad = null; };
  it('2 件: 加特林 turns with the arrows and walks twice as fast; one piece, or none, and it does neither', () => {
    for (const [n, face, v] of [[2, -1, 72], [1, 1, 36], [0, 1, 36]] as const) {
      fresh({ siege: n }); const x = h().x; spin(1.4, -1); expect(h().mkey).toBe('gatling'); expect([h().face, x - h().x > 50], `${n}`).toEqual([face, n === 2]); expect((x - h().x) / v, `${n}`).toBeCloseTo(1, 0);
      if (n === 2) expect(W.projs.some((p) => p.k === 'wave' && p.vx < 0)).toBe(true);
    }
  });
  it('2 件: walking on it still stops short of whoever is in front, either way', () => {
    for (const d of [1, -1]) { fresh({ siege: 2 }); const m = foe(80 * d), x = m.x; aimHold(2.6); press('gatling'); inp.pad = { x: d, y: 0, run: false }; steps(2.4, () => { Object.assign(m, { x, y: 222 }); }); inp.pad = null; expect(h().mkey).toBe('gatling'); expect((x - h().x) * d).toBeGreaterThan(m.w / 2); expect(h().face).toBe(d); }
  });
  it('3 件: from 80 heat its bullets burn, and one colder does not; with 2 none', () => {
    for (const [n, v, burns] of [[3, 85, true], [3, 40, false], [2, 85, false]] as const) { fresh({ siege: n }); const m = foe(120); setHeat(v); spin(0.7); expect(!!m.fx?.burn, `${n} at ${v}`).toBe(burns); expect(gear('攻城营（3 件）')).toBe(burns ? 1 : 0); }
    fresh({ siege: 3 }); setHeat(90); const t = (): string => skillInfo('gatling')!.lines.map((l) => l.text).join('\n'), hot = t(); setHeat(0); expect(hot).toContain('灼烧'); expect(gear('攻城营（3 件）')).toBe(0); /* looking is not firing */ expect(t()).not.toContain('灼烧');
  });
  it('5 件: full, it glows 4 s: the 重火器 fire on without heating, everything as at 100; then the lock, 3 s', () => {
    fresh({ siege: 5 }); setHeat(90); press('bigShot'); steps(0.3); expect(heatNow()).toMatchObject({ v: 100, lock: 0 }); expect(heatNow()!.red).toBeGreaterThan(RED.time - 0.2); expect(gear('攻城营（5 件）')).toBe(1); expect(runStats().branch.overheats).toBe(0);
    expect(heatUp()).toBeCloseTo(0.4, 9); expect(heroUp(null, 'atk1')).toBeCloseTo(0.4, 9); expect(heatLocks('flamer')).toBe(false); expect(heatLook().red).toBeGreaterThan(0.9);
    steps(0.5); const m = foe(60); press('flamer'); steps(1.5); expect(uses('flamer')).toBe(1); expect(lost(m)).toBeGreaterThan(0); expect(heat()).toBe(100);
    steps(1.7); expect(heatNow()!.lock).toBe(0); steps(0.6); expect(heatNow()!.red).toBe(0); expect(heatNow()!.lock).toBeGreaterThan(2.3); expect(heatUp()).toBe(0); expect(heatLocks('flamer')).toBe(true); expect(heatLook().ash).toBe(true); expect(runStats().branch.overheats).toBe(1);
    steps(3); expect(heatNow()).toMatchObject({ v: 0, lock: 0, red: 0 }); expect(heatLocks('flamer')).toBe(false); expect(heatLook().ash).toBe(false);
    fresh({ siege: 4 }); setHeat(90); press('bigShot'); steps(0.3); expect(heatNow()!.red).toBe(0); expect(heatNow()!.lock).toBeGreaterThan(0);
  });
  it('5 件: 排热冲击 while it glows goes as at full heat, clears it, and nothing locks after', () => {
    const hit = (n: number, red: boolean): number => { fresh({ siege: n }); const m = foe(40); if (red) { setHeat(99.9); m.x += 700; press('bigShot'); steps(0.65); m.x -= 700; m.hp = m.maxHp; } else setHeat(100); W.projs = []; const cast = h().cast; press('vent'); steps(0.3); expect(h().cast).toBe(cast + 1); return lost(m); };
    const glow = hit(5, true); expect(heatNow()).toEqual({ v: 0, max: 100, lock: 0, red: 0 }); steps(5); expect(heatNow()!.lock).toBe(0); expect(runStats().branch.overheats).toBe(0); expect(glow).toBe(hit(5, false));
  });
  it('in 天降重装 it glows the same, all four arms free; 地毯轰炸 burns all of it and nothing locks', () => {
    fresh({ siege: 5 }); press('exosuit'); steps(1); expect(suitNow()).not.toBeNull(); setHeat(99); press('bigShot'); steps(0.4); expect(heatNow()!.red).toBeGreaterThan(0); for (const k of ['flamer', 'gatling', 'mortar'] as SkillKey[]) expect(heatLocks(k), k).toBe(false);
    press('exosuit'); steps(0.4); expect(awakeNow()!.released).toBe(true); expect(W.projs.filter((p) => p.k === 'mortar' && p.drop).length + 1).toBeGreaterThanOrEqual(19); expect(heatNow()).toMatchObject({ v: 0, lock: 0, red: 0 }); steps(5); expect(runStats().branch.overheats).toBe(0);
  });
});

describe('炮匠', () => {
  it('2 件: 加农炮 once more within 2 s: no mana, the cooldown runs on from the first, heats half as much; a third press does nothing', () => {
    fresh({ gunsmith: 2 }); const mp = (): number => 1e5 - h().mp; h().mp = 1e5; press('bigShot'); steps(0.1); expect(shellReady('bigShot')).toBe(false); steps(0.6); const paid = mp(), cd = h().cds.bigShot!; expect(shellReady('bigShot')).toBe(true); W.projs = [];
    press('bigShot'); steps(0.3); expect(shells()).toHaveLength(1); expect(mp()).toBeLessThanOrEqual(paid); expect(h().cds.bigShot).toBeCloseTo(cd - 0.3, 1); expect(heat()).toBeCloseTo(38 * (1 + AGAIN.heat), 0); expect(uses('bigShot')).toBe(1); expect(gear('炮匠（2 件）')).toBe(1);
    W.projs = []; steps(0.5); press('bigShot'); steps(0.4); expect(shells()).toHaveLength(0);
  });
  it('too late, too hot, or one piece: there is no second', () => {
    fresh({ gunsmith: 2 }); press('bigShot'); steps(0.22 + AGAIN.within + 0.1); W.projs = []; press('bigShot'); steps(0.4); expect(shells()).toHaveLength(0);
    fresh({ gunsmith: 2 }); setHeat(95); press('bigShot'); steps(0.7); W.projs = []; press('bigShot'); steps(0.4); expect(shells()).toHaveLength(0); expect(heatNow()!.lock).toBeGreaterThan(0);
    fresh({ gunsmith: 1 }); press('bigShot'); steps(0.7); W.projs = []; press('bigShot'); steps(0.4); expect(shells()).toHaveLength(0);
  });
  it('2 件 in 天降重装: the arm fires the second too', () => {
    fresh({ gunsmith: 2 }); press('exosuit'); steps(1); press('bigShot'); steps(0.35); expect(againShare('bigShot')).toBeGreaterThan(0); W.projs = []; const st = h().state; press('bigShot'); /* its arm is still at the first: it waits */ steps(0.75); expect(shells().length + hops().length).toBe(1); expect(againShare('bigShot')).toBe(0); expect(h().state).toBe(st); expect(uses('bigShot')).toBe(1);
  });
  it('2 件 in 天降重装, off the floor: the arm still fires it', () => {
    fresh({ gunsmith: 2 }); press('exosuit'); steps(1); press('bigShot'); steps(0.8); W.projs = []; press('jump'); steps(0.15); expect(h().z).toBeGreaterThan(0); press('bigShot'); steps(0.3); expect(shells()).toHaveLength(1);
  });
  it('3 件: the shell hops 45 px on and goes off again, × 0.7 of its blast, under 加农炮; with 2 it does not; no farther than the wall', () => {
    const shot = (n: number): { near: number; far: number } => { fresh({ gunsmith: n }); const a = foe(120), b = foe(120 + SKIP.dist * rangeK('bigShot')); press('bigShot'); steps(1.2); expect(Object.keys(runStats().moves)).toEqual(['bigShot']); return { near: lost(a), far: lost(b) }; };
    const two = shot(2), three = shot(3); expect(two.far).toBe(0); expect(three.far).toBeGreaterThan(0); expect(three.near).toBeGreaterThanOrEqual(two.near); expect(gear('炮匠（3 件）')).toBe(1);
    const boom = S.bigShot.shots![0].boom!.mult!, shell = S.bigShot.shots![0].mult!; fresh({ gunsmith: 3 }); const m = foe(120); press('bigShot'); steps(0.5, () => { if (hops().length) m.x = hops()[0].x; }); const first = lost(m); steps(0.5); expect((lost(m) - first) / first).toBeCloseTo((boom * SKIP.mult) / (shell + boom), 1);
    fresh({ gunsmith: 3 }); h().x = 980; let x = 0; press('bigShot'); steps(1, () => { for (const q of hops()) x = Math.max(x, q.x); }); expect(x).toBeGreaterThan(0); expect(x).toBeLessThanOrEqual(1028);
    fresh({ gunsmith: 3 }); expect(skillInfo('bigShot')!.parts.map((p) => +p.mult.toFixed(3))).toEqual([shell, boom, +(boom * SKIP.mult).toFixed(3)]); expect(skillInfo('bigShot')!.parts[2].part).toBe('再炸'); fresh({ gunsmith: 2 }); expect(skillInfo('bigShot')!.parts).toHaveLength(2);
  });
});

describe('焚城', () => {
  it('火焰喷射器 leaves the floor it licked burning 6 s; who comes on it burns, under 焚城; off it, or without the gun, nobody does', () => {
    fresh({}, '焚城'); press('flamer'); steps(1.35); const x0 = Math.min(...flamesNow().map((f) => f.x)), x1 = Math.max(...flamesNow().map((f) => f.x)); expect(x0).toBeGreaterThanOrEqual(300); expect(x1).toBeGreaterThan(300 + FT.to - 12); expect(new Set(flamesNow().map((f) => f.x)).size).toBe(flamesNow().length);
    const on = foe(60), off = foe(60, 40), far = foe(-120), stay = (): void => { for (const [m, x, y] of [[on, 360, 222], [off, 360, 262], [far, 180, 222]] as const) Object.assign(m, { x, y }); }; steps(1.2, stay); expect(on.fx?.burn?.src).toBe('焚城'); expect([off, far].map((m) => !!m.fx?.burn)).toEqual([false, false]);
    steps(1, stay); expect(runStats().moves['焚城'].dmg).toBe(lost(on)); expect(runStats().gear['焚城'].dmg).toBe(lost(on)); expect(isExtra('焚城')).toBe(true); expect(runStats().moves.flamer.dmg).toBe(0);
    steps(4.2); expect(flamesNow()).toHaveLength(0); const T = DEFAULT_DATA.status.burn.time; steps(T * 2); expect(on.fx?.burn).toBeUndefined();
    fresh(); press('flamer'); steps(1.35); expect(flamesNow()).toHaveLength(0);
  });
  it('it stays behind in the room it was lit in; the heat in 闷雷 goes along', () => {
    fresh({}, '焚城'); press('flamer'); steps(1.35); expect(flamesNow().length).toBeGreaterThan(0); enterRoom(0); expect(flamesNow()).toHaveLength(0);
    fresh({}, '闷雷'); setHeat(100); press('vent'); steps(0.6); enterRoom(0); expect(loadNow()).toBe(1);
  });
  it('off the arm of 天降重装 too, the way he faces; one in the air over it is left alone', () => {
    fresh({}, '焚城'); press('exosuit'); steps(1); h().face = -1; press('flamer'); steps(1.4); expect(flamesNow().length).toBeGreaterThan(5); expect(flamesNow().every((f) => f.x < 300)).toBe(true);
    const m = foe(-60); steps(0.6, () => { m.z = 60; m.vz = 0; }); expect(m.fx?.burn).toBeUndefined();
  });
});

describe('闷雷', () => {
  /** What the next `k` does to one in front after a 排热冲击 at heat `v` (null: none), the heat cold again. */
  const after = (gun: string | null, k: 'bigShot' | 'starCannon', v: number | null, wait = 0): { dmg: number; r: number } => {
    fresh({}, gun); if (v !== null) { setHeat(v); press('vent'); steps(0.6 + wait); } setHeat(0); const m = foe(120); let r = 0; if (k === 'starCannon') aimCharge(1); press(k); steps(k === 'bigShot' ? 0.9 : 2.2, () => { for (const p of shells()) r = p.h.boom!.r; if (h().mkey === 'starCannon') r = h().move!.hits![0].box[2]; }); return { dmg: lost(m), r };
  };
  it('the next 加农炮 or 星光炮 × (1 + 1.6 h), its blast or depth × (1 + 0.5 h); without the gun, or 5 s later, as ever', () => {
    for (const k of ['bigShot', 'starCannon'] as const) {
      const plain = after('闷雷', k, null); for (const v of [100, 50]) { const g = after('闷雷', k, v); expect(g.dmg / plain.dmg, `${k} ${v}`).toBeCloseTo(1 + PT.mult * (v / 100), 1); expect(g.r / plain.r).toBeCloseTo(1 + PT.size * (v / 100), 2); }
      const none = after(null, k, null); expect(after(null, k, 100)).toEqual(none); expect(after('闷雷', k, 100, PT.hold)).toEqual(plain);
    }
  });
  it('one shot takes all of it; 迫击炮 and the rest take none; locked, half goes in; a weaker one does not push a stronger one out', () => {
    fresh({}, '闷雷'); setHeat(100); press('vent'); steps(0.6); expect(loadNow()).toBe(1); press('mortar'); steps(0.8); expect(loadNow()).toBe(1); h().cds.vent = 0; press('vent'); steps(0.5); expect(loadNow()).toBe(1); press('bigShot'); steps(0.3); expect(loadNow()).toBe(0); expect(gear('闷雷')).toBe(1);
    fresh({}, '闷雷'); setHeat(99.9); press('bigShot'); steps(0.7); press('vent'); steps(0.5); expect(loadNow()).toBe(S.vent.ring!.locked);
  });
  it('it waits while 星光炮 charges', () => { fresh({}, '闷雷'); setHeat(100); press('vent'); steps(PT.hold - 0.2); expect(loadNow()).toBe(1); aimCharge(1); press('starCannon'); steps(1); expect(h().state).toBe('charge'); expect(loadNow()).toBe(1); });
  it('with 攻城营 5 件: 排热冲击 while it glows puts all of it in (h = 1), and 炮匠\'s second shell goes plain', () => {
    fresh({ siege: 5, gunsmith: 3 }, '闷雷'); setHeat(99.9); press('bigShot'); steps(2.5); expect(heatNow()!.red).toBeGreaterThan(0); press('vent'); steps(0.6); expect(loadNow()).toBe(1); expect(heatNow()).toEqual({ v: 0, max: 100, lock: 0, red: 0 });
    h().cds.bigShot = 0; W.projs = []; const mult: number[] = [], seen = new Set<object>(), note = (): void => { for (const p of [...shells(), ...hops()]) if (!seen.has(p)) { seen.add(p); mult.push(+('h' in p ? p.h.mult! : p.B.mult!).toFixed(3)); } };
    press('bigShot'); steps(0.7, note); press('bigShot'); steps(1.4, note); const shell = S.bigShot.shots![0], b = shell.boom!.mult! * SKIP.mult;
    expect(mult.sort((x, y) => x - y)).toEqual([b, b * (1 + PT.mult), shell.mult!, shell.mult! * (1 + PT.mult)].map((v) => +v.toFixed(3)).sort((x, y) => x - y));
  });
});

describe('the bots', () => {
  it('with 攻城营 5 件 they fill it up and let it out at the end of the glow', () => {
    fresh({ siege: 5 }); foe(40); setHeat(90); expect(gunPick(h())).not.toBe('vent'); for (const k of ['scatter', 'kick'] as SkillKey[]) h().cds[k] = 9;
    press('bigShot'); steps(0.7); expect(heatNow()!.red).toBeGreaterThan(RED.bot.vent); expect(gunPick(h())).not.toBe('vent'); steps(RED.time - RED.bot.vent - 0.3); expect(gunPick(h())).toBe('vent');
    fresh(); foe(40); setHeat(90); expect(gunPick(h())).toBe('vent');
  });
  it('炮匠 2 件: the second shell; 闷雷: the big shot while it is loaded', () => {
    fresh({ gunsmith: 2 }); foe(150); press('bigShot'); steps(0.7); expect(gunPick(h())).toBe('bigShot'); steps(2); expect(gunPick(h())).not.toBe('bigShot');
    fresh({}, '闷雷'); foe(90); setHeat(100); press('vent'); steps(0.6); expect(gunPick(h())).toBe('starCannon'); h().cds.starCannon = 9; expect(gunPick(h())).toBe('bigShot');
  });
});
