// What the redrawn bosses are made with (BACKLOG 177, docs/ART.md M6 统一重画), on top of render/figure.ts: `hull` (a body, coat
// or shell given row by row, in three shades with a dithered fold), `dome` (a round one), legs that bend, the breath and
// step frames, the weak spot, statue grey for the ones who are out, and a star shade's one deep indigo. Looks only.
import { game, W } from '../logic/state';
import { breakable } from '../logic/combat';
import { litEarly } from '../logic/hunt';
import { bossOf } from '../logic/rooms';
import type { Mon } from '../logic/types';
import { BOSS_FRAME, figure, INK_LINE, limb, pictureOf, type Ramp } from './figure';
import { g, px, setShades, setTint, shadeOf, shadesNow, tintColor, tinted } from './gfx';
import type { Pix } from './pix';

/** Statue grey (docs/ART.md 灰像灰) in the shades every grey part shares, and the cold cyan of the veins. */
export const STONE: Ramp = ['#a9abb5', '#8d8f99', '#62646f'], STONE_D: Ramp = ['#7d7f89', '#62646f', '#45474f'];
export const VEIN = '#5fd0e0';

/** A star shade (docs/ART.md 星影): every colour of the boss as one of a few deep indigos, by how light it is; cold cyan stays. */
const INDIGO = ['#171b44', '#1d2350', '#252c62', '#2e3774', '#384286', '#424d94'];
/** The weak spot's colours: gold, red in rage, starlight while it flashes, dim while a wind-up can be interrupted, off. */
const SPOT = { gold: ['#d8b878', '#b08d57', '#7a6440'], rage: ['#ff6b6b', '#c8323a', '#7a1e2a'], brk: ['#98804f', '#7a6440', '#4a3c28'], /** lit early (the 猎物, BACKLOG 289): half-way from the dark gold to the white */ half: ['#fff0c0', '#d8bd84', '#b08d57'], star: ['#fff6d8', '#fff6d8', '#fff6d8'], off: ['#55505c', '#3a3440', '#26222c'] } satisfies Record<string, Ramp>; // weak spot
const indigo = new Map<string, string>([VEIN, ...SPOT.gold, ...SPOT.rage, ...SPOT.brk, ...SPOT.star].map((c) => [c, c]));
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

