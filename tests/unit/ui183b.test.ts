// BACKLOG 183b (docs/ART.md 界面, M6 183b): the camera in 天洞 and at a boss's entrance, the keys and HUD rows under the light,
// how a bubble's words break, the words when worn gear grows, the skill info off the skill bar, the title's picture and the
// portrait wall behind the keys, looked at pixel by pixel.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cam, camStep, resetCam, shownLeft } from '../../src/logic/camera';
import { startChoice, spotOf } from '../../src/logic/choice';
import { ENDINGS } from '../../src/logic/endings';
import { ROOM, STEP, VH, VW } from '../../src/logic/consts';
import { DEFAULT_DATA, clone } from '../../src/logic/data';
import { tick, resetRun, nextWave } from '../../src/logic/flow';
import { gainExp, need, setLevel } from '../../src/logic/level';
import { gearInfo } from '../../src/logic/gearInfo';
import { leapDip, underLight } from '../../src/logic/hudDodge';
import { inp, releaseAll } from '../../src/logic/input';
import { choiceRects, circleHits, dangerRects } from '../../src/logic/padFade';
import { heldSlots, padFight, REST } from '../../src/logic/pad';
import { makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { game, save, W } from '../../src/logic/state';
import { fill, TXT } from '../../src/logic/text';
import { LAST_MIN, wrapWords } from '../../src/logic/wrap';
import { tipClear } from '../../src/ui/tipPlace';
import type { Mon } from '../../src/logic/types';
import type { Pix } from '../../src/render/pix';

const start = clone(save);
beforeEach(() => { fixSeed(183); W.D = clone(DEFAULT_DATA); Object.assign(save, clone(start)); releaseAll(); resetRun(); resetCam(); cam.viewW = VW; game.talk = []; });
const run = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s / STEP); i++) { tick(STEP); each?.(); } };

/** 你的影子 out of HP at x, the hero at hx; run until the three light up, `walking` or not as they do. */
function lit(x: number, hx: number, view: number, walking: boolean): void {
  game.dungeon = W.D.dungeons.findIndex((d) => d.boss === 'shadow'); game.room = 2; cam.viewW = view; game.mode = 'play';
  const e = makeMon('boss', x, 222) as Mon; W.ents = [e]; game.boss = e; Object.assign(W.hero!, { x: hx, y: 222, face: 1 }); e.state = 'dead'; startChoice(e);
  for (let i = 0; i < 600 && game.choice!.phase !== 'lit'; i++) { inp.pad = walking ? { x: -0.4, y: 0, run: false } : null; tick(STEP); } expect(game.choice!.phase).toBe('lit');
}
const all = (): boolean => { const r = game.choice!, l = shownLeft(), s = spotOf(r, 'star').x; return Math.min(r.e.x, s) >= l && Math.max(r.e.x, s) <= l + cam.viewW; };
const walk = (s: number, x = -0.6): void => { run(s, () => { inp.pad = { x, y: 0, run: false }; }); inp.pad = null; };

describe('the camera over 天洞\'s three spots', () => {
  for (const view of [VW, 320]) {
    it(`view ${view}: still walking as they light up, it goes over once the hero has stood ${ENDINGS.choice.look} s; seen once, never again`, () => {
      lit(700, 300, view, true); const r = game.choice!;
      walk(0.3); expect([r.look, r.seen]).toEqual(['wait', false]); expect(cam.goal).toBe(0);
      run(0.2); expect(r.look).toBe('wait'); run(0.15); expect(r.look).toBe('on');
      walk(0.1); expect([r.look, r.seen]).toEqual(['wait', false]); // broken off before it got there
      run(0.2); expect(r.look).toBe('wait'); run(2); expect([r.look, r.seen, all()]).toEqual(['on', true, true]);
      walk(0.2); expect(r.look).toBe('off'); run(2); expect([r.look, cam.shift]).toEqual(['off', 0]);
    });
  }
  it('standing as they light up it goes at once; the hero is never held', () => {
    lit(700, 300, 320, false); run(0.05); expect(game.choice!.look).toBe('on'); const x = W.hero!.x; walk(0.2); expect(W.hero!.x).toBeLessThan(x - 5);
  });
});

