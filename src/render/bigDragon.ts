// 真龙降临 seen (BACKLOG 337, docs/ART.md 真龙降临（337）): out of his chest 火花 grows into a dragon that fills the picture, facing us where he stands, and he sits on her neck; she draws breath, and a wall of fire goes from the
// left to the right, her head and his sword after it; then she is small again on top of his head. All of it lies over the background and the floor, under every warning and everybody: nobody is hidden. The body is painted
// once, a head and neck once for each place it can be (`sheet`); what moves is laid down with one fill a colour. The rules: logic/oneBody.ts.
import { skillSpec } from '../logic/branch';
import { ROOM, VH, VW } from '../logic/consts';
import { dragonNow } from '../logic/oneBody';
import { heroShape } from '../logic/shapes';
import { game, W } from '../logic/state';
import { statusOf } from '../logic/status';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { flush, rect } from './batch';
import { limb, type Ramp } from './figure';
import { drawTo, g, px } from './gfx';
import { statusColor } from './outline';
import { lineAt, type P } from './mountKit';
import { petAt } from './pet';

const A = '#e06a50', B = '#c8322a', C = '#7c1a24', K = '#2a0f18', BEL = '#d39a74', EMB = '#ff7a3a', GLOW = '#ffd36b', CLAW = '#f0c09a', CLD = '#b08d57', CORE = '#fff6d8', FIRE = '#ff8a2a', LAMP = '#ffc266', FARM = '#a8452a', DUST = '#8a7f78';
const RED: Ramp = [A, B, C], BONE: Ramp = [CLAW, CLAW, CLD];
type XY = readonly [number, number];
/** A flat shape a row of pixels at a time: no soft edge. */
function poly(p: readonly XY[], c: string): void {
  const ys = p.map((q) => q[1]), y1 = Math.ceil(Math.max(...ys)); for (let y = Math.floor(Math.min(...ys)); y <= y1; y++) { const xs: number[] = [], v = y + 0.5; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (a[1] <= v !== b[1] <= v) xs.push(a[0] + (v - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }); xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const l = Math.round(xs[i]), r = Math.round(xs[i + 1]); if (r > l) px(l, y, r - l, 1, c); } }
}
const line = (a: XY, b: XY, w0: number, w1: number, r = RED): void => limb(a[0], a[1], b[0], b[1], w0, w1, r);

