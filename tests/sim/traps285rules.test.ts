// BACKLOG 285 (SPEC M10 总表, docs/CLASS.md 陷阱的规矩): 蛇吻, 撒沙 and 致盲, 捕兽夹, 箭雨 by real presses: whom they strike, who cannot turn and for how long, who treads on a trap and who does not.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict, has } from '../../src/logic/afflict';
import { behind, blinded } from '../../src/logic/back';
import { arrowsIn, beltNow, stuckIn } from '../../src/logic/knives';
import { throwAt, turnTo } from '../../src/logic/face';
import { holds, trapsNow } from '../../src/logic/traps';
import { smokeCrit } from '../../src/logic/smoke';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const K = DEFAULT_DATA.skills, TRAP = K.beartrap.trap!, BLIND = DEFAULT_DATA.status.blind, RAIN = K.arrowRain.rainOf!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!;
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(20); game.freeSkills = true; setHeroSw({ learnAll: true });
  for (const e of posts()) e.remove = true; run(STEP); Object.assign(h(), { x: 400, y: 236, face: 1 });
}
/** One that stands where it is put; `act`: it goes about its business. */
function foe(kind: MonKind, dx: number, bid?: string, act = false): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7, face: dx > 0 ? -1 : 1, foe: act ? undefined : { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp;
/** A trap laid and open, he himself well out of the way; its middle. */
function laid(): { x: number; y: number } { cast('beartrap'); until(() => trapsNow().length > 0); run(TRAP.set + 0.05); until(free); const q = trapsNow().at(-1)!; return { x: q.x, y: q.y }; }

beforeEach(() => { hall(); overrideRandom(() => 0.5); });
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('蛇吻', () => {
  it('out over the floor to it: a small blow, and the poison there has always been', () => {
    const m = foe('skeleton', 80), x = h().x; cast('fang'); until(() => lost(m) > 0); expect(h().x - x).toBeGreaterThan(20); expect(has(m, 'poison')).toBe(true); expect(m.fx!.poison!.time).toBeGreaterThanOrEqual(DEFAULT_DATA.status.poison.time); const hp = m.hp; run(1.1); expect(m.hp).toBeLessThan(hp); expect(runStats().moves.fang.dmg).toBeGreaterThan(0);
  });
  it('right up to one he stays on his side of it', () => { const m = foe('skeleton', 22); cast('fang'); until(free); expect(h().x).toBeLessThan(m.x); expect(lost(m)).toBeGreaterThan(0); });
});

describe('撒沙, 致盲', () => {
  it('everyone in his face; not those behind him, farther off or off the row', () => { const on = [foe('skeleton', 40), foe('skeleton', 85)], off = [foe('skeleton', -30), foe('skeleton', 130), foe('skeleton', 60)]; on[1].y -= 20; off[2].y -= 42; cast('sand'); until(free); expect(on.map((m) => has(m, 'blind'))).toEqual([true, true]); expect(off.map((m) => has(m, 'blind'))).toEqual([false, false, false]); });
  it('a small one does not turn for 4 s, an elite for half, a boss for 1.2 s, empty-handed; it still counts as blind for 4 s', () => {
    for (const [kind, bid, s, on] of [['skeleton', undefined, BLIND.time, BLIND.time], ['golem', undefined, BLIND.time * BLIND.elite, BLIND.time * BLIND.elite], ['boss', 'hawk', BLIND.boss, BLIND.time]] as const) {
      hall(); const m = foe(kind, 60, bid, true); m.stun = 0; cast('sand'); until(() => has(m, 'blind')); const k = m.fx!.blind!.time / (on as number); /* 信仰 */ h().x = m.x + 60; let t = 0; while (m.face === -1) { if (!has(m, 'blind')) break; tick(STEP); m.cd = 99; m.vx = 0; h().x = m.x + 60; t += STEP; } expect(t, kind).toBeGreaterThan(s * k - 0.3); expect(t, kind).toBeLessThan(s * k + 0.1); if (kind === 'boss') { expect(has(m, 'blind')).toBe(true); expect(blinded(m)).toBe(false); }
    }
  });
  it('from behind three blows in a row are all from behind, and a hit does not turn it', () => { const m = foe('skeleton', 50); cast('sand'); until(free); h().x = m.x + 30; h().face = -1; inp.held.atk = true; let hp = m.hp, n = 0; for (let i = 0; i < 200 && n < 3; i++) { const b = behind(m, h()); tick(STEP); if (m.hp < hp) { hp = m.hp; n++; expect(b).toBe(true); } } expect([n, m.face]).toEqual([3, -1]); });
  it.each([['imp', 160], ['golem', 180], ['wraith', 180]] as const)('%s really throws the way it faced, as far off as he is', (kind, d) => {
    const m = foe(kind, -100, undefined, true); m.face = -1; m.x = 520; h().x = 520 + d; for (let i = 0; i < 600 && !W.projs.some((p) => p.k === 'bomb'); i++) { afflict(m, 'blind', 'sand'); m.x = 520; h().x = 520 + d; if (m.state === 'idle' || m.state === 'walk') m.cd = 0; tick(STEP); }
    const p = W.projs.find((q) => q.k === 'bomb') as { tx: number } | undefined; expect(p, kind).toBeDefined(); expect(p!.tx).toBeLessThan(520 - d / 2); expect(m.face).toBe(-1);
  });
  it('it strikes, and throws, the way it faced; a boss turns to him for its blow', () => {
    const m = foe('skeleton', 50, undefined, true); afflict(m, 'blind', 'sand'); h().x = m.x + 40; m.cd = 0; until(() => m.state === 'wind'); expect(m.face).toBe(-1); const hp = h().hp; until(() => m.state === 'idle' || m.state === 'walk'); expect([h().hp, m.face]).toEqual([hp, -1]);
    const imp = foe('imp', 80); afflict(imp, 'blind', 'sand'); h().x = imp.x + 80; expect(throwAt(imp).x).toBe(imp.x - 80); h().x = imp.x - 80; expect(throwAt(imp).x).toBe(imp.x - 80);
    hall(); const b = foe('boss', 60, 'hawk', true); afflict(b, 'blind', 'sand'); h().x = b.x + 60; b.cd = 0; until(() => b.state === 'wind', 1); expect(b.face).toBe(1);
  });
});

describe('捕兽夹', () => {
  it('in front of him, open a moment later; who comes that near its middle is struck and held, no farther off; one trap, one foot', () => {
    const p = laid(); expect(p.x).toBeCloseTo(h().x + TRAP.ahead, 0); const m = foe('skeleton', 0), o = foe('skeleton', 0); Object.assign(o, { x: p.x + 60, y: p.y }); Object.assign(m, { x: p.x + TRAP.reach + 1, y: p.y }); run(0.1); expect([lost(m), trapsNow()[0].bit]).toEqual([0, null]);
    m.x = p.x + TRAP.reach - 1; run(STEP); expect(lost(m)).toBeGreaterThan(0); expect([has(m, 'bind'), has(o, 'bind'), trapsNow()[0].bit!.m === m]).toEqual([true, false, true]); const t = m.fx!.bind!.time; expect(t).toBeGreaterThanOrEqual(TRAP.hold!); o.x = p.x; run(0.5); expect(lost(o)).toBe(0); run(t); expect([has(m, 'bind'), trapsNow().length]).toEqual([false, 0]);
  });
  it('before it is open nobody treads on it', () => { const m = foe('skeleton', TRAP.ahead); cast('beartrap'); until(() => trapsNow().length > 0); run(TRAP.set - 0.05); expect(lost(m)).toBe(0); run(0.1); expect(lost(m)).toBeGreaterThan(0); });
  it('in the air, or lying there, no; on their feet again they do; run over in one stride they do too', () => {
    const p = laid(), m = foe('skeleton', 0); Object.assign(m, { ...p, z: 30, vz: 200 }); go(m, 'air'); run(0.1); expect(lost(m)).toBe(0); until(() => m.state === 'down'); m.x = p.x; run(0.3); expect(lost(m)).toBe(0); until(() => lost(m) > 0, 4);
    hall(); const q = laid(), w = foe('wolf', 0); Object.assign(w, { x: q.x + 18, y: q.y }); run(STEP); w.x = q.x - 18; run(STEP); expect(lost(w)).toBeGreaterThan(0);
    hall(); const r = laid(), far = foe('skeleton', 0); Object.assign(far, { x: r.x + 60, y: r.y }); run(STEP); far.x = r.x - 60; run(STEP); expect(lost(far)).toBe(0); // gone from there, not walked
  });
  it('it does not turn for it, him behind it', () => { const p = laid(), m = foe('skeleton', 0); Object.assign(m, { ...p, face: 1 }); h().x = p.x - 40; run(STEP); expect([lost(m) > 0, m.face, behind(m, h())]).toEqual([true, 1, true]); });
  it('one that has lost him in the smoke does not find him by it, and his sure crit is still to come', () => {
    const p = laid(); h().x = p.x - 10; const m = foe('skeleton', 0); Object.assign(m, { x: p.x + 40, y: p.y }); cast('smoke'); until(() => (m.lost?.left ?? 0) > 0); expect(smokeCrit()).toBe(true); const left = m.lost!.left, hp = m.hp; m.x = p.x; run(STEP); expect(m.hp).toBeLessThan(hp); expect(m.lost!.left).toBeGreaterThan(left - 0.1); expect(smokeCrit()).toBe(true);
  });
  it('an elite half as long; a boss not at all, but about to strike it is broken off; as wide as half their bodies', () => {
    const p = laid(), g = foe('golem', 0); Object.assign(g, p); run(STEP); expect(g.fx!.bind!.time).toBeLessThan(TRAP.hold!); expect(g.fx!.bind!.time).toBeGreaterThan(TRAP.hold! * 0.4);
    hall(); const q = laid(), b = foe('boss', 0, 'hawk'), wide = Math.max(TRAP.reach, b.w / 2); Object.assign(b, { x: q.x + wide + 1, y: q.y, foe: undefined }); go(b, 'wind'); b.mv = 'sweep'; tick(STEP); expect(lost(b)).toBe(0); b.x = q.x + wide - 1; tick(STEP); expect([lost(b) > 0, b.state, has(b, 'bind')]).toEqual([true, 'interrupted', false]); run(0.6); expect(trapsNow()).toEqual([]);
  });
  it('by a wall, and by a shut door, it lies where it can be trodden on', () => { for (const [x, f] of [[20, -1], [DOOR_STOP, 1]] as const) { hall(); Object.assign(h(), { x, face: f }); const p = laid(); expect(p.x).toBeGreaterThanOrEqual(14); expect(p.x).toBeLessThanOrEqual(DOOR_STOP); const m = foe('skeleton', 0); Object.assign(m, p); run(0.1); expect(lost(m)).toBeGreaterThan(0); } expect(ROOM.w).toBeGreaterThan(DOOR_STOP); });
  it('he treads on his own unharmed, nothing of his sets it off; nobody comes: it goes by itself', () => { const p = laid(), hp = h().hp; h().x = p.x; run(0.2); inp.held.atk = true; run(1); inp.held.atk = false; expect([h().hp, trapsNow().length, trapsNow()[0].bit]).toEqual([hp, 1, null]); run(TRAP.time - trapsNow()[0].t - 0.1); expect(trapsNow()).toHaveLength(1); run(0.2); expect(trapsNow()).toEqual([]); });
  it('thirty at once, each its own; one that falls in one is let go of', () => {
    const p = laid(); for (let i = 0; i < 29; i++) { Object.assign(h(), { x: 100 + (i % 10) * 80, y: 200 + Math.floor(i / 10) * 25, face: 1 }); laid(); } expect(trapsNow()).toHaveLength(30); expect(p.y).toBeGreaterThan(0);
    const all = [...trapsNow()], ms = all.map((q) => Object.assign(foe('skeleton', 0), { x: q.x, y: q.y })); run(STEP); expect(ms.every((m) => lost(m) > 0 && has(m, 'bind'))).toBe(true); expect(all.every(holds)).toBe(true); ms[0].hp = 0; ms[0].dead = true; run(TRAP.hold! + 1.5); expect(trapsNow()).toEqual([]);
  });
it('left behind with the room, and gone with another class', () => { laid(); setClass('swordsman'); expect(trapsNow()).toEqual([]); hall(); laid(); game.dojo = null; enterRoom(0); expect(trapsNow()).toEqual([]); });
});

describe('箭雨', () => {
  it('where most of them stand: ten, each stays in whom it strikes, none off the belt', () => {
    const pack = [foe('skeleton', 170), foe('skeleton', 200), foe('skeleton', 230)], alone = foe('skeleton', 20), behindHim = foe('skeleton', -60); alone.y -= 45; cast('arrowRain'); const t0 = until(() => pack.some((m) => lost(m) > 0)); expect(t0).toBeCloseTo(RAIN.t + RAIN.fall, 1); run(RAIN.time + 0.2);
    expect(pack.every((m) => lost(m) > 0 && stuckIn(m) > 0)).toBe(true); expect([lost(alone), lost(behindHim)]).toEqual([0, 0]); expect(pack.flatMap(arrowsIn).every(Boolean)).toBe(true); expect(beltNow()).toMatchObject({ left: 6, own: 0 }); expect(runStats().moves.arrowRain.uses).toBe(1);
  });
  it('one alone takes about half of them; 拧刀 draws the arrows out as it does 飞刀', () => {
    setAttrs({ patk: 1000 }); const m = foe('skeleton', 150); cast('arrowRain'); run(RAIN.t + RAIN.time + 0.1); const n = stuckIn(m); expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(8); m.x = h().x + 30; for (const k of ['atk1', 'atk2', 'atk3']) { press('atk'); until(() => h().mkey === k); until(() => h().state !== 'move' || h().mt >= h().move!.cancel); } expect([stuckIn(m), runStats().branch.pulled]).toEqual([0, n]);
  });
  it('nobody there: it comes down ahead all the same', () => { cast('arrowRain'); until(() => W.projs.some((p) => p.k === 'arrows')); const p = W.projs.find((q) => q.k === 'arrows')!; expect(p.x).toBeCloseTo(h().x + RAIN.plain, 0); run(3); expect(W.projs).toEqual([]); });
});

it('another class turns the blind as anybody', () => { const m = foe('skeleton', 50); afflict(m, 'blind', 'sand'); save.cls = 'swordsman'; turnTo(m, 1, 'look'); expect(m.face).toBe(1); hitTarget(h(), m, { mult: 1 }, m.x - 10, 'atk1'); expect(m.face).toBe(-1); });
it('what the skill page says comes from the data', () => {
  const say = (k: string): string => skillInfo(k)!.lines.map((l) => l.text).join('\n');
  for (const [k, ws] of Object.entries({ fang: ['毒牙的基础技能 · 匕首 · 物理', '来源：升到 Lv 6 学会', '伤害：110%', '中毒：每跳'], sand: ['毒牙的基础技能 · 暗器 · 物理', '沙子：60%', '致盲：转不了身，背一直露着。', '首领只有 1.'], beartrap: ['猎人的基础技能 · 陷阱 · 物理', '留 25 秒', '夹子：260%', '踩中就夹住 ', '首领夹不住，弱点亮着时能打断。'], arrowRain: ['猎人的基础技能 · 弓 · 物理', '箭：80% × 10 段', '打中的，身上插一支箭。'] })) for (const w of ws) expect(say(k), k).toContain(w);
});
it.each([24, 45, 55, 70])('蛇吻 from %d px off ends in front of a small one and a boss, near enough to go on', (d) => { for (const bid of [undefined, 'hawk']) { hall(); const m = foe(bid ? 'boss' : 'skeleton', d + (bid ? 12 : 0), bid); cast('fang'); until(free); expect(lost(m)).toBeGreaterThan(0); expect(m.x - h().x - m.w / 2, String(bid)).toBeGreaterThan(4); } });
it('blinded with him behind it, it does not walk backwards; with him in front it comes on', () => { const m = foe('skeleton', 60, undefined, true); afflict(m, 'blind', 'sand'); h().x = m.x + 150; const x = m.x; run(1); expect([m.x, m.face]).toEqual([x, -1]); h().x = m.x - 150; run(0.5); expect(m.x).toBeLessThan(x - 5); });
it('every monster and boss has its eyes written down', () => { expect(Object.keys(DEFAULT_DATA.view.eyes).sort()).toEqual([...Object.keys(DEFAULT_DATA.monsters), ...Object.keys(DEFAULT_DATA.bosses)].sort()); });
