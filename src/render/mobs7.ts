// 墨影 (BACKLOG 162), drawn from docs/ART.md 小怪 and 小怪的招式: the night stood up as a man, all night ink dripping at the
// edges, no face but two cold cyan eyes, a long sword of ink whose tip always trails a drop. Faces right; mirrored for −1.
import { clamp } from '../logic/util';
import { W } from '../logic/state';
import type { Mon } from '../logic/types';
import { g, px, ell, tintColor } from './gfx';

const INK = '#181b38', INK_D = '#0b0d18', INK_L = '#2b3158', CYAN = '#5fd0e0', CYAN_L = '#a8eef6', EDGE = '#3a6f86';

function poly(pts: number[][], c: string): void {
  g.fillStyle = tintColor() || c; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
}
function line(pts: number[][], c: string, w: number): void {
  g.strokeStyle = tintColor() || c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
}
function knockRot(s: string): number { return s === 'air' ? -0.8 : s === 'down' || s === 'dead' ? -Math.PI / 2 : s === 'getup' ? -0.6 : 0; }

/** The sword from the hand at (x, y), `len` px long, `a` radians from pointing straight ahead (negative raises it); the drop hangs off its tip. `lit`: spine and drop in cold cyan (winding up and cutting), the only tell 连斩 has on the dark ink. */
function sword(x: number, y: number, len: number, a: number, drop: number, lit: boolean): void {
  const c = Math.cos(a), s = Math.sin(a), at = (k: number, off: number): number[] => [x + c * len * k - s * off, y + s * len * k + c * off];
  poly([at(-0.1, -1.5), at(0.75, -2), at(1, 0), at(0.75, 1.5), at(-0.1, 1.5)], INK_L);
  line([at(0, -1.5), at(0.75, -2), at(1, 0)], lit ? CYAN : EDGE, lit ? 1.5 : 1);
  const [tx, ty] = at(1, 0); px(tx - 1, ty, 2, 2 + drop * 2, lit ? CYAN : EDGE); px(tx - 1, ty + 2 + drop * 4, 1, 2, lit ? CYAN_L : EDGE);
}

/** The body: two legs, a narrow coat of ink fraying into drips, shoulders, a bare head with nothing but the eyes. */
function body(lean: number, stride: number, t: number): void {
  poly([[-6 - stride, 0], [-4, -14], [1, -14], [-2 - stride, 0]], INK_D); poly([[2 + stride, 0], [0, -14], [5, -14], [6 + stride, 0]], INK);
  poly([[-7, -9], [-6 + lean, -28], [-3 + lean, -31], [4 + lean, -31], [6 + lean, -27], [6, -9]], INK);
  poly([[1 + lean * 0.5, -10], [3 + lean, -30], [6 + lean, -27], [6, -9]], INK_L);
  line([[-7, -9], [-6 + lean, -28], [-3 + lean, -31]], EDGE, 1);
  for (let i = 0; i < 4; i++) { const d = 2 + ((t * 1.3 + i * 0.31) % 1) * 6; px(-7 + i * 4, -10, 2, d, i % 2 ? INK_D : INK); }
  ell(1 + lean * 1.2, -34, 4, 4.5, INK); line([[-3 + lean * 1.2, -33], [-1 + lean * 1.2, -38], [2 + lean * 1.2, -38.5]], EDGE, 1);
  const ex = 1 + lean * 1.2;
  if (!tintColor()) { const a0 = g.globalAlpha; g.globalAlpha = a0 * 0.3; ell(ex + 2, -34, 5, 3, CYAN); g.globalAlpha = a0; }
  px(ex, -35, 1, 2, CYAN); px(ex + 3, -35, 1, 2, CYAN_L);
}

