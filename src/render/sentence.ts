// 宣判 and 末日审判 seen (BACKLOG 336, docs/ART.md 宣判（336）, 末日审判（336）): a net of straight chains up out of the floor behind him, a knot of it lit for each 罪状 in the picture; a small lock sliding along a thread of chain from one
// head to another; 破甲斩's wave, the clefts of a 处刑. 末日审判: the picture dims, a blunt blade comes down out of the top of it notch by notch on the chain in his fist, a line of names lit for each 罪状, stands still, falls.
// All of it straight; the net, the blade and the clefts lie on the background and the floor, under every warning and everybody. One fill a colour (render/batch.ts). The rules: logic/sentence.ts.
import { awakeNow } from '../logic/awake';
import { skillSpec } from '../logic/branch';
import { VH, VW } from '../logic/consts';
import { flyLift } from '../logic/fx';
import { allSins, doomedNow, guardedNow, handedNow, passedAt, restNow, sentenceSpec, type Handed } from '../logic/sentence';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { Mon, WaveProj } from '../logic/types';
import { flush, rect } from './batch';
import { g } from './gfx';
import { cx } from './screen';
import { lockAt, SIN_COL } from './sins';

const INK = '#14101c', IRON = '#7d92c4', IRON_DK = '#4a587e', DULL = '#5b6178', STAR = '#fff6d8', GOLD = '#ffd36b', BLACK = '#2a2e3e', BLACK_LT = '#4a5068', NAME = '#454c64', STONE = '#4a3f4a', RED = '#c8322a', FIRE = '#ff8a2a', LAMP = '#ffb347', PALE = '#b8c6e6', BRASS = '#d8ab4a', DUST = '#6c7387';
/** The net: how high; the foot of each chain and which way it leans; its knots, the highest first: over his head and a boss's, where they are seen (playtest 336). */
const TALL = 88, FEET: readonly (readonly [number, 1 | -1])[] = [[-56, 1], [56, -1], [-28, 1], [28, -1], [0, 1], [0, -1], [28, 1], [-28, -1]];
export const KNOTS: readonly (readonly [number, number])[] = [[-14, 84], [14, 84], [-28, 56], [28, 56], [0, 56], [-42, 28], [42, 28], [-14, 28], [14, 28]];
/** s: the first chain up after the hand is down, one after another, each all the way; the last of the state, one chain's going. */
const UP = 0.28, EACH = 0.03, RISE = 0.08, GO = 0.38;
/** Seen of those on their way, and of the small fires: the nearest. */
const MANY = 12;
/** The blade, from its blunt end to the guard; from one line of names to the next. */
const LONG = 180, LINE = 7;
let net: { x: number; y: number; at: number; up: number } | null = null;
let blade: { t: number; x: number; y: number; face: number; n: number; at: number } | null = null;

/** How far he is in 末日审判, s; null: not in it. */
export function doomT(): number | null { const h = W.hero; return h && h.state === 'move' && h.mkey === 'sentence' && h.move?.name === skillSpec('sentence')?.unleash?.name ? h.mt : null; }
/** One chain of the net, `part` of its height. */
function chain(x: number, y: number, lean: number, part: number, from = 0): void { for (let v = from; v < TALL * part; v += 5) { const X = Math.round(x + lean * v / 2); rect(IRON_DK, X - 1, y - v - 3, 2, 3); rect(IRON, X, y - v - 3, 1, 2); } }
/** A thread of chain from one point to another. */
function thread(x0: number, y0: number, x1: number, y1: number, col: string): void { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2); for (let i = 0; i <= n; i++) if (i % 3 < 2) rect(col, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 2, 1); }
const head = (m: Mon): number => m.y - m.z - flyLift(m) - m.h - 6;
/** Where one on its way is now. */
function way(q: Handed): { x1: number; y1: number; x: number; y: number } { const x1 = q.m.x, y1 = head(q.m), d = Math.max(1, Math.hypot(x1 - q.x, y1 - q.y)), u = clamp((game.atime - q.at) / q.fly - q.i * 6 / d, 0, 1); return { x1, y1, x: q.x + (x1 - q.x) * u, y: q.y - 6 + (y1 - q.y + 6) * u }; }
const nearest = <T>(l: readonly T[], x: (q: T) => number): readonly T[] => { const h = W.hero!; return l.length <= MANY ? l : [...l].sort((a, b) => Math.abs(x(a) - h.x) - Math.abs(x(b) - h.x)).slice(0, MANY); };

