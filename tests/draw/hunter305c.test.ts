// BACKLOG 305c: the 猎人's pictures put right (thrown back by his own bow, the bow the more bent the farther it is drawn, 追星's tails without a gap, 罗网's weights hanging, numbers clear of the antlers, a pot going up in tongues and sherds)
// and 你的影子's of the 刺客's skills (each branch with its own in hand, room between the circles of 箭雨, 爆炸陷阱 beside him it is meant for).
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon, Num } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

let rects: [string, number, number, number, number][] = [], style = '';
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : k === 'fall' ? () => way : k === 'fillRect' ? (...q: [number, number, number, number]) => { rects.push([style, ...q]); } : k === 'fill' ? (p?: { r?: [number, number, number, number][] }) => { for (const q of p?.r ?? []) rects.push([style, ...q]); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') style = String(v); return true; } });
let way: [number, number] = [0, 1];
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ C: await import('../../src/render/chase'), O: await import('../../src/render/hunterOutfit'), K: await import('../../src/render/epicKnives'), H: await import('../../src/render/hunterGear'), A: await import('../../src/render/hunterArts'), S: await import('../../src/render/numSpread'), I: await import('../../src/render/shadowKnives'), P: await import('../../src/render/swordPose'), L: await import('../../src/logic/hunterGear'), Q: await import('../../src/logic/traps'), U: await import('../../src/logic/hunt'), aw: await import('../../src/logic/awake'), sk: await import('../../src/logic/skillInfo'), batch: await import('../../src/render/batch'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), M: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { r: number[][] = []; rect(...q: number[]): void { this.r.push(q); } moveTo() {} ellipse() {} }); M = await load(); });
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', team: 0, state: 'idle', mkey: null, move: null, x: 300, y: 230, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: 7, airAtk: false, inv: 0, hitDone: new Set(), once: new Set(), hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;
const foe = (x: number): Mon => { const m = M.M.makeMon('skeleton', x, 230); Object.assign(m, { state: 'idle', inv: 0, hp: 1e6, maxHp: 1e6 }); M.st.W.ents.push(m); return m; };
const seen = (f: () => void): typeof rects => { rects = []; f(); M.batch.flush(M.gfx.g); return rects; };
const wear = (n: string): void => { const { save, W } = M.st, id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; };
beforeEach(() => { const { W, save, game } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave('assassin'), { lv: 40, branch: 'hunter' }); game.atime = 50; W.ents = []; W.nums = []; W.projs = []; W.parts = []; W.hero = hero(); way = [0, 1]; M.Q.resetTraps(); M.L.resetHunterGear(); M.U.resetHunt(); });

