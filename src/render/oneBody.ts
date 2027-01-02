// 人龙一体 seen (BACKLOG 337, docs/ART.md 人龙一体（337）): 火花 goes into the mark on his chest and the fire comes out through it: light at its four corners, tongues in his hair for each 龙技 used in the shape she has, the end of
// his scarf burning longer with each 换形; she herself lit from within. Each 换形 leaves a share of the fire where he stood, in the shape of what she was: a dragon flying back to him, a ring of scales standing up, spikes of a drill
// forced open, a pair of wings thrown down, two waves running out. Each has more of it for each 龙技 behind it. Nothing round that shines, nothing bent. 真龙降临: render/bigDragon.ts. The rules: logic/oneBody.ts.
import { awakeNow } from '../logic/awake';
import { bodyArts, bodyBusy, bodySpec, bodySwaps, bodyTimes, goingsNow, type Going } from '../logic/oneBody';
import { heroShape } from '../logic/shapes';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { flush, rect } from './batch';
import { dragonT } from './bigDragon';
import { g, px } from './gfx';
import { warmMount } from './mount';
import { PET_COLS, petAt, RED_SCALE } from './pet';
import { cx } from './screen';

const RED = '#c8322a', LIT = '#e06a50', DARK = '#7c1a24', FIRE = '#ff8a2a', LAMP = '#ffc266', CORE = '#fff6d8', EMB = '#ff7a3a', GLOW = '#ffd36b', INK = '#14101c', HORN = '#f0c09a', STONE = '#4a3f4a';
/** s: one throb of the light on his chest; over the last of the state. */
const THROB = 1, LAST = 3, FAST = 0.4;
/** 龙技 that are seen in it, at most. */
const SEEN = 3, many = (n: number): number => Math.min(SEEN, n);

/** Her scales lit from within while the state is on (once a frame, before anything of hers is drawn). */
export function warmScales(): void { const on = !!bodySpec(), c = on ? EMB : LIT; (RED_SCALE as unknown as string[])[0] = c; PET_COLS.a = c; warmMount(c); }

