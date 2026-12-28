// BACKLOG 256 (SPEC M9 魔法师的套装和史诗, 验收“通用套装”): the four 通用防具套 on a 魔法师 change 引星, 扫光, 闪现 and 气浪. Each count (2, 3, 5) works and one
// piece fewer does not; the same pieces on a 剑士 or a 枪手 change theirs; what the info and the equipment say is the class's own and the numbers are the fight's.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { setCrystal } from '../../src/logic/crystal';
import { setSpec, setsNow, skillBonus, skillCd } from '../../src/logic/sets';
import { heroSpeeds } from '../../src/logic/pace';
import { pillarNow } from '../../src/logic/setForms';
import { pulledNow } from '../../src/logic/setMoves';
import { aimHoard, firesNow, hoardNow } from '../../src/logic/mageSets';
import { pastName, pastsNow } from '../../src/logic/past';
import { gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { skillInfo } from '../../src/logic/skillInfo';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import type { Mon, StarProj } from '../../src/logic/types';

const SETS = { nightwatch: 'starcall', ash: 'ray', brass: 'blink', dawn: 'gust' } as const;
type SetId = keyof typeof SETS;
const h = () => W.hero!;
function wearSet(id: SetId, n: number): void {
  const ids = W.D.equipment.flatMap((q, i) => (q.set === id ? [i] : [])).slice(0, n); expect(ids).toHaveLength(n);
  for (const i of ids) { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[i].slot] = save.bag.length - 1; }
}
function fresh(id: SetId, n: number, cls = 'mage', b: BranchId | null = null): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(256); startDojo('town', true); if (cls !== 'swordsman') expect(setClass(cls)).toBe(cls); setBranch(b); W.ents = []; W.nums = []; W.projs = [];
  setHeroLv(40); setHeroSw({ learnAll: true }); if (n) wearSet(id, n); tick(STEP);
  Object.assign(h(), { x: 400, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.ax = 0; inp.pad = null; for (const k in inp.held) inp.held[k] = false; });
function mon(dx: number, dy = 0, kind: 'skeleton' | 'boss' = 'skeleton'): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); Object.assign(m, { cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0 }); W.ents.push(m); return m;
}
const lost = (m: Mon): number => m.maxHp - m.hp;
const dmgs = (m: Mon): number[] => W.nums.filter((x) => x.ref === m && (x.kind === 'dmg' || x.kind === 'crit')).map((x) => Number(x.v));
/** Presses `k` and runs `s` seconds, the monsters held where they are; `each` is asked every step. */
function cast(k: SkillKey, s: number, each?: (t: number) => void): void {
  const at = W.ents.map((m) => [m, m.x, m.y] as const); press(k);
  for (let i = 0; i < s / STEP; i++) { tick(STEP); each?.((i + 1) * STEP); for (const [m, x, y] of at) { Object.assign(m, { x, y, z: 0, vx: 0, vy: 0, vz: 0, cd: 99 }); if (!m.dead) m.state = 'idle'; } }
}
const stars = (): StarProj[] => W.projs.filter((p): p is StarProj => p.k === 'star');
/** 引星 held for `s` seconds (0: a tap), then let go; the star once it is out. */
function held(s: number, way?: { x: number; y: number }): StarProj {
  inp.held.starcall = s > 0; press('starcall'); if (way) inp.pad = { ...way, run: false }; let p: StarProj | undefined;
  for (let i = 0; i < 200 && !p; i++) { if (i * STEP >= s) { inp.held.starcall = false; inp.pad = null; } tick(STEP); p = stars()[0]; } inp.held.starcall = false; expect(p).toBeTruthy(); return p!;
}

