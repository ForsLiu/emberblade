// BACKLOG 211 (SPEC M8 10., 枪手的套装和史诗): the four 通用防具套 on a 枪手 change 手雷, 快枪, 散弹 and 上踢. Each count (2, 3, 5)
// works and one piece fewer does not; the same pieces on a 剑士 change the 剑士's; what the info and the equipment say is
// the class's own and the numbers are the fight's.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { setAmmo } from '../../src/logic/ammo';
import { magNow } from '../../src/logic/gunner';
import { setsNow, setSpec, skillBonus, skillCd } from '../../src/logic/sets';
import { pillarNow } from '../../src/logic/setForms';
import { pulledNow } from '../../src/logic/setMoves';
import { gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { skillInfo } from '../../src/logic/skillInfo';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import type { GrenadeProj, Mon, WaveProj } from '../../src/logic/types';

const SETS = { nightwatch: 'grenade', ash: 'fanfire', brass: 'scatter', dawn: 'kick' } as const;
type SetId = keyof typeof SETS;
const h = () => W.hero!;
function wearSet(id: SetId, n: number): void {
  const ids = W.D.equipment.flatMap((q, i) => (q.set === id ? [i] : [])).slice(0, n); expect(ids).toHaveLength(n);
  for (const i of ids) { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[i].slot] = save.bag.length - 1; }
}
function fresh(id: SetId, n: number, cls = 'gunner', b: BranchId | null = null): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(211); startDojo('town', true); if (cls !== 'swordsman') expect(setClass(cls)).toBe(cls); setBranch(b); W.ents = []; W.nums = []; W.projs = [];
  setHeroLv(40); setHeroSw({ learnAll: true }); if (n) wearSet(id, n); tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; });
function mon(dx: number, kind: 'skeleton' | 'boss' = 'skeleton', dy = 0): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); Object.assign(m, { cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0 }); W.ents.push(m); return m;
}
const lost = (m: Mon): number => m.maxHp - m.hp;
const dmgs = (m: Mon): number[] => W.nums.filter((x) => x.ref === m && (x.kind === 'dmg' || x.kind === 'crit')).map((x) => Number(x.v));
/** Presses `k` and runs `s` seconds, the monsters held where they are; `each` is asked every step. */
function cast(k: SkillKey, s: number, each?: () => void): void {
  const at = W.ents.map((m) => [m, m.x, m.y] as const); press(k);
  for (let i = 0; i < s / STEP; i++) { tick(STEP); each?.(); for (const [m, x, y] of at) { Object.assign(m, { x, y, z: 0, vx: 0, vy: 0, vz: 0, cd: 99 }); if (!m.dead) m.state = 'idle'; } }
}
const grenades = (): GrenadeProj[] => W.projs.filter((p): p is GrenadeProj => p.k === 'grenade');
const balls = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave' && p.look === 'ball');

describe('which skill, how many pieces', () => {
  it('a 枪手\'s own skill for each; 2 件 cuts its cooldown, one piece does not; on a 剑士 the 剑士\'s skill, and none of the 枪手\'s', () => {
    for (const [id, k] of Object.entries(SETS) as [SetId, SkillKey][]) {
      const cd = DEFAULT_DATA.skills[k].cd, cut = (DEFAULT_DATA.sets[id].bonus['2'] as { cd: number }).cd;
      fresh(id, 1); expect(skillCd(k, cd), id).toBeCloseTo(cd, 6); expect(setsNow()[id]).toEqual({ n: 1, on: 0 });
      fresh(id, 2); expect(setSpec(id)!.skill).toBe(k); expect(skillCd(k, cd), id).toBeCloseTo(cd * cut, 6);
      fresh(id, 5, 'swordsman'); const own = DEFAULT_DATA.sets[id].skill; expect(setSpec(id)!.skill).toBe(own); expect(skillBonus(k)).toEqual({}); expect(skillCd(own, 10)).toBeCloseTo(10 * cut, 6);
    }
  });
  it('the words are docs/STORY.md\'s, with the numbers of the data, in the equipment\'s and the skill\'s info', () => {
    const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（枪手）')[1].split('\n### ')[0], T = TXT.gear.setsByCls.gunner;
    expect(Object.keys(T)).toEqual(Object.keys(SETS));
    for (const id of Object.keys(SETS) as SetId[]) { const row = doc.split('\n').find((l) => l.startsWith(`| ${DEFAULT_DATA.sets[id].name}（枪手） |`))!.split('|').slice(2, 5).map((c) => c.trim()); expect(['2', '3', '5'].map((c) => T[id][c as '2']!.join(' / '))).toEqual(row); }
    fresh('nightwatch', 5); expect([2, 3, 5].map((c) => setEffect('nightwatch', c))).toEqual(['手雷冷却 -25%。', '手雷炸开的范围 +30%。', '手雷炸开后，滚出 3 颗小雷，各炸一次。用枪打它们，一枪炸一串，伤害 ×1.5。打爆一颗，手雷冷却少 1 秒。']);
    expect(setEffect('ash', 3)).toBe('快枪打得远 40%。'); expect(gearSkillLines('grenade')).toEqual(['「巡夜者」5 件：手雷炸开后，滚出 3 颗小雷，各炸一次。用枪打它们，一枪炸一串，伤害 ×1.5。打爆一颗，手雷冷却少 1 秒。']); expect(gearSkillLines('meteor')).toEqual([]);
    fresh('nightwatch', 5, 'swordsman'); expect(setEffect('nightwatch', 5)).toContain('坠星斩'); expect(gearSkillLines('grenade')).toEqual([]);
  });
});