/** How far out of its stance an interrupted one is thrown (0 to 1): most of it on the very frame of the blow (the hit stop holds that one), held, and back in it as the stun (`brkStun`) ends, so it never jumps back. */
export function reel(e: Mon): number {
  const stun = (e.kind === 'boss' ? W.D.bosses[e.bid]?.brkStun : W.D.monsters[e.kind as 'golem']?.brkStun) ?? 0.6;
  return Math.min(1, 0.7 + e.st * 3, Math.max(0, (stun - e.st) / 0.18));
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

/** Where the knee of `bossLeg` is. */
export function kneeAt(hipX: number, hipY: number, footX: number, lift: number): [number, number] {
  const ay = -5 - lift, dx = footX - hipX, dy = Math.max(1, ay - hipY), d = Math.hypot(dx, dy), L = Math.max(9.5, d * 0.5 + 0.2), bend = Math.sqrt(Math.max(0, L * L - (d / 2) ** 2));
  return [(hipX + footX) / 2 + (dy / d) * bend, (hipY + ay) / 2 - (dx / d) * bend];
}
/** Two bones from the hip to the ankle with the knee forward, `w` px thick, then the boot, flat or lifted. */
export function bossLeg(hipX: number, hipY: number, footX: number, lift: number, w: number, c: Ramp, boot: Ramp): void {
  const ax = footX, ay = -5 - lift, [kx, ky] = kneeAt(hipX, hipY, footX, lift);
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
  else { limb(hipX - 3, hipY, hipX - 5, -4, w, w - 1, c); limb(hipX - 5, -4, hipX - 14, -3, w - 2, w - 2, c); px(hipX - 18, -5, 5, 4, boot[1]); px(hipX - 18, -5, 5, 1, boot[0]); px(hipX - 17, -1, 3, 1, boot[2]); }
}

/** A filled polygon in one colour (inside a figure). */
export function poly(pts: readonly (readonly [number, number])[], c: string): void {
  g.fillStyle = shadeOf(c); g.beginPath(); pts.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fill();
}
/**
 * A membrane wing from its root at (x, y), `ang` radians along it, `len` px long, `fold` 0 (open) to 1 (its trailing edge
 * drawn in): three fingers from the elbow, the panels between them in turn middle and dark, `edge` along the leading bone.
 */
export function batWing(x: number, y: number, ang: number, len: number, skin: Ramp, bone: Ramp, fold = 0, edge: string | null = null): void {
  if (len < 3) return;
  const c = Math.cos(ang), s = Math.sin(ang), side = c < 0 ? -1 : 1, w = (1 - fold * 0.5) * side, at = (u: number, v: number): [number, number] => [x + (u * c - v * w * s) * len, y + (u * s + v * w * c) * len];
  const root = at(0, 0), elbow = at(0.46, -0.14), tip = at(1, 0), f1 = at(0.86, 0.34), f2 = at(0.56, 0.52), f3 = at(0.22, 0.5), in1 = at(0.9, 0.16), in2 = at(0.68, 0.3), in3 = at(0.38, 0.36), base = at(0.02, 0.26);
  poly([root, elbow, tip, in1, f1, in2, f2, in3, f3, base], skin[1]);
  poly([elbow, f1, in2, f2], skin[2]); poly([elbow, f3, base, root], skin[2]);
  poly([elbow, at(0.9, 0.03), at(0.72, 0.1)], skin[0]);
  for (const f of [f1, f2, f3]) limb(elbow[0], elbow[1], f[0], f[1], 2, 1, [bone[1], bone[1], bone[2]]);
  limb(root[0], root[1], elbow[0], elbow[1], 4, 3, bone); limb(elbow[0], elbow[1], tip[0], tip[1], 3, 1, bone);
  if (edge) limb(elbow[0], elbow[1], at(0.96, 0)[0], at(0.96, 0)[1], 1, 1, [edge, edge, edge]);
  const [hx, hy] = at(0.5, -0.24); limb(elbow[0], elbow[1], hx, hy, 2, 1, bone); // the thumb claw
}

/** Light over a box of `e`'s figure, only where it is painted: a status outline round it is never covered (docs/PILLARS.md 状态提示). */
function glow(e: object, x: number, y: number, w: number, h: number, c: string): void {
  const p = pictureOf(e); if (!p) return;
  for (let j = 0; j < h; j++) for (let i = 0; i < w;) {
    const at = (k: number): number => p.data[(y + j + p.oy) * p.w + x + k + p.ox]; let n = 0;
    while (i + n < w && at(i + n)) n++;
    if (n) px(x + i, y + j, n, 1, c); i += n || 1;
  }
}
/** Light in a round patch over `e`'s figure (a lantern, a charge building up): only where it is painted, so no status outline is ever covered. */
export function lightOn(e: object, x: number, y: number, rx: number, ry: number, c: string, alpha: number, of = e): void {
  if (tinted()) return; const a = g.globalAlpha; g.globalAlpha = a * alpha; x = Math.round(x); y = Math.round(y);
  for (let j = -Math.floor(ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2))); glow(of, x - w, y + j, w * 2 + 1, 1, c); }
  g.globalAlpha = a;
}
/** The boss just being drawn struck white all over, and whether its weak spot was laid on it (BACKLOG 272). */
const white = { e: null as Mon | null, laid: false, /** its weak spot, to be laid once more on top (BACKLOG 275): how, and where the picture was then */ spot: [] as { f: () => void; T: DOMMatrix }[] };
const again = (f: () => void): void => { white.spot.push({ f, T: g.getTransform() }); };
/** The weak spot of the one drawn white last, by itself and solid: under a white of only some depth it was as pale as that. */
export function spotOver(): void { const l = white.spot; white.spot = []; setTint(null); for (const { f, T } of l) { g.save(); g.setTransform(T); f(); g.restore(); } }
/** Draws `e` white, by `draw`: only the weak spot keeps its dark gold, an ink line round it. Feet at (sx, sy), for a boss whose weak spot is no thing laid over its figure. */
export function struckWhite(e: Mon, sx: number, sy: number, draw: () => void): void {
  white.e = e; white.laid = false; white.spot = []; try { draw(); } finally { white.e = null; }
  if (white.laid) return; const [wx, wy] = bossOf(e).weak; setTint(null); const f = (): void => goldSpot(e, sx + e.face * wx - 4, sy - wy - 4, 8, 8); f(); again(f);
}
/** The weak spot of one struck white: ink all round, the gold in it. */
function goldSpot(e: Mon, x: number, y: number, w: number, h: number): void {
  x = Math.round(x); y = Math.round(y); const [lt, md, dk] = e.phase === 2 ? SPOT.rage : SPOT.gold; white.laid = true; // weak spot
  px(x - 1, y, w + 2, h, INK_LINE); px(x, y - 1, w, h + 2, INK_LINE); px(x, y, w, h, md); px(x + 1, y + 1, 2, 2, lt); px(x + 1, y + h - 1, w - 1, 1, dk); px(x + w - 1, y + 1, 1, h - 1, dk); // weak spot
}
/** `f` with no tint, then the tint again. */
function plain(f: () => void): void { const t = tintColor(); setTint(null); try { f(); } finally { setTint(t); } }
/** The three shades of a weak spot that is a thing of its own shape (a lantern's frame, a cage, an hourglass); null: as while a wind-up can be interrupted, between flashes. */
export const spotRamp = (e: Mon | null): Ramp => (!e ? SPOT.brk : e.dead && !e.shade ? SPOT.off : flashing(e) ? SPOT.star : litEarly(e) ? SPOT.half : breakable(e) ? SPOT.brk : e.phase === 2 ? SPOT.rage : SPOT.gold);
/** Where on the canvas the middle of each boss's weak spot was drawn last, if it is a thing that moves with the pose (BACKLOG 305c: 赛琳娜's lance). */
const spots = new WeakMap<Mon, [number, number]>();
function noteSpot(e: Mon, x: number, y: number): void { const T = g.getTransform?.(); if (T && Number.isFinite(T.e)) spots.set(e, [T.a * x + T.c * y + T.e, T.b * x + T.d * y + T.f]); }
/** … in the frame drawn in now; null: never drawn. */
export function spotSeen(e: Mon): [number, number] | null { const p = spots.get(e), T = g.getTransform?.(); return p && T && Number.isFinite(T.e) ? [(p[0] - T.e) / (T.a || 1), (p[1] - T.f) / (T.d || 1)] : null; }
/** Lays a weak spot of its own shape over the figure: solid on a star shade too, its flash over what is round it (`w` × `h` from (x, y)); not on a silhouette. */
export function overlaySpot(e: Mon, x: number, y: number, w: number, h: number, paint: (c: Ramp) => void): void {
  if (white.e === e) { const f = (): void => { white.laid = true; const ink: Ramp = [INK_LINE, INK_LINE, INK_LINE]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.save(); g.translate(dx, dy); paint(ink); g.restore(); } paint(e.phase === 2 ? SPOT.rage : SPOT.gold); }; plain(f); again(f); } // weak spot
  if (tinted()) return; const a = g.globalAlpha; x = Math.round(x); y = Math.round(y); noteSpot(e, x + w / 2, y + h / 2);
  if (e.shade && !e.dead) g.globalAlpha = 1;
  if (flashing(e)) { const b = g.globalAlpha; g.globalAlpha = b * 0.55; glow(e, x, y, w, h, '#fff6d8'); g.globalAlpha = b; } // weak spot
  paint(spotRamp(e)); g.globalAlpha = a;
}
/** Is the weak spot flashing now: a wind-up that can be interrupted, on the bright half of the blink. */
export const flashing = (e: Mon): boolean => breakable(e) && !litEarly(e) && Math.floor(game.atime * 12) % 2 === 0;
/**
 * The weak spot (docs/ART.md 弱点), `w` × `h` from (x, y), laid over the figure so it always shows, on a star shade too: dark
 * gold, red in rage, starlight white flashing while a wind-up can be interrupted; `off` once the boss has fallen (null: not drawn).
 */
