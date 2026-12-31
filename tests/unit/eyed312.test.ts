// BACKLOG 312 (SPEC M11 2. and 验收 看准): before a boss, whoever stands still is marked and every blow hurts more; only his own steps, a jump, a 后跳, a 前滚翻, a 完美格挡 shake it off.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { directDmg, monTerms } from '../../src/logic/damage';
import { eyedNow, eyedStep, eyedUp, shakeOff, stoodFor, walked } from '../../src/logic/eyed';
import { hitTarget, go, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo } from '../../src/logic/dojo';
import { inp, press, type Action } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { placeNew } from '../../src/logic/skillbar';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { runStats } from '../../src/logic/stats';
import { statusInfo } from '../../src/logic/statusInfo';
import { setBot } from '../../src/logic/bot';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.hero.eyed, WAIT = E.after;
/** In 老霍克's room: he stands far off and does nothing unless told to. */
function room(cls = 'swordsman', lv = 40, kind: 'boss' | 'skeleton' = 'boss'): Mon {
  endDojo(); setBot(false); hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(cls), { started: true, lv }); save.flags.awakened = true; fixSave(); fixSeed(1); resetRun();
  Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); inp.held = {}; game.wave = 0; W.ents = []; const b = makeMon(kind, 900, 222, 'hawk'); b.inv = 0; b.hp = b.maxHp = 1e9; go(b, 'idle'); b.cd = 1e9; W.ents.push(b); if (kind === 'boss') game.boss = b;
  Object.assign(W.hero!, { x: 400, y: 222, face: 1, hp: 1e6, maxHp: 1e6 }); return b;
}
/** `s` s with him held where he is (a boss would walk up). */
const run = (s: number, b?: Mon, each?: () => void): void => { for (let i = 0; i < Math.round(s / STEP); i++) { if (b) Object.assign(b, { x: 900, y: 222, cd: 1e9 }); game.freeze = 0; each?.(); inp.bufT = inp.buf ? game.atime : inp.bufT; tick(STEP); } };
/** He is of branch `br` and has skill `k` at hand. */
const know = (br: string, k: string): void => { save.branch = br as never; save.cleared = 11; if (!save.bar.includes(k)) save.bar[13] = k; W.hero!.mp = W.hero!.maxMp; };
const marked = (cls?: string): Mon => { const b = room(cls); run(WAIT + 2, b); expect(eyedUp()).toBeGreaterThan(E.per * 1.8); return b; };
afterEach(() => { endDojo(); setBot(false); fixSeed(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); inp.held = {}; Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('standing', () => {
  it('nothing before its time, then so much a second, with no end to it', () => {
    const b = room(); run(WAIT - 0.1, b); expect(eyedUp()).toBe(0); expect(eyedNow()).toBeNull();
    run(1.1, b); expect(eyedUp()).toBeCloseTo(E.per, 1); run(40, b); expect(eyedUp()).toBeCloseTo(41 * E.per, 1); expect(statusInfo({ id: 'eyed' })!.lines[0].text).toContain(`${Math.round(eyedUp() * 100)}%`);
  });
  it('the blow is worth so much more, in the one formula, whoever deals it in that room; the hero is counted', () => {
    const b = marked(), up = eyedUp(), a = { team: 1 as const, atk: 1000, lv: 40, hit: 1e9 }, t = monTerms(a, 1), hp = W.hero!.hp; expect(t.up).toBe(up);
    hitTarget(a, W.hero, { mult: 1 }, 500); const took = hp - W.hero!.hp; expect(took).toBe(directDmg(t)); expect(took / directDmg({ ...t, up: 0 })).toBeCloseTo(1 + up, 1);
    expect(monTerms(a, 1, b).up).toBe(0); // (his own things that strike a monster are none of it)
    expect(runStats().branch).toMatchObject({ struck: 1, eyedHits: 1 }); expect(runStats().branch.eyedMax).toBeCloseTo(up);
  });
  it('水晶 full still takes its half of it', () => {
    marked('mage'); const h = W.hero!; for (let i = 0; i < 40; i++) hitTarget(h, game.boss!, { mult: 0.01 }, h.x, 'atk1', 1000 + i);
    const a = { team: 1 as const, atk: 1000, lv: 40, hit: 1e9 }, hp = h.hp, full = directDmg(monTerms(a, 1)); hitTarget(a, h, { mult: 1 }, 500); expect((hp - h.hp) / full).toBeCloseTo(0.5, 1);
  });
  it('speaks of 完美格挡 only once he has learned it', () => { marked(); const said = (): boolean => statusInfo({ id: 'eyed' })!.lines.some((l) => l.text === '完美格挡也算。'); expect(said()).toBe(true); save.flags.awakened = false; expect(said()).toBe(false); });
  it('格挡 held still takes its share of it, and is no way out of it', () => {
    const b = marked(); if (!save.bar.includes('guard')) placeNew('guard'); inp.held.guard = true; press('guard'); run(1, b); const h = W.hero!; expect(h.state).toBe('guard'); const up = eyedUp(); expect(up).toBeGreaterThan(0);
    const a = { team: 1 as const, atk: 1000, lv: 40, hit: 1e9 }, hp = h.hp, full = directDmg(monTerms(a, 1)); hitTarget(a, h, { mult: 1 }, 500); expect(hp - h.hp).toBe(Math.round(full * W.D.skills.guard.guard!.take)); expect(eyedUp()).toBe(up);
  });
  it('says it once, over the hero', () => { marked(); expect(save.flags.seen.filter((k) => k === 'boss.eyed')).toHaveLength(1); });
  it('only before a boss: not in a room of small ones, not in the 修炼场; a new boss counts from nothing', () => {
    const m = room('swordsman', 40, 'skeleton'); run(WAIT + 3, m); expect(eyedUp()).toBe(0);
    startDojo('title', true); const d = makeMon('boss', 900, 222, 'hawk'); go(d, 'idle'); d.cd = 1e9; W.ents.push(d); run(WAIT + 3, d); expect(eyedUp()).toBe(0);
    const b = marked(); b.dead = true; expect(eyedUp()).toBe(0); const c = makeMon('boss', 900, 222, 'hawk'); go(c, 'idle'); W.ents = [c]; run(0.1, c); expect(eyedUp()).toBe(0);
  });
  it.each(['seated', 'pause', 'interrupted', 'bent', 'form'])('the boss %s: the clock stands', (state) => { const b = marked(), up = eyedUp(), s = b.state; b.state = state; for (let i = 0; i < 60; i++) eyedStep(W.hero!, STEP); expect(eyedUp()).toBe(up); expect(stoodFor()).toBe(0); b.state = s; for (let i = 0; i < 60; i++) eyedStep(W.hero!, STEP); expect(eyedUp()).toBeCloseTo(up + E.per); });
  it.each(['hurt', 'air', 'down', 'getup'])('the hero %s: the clock stands, and he is not free of it', (state) => { marked(); const up = eyedUp(), h = W.hero!; h.state = state as typeof h.state; for (let i = 0; i < 60; i++) eyedStep(h, STEP); expect(eyedUp()).toBe(up); });
});

describe('shaking it off', () => {
  const R = E.ring, DEEP = E.ring * E.deep;
  it.each([['along', 1, 0, false, R], ['at a run', 1, 0, true, R], ['up', 0, -1, false, DEEP], ['down', 0, 1, false, DEEP]])('walking out of the ring: %s', (_, ax, ay, fast, far) => {
    const b = marked(), h = W.hero!, x = h.x, y = h.y; inp.pad = { x: ax, y: ay, run: fast }; let i = 0; for (; i < 120 && eyedUp() > 0; i++) { const q = eyedNow()!; expect([q.x, q.y]).toEqual([expect.closeTo(x), expect.closeTo(y)]); run(STEP, b); }
    const went = Math.abs(h.x - x) + Math.abs(h.y - y); expect(went).toBeGreaterThan(far); expect(went).toBeLessThan(far + 4); expect(stoodFor()).toBe(0);
  });
  it('to and fro inside it does nothing, however long', () => { const b = marked(), h = W.hero!, x = h.x; let up = eyedUp(), way = 1; for (let i = 0; i < 600; i++) { if ((h.x - x) * way > R * 0.7) way = -way; inp.pad = { x: way, y: 0, run: false }; run(STEP, b); expect(eyedUp()).toBeGreaterThan(up); up = eyedUp(); } });
  it('against a wall he is not out of it by leaning on the key', () => { const b = marked(), h = W.hero!; h.x = 14; inp.pad = { x: -1, y: 0, run: false }; run(3, b); expect(eyedUp()).toBeGreaterThan(E.per * 4); });
  it.each([['jump'], ['back'], ['roll']] as [Action][])('%s', (k) => { const b = marked(); press(k); run(STEP * 2, b); expect(eyedUp()).toBe(0); expect(stoodFor()).toBeLessThan(0.1); run(WAIT + 1.5, b); expect(eyedUp()).toBeGreaterThan(0); });
  it('a 完美格挡', () => { const b = marked(); if (!save.bar.includes('guard')) placeNew('guard'); inp.held.guard = true; press('guard'); run(STEP * 2, b); expect(W.hero!.state).toBe('guard'); expect(eyedUp()).toBeGreaterThan(0); hitTarget({ team: 1, atk: 100, lv: 40, hit: 1e9 }, W.hero, { mult: 1 }, 500); expect(runStats().guard.perfect).toBe(1); expect(eyedUp()).toBe(0); });
  it('walking and shooting (边走边射) does; the same shots standing do not', () => {
    const go2 = (ay: number): number => { const b = marked('gunner'); know('cannon', 'gatling'); press('gatling'); inp.held.gatling = true; run(0.4, b); expect(W.hero!.mkey).toBe('gatling'); inp.pad = { x: ay, y: 0, run: false }; run(1.4, b); expect(W.hero!.mkey).toBe('gatling'); return eyedUp(); };
    expect(go2(0)).toBeGreaterThan(0); expect(go2(1)).toBe(0);
  });
});

describe('what carries him takes the ring along', () => {
  it.each(['swordsman', 'gunner', 'mage', 'assassin'])('%s: 普攻 held for a minute, no way key touched: not once', (cls) => {
    const b = room(cls), h = W.hero!; b.hp = b.maxHp = 1e9; inp.held.atk = true; let up = 0, far = 0; const x = h.x;
    for (let i = 0; i < 3600; i++) { if (i % 300 === 0 && cls === 'assassin') h.x = x; /* (the wall would stop him) */ run(STEP, b); far = Math.max(far, Math.abs(h.x - x)); expect(eyedUp()).toBeGreaterThanOrEqual(up); up = eyedUp(); if (up) { const q = eyedNow()!; expect(q.x).toBeCloseTo(h.x); expect(q.y).toBeCloseTo(h.y); } }
    expect(up).toBeGreaterThan(50 * E.per); if (cls === 'assassin') expect(far, 'he did dart along').toBeGreaterThan(E.ring * 2);
  });
  it.each([['assassin', 'raven', 'slipBehind'], ['swordsman', 'saint', 'draw'], ['swordsman', 'blood', 'bloodRush'], ['mage', 'element', 'blink']])('%s %s: %s', (cls, branch, k) => {
    const b = marked(cls), h = W.hero!, x = h.x, up = eyedUp(); know(branch, k); b.x = 520; press(k as Action); let far = 0; for (let i = 0; i < 90; i++) { b.cd = 1e9; b.x = 520; game.freeze = 0; tick(STEP); far = Math.max(far, Math.abs(h.x - x)); }
    expect(far, 'it carried him').toBeGreaterThan(E.ring); expect(eyedUp()).toBeGreaterThan(up); expect(eyedNow()!.x).toBeCloseTo(h.x);
  });
  it('thrown by a blow', () => { const b = marked(), h = W.hero!, x = h.x; hitTarget({ team: 1, atk: 1, lv: 40, hit: 1e9 }, h, { mult: 1, lift: 300, knock: 400 }, 500); const up = eyedUp(); run(1.2, b); expect(Math.abs(h.x - x)).toBeGreaterThan(E.ring); expect(eyedUp()).toBeGreaterThanOrEqual(up); expect(eyedNow()!.x).toBeCloseTo(h.x); });
  it('half way out, then thrown: it keeps its place beside him', () => { marked(); const h = W.hero!; walked(h, 0, 0); inp.pad = { x: 1, y: 0, run: false }; run(0.2, game.boss!); inp.pad = null; const d = h.x - eyedNow()!.x; expect(d).toBeGreaterThan(10); h.x += 100; expect(h.x - eyedNow()!.x).toBeCloseTo(d); shakeOff(h); expect(eyedUp()).toBe(0); });
});

it('the bots walk out of it before he looks: hardly ever marked in a minute, both ways', () => {
  for (const style of ['walk', 'fast'] as const) { const b = room(); b.cd = 0; game.god = true; setBot(true, style); let most = 0; for (let i = 0; i < 3600; i++) { tick(STEP); most = Math.max(most, eyedUp()); } expect(most, style).toBeLessThan(0.2); setBot(false); }
});
