// BACKLOG 204 (SPEC M8 6. and 枪手技能总表, docs/CLASS.md): 手雷 (where it lands, its fuse, set off by the gun), 快枪 (what is left
// in the 弹巢), 回旋踢射, 滞空射击 (from the floor and from the air, over a boss's ring); where they are learned; 补学 for a 枪手
// stored before them; the bots.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, save, newSave, W } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { addPost, clearPosts, resetDojo, selPost, setAttrs, setClass, setHeroSw } from '../../src/logic/dojo';
import { fixSave } from '../../src/logic/gear';
import { startRun } from '../../src/logic/dojoRun';
import { go, makeMon } from '../../src/logic/combat';
import { bossRing } from '../../src/logic/projectiles';
import { magNow } from '../../src/logic/gunner';
import { setBot, bot } from '../../src/logic/bot';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { barName } from '../../src/logic/branch';
import { learned } from '../../src/logic/absorb';
import { statusOf } from '../../src/logic/status';
import { keepsCopy, STEPS, upgrade } from '../../src/logic/saveVersion';
import type { GrenadeProj, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, L = S.grenade.lob!, F = S.fanfire.fan!;
const h = () => W.hero!, left = () => magNow()!.left, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let i = 0; i < s * 60 && !f(); i++) tick(STEP); expect(f()).toBe(true); };
const uses = (k: string): number => runStats().moves[k]?.uses ?? 0, dealt = (): number => runStats().dmgDealt;
const way = (x: number): void => { inp.pad = x ? { x, y: 0, run: false } : null; };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state) && h().z === 0;
const nade = (): GrenadeProj | undefined => W.projs.find((p): p is GrenadeProj => p.k === 'grenade');
/** A post whose middle is `d` px in front of the hero. */
function post(d: number, size: 'mob' | 'boss' = 'mob', dy = 0): Mon { addPost({ size }); const e = selPost()!; e.post!.hx = e.x = h().x + d; e.post!.hy = e.y = h().y + dy; return e; }
/** Everything afresh, the hero at x 200 facing right with a full 弹巢. */
function again(): void { resetDojo(); clearPosts(); steps(1); Object.assign(h(), { x: 200, y: 222, face: 1 }); }
const tip = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);

beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true, lv: 20, cleared: 5 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false;
  Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); setBot(false);
  overrideRandom(() => 0.5); hooks.writeSave = () => {};
  startDojo('town', true); setClass('gunner'); setHeroSw({ infMp: true, noCd: true }); again();
});
afterEach(() => { overrideRandom(null); fixSeed(null); });

