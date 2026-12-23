// What the redrawn bosses are made with (BACKLOG 177, docs/ART.md M6 统一重画), on top of render/figure.ts: `hull` (a body, coat
// or shell given row by row, in three shades with a dithered fold), `dome` (a round one), legs that bend, the breath and
// step frames, the weak spot, statue grey for the ones who are out, and a star shade's one deep indigo. Looks only.
import { game } from '../logic/state';
import { breakable } from '../logic/combat';
import type { Mon } from '../logic/types';
import { BOSS_FRAME, figure, INK_LINE, limb, pictureOf, type Ramp } from './figure';
import { g, px, setShades, shadesNow, tinted } from './gfx';
import type { Pix } from './pix';

/** Statue grey (docs/ART.md 灰像灰) in the shades every grey part shares, and the cold cyan of the veins. */
export const STONE: Ramp = ['#a9abb5', '#8d8f99', '#62646f'], STONE_D: Ramp = ['#7d7f89', '#62646f', '#45474f'];
export const VEIN = '#5fd0e0';

/** A star shade (docs/ART.md 星影): every colour of the boss as one of a few deep indigos, by how light it is; cold cyan stays. */
const INDIGO = ['#0f1230', '#151938', '#1c2148', '#232a58', '#2a3266', '#323b74'];
const indigo = new Map<string, string>([[VEIN, VEIN]]);
export function starShade(c: string): string {
  let v = indigo.get(c); if (v) return v;
  const n = parseInt(c.slice(1), 16), luma = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
  v = INDIGO[Math.min(INDIGO.length - 1, Math.floor(luma * 8))]; indigo.set(c, v); return v;
}
/** A boss's own figure, a star shade's in indigo. `of`: whose picture (a second one of the same boss in one frame needs its own). */
export function bossFigure(e: Mon, paint: (p: Pix) => void, ink = INK_LINE, of: object = e): void {
  const was = shadesNow(); if (e.shade) setShades(starShade);
  figure(of, paint, ink, BOSS_FRAME); setShades(was);
}

/** Frame 0 to 3 of its breath, slow and deep. */
export const breath = (e: Mon): number => Math.floor(e.anim * 2) % 4;
/** Chest and shoulders rise (px up) on each breath frame, the weapon a little later. */
export const RISE = [0, 1, 1, 0], LATE = [0, 0, 1, 1];
export interface Steps { legA: number; legB: number; liftA: number; liftB: number; dip: number }
export const STAND: Steps = { legA: 0, legB: 0, liftA: 0, liftB: 0, dip: 0 };
/** One of six frames of a walk at cycle angle `c`: how far ahead each foot is (near, far), how high, and the body's dip as the weight comes down. */
export function steps(c: number, reach: number, lift: number): Steps {
  const a = (Math.floor(c / (Math.PI * 2) * 6) + 0.5) / 6 * Math.PI * 2, s = Math.sin(a), k = Math.cos(a);
  return { legA: s * reach, legB: -s * reach, liftA: Math.max(0, k) * lift, liftB: Math.max(0, -k) * lift, dip: Math.abs(s) > 0.8 ? 1 : 0 };
}

/** The colour runs of one row: light at the left, dark at the right, the fold between middle and dark dithered. */
function row(x0: number, x1: number, y: number, [lt, mid, dk]: Ramp, light: number, dark: number): void {
  const w = x1 - x0; if (w <= 0) return;
  const l = Math.min(w, light), d = Math.min(w - l, Math.round(w * dark));
  px(x0, y, w, 1, mid); if (l > 0) px(x0, y, l, 1, lt); if (d > 0) px(x1 - d, y, d, 1, dk);
  if (w > 9) for (let i = 1; i <= 3; i += 2) px(x1 - d - i - ((y + i) & 1 ? 0 : 1), y, 1, 1, dk);
}
/**
 * A body part between its left and right edges: `edge` lists [y, left, right] from the top down, straight lines between.
 * `light`: px of light down the left; `dark`: the share of its width in the dark.
 */
export function hull(edge: readonly (readonly [number, number, number])[], c: Ramp, dx = 0, dy = 0, light = 2, dark = 0.3): void {
  for (let i = 0; i + 1 < edge.length; i++) {
    const [ya, la, ra] = edge[i], [yb, lb, rb] = edge[i + 1], n = yb - ya;
    for (let y = ya; y < yb; y++) { const k = (y - ya) / n, l = Math.round(la + (lb - la) * k + dx), r = Math.round(ra + (rb - ra) * k + dx); if (i === 0 && y === ya) px(l, y + dy, r - l, 1, c[0]); else row(l, r, Math.round(y + dy), c, light, dark); }
  }
}
/** A round body or shell lit from the upper left: a light patch, the middle tone, a dithered fold, dark at the lower right. */
export function dome(cx: number, cy: number, rx: number, ry: number, [lt, mid, dk]: Ramp): void {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let j = -ry; j <= ry; j++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2))); if (w < 1) continue;
    px(cx - w, cy + j, w * 2 + 1, 1, mid);
    // along the row the light falls off: s runs from the upper left to the lower right
    const at = (s: number): number => Math.round((s - (j / ry) * 0.75) * rx);
    const l1 = Math.min(w, at(-0.62)), d0 = Math.max(-w, at(0.62)); if (l1 >= -w) px(cx - w, cy + j, l1 + w + 1, 1, lt); if (d0 <= w) px(cx + d0, cy + j, w - d0 + 1, 1, dk);
    if ((j & 1) === 0) { if (l1 + 1 <= w && l1 >= -w) px(cx + l1 + 2, cy + j, 1, 1, lt); if (d0 - 2 >= -w && d0 <= w) px(cx + d0 - 2, cy + j, 1, 1, dk); }
  }
}
/** A hem torn into points along [x0, x1] at `y`: `len` how far each hangs, swinging `sway` px back. */
export function tatters(x0: number, x1: number, y: number, len: readonly number[], sway: number, c: Ramp): void {
  const w = (x1 - x0) / len.length;
  len.forEach((n, i) => { const x = x0 + w * (i + 0.5); limb(x, y - 1, x - sway * (0.6 + (i % 3) * 0.3), y + n, Math.ceil(w) + 1, 1, i % 2 ? c : [c[1], c[1], c[2]]); });
}