describe('which skill, how many pieces', () => {
  it('a 魔法师\'s own skill for each; 2 件 cuts its cooldown, one piece does not; on a 剑士 or a 枪手 theirs, and none of the 魔法师\'s', () => {
    for (const [id, k] of Object.entries(SETS) as [SetId, SkillKey][]) {
      const cd = DEFAULT_DATA.skills[k].cd, cut = (DEFAULT_DATA.sets[id].byCls!.mage.bonus['2'] as { cd: number }).cd;
      fresh(id, 1); expect(skillCd(k, cd), id).toBeCloseTo(cd, 6); expect(setsNow()[id]).toEqual({ n: 1, on: 0 });
      fresh(id, 2); expect(setSpec(id)!.skill).toBe(k); expect(skillCd(k, cd), id).toBeCloseTo(cd * cut, 6);
      fresh(id, 5, 'swordsman'); expect(setSpec(id)!.skill).toBe(DEFAULT_DATA.sets[id].skill); expect(skillBonus(k)).toEqual({});
      fresh(id, 5, 'gunner'); expect(setSpec(id)!.skill).toBe(DEFAULT_DATA.sets[id].byCls!.gunner.skill); expect(skillBonus(k)).toEqual({});
    }
  });
  it('the words are docs/STORY.md\'s, with the numbers of the data and the keys of the player, in the equipment\'s and the skill\'s info', () => {
    const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（魔法师）')[1].split('\n### ')[0], T = TXT.gear.setsByCls.mage;
    expect(Object.keys(T)).toEqual(Object.keys(SETS));
    for (const id of Object.keys(SETS) as SetId[]) { const row = doc.split('\n').find((l) => l.startsWith(`| ${DEFAULT_DATA.sets[id].name}（魔法师） |`))!.split('|').slice(2, 5).map((c) => c.trim()); expect(['2', '3', '5'].map((c) => T[id][c as '2']!.join(' / '))).toEqual(row); }
    fresh('nightwatch', 5); expect([2, 3].map((c) => setEffect('nightwatch', c))).toEqual(['引星冷却 -25%。', '引星砸开的范围 +30%。']); expect(setEffect('ash', 3)).toBe('扫光照得远 30%。'); expect(setEffect('brass', 3)).toBe('闪现闪得远 40%。');
    for (const id of Object.keys(SETS)) for (const c of [2, 3, 5]) expect(setEffect(id, c), id).not.toMatch(/[{}]/);
    expect(setEffect('nightwatch', 5)).toMatch(/^引星能按住攒，越攒越大。按住时用.*方向键.*挪落点，松手砸下来。攒满了，自己砸下来。挨打、后跳、翻滚会断，魔力、冷却照算。$/); expect(gearSkillLines('starcall')).toEqual([`「巡夜者」5 件：${setEffect('nightwatch', 5)}`]); expect(gearSkillLines('meteor')).toEqual([]);
    fresh('nightwatch', 5, 'swordsman'); expect(setEffect('nightwatch', 5)).toContain('坠星斩'); expect(gearSkillLines('starcall')).toEqual([]);
  });
});