/** Her feet, in a picture of her: the floor between them at (OX, OY). */
const PW = 288, PH = 164, OX = 140, OY = 152;
type Pic = HTMLCanvasElement; const pics = new Map<string, Pic>();
function sheet(id: string, paint: () => void): Pic {
  let c = pics.get(id); if (!c) { c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d')!; x.translate(OX, OY); drawTo(x, paint); pics.set(id, c); } return c;
}
const WINGS = { root: [16, -84], el: [50, -136], tip: [130, -118], n1: [104, -98], f1: [114, -62], n2: [86, -70], f2: [80, -36], n3: [56, -52], low: [24, -50] } as const;
function wing(s: number): void {
  const m = (k: keyof typeof WINGS): XY => [s * WINGS[k][0], WINGS[k][1]], skin = (l: (keyof typeof WINGS)[], c: string): void => poly(l.map(m), c);
  skin(['el', 'tip', 'n1', 'f1'], EMB); skin(['el', 'f1', 'n2', 'f2'], FARM); skin(['root', 'el', 'f2', 'n3', 'low'], C);
  line(m('el'), m('f2'), 4, 1); line(m('el'), m('f1'), 5, 1); line(m('root'), m('el'), 10, 7); line(m('el'), m('tip'), 7, 2); px(s * 50 - 2, -148, 4, 12, CLAW);
}
/** All of her but her neck and head, the plates of her belly dark. */
function trunk(): void {
  limb(26, -18, 72, -12, 20, 13, RED); limb(72, -12, 110, -20, 13, 7, RED); limb(110, -20, 132, -42, 7, 3, RED); for (const [x, y] of [[40, -27], [58, -24], [76, -22], [92, -24]]) poly([[x - 3, y + 4], [x + 1, y - 5], [x + 4, y + 4]], C);
  px(128, -50, 8, 8, EMB); px(130, -56, 5, 7, EMB); px(131, -60, 2, 5, FIRE); px(130, -49, 4, 5, GLOW); px(131, -47, 2, 3, CORE); wing(-1); wing(1);
  for (const s of [-1, 1]) { limb(s * 26, -30, s * 46, -14, 34, 24, RED); px(s * 50 - 11, -7, 22, 7, B); px(s * 50 - 11, -7, 20, 2, A); for (const q of [-8, -1, 6]) px(s * 50 + q, -3, 3, 4, CLAW); }
  poly([[-30, -90], [30, -90], [38, -64], [28, -16], [-28, -16], [-38, -64]], B);
  for (let r = 0; r < 11; r++) for (let i = 0; i < 9; i++) { const x = -34 + i * 8 + (r % 2) * 4; if (Math.abs(x) < 15 || Math.abs(x) > 35 - (r > 4 ? (r - 4) * 1.6 : 4 - r)) continue; px(x, -86 + r * 6, 5, 1, A); px(x - 1, -85 + r * 6, 1, 1, C); px(x + 5, -85 + r * 6, 1, 1, C); } // like tiles
  for (let i = 0; i < PLATES; i++) { const [y, w] = plate(i); px(-w / 2 - 1, y - 6, w + 2, 7, C); px(-w / 2, y - 5, w, 5, BEL); px(-w / 2, y - 5, w, 1, CLAW); }
  for (const s of [-1, 1]) { limb(s * 33, -76, s * 46, -40, 20, 14, RED); limb(s * 46, -40, s * 38, -5, 13, 11, RED); px(s * 38 - 12, -8, 24, 8, B); px(s * 38 - 12, -8, 22, 2, A); for (const q of [-9, -1, 7]) { px(s * 38 + q, -4, 4, 4, CLAW); px(s * 38 + q + 1, -5, 2, 1, CLAW); } poly([[s * 26, -94], [s * 44, -88], [s * 48, -72], [s * 36, -66], [s * 24, -76]], B); poly([[s * 26, -94], [s * 44, -88], [s * 45, -84], [s * 26, -90]], A); }
}
/** The plates of her belly, the lowest first: where the foot of each is, how wide. */
const PLATES = 10, plate = (i: number): [number, number] => [-22 - i * 7, 2 * Math.round(9 + Math.min(i, 10 - i) * 1.2)];
/** From the side, her mouth wide; the hinge of the jaw at (x, y), looking the way `f`, a little down. `hot`: fire in it. */
function side(x: number, y: number, f: number, hot: boolean): void {
  const c = Math.cos(0.35), n = Math.sin(0.35), T = ([u, v]: XY): XY => [x + f * (u * c - v * n), y + u * n + v * c], F = (l: XY[], col: string): void => poly(l.map(T), col), L = (a: XY, b: XY, w0: number, w1: number): void => line(T(a), T(b), w0, w1, BONE);
  L([2, -15], [-12, -27], 8, 6); L([-12, -27], [-22, -28], 6, 4); L([-22, -28], [-27, -20], 4, 2);
  F([[-12, 4], [4, 4], [24, 16], [28, 21], [20, 23], [2, 17], [-12, 12]], B); F([[-12, 9], [2, 14], [20, 20], [24, 23], [18, 24], [0, 19], [-12, 13]], C); F([[2, 1], [30, 0], [25, 16], [6, 6]], hot ? CORE : EMB); F([[2, 1], [30, 0], [28, 6], [8, 5]], hot ? CORE : GLOW); F([[0, 1], [12, 1], [14, 7], [5, 5]], GLOW);
  F([[-14, 8], [-16, -8], [-8, -16], [6, -18], [18, -12], [32, -9], [35, -5], [34, 0], [8, 1], [-4, 5]], B); F([[-14, -9], [-8, -16], [6, -18], [18, -12], [32, -9], [33, -7], [18, -9], [5, -14], [-7, -12]], A); F([[-14, 8], [-15, 2], [-4, 0], [8, -1], [34, -2], [34, 0], [8, 1], [-4, 5]], C);
  for (const u of [11, 18, 25, 31]) F([[u, 0], [u + 4, 0], [u + 2, 6]], CLAW); for (const u of [12, 18]) { const v = (u - 12) / 2; F([[u, 9 + v], [u + 4, 11 + v], [u + 3, 5 + v]], CLAW); }
  F([[5, -11], [13, -9], [12, -6], [5, -7]], K); F([[7, -9.5], [11, -8.5], [11, -7], [7, -7.5]], CORE); const e = T([30, -6]); px(e[0] - 1, e[1] - 1, 2, 2, K);
  L([-3, -15], [-16, -26], 9, 7); L([-16, -26], [-25, -33], 7, 6); F([[-14, -2], [-26, -6], [-14, 3]], C); F([[-13, 4], [-23, 6], [-12, 9]], C); // (the near horn: its point is gone)
}
/** … from before, roaring at us. */
function front(x: number, y: number, hot: boolean): void {
  const F = (l: XY[], c: string): void => poly(l.map(([u, v]): XY => [x + u, y + v]), c);
  limb(x - 9, y - 14, x - 20, y - 22, 8, 6, BONE); limb(x - 20, y - 22, x - 26, y - 25, 6, 6, BONE); limb(x + 9, y - 14, x + 20, y - 22, 8, 6, BONE); limb(x + 20, y - 22, x + 28, y - 20, 6, 4, BONE); limb(x + 28, y - 20, x + 30, y - 11, 4, 2, BONE);
  F([[-14, -4], [-10, -17], [10, -17], [14, -4], [11, 6], [-11, 6]], B); F([[-10, -17], [10, -17], [12, -11], [4, -13], [-4, -13], [-12, -11]], A); F([[-11, 4], [11, 4], [13, 16], [8, 25], [-8, 25], [-13, 16]], B); F([[-8, 4], [8, 4], [9, 16], [5, 21], [-5, 21], [-9, 16]], hot ? CORE : EMB); F([[-5, 8], [5, 8], [5, 16], [-5, 16]], hot ? CORE : GLOW);
  for (const u of [-7, -2, 3]) F([[u, 4], [u + 4, 4], [u + 2, 10]], CLAW); for (const s of [-1, 1]) { px(x + s * 7 - 2, y - 9, 4, 3, K); px(x + s * 7 - 1, y - 8, 2, 2, CORE); } px(x - 3, y - 1, 2, 2, K); px(x + 2, y - 1, 2, 2, K);
}
function neck(hx: number, hy: number): void {
  const b: XY = [0, -86], m: XY = [hx * 0.45, Math.min(-98, hy - 10)], q = (u: number): XY => [(1 - u) ** 2 * b[0] + 2 * u * (1 - u) * m[0] + u * u * hx, (1 - u) ** 2 * b[1] + 2 * u * (1 - u) * m[1] + u * u * hy], n = Math.ceil(Math.hypot(hx, hy + 86) / 3) + 4, wide = (u: number): number => 26 - 8 * u;
  for (let i = 0; i < n; i++) line(q(i / n), q((i + 1) / n), wide(i / n), wide(i / n) - 0.5); for (let i = 1; i < n - 1; i += 2) { const [x, y] = q(i / n), w = wide(i / n); px(x - w * 0.3, y + w * 0.1, w * 0.6, 2, BEL); px(x - w * 0.3, y + w * 0.1 + 2, w * 0.6, 1, C); }
  for (const u of [0.1, 0.35, 0.6, 0.85]) { const [x, y] = q(u), w = wide(u) / 2; poly([[x - 4, y - w + 2], [x, y - w - 8], [x + 4, y - w + 2]], C); }
}
/** Her head `dx` px to the side of her: as it is painted, in steps of eight; where the fire leaves her mouth. */
const EDGE = 48, STEP = 8, SIDE = 84, FACES = 18;
const headAt = (dx: number): { id: number; x: number; y: number; face: boolean } => { const face = Math.abs(dx) < FACES, id = face ? 0 : Math.sign(dx) * clamp(Math.round(Math.abs(dx) / STEP), 3, 10), x = face ? 0 : Math.sign(id) * Math.min(SIDE, Math.abs(id) * STEP + 4); return { id, x, y: face ? -62 /* (lower: he sits where it would be) */ : -84, face }; };
function headPic(dx: number, hot: boolean): { pic: Pic; x: number; y: number } {
  const q = headAt(dx), pic = sheet(`head ${q.id} ${hot}`, () => { neck(q.x, q.y); if (q.face) front(q.x, q.y + 2, hot); else side(q.x, q.y, Math.sign(q.x), hot); }); return { pic, x: q.x + (q.face ? 0 : Math.sign(q.x) * 26), y: q.y + (q.face ? 14 : 16) };
}

/** s of it: the heap of fire, grown, her own colours, the roar, her breath drawn, the fire, out, small again, on his head, gone. */
const GROWN: P[] = [[0.2, 0.3], [0.28, 0.55], [0.36, 0.8], [0.44, 1]], SHRUNK: P[] = [[2.2, 0.8], [2.28, 0.55], [2.36, 0.3], [2.4, 0.15]], SEAT: P[] = [[0.2, 0], [0.26, 12], [0.4, 70], [0.46, 84], [2.2, 84], [2.34, 40], [2.46, 0]];
const ROAR = 0.6, FULL = 0.84, OUT = 2.2, SMALL = 2.44, GONE = 2.68, DIM = 0.45;
/** How far he is in it, s; null: not in it. */
export function dragonT(h: Hero | null = W.hero): number | null { return h && h.state === 'move' && h.mkey === 'oneBody' && h.move?.name === skillSpec('oneBody')?.unleash?.name ? h.mt : null; }
/** How high he sits, px. */
export const dragonSeat = (h: Hero): number => { const t = h === W.hero ? dragonT(h) : null; if (t === null) return 0; const v = lineAt(SEAT, t); return Math.round(v - (v / 84) * (feetY(h) - h.y + 10)); };
/** … and always looks to the right, whichever way he faces: the sword goes with the fire. */
export const dragonFlips = (h: Hero): boolean => { const t = h === W.hero ? dragonT(h) : null; return t !== null && t > 0.26 && t < SMALL && h.face < 0; };
/** Her feet: a little behind his; far back in the room she goes no farther up the picture. */
const feetY = (h: Hero): number => Math.max(206, h.y - 10);
/** How many plates are lit, how high the wall is, how wide its white heart after `n` 换形. */
export const platesLit = (n: number): number => Math.min(PLATES, 1 + Math.floor(n / 3)), wallHigh = (n: number): number => 80 + 2 * Math.min(30, n), heart = (n: number): number => 0.18 + 0.18 * Math.min(1, n / 30);

/** One tongue of fire, its foot at (x, y). */
function tongue(x: number, y: number, h: number, w: number, lay: number, i: number, core = 0.18): void {
  const t = game.atime; h += Math.round(3 * Math.sin(t * 19 + i * 2.4)); for (const [c, o, q] of ([[B, 1, 1], [FIRE, 0.7, 0.8], [LAMP, 0.42, 0.56], [CORE, core, 0.3]] as const).slice(0, lay)) { const H = h * q; for (let v = 0; v < H; v += 3) { const u = v / H, wide = w * o * (u < 0.2 ? 0.7 + 1.5 * u : 1 - (u - 0.2) / 0.8); if (wide >= 0.5) rect(c, Math.round(x - wide / 2 + Math.sin(t * 9 + v * 0.13 + i) * 2 * u), Math.round(y - v - 3), Math.max(1, Math.round(wide)), 3); } }
}
/** What she is made of this frame, laid in one colour or ringed in one. */
let flat: CanvasRenderingContext2D | null = null;
function silhouette(l: readonly Pic[], col: string): Pic { if (!flat) { const c = document.createElement('canvas'); c.width = PW; c.height = PH; flat = c.getContext('2d')!; } const q = flat; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, PW, PH); for (const p of l) q.drawImage(p, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, PW, PH); q.globalCompositeOperation = 'source-over'; return q.canvas; }

