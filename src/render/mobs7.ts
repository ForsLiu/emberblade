// 墨影 (BACKLOG 162; redrawn for M6, BACKLOG 179), drawn from docs/ART.md 小怪 and 小怪的招式: the night stood up as a man, all night ink dripping at the
// edges, no face but two cold cyan eyes, a long sword of ink whose tip always trails a drop. Faces right; mirrored for −1.
import { W } from '../logic/state';
import type { Mon } from '../logic/types';
import { px } from './gfx';
import { limb, type Ramp } from './figure';
import { dome, hull, lightOn, tatters, type STAND } from './bossFigure';
import { at, breathe, CYAN, CYAN_L, gait, jolt, leg, loose, mob, part, rod, stance, trail } from './mobFigure';

const INK: Ramp = ['#4e5a9a', '#272d5a', '#10132a'], INK_D: Ramp = ['#272d5a', '#10132a', '#10132a'], EDGE: Ramp = ['#5fc4d8', '#48a6bc', '#2f7c92'], LIT: Ramp = [CYAN, CYAN, CYAN];

/** The sword from the hand at (x, y), `len` px long, `a` radians from pointing straight ahead (negative raises it); the drop hangs off its tip. `lit`: spine and drop in cold cyan (winding up and cutting), the only tell 连斩 has on the dark ink. */
function sword(x: number, y: number, len: number, a: number, drop: number, lit: boolean): void {
  const c = lit ? LIT : EDGE, n = a + Math.PI / 2, u = at(x, y, n, -1.5), [tx, ty] = at(x, y, a, len);
  rod(x, y, a, -5, len, 4, 2, INK); rod(u[0], u[1], a, 1, len - 1, 2, 1, c); rod(x, y, n, -3, 4, 2, 2, INK); px(tx - 1, ty + 1, 1, 1 + Math.round(drop * 2), c[0]); if (drop > 0.4) px(tx - 1, ty + 1 + Math.round(drop * 3), 1, 1, lit ? CYAN_L : c[0]);
}
/** A narrow coat of ink fraying into drips, a bare head with nothing but the eyes, its outline running off behind. */
function body(bx: number, hx: number, y0: number, sw: number, t: number, dead: boolean): void {
  hull([[-32, -2, 4], [-29, -6, 6], [-20, -4, 5], [-10, -7 - sw * 0.5, 6]], INK, bx, y0, 2, 0.4); tatters(bx - 7 - sw * 0.5, bx + 6, y0 - 10, [4, 7, 5, 8, 4], sw * 0.6, INK); limb(bx - 6, y0 - 28, bx - 4, y0 - 20, 2, 2, EDGE); limb(bx - 4, y0 - 20, bx - 7 - sw * 0.5, y0 - 9, 2, 2, EDGE); limb(bx + 5, y0 - 27, bx + 5, y0 - 12, 1, 1, EDGE);
  for (let i = 0; i < 4; i++) { const d = Math.floor((t * 1.3 + i * 0.31) % 1 * 5); px(bx - 6 + i * 4, y0 - 10, 1, 3 + d, i % 2 ? INK[2] : INK[0]); }
  const x = Math.round(hx); for (const i of [0, 1]) limb(x - 2, y0 - 36 + i * 3, x - 6 - sw - i, y0 - 38 + i * 4, 3, 1, INK); dome(x + 1, y0 - 34, 4, 5, INK); limb(x - 3, y0 - 36, x - 1, y0 - 39, 2, 2, EDGE); limb(x - 1, y0 - 39, x + 3, y0 - 39, 1, 1, EDGE); px(x + 1, y0 - 35, 4, 3, INK[2]); px(x + 1, y0 - 35, 1, 2, CYAN); px(x + 4, y0 - 35, 1, 2, dead ? CYAN : CYAN_L);
}
/** Flat on the floor, the whole body one streak of ink rushing ahead, the eyes at its front, drops flung up behind. */
function streak(e: Mon, k: number): void {
  const L = Math.round(34 * k), f = Math.floor(e.anim * 20) % 3; limb(-20 - L, -2, 4, -5, 2, 9, INK); dome(4, -5, 6, 5, INK); limb(-14 - L, -5 - f, -4, -9, 1, 4, INK); limb(-12 - L * 0.7, -5, 5, -10, 1, 1, LIT); px(-16 - L, -1, 22 + L, 1, INK[2]);
  px(5, -7, 2, 1, CYAN_L); px(8, -6, 2, 1, CYAN_L); for (let i = 0; i < 5; i++) { const y = -7 - Math.floor((e.anim * 9 + i * 0.37) % 1 * 7); px(-6 - L * (0.2 + i * 0.18), y, 2, 2, i % 2 ? INK[0] : INK[1]); }
}
/** Sunk to `H` px of its height, mostly puddle: shoulders, head and eyes above the ink. */
function sunk(e: Mon, k: number, sw: number): void {
  const w = Math.round(9 + 9 * k), y = Math.round(22 * k); hull([[-3, -w + 3, w - 3], [-1, -w, w], [0, -w + 1, w - 1]], INK_D); px(-w + 1, -3, 5, 1, CYAN); px(w - 7, -3, 5, 1, CYAN);
  hull([[-32 + y, -2, 4], [-29 + y, -6, 6], [-2, -7 - k * 4, 7 + k * 4]], INK, 0, 0, 2, 0.4); dome(2, -34 + y, 4, 5, INK); limb(-2, -36 + y, 0, -39 + y, 2, 2, EDGE); limb(0, -39 + y, 4, -39 + y, 1, 1, EDGE); limb(-6, -28 + y, -6, -14 + Math.min(12, y), 2, 2, EDGE); px(2, -35 + y, 4, 3, INK[2]); px(2, -35 + y, 1, 2, CYAN); px(5, -35 + y, 1, 2, CYAN_L); limb(-1, -35 + y, -6 - sw, -37 + y, 3, 1, INK);
  for (let i = 0; i < 4; i++) { const d = Math.floor((e.anim * 2 + i * 0.31) % 1 * 5); px(-w + 3 + i * 6, -4 - d, 2, 2, INK[i % 2]); }
}