/** Flat on the floor, the whole body one streak of ink rushing ahead, the eyes at its front, drops flung up behind. */
function streak(e: Mon, k: number): void {
  const L = 34 * k;
  poly([[9, -2], [5, -9], [-6, -11], [-14 - L, -4], [-20 - L, -1], [-8, 0], [7, 0]], INK_D);
  poly([[8, -2], [3, -7], [-8 - L * 0.6, -4], [-4, -1]], INK_L);
  line([[9, -2], [5, -9], [-6, -11], [-14 - L, -4]], CYAN, 1);
  px(4, -6, 1, 1, CYAN_L); px(6, -5, 1, 1, CYAN_L);
  for (let i = 0; i < 4; i++) px(-10 - L * (0.3 + i * 0.2), -8 - ((e.anim * 9 + i * 0.4) % 1) * 7, 2, 2, INK_L);
}

/**
 * 连斩: the sword drawn back over the shoulder, a cut forward at arm's length, held half a beat drawn back low, then the
 * second cut. 影跃: it sinks into a puddle through the wind-up, then runs flat along the floor (`streak`) and rises again.
 */
export function drawInkshade(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.inkshade, C = M.attacks.double, L = M.attacks.leap, leap = e.mv === 'leap', full = C.box![1];
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = e.dead ? -Math.PI / 2 : knockRot(s); if (rot) { g.translate(0, -8); g.rotate(rot); g.translate(0, 8); }
  if (leap && s === 'lunge') { streak(e, clamp(e.st / 0.12, 0, 1)); g.restore(); return; }
  let lean = 0, a = 0.75, hx = 6, hy = -18, sink = 0;
  const stride = s === 'walk' ? Math.sin(e.anim * 8) * 3 : 0;
  if (leap && s === 'wind') sink = clamp(e.st / L.wind, 0, 1) ** 2 * 0.65;
  if (leap && s === 'recover') sink = 0.65 * (1 - clamp(e.st / (L.recover / 2), 0, 1));
  if (!leap && s === 'wind') { const k = clamp(e.st / C.wind, 0, 1); a = 0.75 - 3.1 * k; lean = -3 * k; hx = 6 - 6 * k; hy = -18 - 8 * k; }
  if (s === 'double') {
    // out at full reach as each cut lands, drawn back low in between (the half beat the player waits out)
    const hit2 = (C.hitAt ?? 0) + (C.again ?? 0), held = (C.active ?? 0);
    if (e.st < held || e.st >= hit2 - 0.05) { a = e.st < held ? 0.12 : -0.08; lean = 5; hx = 10; hy = -20; }
    else { const k = clamp((e.st - held) / (hit2 - 0.05 - held), 0, 1); a = 0.12 + 2.3 * k; lean = 5 - 6 * k; hx = 10 - 9 * k; hy = -20 + 4 * k; }
  }
  if (!leap && s === 'recover') { const k = clamp(e.st / C.recover, 0, 1); a = -0.08 + 0.83 * k; lean = 5 * (1 - k); hx = 10 - 4 * k; hy = -20 + 2 * k; }
  if (s === 'hurt') lean = -4;
  // the puddle it stands in, wider as it sinks for the leap
  if (!rot) { ell(0, 0, 9 + 8 * sink, 2 + 1.5 * sink, INK_D); if (sink > 0.05 && !tintColor()) { g.strokeStyle = CYAN; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, 10 + 8 * sink, 2.5 + 1.5 * sink, 0, 0, Math.PI * 2); g.stroke(); } }
  g.save(); g.scale(1 + sink * 0.5, 1 - sink);
  const cutting = s === 'double' && (e.st < (C.active ?? 0) || e.st >= (C.hitAt ?? 0) + (C.again ?? 0) - 0.05);
  sword(hx, hy, (cutting ? full : 36) - hx, a, (e.anim * 1.2) % 1, !leap && (s === 'wind' || s === 'double'));
  body(lean, stride, e.anim);
  line([[3 + lean, -27], [hx, hy]], INK_L, 3); px(hx - 1, hy - 1, 3, 3, INK);
  if (cutting && !tintColor()) { const a0 = g.globalAlpha; g.globalAlpha = a0 * 0.6; line([[14, -33], [32, -31], [full, -21]], CYAN, 1); g.globalAlpha = a0; }
  g.restore(); g.restore();
}