describe('巡夜者: 引星', () => {
  it('3 件: strikes 1.3 times as far; with 2 as before', () => {
    const at = (n: number, dx: number): number => { fresh('nightwatch', n); cast('starcall', 0.01); const m = makeMon('skeleton', h().x + 150 + dx, h().y); m.inv = 0; go(m, 'idle'); Object.assign(m, { cd: 99, hp: 1e9, maxHp: 1e9 }); for (let i = 0; i < 12; i++) tick(STEP); const p = stars()[0]; m.x = p.x + dx; W.ents.push(m); for (let i = 0; i < 40; i++) { Object.assign(m, { x: p.x + dx, y: p.y }); tick(STEP); } return dmgs(m).length; };
    expect([at(2, 62 + 5), at(2, 62 + 12), at(3, 80 + 5), at(3, 80 + 14)]).toEqual([1, 0, 1, 0]);
  });
  it('5 件: held 1.2 s it strikes 2.2 times as hard and 1.6 times as wide, half-way half of that; a tap as with 3; with 3 holding changes nothing', () => {
    fresh('nightwatch', 3); const three = held(1).S; expect(three.mult).toBeCloseTo(2.3); expect(three.r).toBeCloseTo(80.6);
    fresh('nightwatch', 5); const tap = held(0); expect(tap.S.mult).toBeCloseTo(2.3, 1); expect(tap.S.r).toBeCloseTo(80.6, 0); expect(tap.hung).toBeUndefined();
    fresh('nightwatch', 5); const half = held((0.08 + 0.6) / (1 + heroSpeeds('starcall').cspd)).S; expect(half.mult).toBeCloseTo(2.3 * 1.6, 0); expect(half.r).toBeCloseTo(80.6 * 1.3, -1);
    fresh('nightwatch', 5); inp.held.starcall = true; press('starcall'); let t = 0; while (!stars().length && t < 3) { tick(STEP); t += STEP; } const full = stars()[0]; expect(Math.abs(t - (0.14 + 1.2) / (1 + heroSpeeds('starcall').cspd))).toBeLessThan(0.05); expect(full.S.mult).toBeCloseTo(5.06); expect(full.S.r).toBeCloseTo(80.6 * 1.6); expect(full.hung?.p).toBe(1);
  });
  it('held he walks at six tenths, the way he faces kept; the way held moves the spot 220 px/s, never past the skill\'s reach; left alone it stays on the crowd', () => {
    fresh('nightwatch', 5); inp.held.starcall = true; press('starcall'); for (let i = 0; i < 12; i++) tick(STEP); const a = hoardNow()!, x0 = h().x; expect(a.x - x0).toBeCloseTo(150, -1);
    inp.pad = { x: -1, y: 0, run: false }; for (let i = 0; i < 18; i++) tick(STEP); const b = hoardNow()!; expect(h().face).toBe(1); expect((x0 - h().x) / 0.3).toBeCloseTo(92 * 0.6 * (1 + heroSpeeds().ms), -1); expect((a.x - b.x) / 0.3).toBeCloseTo(220, -1);
    inp.pad = { x: 1, y: 0, run: false }; for (let i = 0; i < 40; i++) tick(STEP); expect(hoardNow()!.x - h().x).toBeLessThanOrEqual(240.5); inp.pad = null;
    fresh('nightwatch', 5); const m = mon(100, 20), k = mon(110, 24); inp.held.starcall = true; press('starcall'); for (let i = 0; i < 40; i++) { m.x += 1; k.x += 1; m.state = k.state = 'idle'; tick(STEP); } expect(Math.abs(hoardNow()!.x - (m.x + k.x) / 2)).toBeLessThan(20); expect(Math.abs(hoardNow()!.y - (m.y + k.y) / 2)).toBeLessThan(8);
  });
  it('the way held since before it began only walks: the spot stays on the crowd until that key is let go and pressed again, or another is', () => {
    fresh('nightwatch', 5); const m = mon(150); const run = (n: number): void => { for (let i = 0; i < n; i++) { Object.assign(m, { x: 550, y: 222, state: 'idle' }); tick(STEP); } };
    inp.pad = { x: 1, y: 0, run: false }; run(6); const x0 = h().x; inp.held.starcall = true; press('starcall'); run(36); expect(h().x).toBeGreaterThan(x0 + 10); expect(Math.abs(hoardNow()!.x - 550)).toBeLessThan(6);
    inp.pad = { x: 1, y: 1, run: false }; const a = hoardNow()!; run(6); const b = hoardNow()!; expect(b.y).toBeGreaterThan(a.y + 4); expect(Math.abs(b.x - a.x)).toBeLessThan(2); inp.pad = null; run(2); inp.pad = { x: 1, y: 0, run: false }; run(6); expect(hoardNow()!.x).toBeGreaterThan(b.x + 12);
  });
  it('a tap walks no slower than without the fifth piece: the six tenths are for holding it', () => {
    const walked = (n: number): number => { fresh('nightwatch', n); const x0 = h().x; inp.pad = { x: 1, y: 0, run: false }; press('starcall'); for (let i = 0; i < 15; i++) tick(STEP); inp.pad = null; return h().x - x0; };
    const plain = walked(3); expect(plain).toBeGreaterThan(10); expect(walked(5)).toBeCloseTo(plain, 0);
  });
  it('struck, or by 后跳 or 前滚翻, it comes to nothing, the mana and the cooldown gone; the next one starts from nothing', () => {
    for (const how of ['back', 'roll', 'hurt'] as const) {
      fresh('nightwatch', 5); const mp = h().mp; inp.held.starcall = true; press('starcall'); for (let i = 0; i < 40; i++) tick(STEP); expect(hoardNow()!.p).toBeGreaterThan(0.3); if (how === 'hurt') { hitTarget(mon(30), h(), { mult: 1, knock: 10, stun: 0.2 }, h().x + 30); expect(h().state).toBe('hurt'); W.ents = []; } else press(how);
      for (let i = 0; i < 60; i++) { if (i === 5) inp.held.starcall = false; tick(STEP); expect(stars()).toHaveLength(0); } expect(hoardNow()).toBeNull(); expect(h().mp).toBeLessThan(mp); expect(h().cds.starcall).toBeGreaterThan(4);
      Object.assign(h(), { state: 'idle', move: null, mkey: null }); h().cds.starcall = 0; h().mp = 1e5; expect(held(0).S.mult).toBeCloseTo(2.3, 1);
    }
  });
  it('a bot says how full; a full 水晶 gathers it in half the time and pays for it', () => {
    fresh('nightwatch', 5); aimHoard(0.5); press('starcall'); let t = 0; while (!stars().length && t < 3) { tick(STEP); t += STEP; } expect(Math.abs(t - (0.14 + 0.6) / (1 + heroSpeeds('starcall').cspd))).toBeLessThan(0.05); expect(stars()[0].S.mult).toBeCloseTo(2.3 * 1.6, 0);
    fresh('nightwatch', 5); setCrystal(3); const mp = h().mp; inp.held.starcall = true; press('starcall'); t = 0; while (!stars().length && t < 3) { tick(STEP); t += STEP; } expect(Math.abs(t - 0.67)).toBeLessThan(0.08); expect(h().mp).toBeGreaterThanOrEqual(mp);
  });
});