describe('巡夜者: 手雷', () => {
  /** How a 手雷 left to itself treats an enemy `dx` px past where it goes off. */
  const at = (n: number, dx: number): number => { fresh('nightwatch', n); const L = W.D.skills.grenade.lob!, m = mon(L.dist + L.roll + dx); cast('grenade', 1.3); return dmgs(m).length; };
  it('3 件: strikes 1.3 times as far; with 2 as before', () => { const w = 8; /* half a skeleton */ expect([at(2, 60 + w - 3), at(2, 60 + w + 4), at(3, 78 + w - 3), at(3, 78 + w + 4)]).toEqual([1, 0, 1, 0]); });
  it('5 件: three small ones, one each way and the third toward more enemies, each going off 0.8 s later, once, with no more out of them', () => {
    fresh('nightwatch', 3); cast('grenade', 1.4); expect(grenades()).toHaveLength(0);
    for (const s of [1, -1]) {
      fresh('nightwatch', 5); const L = W.D.skills.grenade.lob!, x0 = h().x + L.dist + L.roll; for (const d of [180, 200, 220]) mon(L.dist + L.roll + s * d);
      let small: GrenadeProj[] = [], t0 = 0, t = 0; const last: number[] = [];
      cast('grenade', 2.6, () => { t += STEP; const g = grenades().filter((p) => p.small); if (g.length && !small.length) { small = g; t0 = t; } if (small.length && !g.length && !last.length) last.push(t - t0); });
      expect(small).toHaveLength(3); expect(small.map((p) => p.face)).toEqual([-1, 1, s]); expect(last[0]).toBeCloseTo(0.8, 1);
      expect(small.map((p) => Math.round(p.x - x0))).toEqual([-70, 70, s * 70]); expect(small[2].y).not.toBe(small[0].y); expect(small.every((p) => Math.abs(p.y - small[0].y) <= 6)).toBe(true);
    }
    // one standing where a small one ends: the blast, out of its reach, then the small ones' alone, counted as 手雷's
    fresh('nightwatch', 5); const L = W.D.skills.grenade.lob!, m = mon(L.dist + L.roll + 78 + 20); cast('grenade', 2.3); const B = skillBonus('grenade').bomblets as { mult: number };
    expect(dmgs(m)).toHaveLength(2); expect(runStats().moves.grenade?.dmg).toBeCloseTo(lost(m), 0); expect(B.mult).toBe(1.3);
  });
  it('set off by a bullet it splits as well', () => { fresh('nightwatch', 5); cast('grenade', 0.5, () => {}); expect(grenades()).toHaveLength(1); Object.assign(h(), { state: 'idle', move: null }); press('atk'); let n = 0; for (let i = 0; i < 30; i++) { tick(STEP); n = Math.max(n, grenades().filter((p) => p.small).length); } expect(n).toBe(3); });
});

