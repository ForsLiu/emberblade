// BACKLOG 291 (docs/ART.md 套装和史诗的特效·刺客的): the moves the 通用防具套 make of a 刺客's have a card of their own where they need one; everything drawn at every moment of them, no picture ever throws.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'getTransform' ? (() => ({ e: 0, f: 0 })) : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), P: await import('../../src/render/swordPose'), C: await import('../../src/render/knifeCards'), R: await import('../../src/render/knifeSets'), sh: await import('../../src/render/shade'), K: await import('../../src/render/knives'), F: await import('../../src/render/setForms'), T: await import('../../src/render/setTrails'), L: await import('../../src/logic/knifeSets'), dj: await import('../../src/logic/dojo'), fl: await import('../../src/logic/flow'), I: await import('../../src/logic/input'), sm: await import('../../src/logic/setMoves') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('Path2D', class { rect(): void {} moveTo(): void {} ellipse(): void {} }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { const { W, save } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); save.cls = 'assassin'; save.branch = null; });
let cast = 0;
const hero = (over: Partial<Hero>): Hero => ({ kind: 'hero', state: 'move', x: 300, y: 220, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, inv: 0, hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;

describe('刺客 in the 通用防具套, drawn', () => {
  it('the call and the finisher are cards of their own, at the moments of the data; 乱刺 with no last stab ends with its many', () => {
    const B = M.st.W.D.sets, f = B.ash.byCls!.assassin.bonus['5']!.finish!, c = M.C.KNIFE_CARDS, call = B.nightwatch.byCls!.assassin.bonus['5']!.plant!.call; expect(c.finish.heavy).toBe(true); expect(c.finish.keys.find((q) => q.hit)!.t).toBe(f.pull.time); expect(c.call.keys.find((q) => q.hit)!.t).toBe(call.t); expect(c.call.keys.at(-1)!.t).toBeLessThanOrEqual(call.dur);
    for (const [k, kind, dur] of [['jabs', 'finish', f.dur], ['knifeFan', 'call', call.dur]] as const) { const h = hero({ mkey: k, mt: 0.1, move: { dur, cancel: dur, ...(kind === 'finish' ? { hits: [{ t: f.pull.time, box: f.box }] } : {}), setFx: { kind } } as unknown as MoveSpec }); expect(M.C.knifeCard(h, k)).toBe(kind); expect(M.P.lineOf(h)!.keys.some((q) => q.hit === 0)).toBe(true); }
    const d = M.L.knifeForm(B.ash.byCls!.assassin.bonus['5']!, M.st.W.D.skills.jabs as unknown as MoveSpec), L = M.P.lineOf(hero({ mkey: 'jabs', move: d, mt: 0.3 }))!; expect(L.keys.length).toBeGreaterThan(12); expect(L.keys.at(-1)!.t).toBeLessThanOrEqual(d.dur);
  });
  it('every card of theirs is written in docs/ART.md', async () => { const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'), src = fs.readFileSync('src/render/knifeCards.ts', 'utf8'); for (const n of ['call', 'finish']) { const line = src.split('\n').find((l) => l.startsWith(`  ${n}: lit(`))!; for (const [, c] of line.matchAll(/'(0\.[^']+)'/g)) expect(doc, c).toContain(c.replace('!', '')); } });
  it('every moment of all four is drawn, turned one way or the other, on every branch', () => {
    const { W, save, game } = M.st;
    for (const b of [null, 'raven', 'venom', 'hunter'] as const) for (const [id, k] of [['nightwatch', 'knifeFan'], ['ash', 'jabs'], ['brass', 'smoke'], ['dawn', 'sweep']] as const) {
      M.dj.endDojo(); W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave(), { started: true }); M.fl.startDojo('town', true); M.dj.setClass('assassin'); M.dj.setHeroLv(40); M.dj.setHeroSw({ learnAll: true, noCd: true, infMp: true }); save.branch = b;
      W.D.equipment.forEach((q, i) => { if (q.set !== id) return; save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; }); M.fl.tick(1 / 60);
      const h = W.hero!, face = b === null || b === 'venom' ? 1 : -1, p = W.ents.find((e) => e.kind === 'post')!; Object.assign(h, { x: p.x - face * 50, y: p.y, face }); let moved = false;
      for (let i = 0; i < 90; i++) { if (i === 0 || i === 45) M.I.press(k as 'atk'); M.fl.tick(1 / 60); moved ||= h.mkey === k; game.frozen = false; expect(() => { M.hs.drawHero(h, 100, 200); M.R.drawKnifeSetFloor(50); M.sh.drawShadeSkills(50); M.R.drawKnifeSets(50); M.K.drawSmoke(50); M.F.drawSetForms(50); M.T.drawAsh(50, true); }).not.toThrow(); } expect(moved).toBe(true);
    }
    M.dj.endDojo();
  });
});