describe('灰烬: 扫光', () => {
  /** How often `m` was struck by the light: each blow of it the same. */
  const one = (): number => { fresh('ash', 5); const m = mon(100); let d = 0; cast('ray', 0.2, () => { d ||= lost(m); }); return d; };
  const rays = (m: Mon, d: number): number => Math.round((lost(m) / d) * 10) / 10;
  it('3 件: 1.3 times as long; with 2 as before', () => { const at = (n: number, dx: number): boolean => { fresh('ash', n); const m = mon(dx); cast('ray', 1.2); return lost(m) > 0; }; expect([at(2, 200 + 5), at(2, 215), at(3, 260 + 5), at(3, 275)]).toEqual([true, false, true, false]); });
  it('5 件: once round, each within 260 (3 件 widens the round too) struck four times wherever they stand, in turn, front, near side, behind, far side; none beyond; then the finisher', () => {
    const d = one(); fresh('ash', 5); const front = mon(120), near = mon(0, 40), behind = mon(-120), away = mon(0, -40), edge = mon(-255), far = mon(290), first = new Map<Mon, number>(), all = [front, near, behind, away];
    cast('ray', 1.27, (t) => { for (const m of all) if (!first.has(m) && lost(m) > 0) first.set(m, t); });
    expect(all.map((m) => rays(m, d))).toEqual([4, 4, 4, 4]); expect(rays(edge, d)).toBe(4); expect(lost(far)).toBe(0); const T = all.map((m) => first.get(m)!); expect(T[0]).toBeLessThan(0.2); expect([T[1] - T[0], T[2] - T[0], T[3] - T[0]].map((v) => Math.round(v / 0.3))).toEqual([1, 2, 3]);
    fresh('ash', 3); const b = mon(-120); cast('ray', 1.4); expect(lost(b)).toBe(0);
  });
  it('the finisher drags whoever is within 90 to the front and strikes them; a boss stays; the skill is used once', () => {
    fresh('ash', 5); const a = mon(-70), c = mon(-150), big = mon(-60, 6, 'boss'); press('ray'); for (let i = 0; i < 76; i++) { tick(STEP); for (const m of [a, c, big]) if (!(h().move as { setFx?: object } | null)?.setFx) { Object.assign(m, { x: h().x + (m === a ? -70 : m === c ? -150 : -60), vx: 0, vy: 0, z: 0 }); m.state = 'idle'; } }
    const bx = big.x; const d4 = lost(a); for (let i = 0; i < 26; i++) tick(STEP); expect(d4).toBeGreaterThan(0); expect(a.x).toBeGreaterThan(h().x); expect(pulledNow().map((p) => p.m)).not.toContain(c); expect(pulledNow().find((p) => p.m === big)!.k).toBe(0); expect(Math.abs(big.x - bx)).toBeLessThan(30); expect(lost(a) - d4).toBeCloseTo((d4 / 4) * (2.4 / 1.15), -1); expect(runStats().moves.ray?.uses).toBe(1);
  });
  it('a press meanwhile does not lose the finisher; cast speed runs all of it; each is still struck four times', () => {
    const d = one(), fin = 2.4 / 1.15; fresh('ash', 5); const m = mon(-30); cast('ray', 2, (t) => { if (Math.abs(t - 0.5) < STEP || Math.abs(t - 0.9) < STEP) press('jump'); }); expect(rays(m, d)).toBeCloseTo(4 + fin, 0);
    fresh('ash', 5); setAttrs({ cspd: 3 }); expect(heroSpeeds('ray').cspd).toBeGreaterThan(2.9); const k = mon(-120), q = mon(100); cast('ray', 1.4); expect(rays(k, d)).toBe(4); expect(rays(q, d)).toBe(4);
  });
});