/** On the floor and the background: the net, the threads, the clefts. */
export function drawSinNet(cam: number): void {
  const h = W.hero, a = awakeNow(), t = game.atime, a0 = g.globalAlpha; if (!h) return; const on = !!a && !!sentenceSpec() && !h.dead;
  if (on) {
    const k = net && t >= net.at && t - net.at < 0.5 ? 1 - Math.exp(-(t - net.at) / 0.06) : 1, x = net ? net.x + (h.x - net.x) * k : h.x, y = net ? net.y + (h.y - net.y) * k : h.y; net = { x, y, at: t, up: 1 };
    const X = Math.round(x - cam), Y = Math.round(y) - 6, age = a.time - a.left, d = doomT(), flash = (age > 0.56 && age < 0.62) || (t - passedAt() >= 0 && t - passedAt() < 0.1);
    const up = FEET.map((_, i) => Math.min(clamp((age - UP - i * EACH) / RISE, 0, 1), clamp((a.left - (7 - i) * GO) / GO, 0, 1)));
    FEET.forEach(([f, lean], i) => { if (up[i]) { chain(X + f, Y, lean, up[i]); if (up[i] === 1) { const o = X + f + lean * TALL / 2; rect(IRON_DK, Math.round(o) - 2, Y - TALL - 2, 5, 1); rect(IRON_DK, Math.round(o) - 2, Y - TALL - 2, 1, 3); rect(IRON_DK, Math.round(o) + 2, Y - TALL - 2, 1, 3); } } else if (a.left < 3.2) { const s = (7 - i) * GO - a.left; if (s >= 0 && s < 0.3) for (let j = 0; j < 3; j++) rect(DULL, X + f - 3 + j * 3, Y - 2 - Math.round(s * 10) - (j % 2), 2, 1); } });
    g.globalAlpha = a0 * (flash ? 0.85 : 0.5); flush(g);
    if (age > UP && age < UP + 0.25) { const u = (age - UP) / 0.25; for (const s of [-1, 1]) rect(STONE, Math.round(h.x - cam + h.face * 21 + s * (4 + 12 * u)), Math.round(h.y - 16 * u * (1 - u) * 4), 3, 2); }
    if (age > UP + 0.3) { const n = d !== null ? 0 : allSins(); KNOTS.forEach(([u, v], i) => { const lit = i < n, i0 = FEET.findIndex(([f, l]) => l > 0 && f + v / 2 === u), i1 = FEET.findIndex(([f, l]) => l < 0 && f - v / 2 === u); if (Math.min(up[i0] ?? 0, up[i1] ?? 0) * TALL < v) return; const o = lit ? 1 : 0; rect(INK, X + u - 2 - o, Y - v - 2 - o, 5 + 2 * o, 5 + 2 * o); rect(lit ? (flash ? STAR : GOLD) : DULL, X + u - 1 - o, Y - v - 1 - o, 3 + 2 * o, 3 + 2 * o); if (lit) rect(STAR, X + u - 1, Y - v - 1, 2, 2); }); }
    g.globalAlpha = a0 * 0.9; flush(g);
  } else if (net) { const u = (t - net.at) / 0.2; if (h.dead && u >= 0 && u < 1) { const X = Math.round(net.x - cam), Y = Math.round(net.y) - 6; FEET.forEach(([f, lean]) => chain(X + f, Y, lean, 1 - u)); g.globalAlpha = a0 * 0.5; flush(g); } else net = null; }
  const l = nearest(handedNow(), (q) => q.m.x); if (l.length) { for (const q of l) if (!q.i) { const w = way(q); thread(q.x - cam, q.y - 6, w.x1 - cam, w.y1, IRON); } g.globalAlpha = a0 * 0.8; flush(g); }
  const R = restNow(), v = R ? (t - R.at) / 0.55 : 1; if (R && v >= 0 && v < 1) {
    const far = R.r.r * clamp((t - R.at) / 0.15, 0, 1), x = R.r.x - cam; for (let i = 0; i < 8; i++) { const c = Math.cos((i + 0.5) * Math.PI / 4), s = Math.sin((i + 0.5) * Math.PI / 4) * R.r.yScale; for (let p = 8; p < far; p += 2) { const X = Math.round(x + c * p), Y = Math.round(R.r.y + s * p); rect(INK, X - 1, Y - 1, 4, 3); if (p < far * 0.85) rect(v < 0.4 ? STAR : PALE, X, Y, 2, 1); } }
    for (const m of R.on) for (const s of [-1, 1]) rect(STONE, Math.round(m.x - cam + s * (5 + 14 * v)), Math.round(m.y - 18 * v * (1 - v) * 4), 3, 2); g.globalAlpha = a0 * (v < 0.4 ? 1 : (1 - v) / 0.6); flush(g);
  }
  g.globalAlpha = a0;
}
/** Over everybody: the small locks on their way. */
export function drawPassing(cam: number): void {
  const t = game.atime, l = handedNow(); if (l.length) { const ms = new Set(nearest([...new Set(l.map((q) => q.m))], (m) => m.x)); for (const q of l) if (ms.has(q.m)) { const w = way(q); lockAt(Math.round(w.x - cam) - 2, Math.round(w.y) - 2, SIN_COL[q.s]); } flush(g); }
  const q = guardedNow(), h = W.hero, C = sentenceSpec(), u = q ? (t - q.at) / 0.16 : 1; if (q && h && C && u >= 0 && u < 1) { const x0 = h.x + h.face * 14, y0 = h.y - h.z - 24; C.guard.forEach((s, i) => { const v = clamp(u * 1.3 - i * 0.15, 0, 1); lockAt(Math.round(x0 + (q.m.x - x0) * v - cam) - 2, Math.round(y0 + (head(q.m) - y0) * v) - 2 + (i - 1) * 4, SIN_COL[s]); }); flush(g); }
}