/** In his own frame, over his picture: the mark at (`mx`, `my`), his head's corner at (`hx`, `hy`). */
export function bodyGlow(h: Hero, mx: number, my: number, hx: number, hy: number): void {
  const a = awakeNow(), t = dragonT(h), opening = bodyBusy(h) && t === null, C = bodySpec(); if (!C || !a || h.dead) return; const age = h.mt, a0 = g.globalAlpha; if (opening && age < 0.28) return; mx = Math.round(mx); my = Math.round(my);
  const low = a.left < LAST ? 0.35 + 0.65 * a.left / LAST : 1, beat = 0.5 + 0.5 * Math.sin((game.atime / (a.left < LAST ? FAST : THROB)) * Math.PI * 2), flash = bodyTimes().swap < 0.1 || (opening && age > 0.45 && age < 0.51), r = (flash ? 5 : 2) + (opening && age < 0.45 ? 2 + Math.round(2 * beat) : 0);
  g.globalAlpha = a0 * (flash ? 1 : 0.55 + 0.4 * beat); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 1; i <= r; i++) px(mx + u * (i + 1), my + v * (i + 1), 1, 1, i > 1 ? LAMP : FIRE); px(mx - 1, my - 3, 3, 1, FIRE); px(mx - 1, my + 3, 3, 1, FIRE); px(mx - 3, my - 1, 1, 3, FIRE); px(mx + 3, my - 1, 1, 3, FIRE); if (flash) { px(mx - 2, my, 5, 1, CORE); px(mx, my - 2, 1, 5, CORE); }
  if (opening && age < 0.5) { g.globalAlpha = a0; return; } g.globalAlpha = a0;
  // his hair: a spark, or as many tongues as 龙技 in this shape
  const n = bodyArts(), k = many(n), f = Math.floor(game.atime * 9), tall = Math.max(2, Math.round((5 + 2 * Math.max(0, n - SEEN)) * low)); if (!k) px(hx - 1, hy - 1 - (f % 2), 2, 2, EMB); for (let i = 0; i < k; i++) { const X = hx - 2 + i * 4, H = Math.min(13, tall) + ((f + i) % 2); px(X, hy - H + 1, 2, H, EMB); px(X, hy - H + 3, 1, Math.max(1, H - 3), GLOW); }
  // the end of his scarf
  const long = Math.round(Math.min(30, 10 + bodySwaps()) * low), x0 = hx - 9, y0 = hy + 13; for (let i = 0; i < long; i += 2) { const u = i / long, w = Math.max(1, Math.round(4 * (1 - u))), v = Math.round(Math.sin(game.atime * 11 - i * 0.5) * 1.5 * u - i * 0.12); px(x0 - i, y0 + v - (w >> 1), 2, w, EMB); if (u < 0.6) px(x0 - i, y0 + v, 2, Math.max(1, w >> 1), GLOW); }
  if (opening || t !== null) { if (opening && age > 0.5) { g.globalAlpha = a0 * (1 - (age - 0.5) / 0.15); if (age < 0.65) for (const s of [-1, 1]) { px(s > 0 ? 9 : -29, my - 1, 20, 3, EMB); px(s > 0 ? 9 : -21, my, 12, 1, GLOW); } g.globalAlpha = a0; } return; }
  // … and a fire of its own on what she is now
  const s = heroShape(), H = 5 + (f % 2), puff = (x: number, y: number): void => { px(x - 1, y - H, 3, H, EMB); px(x, y - H + 2, 1, H - 2, GLOW); }; if (s === 'ward' && (h.state === 'idle' || h.state === 'walk' || h.state === 'guard')) { puff(6, my + 1); puff(20, my + 1); } else if (s === 'mount') for (const [x, y] of [[20, -18], [24, -24], [28, -30]]) puff(x, y + 17);
}

/** Opening it: she is a small dragon at his raised hand, and straight down his arm into his chest. */
export function drawBodyIn(cam: number): void {
  const h = W.hero, t = bodyBusy(h) && dragonT(h) === null ? h!.mt : null; if (!h || t === null || t > 0.28) return; const a = g.globalAlpha, x0 = h.x - h.face * 12, y0 = h.y - 44, x1 = h.x + h.face * 2, y1 = h.y - 23;
  if (t < 0.1) { if (t > 0.04) petAt(x0 - cam, y0, h.face, 'fly'); else { rect(FIRE, Math.round(x0 - cam) - 5, Math.round(y0) - 5, 10, 10); rect(CORE, Math.round(x0 - cam) - 1, Math.round(y0) - 1, 3, 3); } } else for (let i = 0; i < 4; i++) { const u = clamp((t - 0.1 - i * 0.025) / 0.16, 0, 1), r = 5 - i, X = Math.round(x0 + (x1 - x0) * u - cam), Y = Math.round(y0 + (y1 - y0) * u); rect(RED, X - r, Y - r, 2 * r, 2 * r); rect(FIRE, X - r + 1, Y - r + 1, 2 * r - 2, 2 * r - 2); if (!i) rect(CORE, X - 1, Y - 1, 3, 3); }
  g.globalAlpha = a * 0.95; flush(g); g.globalAlpha = a;
}

const F4 = [[RED, 1, 1], [FIRE, 0.7, 0.8], [LAMP, 0.42, 0.56], [CORE, 0.18, 0.3]] as const;
/** One tongue, its foot at (x, y), its point leaning `lean` px. */
function tongue(x: number, y: number, h: number, w: number, lean = 0): void { for (const [c, o, q] of F4) { const H = h * q; for (let v = 0; v < H; v += 2) { const u = v / H, k = w * o * (u < 0.2 ? 0.7 + 1.5 * u : 1 - (u - 0.2) / 0.8); if (k >= 0.5) rect(c, Math.round(x - k / 2 + (lean * v) / h), Math.round(y - v - 2), Math.max(1, Math.round(k)), 2); } } }
/** A flat shape, a row at a time. */
function shape(p: readonly (readonly [number, number])[], c: string): void { const ys = p.map((q) => q[1]); for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) { const xs: number[] = [], v = y + 0.5; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (a[1] <= v !== b[1] <= v) xs.push(a[0] + (v - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }); xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const l = Math.round(xs[i]), r = Math.round(xs[i + 1]); if (r > l) rect(c, l, y, r - l, 1); } } }