describe('黄铜: 闪现', () => {
  const gone = (n: number, way = { x: 1, y: 0 }): [number, number] => { fresh('brass', n); const x0 = h().x, y0 = h().y; inp.pad = { ...way, run: false }; press('blink'); let x = 0, y = 0; for (let i = 0; i < 9; i++) { tick(STEP); x = h().x - x0; y = h().y - y0; } inp.pad = null; return [x, y]; };
  it('3 件: 1.4 times as far, up and down too', () => { const [a, b] = [gone(2)[0], gone(3)[0]]; expect(b - a).toBeCloseTo(48, 0); expect(Math.abs(a - 120)).toBeLessThan(8); { fresh('brass', 3); h().y = 256; inp.pad = { x: 0, y: -1, run: false }; press('blink'); for (let i = 0; i < 9; i++) tick(STEP); expect(256 - h().y).toBeCloseTo(56, -1); } expect(Math.abs(gone(3, { x: 0, y: -1 })[1])).toBeCloseTo(36, 0); /* as far as the room goes */ });
  it('5 件: three balls of fire, where he was, half-way and where he is, the first 0.12 s after he is there, 0.15 s after one another, 1.4 each in 40 px, 闪现\'s own; in place of its burst', () => {
    fresh('brass', 3); const m3 = mon(0); cast('blink', 0.6); const one = dmgs(m3); expect(one).toHaveLength(1);
    fresh('brass', 5); const x0 = h().x, a = mon(0), b = mon(84), c = mon(168), out = mon(-70), first = new Map<Mon, number>(); let most = 0; cast('blink', 0.7, (t) => { most = Math.max(most, firesNow().length); for (const m of [a, b, c]) if (!first.has(m) && lost(m) > 0) first.set(m, t); });
    expect(h().x - x0).toBeCloseTo(168, 0); expect(most).toBe(3); expect([a, b, c].map((m) => dmgs(m).length)).toEqual([1, 1, 1]); expect(lost(out)).toBe(0); expect(dmgs(a)[0] / one[0]).toBeCloseTo(1.4 / 0.8, 1); expect(first.get(b)! - first.get(a)!).toBeCloseTo(0.15, 1); expect(first.get(c)! - first.get(b)!).toBeCloseTo(0.15, 1);
    expect(runStats().moves.blink?.dmg).toBeCloseTo(lost(a) + lost(b) + lost(c), 0); expect(firesNow()).toHaveLength(0);
  });
  it('against a wall they lie closer together, all inside the room', () => { fresh('brass', 5); h().x = 60; h().face = -1; let xs: number[] = []; cast('blink', 0.2, () => { if (!xs.length) xs = firesNow().map((f) => f.x); }); expect(xs).toHaveLength(3); expect(Math.min(...xs)).toBeGreaterThan(0); });
});