describe('灰烬: 快枪', () => {
  it('3 件: its bullets fly 1.4 times as far; 普攻\'s do not', () => {
    const far = (n: number, k: SkillKey | 'atk'): number => { fresh('ash', n); let x = 0; press(k); for (let i = 0; i < 90; i++) { tick(STEP); for (const p of W.projs) if (p.k === 'wave') x = Math.max(x, p.life * Math.abs(p.vx)); } return Math.round(x); };
    expect(far(3, 'fanfire') - far(2, 'fanfire')).toBe(80); expect(far(3, 'atk')).toBe(far(2, 'atk'));
  });
  it('5 件: walks as it shoots; the last of six is a ring that pulls whoever is within 90 to the front and strikes them; the 弹巢 is full after', () => {
    fresh('ash', 3); press('fanfire'); inp.pad = { x: 1, y: 0, run: false }; const x3 = h().x; for (let i = 0; i < 24; i++) tick(STEP); const slid = h().x - x3; inp.pad = null;
    fresh('ash', 5); const a = mon(-15), b = mon(60, 'skeleton', 30), c = mon(-150), big = mon(80, 'boss', -30), x0 = h().x; big.state = 'idle';
    let shots = 0; const seen = new Set<unknown>(); press('fanfire'); inp.pad = { x: 1, y: 0, run: false };
    for (let i = 0; i < 24; i++) { tick(STEP); for (const p of W.projs) if (!seen.has(p)) { seen.add(p); shots++; } } expect(h().x - x0).toBeGreaterThan(slid + 20); inp.pad = null;
    const bx = big.x; for (let i = 0; i < 60; i++) { tick(STEP); for (const p of W.projs) if (!seen.has(p)) { seen.add(p); shots++; } }
    expect(shots).toBe(5); expect(magNow()!.left).toBe(6); expect(runStats().moves.fanfire?.uses).toBe(1);
    expect(a.x).toBeGreaterThan(h().x); expect(Math.abs(b.y - h().y)).toBeLessThan(10); expect(pulledNow().map((p) => p.m)).not.toContain(c); expect(lost(c)).toBe(0); expect(lost(a)).toBeGreaterThan(0); expect(Math.abs(big.x - bx)).toBeLessThan(40);
  });
  it('a press while it shoots does not lose the ring; with one bullet left there is only the ring', () => {
    fresh('ash', 5); const m = mon(-40); press('fanfire'); for (let i = 0; i < 70; i++) { if (i === 20 || i === 28) press('jump'); tick(STEP); } expect(lost(m)).toBeGreaterThan(0); expect(magNow()!.left).toBe(6);
    fresh('ash', 5); for (let i = 0; i < 5; i++) { press('atk'); for (let j = 0; j < 40 && h().state !== 'idle' || j < 3; j++) tick(STEP); } expect(magNow()!.left).toBe(1); W.projs = []; const k = mon(-40); press('fanfire');
    let n = 0; for (let i = 0; i < 50; i++) { tick(STEP); n += W.projs.filter((p) => p.k === 'wave').length; } expect(n).toBe(0); expect(lost(k)).toBeGreaterThan(0); expect(magNow()!.left).toBe(6);
  });
});