/** What was seen of it last: broken off, it fades. */
let was: { t: number; x: number; y: number; n: number; wall: number | null; x0: number; at: number } | null = null;
/** Over the background and the floor, under the warnings and everybody. */
export function drawBigDragon(cam: number): void {
  const h = W.hero, now = dragonT(h), a0 = g.globalAlpha; if (!h) return; const D = dragonNow(), W0 = skillSpec('oneBody')?.unleash?.wall, from = W0?.from ?? 0.9, to = W0?.to ?? 2.1;
  if (now !== null) was = { t: now, x: h.x, y: feetY(h), n: D?.n ?? was?.n ?? 0, wall: D?.x ?? (now > to && was && now - was.t < 0.2 ? was.wall : null), x0: D?.x0 ?? was?.x0 ?? 0, at: game.atime };
  const q = was; if (!q) return; const off = game.atime - q.at; if (off < 0 || off > 0.2 || (now === null && q.t > 2.7)) { was = null; return; }
  const k = now === null ? 1 - off / 0.2 : 1, t = q.t, x = Math.round(q.x - cam), y = Math.round(q.y), lay = (v: number): void => { g.globalAlpha = a0 * k * v; flush(g); };
  const dim = DIM * (t < 0.15 ? t / 0.15 : clamp((2.5 - t) / 0.4, 0, 1)); if (dim > 0) { rect('#0b0d18', 0, 0, VW, VH); lay(dim); }
  if (t < 0.24) { const u = clamp(t / 0.2, 0, 1); for (let i = 0; i < 7; i++) tongue(x - 18 + i * 6, y + 8 - (i % 2) * 3, 10 + 26 * u * (1 - Math.abs(i - 3) * 0.22), 12, 4, i); lay(0.9); }
  const lit = platesLit(q.n), burning = t >= from && t <= to, wx = q.wall === null ? null : q.wall - cam;
  if (t >= 0.2 && t < SMALL) {
    const big = t < OUT ? GROWN.filter((p) => p[0] <= t).at(-1)![1] : SHRUNK.filter((p) => p[0] <= t).at(-1)![1], up = t > ROAR && t < from ? 8 * clamp((t - ROAR) / 0.15, 0, 1) : 0, aim = t < ROAR ? 0 : t < from ? -SIDE * clamp((t - ROAR) / 0.12, 0, 1) : clamp(((wx ?? VW) - x) * 0.5, -SIDE, SIDE), H = headPic(clamp(aim, EDGE - x, VW - EDGE - x) /* never out of the picture (playtest 337) */, burning || (t > FULL && t < from)), T = sheet('trunk', trunk), parts = [T, H.pic], tint = t < 0.44 || t >= OUT ? FIRE : t < 0.52 ? A : null;
    const at = (p: Pic, dx = 0, dy = 0): void => { g.drawImage(p, 0, 0, PW, PH, Math.round(x - OX * big) + dx, Math.round(y - OY * big) + dy, Math.round(PW * big), Math.round(PH * big)); };
    const col = t < OUT ? statusColor(statusOf(h)) : null; g.globalAlpha = a0 * k; if (col && t > 0.2 && now !== null) { const s = silhouette(parts, col); for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) at(s, u, v); }
    if (tint) at(silhouette(parts, tint)); else {
      at(T); const on = t < ROAR ? 1 : t < from ? Math.max(1, Math.round(PLATES * clamp((t - ROAR) / (FULL - ROAR), 0, 1))) : lit, all = t < from && t > FULL ? PLATES : on;
      for (let i = 0; i < all; i++) { const [v, w] = plate(i); rect(EMB, x - w / 2, y + v - 5, w, 5); rect(GLOW, x - w / 2, y + v - 5, w, 1); rect(GLOW, x - w / 4, y + v - 4, w / 2, 3); rect(CORE, x - Math.round(w / 8), y + v - 3, Math.round(w / 4), 1); } lay(1);
      if (burning && wx !== null) jet(x + H.x, y + H.y - up, wx); g.globalAlpha = a0 * k; at(H.pic, 0, -Math.round(up));
      if (t >= to && t < OUT + 0.02) { for (const s of [0, 1]) for (let i = 0; i < 4; i++) rect(DUST, x + H.x + s * 7 - i, y + H.y - 6 - Math.round((t - to) * 90) - i * 4, 2, 3); lay(0.6); }
    }
    if (t > 0.44 && t < 0.72) { const u = (t - 0.44) / 0.28; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const r = Math.round(4 + 3 * u - i); rect(DUST, Math.round(x + s * (40 + 60 * u + i * 13) - r), y - r + 2, 2 * r, r); } lay(0.5 * (1 - u)); }
  }
  if (wx !== null && t >= from) wall(wx, x, q.n, t > to ? 1 - clamp((t - to) / 0.1, 0, 1) : 1, t, from, to, lay);
  if (t >= SMALL && now !== null && dragonNow() === null) { g.globalAlpha = a0; const hx = h.x - cam - h.face * 2, hy = h.y - 47; if (t < GONE) petAt(hx, hy, h.face, 'sit'); else { const u = clamp((t - GONE) / 0.1, 0, 1), s = heroShape(), tx = s === 'free' ? hx - h.face * 22 : hx, ty = s === 'free' ? h.y - 38 : h.y - 20; for (const [c, r] of [[B, 5], [FIRE, 4], [CORE, 1]] as const) rect(c, Math.round(hx + (tx - hx) * u) - r, Math.round(hy + (ty - hy) * u) - r, 2 * r, 2 * r); lay(0.9); } }
  g.globalAlpha = a0;
  /** Out of her mouth, straight, to the middle of the wall. */
  function jet(mx: number, my: number, tx: number): void { const ty = 206, d = Math.max(1, Math.hypot(tx - mx, ty - my)), nx = (ty - my) / d, ny = -(tx - mx) / d; for (const [c, w0, w1] of [[B, 5, 20], [FIRE, 3.5, 14], [LAMP, 2.5, 9], [CORE, 1.5, 4]] as const) { g.globalAlpha = a0 * k * 0.85; g.fillStyle = c; g.beginPath(); g.moveTo(mx + nx * w0, my + ny * w0); g.lineTo(tx + nx * w1, ty + ny * w1); g.lineTo(tx - nx * w1, ty - ny * w1); g.lineTo(mx - nx * w0, my - ny * w0); g.fill(); } }
}
/** The wall itself, three rows deep, and what it has set fire to behind it. */
function wall(wx: number, x: number, n: number, k: number, t: number, from: number, to: number, lay: (v: number) => void): void {
  const speed = VW / (to - from), past = t > to ? (t - to) * speed : 0, core = heart(n), H = wallHigh(n); void x;
  for (let i = 0; i < 16; i++) { const X = (i * 53 + 11) % VW, d = wx + past - X; if (d < 20 || d > 260) continue; const a = 1 - d / 260; tongue(X, 192 + ((i * 37) % 66), 8 + 14 * a, 6 + 4 * a, 3, i); } lay(0.7);
  if (k > 0) [[198, 0.55, H * 0.55, 22], [226, 0.8, (H + 30) * 0.8, 24], [VH - 8, 0.95, H + 62, 26]].forEach(([y, a, high, w], r) => { for (let i = 0; i < 3; i++) tongue(wx - 34 + r * 17 + (i - 1) * 15, y + (i % 2) * 3, high * k * (i === 1 ? 1 : 0.8), w, 4, i + r * 3, core); lay(a); });
}
/** Before everybody: only the foot of the wall. */
export function drawWallFoot(cam: number): void {
  const t = dragonT(), D = dragonNow(); if (t === null || !D || D.x === null) return; const a = g.globalAlpha; for (let i = 0; i < 3; i++) tongue(D.x - cam - 14 + i * 14, ROOM.bot + 8, 14, 12, 3, i + 20); g.globalAlpha = a * 0.5; flush(g); g.globalAlpha = a;
}