describe('a boss coming in', () => {
  const enter = (view: number, hx: number): Mon => { resetRun(); cam.viewW = view; game.dungeon = 0; game.room = 2; game.mode = 'play'; W.hero!.x = hx; game.wave = -1; W.ents = []; nextWave(); return game.boss!; };
  it('portrait: wholly in the view while its words are up, the hero 60 px inside; then back', () => {
    for (const hx of [120, 400, 860]) {
      const b = enter(320, hx), h = W.hero!; expect(game.banner?.boss).toBe(true); let out = 0, n = 0;
      run(1.6, () => { h.hp = h.maxHp; if (!game.banner?.boss || ++n < 30) return; const l = shownLeft(); if (b.x - b.w / 2 < l || b.x + b.w / 2 > l + 320 || h.x < l + W.D.view.camEdge - 1 && l > 0 || h.x > l + 321 - W.D.view.camEdge && l < ROOM.w - 320) out++; });
      expect(n).toBeGreaterThan(60); expect(out, String(hx)).toBe(0); game.banner = null; b.state = 'idle'; b.cd = 99; W.ents = []; run(1); expect(cam.shift).toBe(0);
    }
  });
  it('a landscape view and the words of its rage move nothing', () => {
    enter(VW, 400); run(0.6); expect(cam.shift).toBe(0);
    enter(320, 400); game.banner = null; camStep(STEP); game.banner = { text: 'x', t: 0, boss: true }; resetCam(); cam.viewW = 320; run(0.5); expect(cam.shift).toBe(0);
  });
});

describe('what hides 天洞\'s light steps back', () => {
  it('a key over the light or the hand, not one beside them; nothing before they light up', () => {
    lit(500, 200, VW, false); const [star, hand] = [spotOf(game.choice!, 'star'), spotOf(game.choice!, 'hand')], on = (x: number, y: number): boolean => choiceRects().some((b) => circleHits({ x, y, r: 20 }, b));
    expect([on(star.x + 20, 180), on(star.x, 30), on(hand.x + 10, hand.y)]).toEqual([true, true, true]); expect(on(star.x + 60, 180)).toBe(false); expect(on(hand.x, hand.y - 90)).toBe(false);
    expect(dangerRects()).toEqual(expect.arrayContaining(choiceRects())); // the joystick too
    game.choice!.phase = 'wait'; expect(choiceRects()).toEqual([]);
  });
  it('the rows top left: three tenths while the light falls across them', () => {
    expect(underLight({ x0: 40, x1: 70 }, 90)).toBe(W.D.view.padFade); expect(underLight({ x0: 95, x1: 125 }, 90)).toBe(1); expect(underLight({ x0: -30, x1: 0 }, 90)).toBe(1); expect(underLight(null, 90)).toBe(1);
  });
});

describe('你的影子 leaping', () => {
  it('its head stays in the picture under the HP bar from every row; no one else, and not as it drops in, is moved', () => {
    game.dungeon = W.D.dungeons.findIndex((d) => d.boss === 'shadow'); const e = makeMon('boss', 400, 222) as Mon, tops = [...JSON.stringify(W.D).matchAll(/"land":(\d+)/g)].map((m) => Number(m[1])), top = Math.max(...tops); expect(top).toBeGreaterThan(40);
    e.state = 'act'; for (let y = ROOM.top; y <= ROOM.bot; y += 6) for (let z = 0; z <= top; z += 5) { Object.assign(e, { y, z }); const feet = y - z + leapDip(e); expect(feet - e.h).toBeGreaterThan(27); expect(feet).toBeLessThanOrEqual(y); }
    Object.assign(e, { y: 190, z: 240, state: 'spawn' }); expect(leapDip(e)).toBe(0); expect(leapDip({ ...e, state: 'act', bid: 'hawk' } as Mon)).toBe(0); Object.assign(W.hero!, { z: 150 }); expect(leapDip(W.hero!)).toBe(0);
  });
});

describe('the words of a bubble', () => {
  const w = (s: string): number => [...s].length;
  it('no sentence ends on a line of one or two characters; nothing is lost, no mark starts a line, no line is too wide', () => {
    const lines = Object.values(JSON.parse(JSON.stringify(TXT.intro))) as string[], texts = [...lines, '命可以不要，但是命得带回来。', '别让灯灭了，听见没有啊？走。'];
    for (const t of texts) for (let max = 7; max < 20; max++) {
      const ls = wrapWords(t, w, max); expect(ls.join('')).toBe(t);
      for (const l of ls) { expect('，。！？、；：…'.includes(l[0]), l).toBe(false); expect(w(l.replace(/[，。！？、；：…]+$/, '')), l).toBeLessThanOrEqual(max); }
      ls.forEach((l, i) => { const own = l.replace(/[，。！？、；：…]/g, ''); if (i && /[。！？]$/.test(l) && !/[。！？]$/.test(ls[i - 1])) expect(own.length, `${t} ${max}: ${ls.join('/')}`).toBeGreaterThanOrEqual(LAST_MIN); });
    }
  });
  it('rather after a mark', () => { expect(wrapWords('仗可以打输，命得带回来。', w, 10)).toEqual(['仗可以打输，', '命得带回来。']); });
});