describe('手雷', () => {
  /** Throws one with `x` held from the press on; the grenade as it leaves the hand. */
  const toss = (x = 0): GrenadeProj => { press('grenade'); steps(1); way(x); until(() => !!nade(), 1); way(0); return nade()!; };
  it('lands 90 px off (170 with the way ahead held, 30 with the way back, the hero not turning), rolls 30 on, goes off 0.8 s after the hand', () => {
    for (const [x, d] of [[0, 90], [1, 170], [-1, 30]] as const) {
      again(); const p = toss(x), t0 = game.atime, x0 = h().x; expect(h().face).toBe(1);
      until(() => p.down); expect(p.x - x0, String(x)).toBeGreaterThan(d - 1); expect(p.x - x0, String(x)).toBeLessThan(d + 8);
      until(() => !!p.dead); expect(Math.abs(p.x - x0 - (d + 30))).toBeLessThan(1.5) /* thrown on the walk (213): a step more or less */; expect(game.atime - t0).toBeGreaterThan(0.8 - 2 * STEP); expect(game.atime - t0).toBeLessThan(0.8 + 2 * STEP);
      expect(W.projs.some((q) => q.k === 'grenade')).toBe(false);
    }
  });
  it('down held alone, from standing, is the near throw too; the way back held first turns the hero, as anywhere', () => {
    inp.pad = { x: 0, y: 1, run: false }; steps(6); press('grenade'); until(() => !!nade(), 1); expect(Math.abs(nade()!.land - h().x - 30)).toBeLessThan(1.5); inp.pad = null;
    again(); inp.pad = { x: 1, y: 1, run: false }; steps(3); press('grenade'); until(() => !!nade(), 1); expect(nade()!.land - h().x).toBeGreaterThan(165); inp.pad = null;
    again(); way(-1); steps(6); press('grenade'); until(() => !!nade(), 1); way(0); expect(nade()!.land - h().x).toBeLessThan(-165);
  });
  it('a stick pushed down but not quite straight is still the near throw; mostly ahead, the far one; up, the plain one', () => {
    for (const [x, y, d] of [[0.1, 0.95, 30], [-0.1, 0.95, 30], [0.3, 0.9, 30], [0.95, 0.3, 170], [0.1, -0.95, 90]] as const) {
      again(); inp.pad = { x, y, run: false }; steps(6); press('grenade'); until(() => !!nade(), 1); const p = nade()!; expect(Math.abs(p.land - h().x), `${x}, ${y}`).toBeCloseTo(d, -1); inp.pad = null;
    }
  });
  /** What a post `d` px from where it goes off takes (0: nothing), `dy` off the row. */
  const blast = (d: number, dy = 0, size: 'mob' | 'boss' = 'mob'): number => { again(); post(120 + d, size, dy); const n = dealt(); toss(); until(() => !nade()); steps(2); return dealt() - n; };
  it('strikes everything within 60 px once, 0.35 of that in depth, a 重击', () => {
    const w = 9; expect(blast(0)).toBeGreaterThan(0); expect(blast(60 + w - 2)).toBe(blast(0)); expect(blast(60 + w + 2)).toBe(0); expect(blast(0, 20)).toBe(blast(0)); expect(blast(0, 22)).toBe(0);
    again(); const e = post(120, 'boss'); W.D.dojo.hitBack.boss.wind = 9; toss(); steps(30); go(e, 'wind'); e.brkCd = 0; until(() => e.state === 'interrupted', 1);
    again(); post(110); post(130); const n = runStats().direct.hits; toss(); until(() => !nade()); expect(runStats().direct.hits - n).toBe(2);
  });
  it('throws a small enemy up', () => {
    const m = makeMon('slime', h().x + 120, 222); go(m, 'idle'); m.inv = 0; m.hp = m.maxHp = 1e6; m.cd = 99; W.ents.push(m); const p = toss(); let up = 0;
    until(() => { m.x = Math.max(m.x, 300); return !!p.dead; }); for (let i = 0; i < 40; i++) { steps(1); up = Math.max(up, m.z); } expect(up).toBeGreaterThan(25);
  });
  it('a bullet sets it off at once, × 1.3, and is spent on it; the 枪托 and 散弹 too, the feet do not', () => {
    const plain = blast(0); again(); const e = post(120), n = dealt(), p = toss(); until(free); const t0 = p.t; inp.held.atk = true; until(() => !!p.dead, 1); inp.held.atk = false; expect(p.t).toBeLessThan(L.fuse - 0.1); expect(p.t).toBeGreaterThan(t0);
    expect((dealt() - n) / plain).toBeCloseTo(1.3, 1); expect(e.dead).toBeFalsy();
    for (const [k, off] of [['scatter', true], ['kick', false], ['spinKick', true]] as const) {
      again(); const q = toss(); until(free); q.L = { ...q.L, fuse: 9 }; steps(60); h().x = q.x - 30; press(k); steps(9); expect(!!q.dead, `${k} at once`).toBe(k === 'scatter'); until(free); expect(!!q.dead, k).toBe(off);
    }
    again(); const q = toss(); until(free); q.L = { ...q.L, fuse: 9 }; steps(60); h().x = q.x - 25; post(35); inp.held.atk = true; until(() => h().mkey === 'atk1'); q.y = h().y + 14; until(() => h().mkey === 'atk3'); expect(h().move!.name).toBe('枪托'); inp.held.atk = false; expect(q.dead).toBeFalsy(); until(() => !!q.dead, 1);
  });
  it('one in the hero\'s face is shot as well; a bullet over it, off the row or going away flies past', () => {
    const at = (dx: number, dy: number, z: number, face = 1): boolean => { again(); const q = toss(); until(free); q.L = { ...q.L, fuse: 99 }; steps(60); h().x = q.x - dx; h().y = 222 - dy; h().face = face; q.z0 = z; press('atk'); steps(30); return !!q.dead; };
    expect(at(8, 0, 0)).toBe(true); expect(at(100, 0, 0)).toBe(true); expect(at(100, 14, 0)).toBe(false); expect(at(100, 0, 0, -1)).toBe(false);
  });
  it('gone with a new room; its reach grows with skill range; the info says it all from the data', () => {
    toss(); enterRoom(0); expect(nade()).toBeUndefined();
    setAttrs({ range: 1 }); expect(blast(100)).toBeGreaterThan(0); setAttrs({ range: 0 }); expect(blast(100)).toBe(0);
    const T = tip('grenade'); expect(T[0]).toBe('通用 · 其他 · 物理'); expect(T).toContain('来源：黑泥洼首领的星核'); expect(T).toContain('0.8 秒以后炸开。'); expect(T).toContain('用枪打它，立刻炸，伤害 ×1.3。'); expect(T.some((l) => l.startsWith('伤害：240%'))).toBe(true);
  });
  it('wrong numbers are told', () => {
    const d = clone(DEFAULT_DATA); d.skills.grenade.lob!.near = 200; expect(dataIssues(d).join()).toMatch(/grenade\.lob/); const e = clone(DEFAULT_DATA); e.skills.grenade.lob!.fuse = 0.5; expect(dataIssues(e).join()).toMatch(/grenade\.lob/);
  });
});