describe('猎人 (BACKLOG 305c)', () => {
  it('终猎 throws him up and back and he is home before it ends; a 蓄力射击 a step; nothing else moves him', () => {
    const S = M.st.W.D.skills.hunt, m = M.aw.unleashMove(S)!, at = (mt: number): Hero => hero({ state: 'move', mkey: 'hunt', move: m, mt }), t = S.unleash!.last!.t, all = [...Array(220)].map((_, i) => M.C.thrownBack(at(i / 100)));
    expect(all.slice(0, t * 100 + 9).every((q) => !q)).toBe(true); expect(Math.max(...all.map((q) => q?.up ?? 0))).toBeGreaterThanOrEqual(14); expect(Math.max(...all.map((q) => q?.back ?? 0))).toBe(14); expect(M.C.thrownBack(at(S.unleash!.cancel!))!.back).toBe(0); expect(all.at(-1)!.back).toBe(0);
    const F = M.st.W.D.skills.fullDraw, f = { ...F, hits: [{ ...F.release!.beam }] } as unknown as MoveSpec; expect(M.C.thrownBack(hero({ state: 'move', mkey: 'fullDraw', move: f, mt: 0.1 }))!.back).toBe(6); expect(M.C.thrownBack(hero({ state: 'move', mkey: 'fullDraw', move: f, mt: 0.39 }))!.back).toBe(0); expect(M.C.thrownBack(hero({ state: 'move', mkey: 'roll', move: F as unknown as MoveSpec, mt: 0.1 }))).toBeNull();
  });
  it('终猎 may be cut short once he is down on his knee, never before; every other 解放 only at its end', () => { for (const [k, s] of Object.entries(M.st.W.D.skills)) if (s.unleash) { const u = M.aw.unleashMove(s)!; if (k === 'hunt') { expect(u.cancel).toBeGreaterThan(s.unleash.last!.t + 0.46); expect(u.cancel).toBeLessThan(u.dur); } else expect(u.cancel, k).toBe(u.dur); } });
  it('the bow: half drawn and full are two shapes', () => { const deep = (pull: number): number => { const l = seen(() => M.O.longBow(pull)).filter(([c]) => c === '#9a7044' || c === '#7a4a2a').map(([, , y]) => y); return Math.max(...l) - Math.min(...l); }; expect(deep(11)).toBeGreaterThan(deep(1) + 1); expect(deep(22)).toBeGreaterThan(deep(11) + 2); });
  it('罗网: whichever way the bow is held its weights hang below its ends', () => {
    wear('罗网'); const lead = (): [number, number][] => seen(() => M.O.longBow(0, false, undefined, M.K.epicBow())).filter(([, , , w, h]) => w === 3 && h === 3).map(([, x, y]) => [x, y]); const flat = lead(); way = [-1, 0]; const up = lead(); // (upright: down the screen is back along the bow)
    expect(flat).toHaveLength(2); expect(up).toHaveLength(2); expect(Math.min(...flat.map(([, y]) => y))).toBeGreaterThan(Math.max(...up.map(([, y]) => y))); expect(up.map(([x]) => x).sort((a, b) => a - b)[0]).toBeLessThan(-15);
  });
  it("追星's tail has no gap in it at full speed", () => {
    const S = M.st.W.D.epics.starChaser as never, was = [...Array(12)].map((_, i) => ({ x: 400 - i * 16, y: 230 })); (M.L.starsNow() as unknown[]).push({ E: S, H: {}, x: 416, y: 230, z: 26, dir: 0, left: 99, t: 1, x0: 0, src: '', cast: 1, hit: new Set(), was });
    const lit = new Set<number>(); for (const [c, x, , w] of seen(() => M.H.drawHunterGear(0))) if (['#fff6d8', '#ffd36b', '#b98f4a'].includes(c)) for (let i = 0; i < w; i++) lit.add(x + i); for (let x = 400 - 11 * 16 + 4; x < 398; x++) expect(lit.has(x), String(x)).toBe(true);
  });
  it('a number over the 猎物 comes up clear of the antlers, over anybody else where it was', () => { const a = foe(330), b = foe(400); M.U.mark(a); const n = (ref: Mon): Num => ({ kind: 'dmg', v: '12', x: ref.x, y: ref.y, z: ref.h, t: 0, ref }) as unknown as Num; expect(M.S.overIcons(n(a)) - M.S.overIcons(n(b))).toBeGreaterThanOrEqual(13); });
  it('a pot going up: no round lump of fire, sherds of clay over it', () => { M.st.game.atime = 60; (M.Q.boomsNow() as unknown[]).push({ x: 300, y: 230, r: 58, ry: 23, at: 59.88 }); const l = seen(() => M.A.drawHunterArts(0)); expect(l.filter(([c]) => c === '#b5663a' || c === '#7a3f26').length).toBeGreaterThan(20); expect(l.some(([c]) => c === '#8a2f14')).toBe(false); });
  it('the words: how long a trap holds, the net, the small ones; when an 觉醒技 is 无敌', () => {
    const t = (k: string): string => M.sk.skillInfo(k as never)!.lines.map((l) => l.text).join('\n'); expect(t('beartrap')).toMatch(/踩中就夹住 1\.\d+ 秒，精英 0\.\d+ 秒。/); expect(t('beartrap')).not.toContain('网罩住'); expect(t('arrowRain')).not.toContain('小夹子留'); expect(t('hunt')).toContain('无敌：开启时 0–0.6 秒');
    wear('罗网'); for (const n of ['灰林猎人的皮斗篷', '灰林猎人的鹿皮裤', '灰林猎人的毡帽', '灰林猎人的软皮靴', '灰林猎人的护指']) wear(n); expect(t('beartrap')).toMatch(/弹出的网罩住 1\.\d+ 秒，精英 0\.\d+ 秒。/); expect(t('arrowRain')).toMatch(/小夹子留 4 秒，夹住 0\.4\d* 秒，精英 0\.2\d* 秒。/);
  });
});

describe('你的影子 with the 刺客\'s (BACKLOG 305c)', () => {
  const boss = (over: object = {}): Mon => ({ kind: 'boss', bid: 'shadow', state: 'idle', mv: '', st: 0, phase: 1, x: 400, y: 230, z: 0, face: -1, mk: [], ...over }) as unknown as Mon;
  it('箭雨: he has room between any two circles', () => { const A = M.st.W.D.bosses.shadow.copies!.arrowRain, xs = A.marks!.map(([x]) => x).sort((a, b) => a - b); for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1] - 2 * A.radius!).toBeGreaterThanOrEqual(16); });
  it('at rest: a bow with no string, two straight blades with chains, two bent ones: three pictures', () => {
    const pic = (br: string): string => { M.st.save.branch = br as never; const k = M.I.knifeFor('', boss()); return JSON.stringify(seen(() => { M.I.inkKnife(k); if (k === 10) M.I.inkOff(); })); }, l = ['raven', 'venom', 'hunter'].map(pic); expect(new Set(l).size).toBe(3); M.st.save.branch = 'hunter'; expect(M.I.knifeFor('', boss())).not.toBe(M.I.knifeFor('brand', boss({ mv: 'brand', state: 'wind' })));
  });
  it('扫腿: as it strikes the wind of it is before him and behind, as far as its box', () => { const A = M.st.W.D.bosses.shadow.copies!.sweep, [lo, hi] = A.box!, rx = (hi - lo) / 2 - 3; for (const st of [A.hitAt! + 1 / 120, A.hitAt! + 1 / 60, A.hitAt! + 1 / 30]) { const [a, b] = M.I.sweepArc(boss({ mv: 'sweep', state: 'act', st })), xs = [...Array(60)].map((_, i) => rx * Math.cos(a + ((b - a) * i) / 59)); expect(Math.min(...xs), String(st)).toBeLessThan(lo + 8); expect(Math.max(...xs), String(st)).toBeGreaterThan(hi - 8); } });
  it('扫腿: coiled before it, the leg out ahead when it is done', () => { const p = (over: object, struck: boolean) => { const q = { lean: 0, legA: 0, legB: 0 } as never as { legA: number }; M.I.knifeCopyPose(boss({ mv: 'sweep', ...over }), q as never, struck); return q.legA; }; expect(p({ state: 'wind', st: 0.4 }, false)).toBeLessThan(-12); expect(p({ state: 'recover', st: 0.1 }, true)).toBe(21); });
});