/** A dragon of fire, her head first, flying towards him (`f`: the way he looks). */
function comet(x: number, y: number, f: number): void {
  const at = (u: number, w: number): number => (f > 0 ? x + u : x - u - w); for (let i = 0; i < 64; i += 4) { const w = Math.max(1, Math.round(11 * (1 - i / 64))); rect(RED, at(14 + i, 4), y - (w >> 1), 4, w); if (i < 52) rect(FIRE, at(14 + i, 4), y - Math.round(w * 0.3), 4, Math.max(1, Math.round(w * 0.65))); if (i < 36) rect(LAMP, at(14 + i, 4), y - 1, 4, 2); }
  const P = (l: [number, number][], c: string): void => shape(l.map(([u, v]): [number, number] => [x + f * u, y + v]), c); P([[4, 3], [14, 3], [16, 9], [6, 8]], RED); P([[0, -1], [8, -7], [20, -7], [20, 4], [2, 2]], FIRE); P([[0, -1], [8, -7], [18, -7], [18, -5], [8, -4]], LAMP); P([[13, -7], [16, -7], [25, -13], [23, -14]], LAMP); P([[16, -5], [18, -7], [28, -10], [27, -8]], LAMP); rect(CORE, at(5, 9), y + 2, 9, 2); rect(INK, at(8, 3), y - 4, 3, 2);
}
/** A scale of hers standing up, as her shield is made: flat above, a point below. */
function scale(x: number, y: number, tip: number): void { const w = 7, h = Math.round(17 * tip); if (h < 3) { rect(DARK, x - w, y - 2, 2 * w, 3); return; } shape([[x - w, y - h], [x + w, y - h], [x + w, y - h * 0.35], [x, y + 1], [x - w, y - h * 0.35]], DARK); shape([[x - w + 1, y - h + 1], [x + w - 1, y - h + 1], [x + w - 1, y - h * 0.35], [x, y], [x - w + 1, y - h * 0.35]], RED); rect(EMB, x - w + 2, y - h + 1, 2 * w - 4, 2); rect(GLOW, x - 1, y - Math.round(h * 0.35), 2, 3); }