describe('快枪', () => {
  /** Shoots until `n` are left, then nothing pressed. */
  const downTo = (n: number): void => { inp.held.atk = true; until(() => left() === n); inp.held.atk = false; inp.buf = null; until(() => h().state === 'idle' || h().mkey === 'reload'); };
  it('as many shots as are left, then full again', () => {
    for (const n of [6, 4, 1]) {
      again(); if (n < 6) downTo(n); clearPosts(); post(80); const hits = runStats().direct.hits; press('fanfire'); steps(1); expect(h().mkey).toBe('fanfire'); expect(h().move!.shots).toHaveLength(n); expect(h().move!.dur).toBeCloseTo(0.12 + 0.07 * n + 0.2, 6); expect(h().move!.cancel).toBeCloseTo(0.12 + 0.07 * (n - 1) + 0.05, 6);
      let low = 9; until(() => { low = Math.min(low, left() === 6 && low < 9 ? low : left()); return free(); }); steps(10); expect(runStats().direct.hits - hits, String(n)).toBe(n); expect(left()).toBe(6);
    }
    expect(S.fanfire.dur).toBeCloseTo(F.t + F.every * 6 + F.after, 6); expect(S.fanfire.cancel).toBeCloseTo(F.t + F.every * 5 + F.cancel, 6); // written for a full 弹巢
  });
  it('with nothing left the press waits for the 装弹, costing nothing until then', () => {
    setHeroSw({ noCd: false }); downTo(0); until(() => h().mkey === 'reload'); expect(h().mkey).toBe('reload'); press('fanfire'); steps(3); expect(h().mkey).toBe('reload'); expect(h().cds.fanfire).toBe(0); until(() => h().mkey === 'fanfire', 1); expect(h().move!.shots).toHaveLength(6); expect(uses('fanfire')).toBe(1);
  });
  it('霸体 the whole way; attack speed runs all of it; cut off before the last shot only what flew is gone', () => {
    press('fanfire'); steps(4); expect(statusOf(h())).toBe('armor'); until(() => h().mt > 0.4); expect(statusOf(h())).toBe('armor'); until(free);
    const time = (aspd: number): number => { setAttrs({ aspd }); again(); const t = game.atime; press('fanfire'); steps(1); until(free); return game.atime - t; };
    expect(time(0) / time(1)).toBeGreaterThan(1.8); setAttrs({ aspd: 0 });
    again(); press('fanfire'); until(() => left() === 3); Object.assign(h(), { state: 'hurt', move: null, mkey: null, stun: 0.2 }); steps(2); expect(left()).toBe(3);
  });
  it('the info: a full 弹巢, both lines', () => {
    const T = tip('fanfire'); expect(T.some((l) => l.startsWith('子弹：100% × 6 段'))).toBe(true); for (const l of ['通用 · 枪术 · 物理', '剩几发，打几发。', '打完重新装满。', '整招跟着攻击速度变快。', '霸体：整个动作', '来源：旧矿坑首领的星核']) expect(T).toContain(l);
  });
});

describe('回旋踢射', () => {
  it('kicks up what stands on both sides, a 重击, then three shots up in front', () => {
    const a = post(35), b = post(-35), c = post(80); a.post!.hp = b.post!.hp = c.post!.hp = null;
    const n = runStats().direct.hits; press('spinKick'); until(() => h().mt > 0.12); expect(runStats().direct.hits - n).toBe(2); until(free); expect(runStats().direct.hits - n).toBe(2 + 3 * 2);
    again(); const e = post(-30, 'boss'); W.D.dojo.hitBack.boss.wind = 9; steps(2); go(e, 'wind'); e.brkCd = 0; press('spinKick'); until(() => e.state === 'interrupted', 1);
    again(); const m = makeMon('slime', 220, 222); go(m, 'idle'); m.inv = 0; m.hp = m.maxHp = 1e6; W.ents.push(m); const k = runStats().direct.hits; press('spinKick'); steps(1); let up = 0; until(() => { up = Math.max(up, m.z); return free(); }); expect(up).toBeGreaterThan(30); expect(runStats().direct.hits - k).toBe(4); // the shots follow it up
  });
  it('双枪客\'s, before the branch is made; its short name; the info', () => {
    const T = tip('spinKick'); expect(T[0]).toBe('双枪客的基础技能 · 枪术 · 物理'); expect(T).toContain('来源：升到 Lv 9 学会'); expect(T.some((l) => l.startsWith('踢击：200%'))).toBe(true); expect(T.some((l) => l.startsWith('子弹：60% × 3 段'))).toBe(true); expect(barName('spinKick')).toBe('踢射');
  });
});