/** How many lines of names are lit for `n`, how many of them white; how wide the blade, how many clefts. */
export const namesLit = (n: number): number => Math.min(24, n), namesWhite = (n: number): number => clamp(n - 24, 0, 24), bladeWide = (n: number): number => Math.min(52, 28 + 2 * Math.floor(n / 4)), clefts = (n: number): number => Math.min(8, 3 + Math.floor(n / 10));
/** 末日审判, over the background and the floor, under the warnings and everybody. */
export function drawDoom(cam: number): void {
  const h = W.hero, d = doomT(), a0 = g.globalAlpha; if (!h) return; const D = doomedNow(), t0 = skillSpec('sentence')?.unleash?.doom?.t ?? 1.3;
  if (d !== null) { const n = D && d >= t0 && game.atime - D.at < 1.5 ? D.n : allSins(), w = bladeWide(n); blade = { t: d, x: clamp(h.x + h.face * 56, cam + w / 2 + 2, cam + VW - w / 2 - 2), y: h.y, face: h.face, n, at: game.atime }; }
  const q = blade; if (!q) return; const since = game.atime - q.at, fade = d !== null ? 1 : 1 - since / 0.2; if (fade <= 0 || since < 0) { blade = null; return; }
  const t = q.t, { n } = q, x = Math.round(q.x - cam), y = Math.round(q.y), w = bladeWide(n), l = x - w / 2, down = t - t0, lay = (k: number): void => { g.globalAlpha = a0 * fade * k; flush(g); };
  const dim = t < 0.15 ? t / 0.15 : t < 1.45 ? 1 : clamp((1.9 - t) / 0.45, 0, 1); if (dim) { rect('#0b0d18', 0, 0, VW, VH); lay(0.35 * dim); } if (t < 0.3) { g.globalAlpha = a0; return; }
  const notch = 8 * Math.floor(12 * clamp((t - 0.3) / 0.8, 0, 1) + 1e-6), tip = down >= 0 ? y : t < 1.12 ? notch : t < 1.22 ? 96 - Math.round(6 * clamp((t - 1.12) / 0.04, 0, 1)) : Math.round(90 + (y - 90) * clamp((t - 1.22) / 0.08, 0, 1) ** 2), top = t < 1.9 ? 0 : Math.round(y * clamp((t - 1.9) / 0.45, 0, 1));
  if (down < 0) { // the chain from his fist to the hilt of it, out of the picture
    const X0 = h.x - cam + h.face * 8 + (t > 1.12 ? 0 : Math.sin(t * 50)), F = y - 54, T = tip - LONG, at = (v: number): number => Math.round(X0 + (x - X0) * (F - v) / (F - T)); if (t < 1.22) for (let v = F; v > 0; v -= t > 1.12 ? 2 : 5) { const X = at(v); if (t > 1.12) rect(STAR, X, v - 2, 2, 2); else { rect(IRON, X, v - 3, 2, 3); rect(IRON_DK, X, v - 1, 2, 1); } } else for (let i = 0; i < 4; i++) { const v = 20 + i * 32; rect(IRON, at(v) + (i % 2 ? 3 : -3), Math.round(v + (t - 1.22) * 300), 2, 9); }
  }
  if (down >= 0) { // what it has done to the floor
    const k = clamp((2.3 - t) / 0.5, 0, 1), N = clefts(n), far = (60 + 4 * N) * clamp(down / 0.1, 0, 1); for (let i = 0; i < N; i++) { const s = i % 2 ? -1 : 1, v = (Math.floor(i / 2) - (N / 2 - 1) / 2) * 0.26; for (let p = w / 2; p < w / 2 + far; p += 2) { const X = Math.round(x + s * p), Y = Math.round(y + v * (p - w / 2) * 0.8); rect(INK, X - 1, Y - 1, 4, 3); if (p < w / 2 + far * 0.8) rect(t < 1.6 ? STAR : PALE, X, Y, 2, 1); } }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const X = x + s * (w / 2 + 4 + i * 8), H = 9 - 3 * i; rect(INK, X - 4, y - H, 8, H + 2); rect(STONE, X - 3, y - H + 1, 6, H - 1); rect(DUST, X - 3, y - H + 1, 6, 1); } lay(k);
  }
  if (tip > top) {
    // edges ground to a bevel, a deep groove down the middle with the names in it, the blunt end with its corners off; the guard and the hilt, once it is down
    const G0 = tip - LONG, from = Math.max(top, G0), e = Math.round(w * 0.24), gw = w - 2 * e, H = tip - from; if (H > 0) { const cut = (o: number): number => Math.max(0, Math.min(5, tip - from) - o); for (const [c, o, W0] of [[INK, -2, w + 4], [IRON, -1, w + 2], [PALE, 0, w], [BLACK_LT, 2, w - 4]] as const) { rect(c, l + o, from, W0, Math.max(0, H - 5)); for (let q = 0; q < 5; q++) if (cut(q)) rect(c, l + o + q + 1, tip - 5 + q, W0 - 2 * (q + 1), 1); } rect(IRON_DK, l + e - 2, from, 2, Math.max(0, H - 8)); rect(INK, l + e, from, gw, Math.max(0, H - 8)); rect(BLACK, l + e + 2, from, gw - 3, Math.max(0, H - 9)); }
    const lit = namesLit(n), white = namesWhite(n), out = Math.floor(24 * clamp((t - 1.45) / 0.45, 0, 1)), flash = down >= 0 && down < 0.1;
    for (let r = 0; r < 24; r++) { const Y = tip - 15 - r * LINE; if (Y < from || Y < -5) break; const on = r < lit && r >= out, col = !on ? NAME : flash || r < white ? STAR : GOLD; for (let u = e + 3 + (r * 5) % 3, j = 0; u < e + gw - 3; j++) { const len = Math.min(1 + (r * 7 + j * 5) % 4, e + gw - 2 - u), tall = (r * 3 + j) % 3; rect(col, l + u, Y + (tall ? 0 : 2), len, 1); if (tall === 1) rect(col, l + u, Y, 1, 4); else if (tall === 2) rect(col, l + u + len - 1, Y + 1, 1, 3); if ((r + j) % 2) rect(col, l + u, Y + 4, Math.max(1, len - 1), 1); if (on && j === r % 2) rect(STAR, l + u, Y, 1, 1); u += len + 2; } }
    if (G0 > top - 6) { const W1 = w + 26, g0 = x - W1 / 2; rect(INK, g0 - 1, G0 - 5, W1 + 2, 9); rect(BRASS, g0, G0 - 4, W1, 7); rect(GOLD, g0, G0 - 4, W1, 1); for (const s of [0, W1 - 5]) { rect(INK, g0 + s - 1, G0 - 7, 7, 13); rect(BRASS, g0 + s, G0 - 6, 5, 11); } if (G0 - 5 > top) { rect(INK, x - 6, top, 12, G0 - 5 - top); for (let v = G0 - 8; v > top; v -= 4) rect(IRON_DK, x - 4, v, 8, 2); } }
    if (t > 1.22 && down < 0.06) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) rect(PALE, x + s * (w / 2 + 6 + i * 6), Math.max(0, tip - 90 + i * 14), 1, 70); lay(1);
  }
  if (t > 1.9) { for (let i = 0; i < 26; i++) { const u = (i * 0.618) % 1, Y = top + ((t - 1.9) * 260 + i * 23) % Math.max(20, y - top + 20); if (Y < y) rect(i % 3 ? DUST : BLACK_LT, Math.round(l + u * w), Math.round(Y), i % 2 ? 2 : 1, 2); } lay(clamp((2.35 - t) / 0.2, 0, 1)); }
  if (down >= 0 && down < 0.45 && D) { const u = down / 0.45, H = Math.round(24 * (u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75)); for (const m of nearest(D.on, (q) => q.x)) { const X = Math.round(m.x - cam), Y = Math.round(m.y); for (const [c, W0, k] of [[RED, 9, 1], [FIRE, 6, 0.8], [LAMP, 3, 0.55]] as const) { const H1 = Math.round(H * k); rect(c, X - (W0 >> 1), Y - (H1 >> 1), W0, H1 >> 1); rect(c, X - (W0 >> 2), Y - H1, Math.max(1, W0 >> 1), H1 - (H1 >> 1)); } } lay(0.9); }
  g.globalAlpha = a0;
}