describe('晨曦: 气浪', () => {
  it('3 件: reaches 1.5 times as far; 5 件: a pillar that drags those around it in and lifts them', () => {
    const got = (n: number, dx: number): number => { fresh('dawn', n); const m = mon(dx); cast('gust', 0.4); return dmgs(m).length; }; expect([got(2, 72), got(3, 72), got(3, 95)]).toEqual([0, 1, 0]);
    fresh('dawn', 3); press('gust'); for (let i = 0; i < 8; i++) tick(STEP); expect(pillarNow()).toBeNull();
    fresh('dawn', 5); const a = mon(130), b = mon(-50); a.lm = b.lm = 1; press('gust'); let up = 0; for (let i = 0; i < 24; i++) { tick(STEP); up = Math.max(up, Math.min(a.z, b.z)); }
    expect(dmgs(a)).toHaveLength(1); expect(dmgs(b)).toHaveLength(1); expect(up).toBeGreaterThan(20); expect(Math.abs(a.x - 440)).toBeLessThan(45);
  });
});

describe('奇术师\'s 旧我 does what the set made of the skill', () => {
  const by = (): number => Object.values(runStats().moves as Record<string, { dmg: number; name: string }>).find((q) => q.name === pastName())?.dmg ?? 0;
  it('the gathered star, the light once round and its finisher, the pillar\'s blow', () => {
    fresh('nightwatch', 5, 'mage', 'chrono'); const s = held(1.5); expect(s.S.mult).toBeCloseTo(5.06); let again: StarProj | undefined; for (let i = 0; i < 150 && !again; i++) { tick(STEP); again = stars().find((p) => p.past); } expect(again!.S.mult).toBeCloseTo(5.06 * 0.8); expect(again!.S.r).toBeCloseTo(s.S.r); expect([again!.x, again!.y]).toEqual([s.x, s.y]);
    fresh('ash', 5, 'mage', 'chrono'); const m = mon(-120); cast('ray', 1.7); const own = lost(m); expect(pastsNow().length).toBe(2); expect(by()).toBe(0); for (let i = 0; i < 160; i++) { Object.assign(m, { x: 280, y: 222, z: 0, state: 'idle' }); h().x = 700; tick(STEP); } expect((lost(m) - own) / own).toBeCloseTo(0.8, 1); expect(pastsNow()).toHaveLength(0);
    fresh('dawn', 5, 'mage', 'chrono'); const p = mon(40); cast('gust', 2.6); expect(lost(p) - by()).toBeCloseTo(by() / 0.8, -1); expect(by()).toBeGreaterThan(0);
  });
});