describe('滞空射击', () => {
  const rise = (): { top: number; hits: number; air: number } => { const n = runStats().direct.hits; let top = 0, air = 0; press('hover'); steps(1); expect(h().mkey).toBe('hover'); until(() => { top = Math.max(top, h().z); if (h().z > 0) air++; return free(); }, 4); return { top, hits: runStats().direct.hits - n, air: air * STEP }; };
  it('up to 50 from the floor, held there, eight bursts down to the floor in front', () => {
    post(70); const r = rise(); expect(r.top).toBeCloseTo(50, 0); expect(r.hits).toBe(8); expect(r.air).toBeGreaterThan(1.1);
    again(); post(-40); expect(rise().hits).toBe(0); again(); post(150); expect(rise().hits).toBe(0);
  });
  it('from the air too: out of a jump, even one that has shot; no other skill starts up there, nor on the way down from it', () => {
    post(70); press('jump'); steps(6); press('hover'); steps(1); expect(h().mkey).toBe('hover'); until(() => h().mt > 0.3); expect(h().z).toBeCloseTo(50, 0); until(free);
    press('jump'); steps(8); press('atk'); until(() => h().mkey === 'air'); until(() => h().state === 'jump' && h().z > 0); press('hover'); steps(1); expect(h().mkey).toBe('hover'); until(free);
    press('jump'); steps(6); press('kick'); steps(1); expect(h().state).toBe('jump'); until(free); steps(30);
    press('hover'); until(() => h().mkey === 'hover' && h().mt > 0.92); press('kick'); steps(1); expect(h().mkey).toBe('hover'); expect(uses('kick')).toBe(0);
  });
  it('out of a 跃射 as it ends, no other skill either (review 204)', () => {
    for (const k of ['kick', 'scatter', 'grenade', 'fanfire', 'spinKick']) { again(); press('jump'); steps(8); press('atk'); until(() => h().mkey === 'air' && h().mt > 0.33); const n = uses(k); press(k); until(() => h().z <= 0 || uses(k) > n); expect(h().z, k).toBe(0); inp.buf = null; steps(1); until(free, 4); }
  });
  it('one at the feet is struck at any skill range', () => { setAttrs({ range: 10 }); again(); post(15); expect(rise().hits).toBe(8); setAttrs({ range: 0 }); });
  it('drifts the way held without turning, not in depth; 无敌 only as it leaves the floor', () => {
    press('hover'); steps(4); expect(statusOf(h())).toBe('inv'); inp.pad = { x: -1, y: 1, run: false }; until(() => h().mt > 0.25); expect(statusOf(h())).toBeNull(); const x = h().x, y = h().y; steps(20);
    expect((x - h().x) / (20 * STEP)).toBeCloseTo(70, 0); expect(h().face).toBe(1); expect(h().y).toBe(y); inp.pad = null;
  });
  it('over a boss\'s shock ring; standing, it lands', () => {
    const crossed = (up: boolean): boolean => {
      W.D.growth.dodge.min = 1; again(); const b = makeMon('boss', h().x + 90, 222, 'buck'); b.inv = 0; go(b, 'idle'); const ring = bossRing(b, W.D.bosses.buck.attacks.bigkeg);
      if (up) press('hover'); until(() => !!ring.dead || ring.hitHero, 3); return ring.hitHero;
    };
    expect(crossed(false)).toBe(true); expect(crossed(true)).toBe(false);
  });
  it('the info', () => { const T = tip('hover'); for (const l of ['双枪客的基础技能 · 枪术 · 物理', '在空中也能放。', '来源：黄铜大厅首领的星核', '无敌：0.02–0.14 秒']) expect(T).toContain(l); expect(T.some((l) => /^能用.+往前后飘。$/.test(l))).toBe(true); expect(T.some((l) => l.includes('往前后走'))).toBe(false); expect(T.some((l) => l.startsWith('子弹：58% × 8 段'))).toBe(true); });
});