export function core(e: Mon, x: number, y: number, w: number, h: number, off: string | null = '#3a3440'): void {
  if (white.e === e) { const f = (): void => goldSpot(e, x, y, w, h); plain(f); again(f); } // weak spot
  if (tinted()) return; // part of the silhouette
  x = Math.round(x); y = Math.round(y); noteSpot(e, x + w / 2, y + h / 2);
  if (e.dead && !e.shade) { if (off) px(x, y, w, h, off); return; }
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1;
  const brk = breakable(e), blink = flashing(e), rage = e.phase === 2, half = litEarly(e);
  if (half) { const a = g.globalAlpha; g.globalAlpha = a * 0.3; glow(e, x - 3, y - 3, w + 6, h + 6, '#fff6d8'); g.globalAlpha = a; } // weak spot
  if (blink) { const a = g.globalAlpha; g.globalAlpha = a * 0.6; glow(e, x - 4, y - 4, w + 8, h + 8, '#fff6d8'); g.globalAlpha = a; } // weak spot
  px(x, y, w, h, blink ? '#fff6d8' : half ? SPOT.half[1] : brk ? '#7a6440' : rage ? '#c8323a' : '#b08d57'); // weak spot
  if (!brk) { px(x + 1, y + 1, 2, 2, rage ? '#ff6b6b' : '#d8b878'); px(x + 1, y + h - 1, w - 1, 1, rage ? '#7a1e2a' : '#7a6440'); px(x + w - 1, y + 1, 1, h - 1, rage ? '#7a1e2a' : '#7a6440'); }
  g.globalAlpha = a0;
}