/** One of them, `v` s after the 换形; `k`: how solid. */
const LINGER: Record<Going['id'], number> = { free: 0.2, ward: 0.35, drill: 0.26, wing: 0.45, mount: 0.6 };
function going(q: Going, v: number, cam: number, k: number): void {
  const x = Math.round(q.x - cam), y = Math.round(q.y), n = many(q.n), a = g.globalAlpha, b = q.big, lay = (o: number): void => { g.globalAlpha = a * k * o; flush(g); };
  if (q.flare) { const A = q.K.area as { box: readonly number[] }, far = A.box[1] * b, low = { free: 12, ward: 12, drill: 7, wing: 10, mount: 20 }[q.id], u = clamp((v - q.K.t) / q.K.over, 0, 1), fade = 1 - clamp((v - q.K.t - 0.08) / 0.25, 0, 1); if (v < q.K.t || !fade) return; for (const s of q.flare === 'dash' ? [q.face] : [-1, 1]) for (let d = 14; d <= far * u; d += 14) for (const o of q.id === 'wing' ? [-7, 6] : [0]) tongue(x + s * d, y + 2 + o, (low + ((d * 5) % 4)) * fade, q.id === 'ward' ? 18 : 10, s * 4); lay(0.75); }
  else if (q.id === 'free') { const u = clamp((v - q.K.t) / q.K.over, 0, 1); if (v < q.K.t || v > q.K.t + q.K.over + 0.05) return; for (let i = n; i >= 0; i--) comet(Math.round(x + q.face * (240 * b * (1 - u) + i * 26)), y - 20 - [0, 12, -12, 24][i], q.face); lay(0.8); }
  else if (q.id === 'ward') {
    const u = clamp((v - q.K.t) / q.K.over, 0, 1), over = clamp((v - q.K.t - q.K.over) / 0.15, 0, 1); if (v < 0.04 || over >= 1) return; const R = 84 * b * (0.15 + 0.85 * u), L = Array.from({ length: 10 }, (_, i) => (i + 0.5) * Math.PI / 5).sort((p, o) => Math.sin(p) - Math.sin(o));
    for (const w of L) { const X = Math.round(x + Math.cos(w) * R), Y = Math.round(y + Math.sin(w) * R * 0.4); tongue(Math.round(x + Math.cos(w) * (R - 13)), Math.round(y + Math.sin(w) * (R - 13) * 0.4) + 1, (20 + 12 * n) * (1 - over), 11); scale(X, Y, 1 - over); if (over > 0.2) for (let i = 0; i < 3; i++) rect(i % 2 ? FIRE : LAMP, X - 5 + i * 5, Y - Math.round(18 * over) - i * 2, 2, 2); } lay(0.8 * (1 - 0.5 * over)); // (the far ones first)
  } else if (q.id === 'drill') {
    const w = v - q.K.t; if (w < 0 || w > 0.17) return; const N = 3 + 2 * n, X0 = x + q.face * 12, Y0 = y - 20, out = clamp(w / 0.04, 0, 1), gone = clamp((w - 0.07) / 0.1, 0, 1);
    for (let i = 0; i < N; i++) { const m = i - (N - 1) / 2, c = m * 0.9 / (N - 1), far = (m ? 104 - Math.abs(m) * 6 : 120) * b; for (let p = far * gone; p < far * out; p += 3) { const W0 = Math.max(1, Math.round(9 * (1 - p / far) + 1)), X = Math.round(X0 + q.face * Math.cos(c) * p), Y = Math.round(Y0 + Math.sin(c) * p), two = Math.floor(p / 6) % 2; rect(two ? RED : FIRE, X, Y - (W0 >> 1), 3, W0); rect(two ? EMB : LAMP, X, Y - (W0 >> 1), 3, Math.max(1, Math.round(W0 / 3))); } }
    tongue(X0, Y0 + 12, 20 * (1 - gone), 16); if (w < 0.05) rect(CORE, X0 - 6, Y0 - 4, 11, 8); lay(0.8);
  } else if (q.id === 'wing') {
    const down = clamp((v - 0.04) / (q.K.t - 0.04), 0, 1), flat = clamp((v - q.K.t) / 0.05, 0, 1), fade = 1 - clamp((v - 0.3) / 0.15, 0, 1); if (v < 0.04 || !fade) return; const high = Math.max(96, q.z) * (1 - down * down), Y = y - high, W0 = 72 * b;
    for (const s of [-1, 1]) { const P = (l: [number, number][], c: string): void => shape(l.map(([u, o]): [number, number] => [x + s * u * (0.25 + 0.75 * flat) * b, Y + o - (1 - flat) * u * 0.9]), c); P([[0, -4], [20, -18], [72, -6], [58, -2], [50, 6], [34, 0], [24, 10], [8, 4]], RED); P([[20, -18], [72, -6], [56, -4], [46, 4]], FIRE); P([[0, -5], [20, -19], [21, -16], [0, -1]], LIT); P([[20, -19], [72, -7], [72, -5], [20, -16]], LIT); P([[20, -18], [22, -18], [26, 9], [24, 9]], DARK); P([[20, -18], [22, -18], [51, 5], [49, 5]], DARK); }
    if (flat) { const r = clamp((v - q.K.t) / 0.08, 0, 1) * fade; tongue(x, y + 2, (40 + 7 * n) * r, 24); for (const s of [-1, 1]) for (let i = 0; i < n; i++) tongue(x + s * (18 + i * 16), y + 3, (34 + (n - i) * 8) * r, 15, s * 4); const u = clamp((v - q.K.t) / 0.25, 0, 1); for (const o of [-0.8, -0.35, 0.4, 0.85]) rect(STONE, Math.round(x + o * W0 * (0.6 + 0.4 * u)) - 4, Math.round(y + 4 - 40 * u * (1 - u)), 8, 4); } lay(0.8 * fade);
  } else {
    const u = clamp((v - q.K.t) / q.K.over, 0, 1), fade = 1 - clamp((v - q.K.t - q.K.over) / 0.25, 0, 1); if (!fade) return; if (v < q.K.t + 0.06) { const H = Math.round(26 * (1 - clamp(v / q.K.t, 0, 1))), X = x + q.face * 4; rect(RED, X - 12, y - 10 - H, 24, 9); rect(FIRE, X - 10, y - 8 - H, 20, 5); for (const o of [-9, -1, 7]) { rect(LAMP, X + o, y - 2 - H, 4, 4); rect(CORE, X + o + 1, y + 1 - H, 2, 2); } }
    for (const s of [-1, 1]) { const far = 150 * b * u; for (let d = 20; d < far; d += 14) { rect(INK, x + s * d - 4, y + ((d / 14) % 2 < 1 ? 4 : -4), 8, 3); rect(FIRE, x + s * d - 2, y + 1 + ((d / 14) % 2 < 1 ? 4 : -4), 4, 1); } if (u > 0) for (let i = 0; i <= n; i++) { const X = x + s * (far - i * 24); if ((X - x) * s < 8) continue; for (let j = 0; j < 4; j++) tongue(X - s * j * 6, y + [0, -7, 7, 0][j], (22 - j * 3) * (u < 1 ? 1 : Math.max(0, fade * 1.6 - 0.6)), 12, s * 9); } } lay(0.8 * Math.min(1, fade * 1.4));
  }
  g.globalAlpha = a;
}
let seen: Going[] = [];
/** On the floor and the background, under the warnings and everybody. */
export function drawGoings(cam: number): void {
  for (const q of goingsNow()) if (!seen.includes(q)) seen.push(q); if (!seen.length) return; const t = game.atime; seen = seen.filter((q) => t >= q.at && t - q.at < q.K.t + q.K.over + LINGER[q.id] && (!W.hero?.dead || t - q.at < 0.2)).slice(-5);
  for (const q of seen) going(q, t - q.at, cam, seen.some((o) => o !== q && o.id === q.id && !o.flare === !q.flare && o.at > q.at) ? 0.5 : 1);
}

/** The icon of the 觉醒 on the HUD (docs/ART.md 人龙一体的觉醒图标), 9 × 9 about (`x`, `y`): the mark on his chest in a blaze, a pair of horns over it, the left one broken. */
const ICON = ['........h', 'hh..f..hh', '.h.fff.h.', '...fsf...', '..fsssf..', '.fsssssf.', '..fsssf..', '...fsf...', '....f....'];
export function bodyIcon(x: number, y: number, u: number): void {
  const lit = bodyTimes().swap < 0.15; for (const o of [0.7, 0]) ICON.forEach((row, v) => { for (let i = 0; i < 9; i++) if (row[i] !== '.') { cx.fillStyle = o ? INK : row[i] === 'h' ? HORN : lit || row[i] === 's' ? CORE : FIRE; cx.fillRect(x + (i - 4.5 - o) * u, y + (v - 4.5 - o) * u, (1 + 2 * o) * u, (1 + 2 * o) * u); } });
}