/** 破甲斩's wave (docs/ART.md 宣判（336）): a straight slanting cut going along the floor, bits of plate behind it. */
export function drawSinCut(p: WaveProj, sx: number): void {
  const k = p.big ?? 1, H = Math.round(46 * k), y = Math.round(p.y), a = g.globalAlpha; for (let v = 0; v < H; v += 2) { const X = Math.round(sx + p.face * (v * 0.35 - 8)); rect('#8a6a2e', X - 4, y - v - 2, 8, 2); rect(BRASS, X - 3, y - v - 2, 6, 2); rect(STAR, X - 1, y - v - 2, 3, 2); }
  for (let i = 0; i < 5; i++) { const u = (p.t * 5 + i * 0.37) % 1; rect(i % 2 ? BRASS : DUST, Math.round(sx - p.face * (10 + 26 * u)), Math.round(y - 6 - ((i * 11) % 30) - 10 * u * (1 - u)), 3, 2); } g.globalAlpha = a * clamp((p.life - p.t) / 0.1, 0, 1); flush(g); g.globalAlpha = a;
}

/** The icon of the 觉醒 on the HUD (docs/ART.md 宣判的觉醒图标), 9 × 9 about (`x`, `y`): a blunt sword point down, two chains crossed behind it. */
const ICON = ['k...g...k', '.k..g..k.', '.ggggggg.', '...bsb...', '...bsb...', '...bsb...', '..kbsbk..', '.k.bsb.k.', 'k..bbb..k'];
export function sentenceIcon(x: number, y: number, u: number): void {
  const t = game.atime - passedAt(), lit = t >= 0 && t < 0.15; for (const o of [0.7, 0]) ICON.forEach((row, v) => { for (let i = 0; i < 9; i++) if (row[i] !== '.') { cx.fillStyle = o ? INK : row[i] === 'k' ? (lit ? STAR : IRON) : row[i] === 'g' ? BRASS : row[i] === 'b' ? PALE : STAR; cx.fillRect(x + (i - 4.5 - o) * u, y + (v - 4.5 - o) * u, (1 + 2 * o) * u, (1 + 2 * o) * u); } });
}