describe('worn gear that grows', () => {
  const up = (lv: number, name: string): string[] => { setLevel(lv); const id = W.D.equipment.findIndex((q) => q.name === name); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; game.msgs = []; gainExp(need(lv), 'first'); return game.msgs.map((m) => m.text); };
  const line = (n: number): string => fill(TXT.gear.grew, { 等级: n });
  it('says so once at 40, 45 and 50, not between, and not for gear that does not grow', () => {
    expect(up(39, '流星雨')).toContain(line(40)); expect(up(44, '流星雨')).toContain(line(45)); expect(up(49, '流星雨')).toContain(line(50)); expect(up(42, '流星雨')).toEqual([]);
    const plain = W.D.equipment.find((q) => q.tier === 2 && q.slot === 'weapon' && q.lv === 20)!.name; expect(up(44, plain)).not.toContain(line(45));
  });
  it('the skill off the bar is marked as something to put right', () => {
    save.cleared = 10; setLevel(45); const q = W.D.equipment.find((e) => e.set === 'nightwatch')!; save.bar = Array.from({ length: 14 }, () => null) as typeof save.bar; expect(gearInfo(q).lines.filter((l) => l.miss)).toHaveLength(1); save.bar[0] = 'meteor'; expect(gearInfo(q).lines.filter((l) => l.miss)).toHaveLength(0);
  });
});

describe('the gamepad', () => {
  it('the group held is known while the fight is played, and let go of with a panel', () => {
    game.mode = 'play'; const g = W.D.pad.groups[0], down = Array(17).fill(false); down[g.hold] = true; const now = { x: 0, y: 0, down };
    padFight(REST, now, true, 0); expect(heldSlots.now).toEqual(g.slots); padFight(now, now, false, 16); expect(heldSlots.now).toBeNull(); padFight(REST, now, true, 32); padFight(now, REST, true, 48); expect(heldSlots.now).toBeNull();
  });
  it('the skill info on a phone never lies on the skill bar', () => {
    const cross = (a: { x: number; y: number; w: number; h: number }, b: typeof a): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (const [win, bar] of [[{ w: 390, h: 844 }, { x: 34, y: 145, w: 322, h: 86 }], [{ w: 844, h: 390 }, { x: 75, y: 98, w: 272, h: 68 }]] as const) for (const h of [80, 160, 210]) for (let y = 60; y < win.h - 40; y += 30) {
      const b = tipClear(bar, { x: win.w - 200, y, w: 80, h: 20 }, 290, h, win); expect(cross(b, bar), `${win.w} ${h} ${y}`).toBe(false); expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= win.w && b.y + b.h <= win.h).toBe(true);
    }
  });
});

describe('the pictures', () => {
  let T: typeof import('../../src/render/titleScene'), S: typeof import('../../src/render/scenePix'), L: typeof import('../../src/render/wall'), pixel: (c: string) => number;
  beforeAll(async () => {
    const ctx = (): unknown => new Proxy({} as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } });
    const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
    vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
    T = await import('../../src/render/titleScene'); S = await import('../../src/render/scenePix'); L = await import('../../src/render/wall'); pixel = (await import('../../src/render/pix')).pixel;
  });
  const at = (p: Pix, x: number, y: number): number => p.data[(y + 1) * p.w + x + 1];
  const lum = (c: number): number => { const f = (v: number): number => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c & 255) + 0.7152 * f((c >>> 8) & 255) + 0.0722 * f((c >>> 16) & 255); };
  const ratio = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

  it('the title: covered all over, the great hole ink with no light in it (no moon), the hero clear of the words and inside a portrait crop', () => {
    const p = S.paintPix(VW, VH, T.paintTitle), O = T.TITLE.hole; let bare = 0; for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) if (!at(p, x, y)) bare++; expect(bare).toBe(0);
    for (let a = 0; a < 6.28; a += 0.1) for (const k of [0, 0.4, 0.85]) expect(at(p, Math.round(O.x + Math.cos(a) * O.rx * k), Math.round(O.y + Math.sin(a) * O.ry * k))).toBe(pixel('#05060c'));
    expect(T.TITLE.tip[0]).toBeGreaterThan(250); expect(O.x - O.rx).toBeGreaterThan(240); expect(Math.abs(T.TITLE.hero.x - (VW - 160))).toBeLessThan(20);
  });
  it('the portrait wall: opaque, and fainter than the keys on it', () => {
    const p = S.paintPix(320, 374, () => L.paintWall(320, 374)), ls: number[] = []; for (let y = 12; y < 374; y++) for (let x = 0; x < 320; x++) { expect(at(p, x, y) >>> 24).toBe(255); ls.push(lum(at(p, x, y))); }
    ls.sort((a, b) => a - b); const lo = ls[0], hi = ls[Math.floor(ls.length * 0.998)], key = lum(pixel('#efe6d8')) * 0.5; // a key's rim is half see-through ivory
    expect(ratio(hi, lo)).toBeLessThan(2); expect(ratio(key, hi)).toBeGreaterThan(ratio(hi, lo) * 2);
  });
});