describe('learning them', () => {
  it('手雷, 快枪, 滞空射击 with the first clears, 回旋踢射 at Lv 9; never the 剑士', () => {
    game.dojo = null; const has = (o: object): string[] => { Object.assign(save, newSave('gunner'), o); return ['grenade', 'fanfire', 'spinKick', 'hover'].filter(learned); };
    expect(has({ lv: 8, cleared: 0 })).toEqual([]); expect(has({ lv: 9, cleared: 0 })).toEqual(['spinKick']); expect(has({ lv: 4, cleared: 1 })).toEqual(['grenade']); expect(has({ lv: 8, cleared: 2 })).toEqual(['grenade', 'fanfire']); expect(has({ lv: 20, cleared: 5 })).toHaveLength(4);
    Object.assign(save, newSave(), { lv: 50, cleared: 5 }); expect(['grenade', 'fanfire', 'spinKick', 'hover'].filter(learned)).toEqual([]);
  });
  /** The steps up to version 5, BACKLOG 204's own (205's: gunner205.test.ts). */
  const TO5 = STEPS.slice(0, 5);
  const one = (s: object): Record<string, unknown> => (upgrade({ v: 4, slots: [s] }, 4, TO5).slots as Record<string, unknown>[])[0];
  it('补学: the 枪手 BACKLOG 203 stored finds them in the first empty slots and in `fresh`; read again, nothing more', () => {
    const r = JSON.parse((JSON.parse(fs.readFileSync('tests/fixtures/saves/v4.json', 'utf8')) as { storage: Record<string, string> }).storage['ember-trial-roster']), was = r.slots[0];
    expect([r.v, was.cls, was.cleared, was.lv]).toEqual([4, 'gunner', 2, 9]); expect(was.bar.filter(Boolean)).toEqual(['kick', 'scatter']);
    const now = upgrade(r, 4, TO5), s = (now.slots as typeof was[])[0], NEW = ['grenade', 'fanfire', 'spinKick'];
    expect(now.v).toBe(5); expect(s.bar.slice(0, 5)).toEqual(['kick', 'scatter', ...NEW]); expect(s.fresh).toEqual(NEW); expect({ ...s, bar: was.bar, fresh: was.fresh }).toEqual(was); expect(was.bar.filter(Boolean)).toHaveLength(2);
    expect(upgrade(now, 5, TO5)).toEqual(now); expect(keepsCopy(4, 5)).toBe(false);
    game.dojo = null; Object.assign(save, JSON.parse(JSON.stringify(s))); fixSave(); expect(save.bar).toEqual(s.bar); expect(save.fresh).toEqual(NEW);
  });
  it('補 only what is within reach; a full bar keeps its own; the 剑士 and an empty place stay as they were', () => {
    const bar = [...Array(14).fill(null)], g = { cls: 'gunner', lv: 3, cleared: 0, bar, fresh: [] }; expect(one(g)).toEqual(g); expect(one({ ...g, lv: 20, cleared: 5 }).fresh).toEqual(['grenade', 'fanfire', 'spinKick', 'hover']);
    const full = Array(14).fill('kick'); expect(one({ ...g, cleared: 1, bar: full })).toEqual({ ...g, cleared: 1, bar: full, fresh: ['grenade'] });
    const sw = { cls: 'swordsman', lv: 30, cleared: 7, bar, fresh: [] }; expect(one(sw)).toEqual(sw); expect(upgrade({ v: 4, slots: [null] }, 4).slots).toEqual([null]);
  });
});

describe('the bots', () => {
  it.each(['walk', 'fast'] as const)('the %s one uses all four on a pack, and shoots some of its 手雷', (style) => {
    overrideRandom(null); game.dojo = null; Object.assign(save, newSave('gunner'), { started: true, lv: 20, cleared: 5 }); fixSave(); fixSeed(4); resetRun(); bot.guard = true;
    for (const x of [430, 470, 520]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 30000; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); steps(60 * 30); setBot(false); for (const k of ['grenade', 'fanfire', 'spinKick', 'hover']) { expect(uses(k), k).toBeGreaterThan(0); expect(runStats().moves[k].dmg, k).toBeGreaterThan(0); }
  });
  it('the sequence bot of the 修炼场 casts all four, each with damage of its own', () => {
    startRun({ seq: ['grenade', 'atk', 'fanfire', 'spinKick', 'hover'], seconds: 15 }); steps(60 * 17);
    for (const k of ['grenade', 'fanfire', 'spinKick', 'hover']) { expect(uses(k), k).toBeGreaterThan(1); expect(runStats().moves[k].dmg, k).toBeGreaterThan(0); }
  });
});
