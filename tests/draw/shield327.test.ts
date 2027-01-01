// BACKLOG 327 (docs/ART.md 套装和史诗的特效·骑士): the moves the 通用防具套 make of a 骑士's have cards of their own; everything drawn at every moment of them, no picture ever throws.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'getTransform' ? (() => ({ e: 0, f: 0 })) : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), C: await import('../../src/render/shieldCards'), R: await import('../../src/render/shieldSets'), H: await import('../../src/render/held'), F: await import('../../src/render/setForms'), dj: await import('../../src/logic/dojo'), fl: await import('../../src/logic/flow'), I: await import('../../src/logic/input'), sm: await import('../../src/logic/setMoves'), P: await import('../../src/render/swordPose') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('Path2D', class { rect(): void {} moveTo(): void {} ellipse(): void {} }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { const { W, save } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); save.cls = 'knight'; save.branch = null; });
describe('骑士 in the 通用防具套, drawn', () => {
  it('the cards strike at the moments of the data and are written in docs/ART.md', async () => {
    const B = (id: string) => M.st.W.D.sets[id].byCls!.knight.bonus['5']!, S = M.C.SHIELD_CARDS, at = (k: string) => S[k].keys.find((q) => q.hit)?.t; expect([at('stomp'), at('stompDeep'), at('finish'), at('keg')]).toEqual([B('nightwatch').stomp!.at, B('nightwatch').stomp!.at, B('ash').finish!.pull.time, undefined]);
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8').replace(/\*\*/g, ''), src = fs.readFileSync('src/render/shieldCards.ts', 'utf8'); for (const n of ['stomp', 'stompDeep', 'finish', 'keg']) { const line = src.split('\n').find((l) => l.startsWith(`  ${n}: dark(`))!; for (const [, c] of line.matchAll(/'(0\.[^']+)'/g)) expect(doc, c).toContain(c.replace('!', '')); }
  });
  it('every moment of all four is drawn, turned one way or the other, on every branch; each of the sets’ moves has its card', () => {
    const { W, save, game } = M.st;
    for (const b of [null, 'paladin', 'judge', 'dragon'] as const) for (const [id, k] of [['nightwatch', 'maul'], ['ash', 'swath'], ['brass', 'dash'], ['dawn', 'bash']] as const) {
      M.dj.endDojo(); W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave(), { started: true }); M.fl.startDojo('town', true); M.dj.setClass('knight'); M.dj.setHeroLv(40); M.dj.setHeroSw({ learnAll: true, noCd: true, infMp: true }); save.branch = b;
      W.D.equipment.forEach((q, i) => { if (q.set !== id) return; save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; }); M.fl.tick(1 / 60);
      const h = W.hero!, face = b === null || b === 'judge' ? 1 : -1, p = W.ents.find((e) => e.kind === 'post')!, kinds = new Set<string>(); Object.assign(h, { x: p.x - face * 60, y: p.y, face });
      for (let i = 0; i < 110; i++) {
        if (k === 'dash') { if (i < 6) M.I.inp.pad = { x: face, y: 0, run: true }; if (i === 4) M.I.press('atk'); if (i === 6) M.I.inp.pad = null; } else if ([0, 42, 60].includes(i)) M.I.press(k as 'atk'); M.fl.tick(1 / 60); const fx = M.sm.setFxOf(h.move); if (fx) { kinds.add(fx.kind); expect(M.P.lineOf(h), `${fx.kind} ${b}`).not.toBeNull(); } game.frozen = false;
        expect(() => { M.hs.drawHero(h, 100, 200); M.R.drawShieldSetFloor(50); M.R.drawShieldSets(50); M.H.drawHeldFloor(50); M.H.drawHammers(50); M.F.drawSetForms(50); }).not.toThrow();
      }
      expect([...kinds], `${id} ${b}`).toEqual(id === 'dawn' ? [] : [id === 'nightwatch' ? 'stomp' : id === 'ash' ? 'finish' : 'keg']);
    }
    M.dj.endDojo();
  });
});