/** Two bones from the hip to the ankle with the knee forward, `w` px thick, then the boot, flat or lifted. */
export function bossLeg(hipX: number, hipY: number, footX: number, lift: number, w: number, c: Ramp, boot: Ramp): void {
  const ax = footX, ay = -5 - lift, dx = ax - hipX, dy = Math.max(1, ay - hipY), d = Math.hypot(dx, dy), L = Math.max(9.5, d * 0.5 + 0.2);
  const bend = Math.sqrt(Math.max(0, L * L - (d / 2) ** 2)), kx = (hipX + ax) / 2 + (dy / d) * bend, ky = (hipY + ay) / 2 - (dx / d) * bend;
  limb(hipX, hipY, kx, ky, w, w - 1, c); limb(kx, ky, ax, ay, w - 1, w - 2, c); bootAt(ax, -lift, w, boot);
}
/** A heavy boot, its sole at `y`, the toe forward. */
export function bootAt(x: number, y: number, w: number, c: Ramp): void {
  x = Math.round(x); y = Math.round(y); const h = w >> 1;
  px(x - h, y - 6, w, 5, c[1]); px(x - h, y - 6, 1, 5, c[0]); px(x - h, y - 6, w, 1, c[0]); px(x - h, y - 2, w + 4, 2, c[1]); px(x + h, y - 3, 3, 1, c[0]); px(x - h, y - 1, w + 4, 1, c[2]);
}
/** One knee down: the near foot planted ahead with the knee up, the far shin along the floor. `near` draws which. */
export function kneeling(hipX: number, hipY: number, w: number, near: boolean, c: Ramp, boot: Ramp): void {
  if (near) { limb(hipX, hipY, hipX + 9, -14, w, w, [c[0], c[0], c[1]]); limb(hipX + 9, -14, hipX + 9, -5, w - 1, w - 2, c); bootAt(hipX + 9, 0, w, boot); }
  else { limb(hipX - 3, hipY, hipX - 5, -4, w, w - 1, c); limb(hipX - 5, -4, hipX - 14, -3, w - 2, w - 2, c); px(hipX - 18, -6, 4, 6, boot[1]); px(hipX - 18, -6, 1, 6, boot[2]); }
}

/** Light over a box of `e`'s figure, only where it is painted: a status outline round it is never covered (docs/PILLARS.md 状态提示). */
function glow(e: Mon, x: number, y: number, w: number, h: number, c: string): void {
  const p = pictureOf(e); if (!p) return;
  for (let j = 0; j < h; j++) for (let i = 0; i < w;) {
    const at = (k: number): number => p.data[(y + j + p.oy) * p.w + x + k + p.ox]; let n = 0;
    while (i + n < w && at(i + n)) n++;
    if (n) px(x + i, y + j, n, 1, c); i += n || 1;
  }
}
/** Is the weak spot flashing now: a wind-up that can be interrupted, on the bright half of the blink. */
const flashing = (e: Mon): boolean => breakable(e) && Math.floor(game.atime * 12) % 2 === 0;
/**
 * The weak spot (docs/ART.md 弱点), `w` × `h` from (x, y), laid over the figure so it always shows, on a star shade too: dark
 * gold, red in rage, starlight white flashing while a wind-up can be interrupted; `off` once the boss has fallen (null: not drawn).
 */
export function core(e: Mon, x: number, y: number, w: number, h: number, off: string | null = '#3a3440'): void {
  if (tinted()) return; // part of the silhouette
  x = Math.round(x); y = Math.round(y);
  if (e.dead && !e.shade) { if (off) px(x, y, w, h, off); return; }
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1;
  const brk = breakable(e), blink = flashing(e), rage = e.phase === 2;
  if (blink) { const a = g.globalAlpha; g.globalAlpha = a * 0.6; glow(e, x - 4, y - 4, w + 8, h + 8, '#fff6d8'); g.globalAlpha = a; } // weak spot
  px(x, y, w, h, blink ? '#fff6d8' : brk ? '#7a6440' : rage ? '#c8323a' : '#b08d57'); // weak spot
  if (!brk) { px(x + 1, y + 1, 2, 2, rage ? '#ff6b6b' : '#d8b878'); px(x + 1, y + h - 1, w - 1, 1, rage ? '#7a1e2a' : '#7a6440'); px(x + w - 1, y + 1, 1, h - 1, rage ? '#7a1e2a' : '#7a6440'); }
  g.globalAlpha = a0;
}