/**
 * 连斩: the sword drawn back over the shoulder, a cut forward at arm's length, held half a beat drawn back low, then the
 * second cut. 影跃: it sinks into a puddle through the wind-up, then runs flat along the floor (`streak`) and rises again.
 */
export function drawInkshade(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.inkshade.attacks, C = M.double, J = M.leap, leap = e.mv === 'leap', full = C.box![1], b = breathe(e), sw = trail(e);
  if (leap && s === 'lunge') { mob(e, sx, sy, false, () => streak(e, part(e, 0.12))); return; }
  const sink = leap && s === 'wind' ? part(e, J.wind) ** 1.5 : leap && s === 'recover' ? 1 - part(e, J.recover / 2) : 0; if (sink > 0.08) { mob(e, sx, sy, false, () => sunk(e, sink, sw)); return; }
  let L: typeof STAND = gait(e, 8, 5, 2), lean = jolt(e, 6), a = 0.42, hx = 8, hy = -17 - b.late, len = 30; const attack = !leap && (s === 'wind' || s === 'double');
  if (!leap && s === 'wind') { const k = part(e, C.wind * 0.8); a = 0.42 - 2.85 * k; lean = -5 * k; hx = 8 - 9 * k; hy = -17 - 11 * k; L = stance(3, 4); }
  // out at full reach as each cut lands, drawn back low in between (the half beat the player waits out)
  const hit2 = (C.hitAt ?? 0) + (C.again ?? 0), held = C.active ?? 0, cutting = !leap && s === 'double' && (e.st < held || e.st >= hit2 - 0.05);
  if (s === 'double') {
    if (cutting) { a = e.st < held ? 0.12 : -0.1; lean = 9; hx = 12; hy = -21; L = e.st < held ? stance(10, 7) : stance(12, 8); }
    else { const k = part({ ...e, st: e.st - held }, hit2 - 0.05 - held); a = 0.12 + 2.5 * k; lean = 9 - 9 * k; hx = 12 - 14 * k; hy = -21 + 4 * k; L = stance(10 - 4 * k, 7 - 2 * k); }
  }
  if (!leap && s === 'recover') { const k = part(e, C.recover); a = -0.1 + 0.52 * k; lean = 9 * (1 - k); hx = 12 - 4 * k; hy = -21 + 4 * k; L = stance(12 - 9 * k, 8 - 6 * k); }
  if (s === 'air' || s === 'down' || e.dead) { a = 0.42 - 0.5 * part(e, 0.4); L = stance(5, 1); }
  const y0 = L.dip - b.up, bx = Math.round(lean * 0.6), X = bx + hx, Y = y0 + hy, low = s !== 'air' && s !== 'down' && !e.dead; if (cutting) len = (full - X) / Math.cos(a); else if (low && Math.sin(a) > 0.1) len = Math.min(len, (-Y - 2) / Math.sin(a)); // never into the floor
  mob(e, sx, sy, false, () => {
    if (low) { px(-9 - (s === 'walk' ? 2 : 0), -1, 18, 1, INK[2]); px(-7, -2, 14, 1, INK[1]); }
    limb(bx + 4, y0 - 27, bx + 7 - lean * 0.4, y0 - 17, 3, 2, INK_D); leg(-2, -12 + L.dip, -3 + L.legB, L.liftB, 4, INK_D, INK_D); leg(2, -12 + L.dip, 3 + L.legA, L.liftA, 4, INK, INK);
    body(bx, bx + lean * 0.4, y0, sw, e.anim, !!e.dead); sword(X, Y, len, a, (e.anim * 1.2) % 1, attack); limb(bx - 3, y0 - 27, (bx - 3 + X) / 2, (y0 - 27 + Y) / 2 + (cutting ? 0 : 3), 4, 3, INK); limb((bx - 3 + X) / 2, (y0 - 27 + Y) / 2 + (cutting ? 0 : 3), X, Y, 3, 3, INK); px(X - 1, Y - 1, 3, 3, INK[0]);
  }, { pivot: 8, over: () => { if (!e.dead) lightOn(e, bx + Math.round(lean * 0.4) + 3, y0 - 34, 5, 3, CYAN, 0.1); if (cutting && loose(e)) for (const [x, y, w] of [[14, -35, 7], [21, -33, 8], [29, -30, 7], [36, -26, 6]]) px(x, y, w, 1, CYAN); } });
}