describe('黄铜: 散弹', () => {
  const reach = (n: number, dx: number, dy = 0): number => { fresh('brass', n); const m = mon(dx, 'skeleton', dy); cast('scatter', 0.5); return dmgs(m).length; };
  it('3 件: reaches 1.5 times as far and 1.3 times as wide', () => { expect([reach(2, 150), reach(3, 150), reach(3, 180)]).toEqual([0, 1, 0]); expect([reach(2, 80, 30), reach(3, 80, 30), reach(3, 80, 36)]).toEqual([0, 1, 0]); });
  it('5 件: three balls in a fan, each bursting at the first it meets; in its face each is a 重击 and × 1.4, farther out not', () => {
    fresh('brass', 3); press('scatter'); for (let i = 0; i < 10; i++) tick(STEP); expect(balls()).toHaveLength(0);
    fresh('brass', 5); press('scatter'); for (let i = 0; i < 9; i++) tick(STEP); const b = balls(); expect(b.map((p) => Math.sign(p.vy ?? 0))).toEqual([0, -1, 1]); expect(b.every((p) => !!p.burst)).toBe(true);
    const one = (dx: number): { d: number[]; broke: boolean } => { fresh('brass', 5); const m = mon(dx, 'boss'); go(m, 'wind'); m.mv = 'thrust'; m.cd = 0; press('scatter'); let broke = false; for (let i = 0; i < 40; i++) { tick(STEP); broke ||= m.state === 'interrupted'; } return { d: dmgs(m), broke }; };
    const near = one(40), far = one(140); expect(near.broke).toBe(true); expect(far.broke).toBe(false); expect(near.d.length).toBe(6); expect(Math.max(...near.d) / Math.max(...far.d)).toBeGreaterThan(1);
    const edge = (n: number, dx: number): boolean => { fresh('brass', n); const m = mon(dx, 'boss'); go(m, 'wind'); m.mv = 'thrust'; press('scatter'); let b1 = false; for (let i = 0; i < 40; i++) { tick(STEP); b1 ||= m.state === 'interrupted'; } return b1; }; // as far as without the set: measured where it was fired, not where the kick has slid the hero to (review 211)
    expect([edge(0, 74), edge(3, 74), edge(5, 74), edge(0, 90), edge(5, 90)]).toEqual([true, true, true, false, false]);
    // two in a row: the middle ball stops at the first and its burst reaches the second beside it
    fresh('brass', 5); const p = mon(120), q = mon(150); cast('scatter', 0.6); expect(dmgs(p).length).toBeGreaterThanOrEqual(2); expect(dmgs(q).length).toBeGreaterThanOrEqual(1);
  });
  it('a ball sets off a 手雷; as 双枪客 each carries the kind loaded', () => {
    fresh('brass', 5); press('grenade'); for (let i = 0; i < 40; i++) tick(STEP); expect(grenades()).toHaveLength(1); Object.assign(h(), { state: 'idle', move: null }); press('scatter'); for (let i = 0; i < 24; i++) tick(STEP); expect(grenades()).toHaveLength(0);
    fresh('brass', 5, 'gunner', 'pistol'); setAmmo('fire'); const m = mon(100); cast('scatter', 0.5); expect(m.fx?.burn).toBeTruthy();
  });
});

describe('晨曦: 上踢', () => {
  it('3 件: reaches 1.5 times as far; 5 件: a pillar that drags those around it in and lifts them; it breaks a wind-up', () => {
    const got = (n: number, dx: number): number => { fresh('dawn', n); const m = mon(dx); cast('kick', 0.4); return dmgs(m).length; };
    expect([got(2, 74), got(3, 74), got(3, 94)]).toEqual([0, 1, 0]);
    fresh('dawn', 3); press('kick'); for (let i = 0; i < 8; i++) tick(STEP); expect(pillarNow()).toBeNull();
    fresh('dawn', 5); const a = mon(130), b = mon(-50); a.lm = b.lm = 1; press('kick'); let up = 0; for (let i = 0; i < 24; i++) { tick(STEP); up = Math.max(up, Math.min(a.z, b.z)); }
    expect(dmgs(a)).toHaveLength(1); expect(dmgs(b)).toHaveLength(1); expect(up).toBeGreaterThan(20); expect(Math.abs(a.x - 340)).toBeLessThan(45);
  });
});

describe('the skill info shows what the fight does', () => {
  it('手雷 with 小雷, 快枪 with five bullets and 收尾, 散弹\'s three balls and their bursts, 上踢\'s 光柱', () => {
    const parts = (id: SetId, n: number, b: BranchId | null = null): [string, number, number][] => { fresh(id, n, 'gunner', b); return skillInfo(SETS[id])!.parts.map((p) => [p.part, Math.round(p.mult * 1000) / 1000, p.n]); };
    expect(parts('nightwatch', 5)).toEqual([['伤害', 2.4, 1], ['小雷', 1.3, 1]]); expect(parts('ash', 5)).toEqual([['子弹', 1, 5], ['收尾', 2.7, 1]]); expect(parts('ash', 3)).toEqual([['子弹', 1, 6]]);
    expect(parts('ash', 5, 'pistol')).toEqual([['子弹', 0.56, 11], ['收尾', 2.7, 1]]);
    expect(parts('brass', 5)).toEqual([['子弹', 1.6, 3], ['贴脸', 2.24, 3], ['炸开', 1.6, 1]]); expect(parts('brass', 3)).toEqual([['子弹', 2, 1], ['贴脸', 2.8, 1]]);
    expect(parts('dawn', 5)).toEqual([['光柱', 2.1, 1]]);
  });
});