describe('one piece fewer, a wider reach, another room', () => {
  it('4 件: nothing of the fifth', () => {
    fresh('nightwatch', 4); expect(held(1).S.mult).toBeCloseTo(2.3); fresh('ash', 4); const b = mon(-120); cast('ray', 1.4); expect(lost(b)).toBe(0);
    fresh('brass', 4); let n = 0; cast('blink', 0.4, () => { n = Math.max(n, firesNow().length); }); expect(n).toBe(0); fresh('dawn', 4); press('gust'); for (let i = 0; i < 8; i++) tick(STEP); expect(pillarNow()).toBeNull();
  });
  it('技能范围 +100%: the star, the round and the fires twice as wide', () => {
    fresh('nightwatch', 5); setAttrs({ range: 1 }); const p = held(3); expect(p.S.r * p.big).toBeGreaterThan(80.6 * 1.6 * 1.95);
    const at = (id: 'ash' | 'brass', dx: number, wide: boolean): boolean => { fresh(id, 5); if (wide) setAttrs({ range: 1 }); const m = mon(dx); cast(SETS[id], id === 'ash' ? 1.2 : 0.32); return lost(m) > 0; };
    expect([at('ash', -350, false), at('ash', -350, true), at('brass', -70, false), at('brass', -70, true)]).toEqual([false, true, false, true]);
  });
  it('through a door half-way: no fires lie in the new room, the ones left stay behind; the light goes on from where it was, a held star keeps what it has', () => {
    const leave = (): void => { game.dojo = null; enterRoom(1); W.ents = []; };
    fresh('brass', 5); press('blink'); for (let i = 0; i < 6; i++) tick(STEP); expect(h().mkey).toBe('blink'); leave(); for (let i = 0; i < 20; i++) { tick(STEP); expect(firesNow()).toHaveLength(0); }
    fresh('brass', 5); press('blink'); for (let i = 0; i < 10; i++) tick(STEP); expect(firesNow().length).toBeGreaterThan(0); leave(); expect(firesNow()).toHaveLength(0);
    fresh('ash', 5); press('ray'); for (let i = 0; i < 55; i++) tick(STEP); leave(); expect(h().mkey).toBe('ray'); const m = mon(60); const d0 = lost(m); tick(STEP); expect(lost(m)).toBe(d0);
    fresh('nightwatch', 5); inp.held.starcall = true; press('starcall'); for (let i = 0; i < 45; i++) tick(STEP); const was = hoardNow()!.p; leave(); expect(h().mkey).toBe('starcall'); tick(STEP); expect(hoardNow()!.p).toBeGreaterThanOrEqual(was);
  });
});

describe('the skill info shows what the fight does', () => {
  it('引星 from a tap to full, 扫光\'s four and 收尾, the three balls of fire, the pillar', () => {
    const parts = (id: SetId, n: number): [string, number, number][] => { fresh(id, n); return skillInfo(SETS[id])!.parts.map((p) => [p.part, Math.round(p.mult * 1000) / 1000, p.n]); }, P = TXT.tip.parts;
    expect(parts('nightwatch', 5)).toEqual([[P.star, 2.3, 1], [P.star, 5.06, 1]]); expect(parts('nightwatch', 3)).toEqual([[P.star, 2.3, 1]]);
    expect(parts('ash', 5)).toEqual([[P.ray, 1.15, 4], [P.finish, 2.4, 1]]); expect(parts('ash', 3).map((p) => p[0])).toEqual([P.ray]);
    expect(parts('brass', 5)).toEqual([[P.fireball, 1.4, 3]]); expect(parts('brass', 3)).toEqual([[P.blast, 0.8, 1]]); expect(parts('dawn', 5)).toEqual([[P.pillar, 2.1, 1]]);
    fresh('brass', 5); expect(skillInfo('blink')!.lines.map((l) => l.text)).not.toContain(TXT.tip.blinkBurst); fresh('brass', 3); expect(skillInfo('blink')!.lines.map((l) => l.text)).toContain(TXT.tip.blinkBurst);
  });
});

describe('巡夜者 5 件: the star is lost (BACKLOG 272)', () => {
  const gather = (): void => { fresh('nightwatch', 5); inp.held.starcall = true; press('starcall'); for (let i = 0; i < 36; i++) tick(STEP); expect(hoardNow(), 'held').toBeTruthy(); };
  const sparks = (): number => W.parts.filter((p) => p.t === 'spark').length;
  it('struck out of the cast: it comes apart over his head, once; no star falls', () => {
    gather(); W.parts = []; Object.assign(h(), { state: 'hurt', move: null, mkey: null, st: 0, stun: 0.3 }); tick(STEP); const n = sparks(); expect(n).toBeGreaterThan(8);
    W.parts = []; for (let i = 0; i < 5; i++) tick(STEP); expect(sparks()).toBe(0); expect(W.projs.filter((p) => p.k === 'star')).toEqual([]);
  });
  it('thrown as it should be: nothing breaks', () => {
    gather(); inp.held.starcall = false; tick(STEP); expect(hoardNow()).toBeNull(); W.parts = []; tick(STEP); expect(h().state).toBe('move'); expect(sparks()).toBe(0);
  });
});
