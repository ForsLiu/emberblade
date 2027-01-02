// BACKLOG 336 (docs/ART.md 宣判（336）, 末日审判（336）, 动作卡：剑盾): two cards, 末日审判's another for the 夜罚者, with its moment as the blade is down; all that is drawn thrown by nothing, within its few strokes; the more 罪状 the
// more names, the wider the blade, the more clefts; nothing round; the icon.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

let calls: [string, number[]][] = [];
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : (...a: number[]) => { calls.push([String(k), a]); return { addColorStop() {} }; }), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), P: await import('../../src/render/swordPose'), aw: await import('../../src/logic/awake'), la: await import('../../src/logic/sentence'), si: await import('../../src/logic/sins'), af: await import('../../src/logic/afflict'), ni: await import('../../src/logic/night'), R: await import('../../src/render/sentence'), hp: await import('../../src/render/heroPose') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rect(): void {} }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = 'judge'; M.st.game.atime += 5; M.st.W.ents = []; M.aw.resetAwake(); calls = []; });
let cast = 3360;
const hero = (move: object | null, mt = 0): Hero => { const h = { kind: 'hero', state: move ? 'move' : 'idle', x: 200, y: 222, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt, stun: 0, cast: ++cast, airAtk: false, move, mkey: move ? 'sentence' : null, inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {} } as unknown as Hero; M.st.W.hero = h; return h; };
const S = () => M.st.W.D.skills.sentence, out = (): MoveSpec => M.aw.unleashMove(S())!;

const foe = (x: number, sins = 5): Mon => { const m = { kind: 'golem', team: 1, x, y: 222, z: 0, w: 20, h: 40, hp: 1e6, maxHp: 1e6, state: 'idle', fx: {}, face: 1, pdef: 0, mdef: 0, lv: 1, cd: 9 } as unknown as Mon; M.st.W.ents.push(m); for (const s of M.si.SINS.slice(0, sins)) m.fx![s] = { time: 99, age: 1, n: 0, src: 'x', per: 0, pow: 1 }; return m; };
const ROUND = ['arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo'];

describe('宣判, 末日审判 drawn', () => {
  it('cards: the blow as the blade is down, for him and for the 夜罚者; his fist over his head before', () => {
    const t = S().unleash!.doom!.t, a = M.P.lineOf(hero(S()))!; expect(a.keys.every((q) => q.hit < 0)).toBe(true); expect(a.keys.at(-1)!.t).toBeLessThanOrEqual(S().dur);
    const one = (): string => { const b = M.P.lineOf(hero(out()))!; expect(b.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([t]); expect(b.strokes).toHaveLength(0); expect(b.keys.at(-1)!.t).toBeLessThanOrEqual(out().dur); return JSON.stringify(b.keys); }, himself = one();
    expect(himself).not.toBe(''); M.st.save.branch = 'judge'; M.si.setBox(100); const turn = hero(M.st.W.D.skills.avatar, 1); turn.mkey = 'avatar'; M.ni.burstStep(turn, M.st.W.D.skills.avatar, 1); expect(M.ni.nightOn()).toBe(true); expect(one()).not.toBe(himself); M.ni.resetNight();
  });
  it('the net: at most 25 strokes all through the state, with a crowd handing on to each other; gone after it', () => {
    hero(null); M.aw.awakeOpen('sentence'); const a = M.aw.awakeNow()!; a.time = a.left = 25; for (let i = 0; i < 30; i++) foe(100 + i * 9, i ? 0 : 5); let most = 0;
    for (let i = 0; i < 25 * 20 - 1; i++) { M.st.game.atime += 0.05; M.aw.awakeTick(0.05); if (i % 30 === 10) { for (const m of M.st.W.ents.slice(1)) (m as Mon).fx = {}; M.la.passSins(M.st.W.ents[0] as Mon, 'atk3', true); } M.la.sentenceTick(M.st.W.hero!); calls = []; M.R.drawSinNet(0); M.R.drawPassing(0); most = Math.max(most, calls.length); expect(calls.some(([k]) => ROUND.includes(k))).toBe(false); } expect(most).toBeGreaterThan(4); expect(most).toBeLessThanOrEqual(25);
    M.aw.resetAwake(); M.st.game.atime += 1; M.la.resetSentence(); calls = []; M.R.drawSinNet(0); M.R.drawSinNet(0); M.R.drawPassing(0); expect(calls).toHaveLength(0);
  });
  it('he falls with the state on: the net goes down into the floor in a fifth of a second', () => {
    hero(null); M.aw.awakeOpen('sentence'); M.aw.awakeNow()!.time = 25; M.aw.awakeNow()!.left = 20; M.R.drawSinNet(0); const h = M.st.W.hero!; h.dead = true; M.st.game.atime += 0.1; calls = []; M.R.drawSinNet(0); expect(calls.length).toBeGreaterThan(0); M.st.game.atime += 0.15; calls = []; M.R.drawSinNet(0); M.R.drawSinNet(0); expect(calls).toHaveLength(0);
  });
  it('末日审判: at most 45 strokes at any moment, nothing round; broken off it fades, then nothing is left', () => {
    for (const n of [0, 40]) { for (let i = 0; i < n; i++) foe(60 + i * 8); M.aw.awakeOpen('sentence'); for (let t = 0; t < 2.4; t += 0.02) { M.st.game.atime += 0.02; hero(out(), t); calls = []; M.R.drawDoom(0); expect(calls.length, `${n} ${t}`).toBeLessThanOrEqual(45); expect(calls.some(([k]) => ROUND.includes(k)), `${n} ${t}`).toBe(false); if (t > 0.5 && t < 2.2) expect(calls.length).toBeGreaterThan(3); } hero(null); M.st.game.atime += 0.3; calls = []; M.R.drawDoom(0); expect(calls).toHaveLength(0); }
  });
  it('the more, the more names, the wider, the more clefts', () => { expect([0, 5, 24, 30, 250].map(M.R.namesLit)).toEqual([0, 5, 24, 24, 24]); expect([0, 24, 30, 250].map(M.R.namesWhite)).toEqual([0, 0, 6, 24]); expect([0, 24, 250].map(M.R.bladeWide)).toEqual([28, 40, 52]); expect([0, 10, 250].map(M.R.clefts)).toEqual([3, 4, 8]); });
  it('nine knots, each where two chains cross; the icon; 破甲斩\'s wave', () => { expect(new Set(M.R.KNOTS.map(String)).size).toBe(9); expect(() => { M.R.sentenceIcon(10, 10, 2); M.R.drawSinCut({ t: 0.1, life: 0.5, face: 1, y: 222, z: 16, big: 1 } as never, 100); }).not.toThrow(); });
});
