// 影印 and 背刺 (BACKLOG 287, docs/ART.md 主角的影子, 背后那半圈, 影印（M10）): the hero's outline lying on the floor, the jump back to it, one end grown out of the shadow, the other
// fallen to paper; the half ring at the feet of whoever has its back to him; the mark on the HUD, and the arrow at the edge of the picture.
import { game, save, W } from '../logic/state';
import { clamp } from '../logic/util';
import { atBackOf } from '../logic/back';
import { imprintHud, imprintNow, imprintsNow, leapt } from '../logic/shade';
import { twinNow } from '../logic/twinShade';
import { decoyNow } from '../logic/decoy';
import { bigOf } from '../logic/pace';
import { SCARF } from './heroBody';
import { flush, rect } from './batch';
import { ell, g, px } from './gfx';
import { FLAT_HERO, FLAT_RUNS, RAVEN, RIM, SHADE } from './ravenOutfit';
import { cx, S } from './screen';
import { ghost, up } from './shadeArts';

/** An arc on the floor, 2 px thick, from `a0` to `a1` (0: right), in whole pixels; one fill, a dozen feet are lit at once (the canvas budget, BACKLOG 300). */
export function arc(x: number, y: number, rx: number, ry: number, a0: number, a1: number, c: string, h = 2): void {
  const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * rx / 1.5)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); rect(c, Math.round(x + Math.cos(a) * rx - 1), Math.round(y + Math.sin(a) * ry - 1), 2, h); } flush(g);
}
/** How long the last of the jump is seen, s. */
const SEEN = 0.42;

/** On the floor, under every warning: the 影印, the half rings. */
export function drawImprint(cam: number): void {
  if (save.branch !== 'raven') return; const h = W.hero, aim = imprintNow(), two = imprintsNow().length > 1 && !twinNow() /* 影缚: he goes to where his shadow stands, to neither */; if (!h) return;
  for (const m of imprintsNow()) { // of two (断链 3 件, BACKLOG 300) the one he would jump to is dark, its edge lit; the other pale
    const x = Math.round(m.x - cam), y = Math.round(m.y), age = game.atime - m.born, seen = clamp(age / 0.12, 0, 1) * (m.left < 1.5 && Math.sin(m.left * 18) < -0.2 ? 0.45 : 1) * (two && m !== aim ? 0.45 : 1), d = h.x - m.x, to = Math.sign(d) || 1, far = Math.round(clamp((Math.abs(d) - 30) / 220, 0, 1) * 14), f = m.face;
    for (let i = 0; i < far; i++) { g.globalAlpha = seen * 0.7 * (1 - i / far); px(x + to * (13 + i) - (to < 0 ? 1 : 0), y - 1, 1, i < far / 2 ? 3 : 2, SHADE); } // drawn out towards him
    const glow = 0.8 + 0.2 * Math.sin(game.atime * 3.2), n = FLAT_HERO[0].length, mid = FLAT_HERO.length / 2; for (const { c, v, u0, u1 } of FLAT_RUNS) { const gold = c === 'R'; /* (one line along him: the lower edge in gold too, each limb was a link of a chain, BACKLOG 308) */ g.globalAlpha = seen * (gold ? glow : 1); px(x + (f > 0 ? n / 2 - 1 - u1 : u0 - n / 2), y - mid + v, u1 - u0 + 1, 1, gold ? RIM : c === 'a' ? SCARF[0] : BODY); }
    if (!twinNow()) { g.globalAlpha = seen; up(ghost(h), x, y, f, 1, 1); } // he stood here (BACKLOG 308)
    if (two && m === aim) { g.globalAlpha = seen * glow; arc(x, y, n / 2 + 5, mid + 4, 0, Math.PI * 2, RAVEN, 1); }
    g.globalAlpha = 1;
  }
  const V = W.D.view.backArc; for (const e of W.ents) {
    if (Math.abs(e.x - h.x) > V.far || Math.abs(e.y - h.y) > V.row || !atBackOf(h, e)) continue; const s = Math.sign(-e.face), rx = e.w / 2 + 7, ry = Math.max(4, rx * 0.34), a0 = s > 0 ? -Math.PI / 2 : Math.PI / 2, x = e.x - cam, k = Math.abs(e.x - h.x) - e.w / 2 > V.near || Math.abs(e.y - h.y) > V.nearRow ? V.dim : 1 /* out of his reach: a shade less (BACKLOG 305) */;
    g.globalAlpha = 0.55 * k; arc(x, e.y + 1, rx + 1, ry + 1, a0, a0 + Math.PI, '#1a1024', 3); g.globalAlpha = k; arc(x, e.y, rx, ry, a0, a0 + Math.PI, RAVEN); g.globalAlpha = 0.35 * k; arc(x, e.y, rx - 3, ry - 1, a0, a0 + Math.PI, RAVEN, 1); g.globalAlpha = 1;
  }
}

/** The outline is lighter than the darkest floors, or it is lost on them (playtest 287). */
const BODY = '#2c3660';
/** Standing, a sheet of paper `wide` (−1 to 1) of its breadth; from row `z0` to `z1` of it, moved by (`dx`, `dy`). */
function sheet(x: number, y: number, face: number, wide: number, z0 = 0, z1 = 99, dx = 0, dy = 0): void {
  const n = FLAT_HERO[0].length, mid = FLAT_HERO.length / 2; for (let u = Math.max(0, z0); u < Math.min(n, z1); u++) for (let v = 0; v < FLAT_HERO.length; v++) { const c = FLAT_HERO[v][u]; if (c !== '.') px(x + dx + (v - mid) * 1.5 * wide * face, y + dy - n + u, 2, 1, c === 'a' ? SCARF[0] : c === 'S' ? BODY : RIM); }
}
/** The sheet has turned edge on by then, s; then it is three pieces coming down: [from row, to row, drift]. */
const TURNED = 0.12, PIECES = [[0, 12, -9], [12, 21, 11], [21, 36, -4]] as const;
/** Over everybody: the shadow he goes into and comes out of, the ring about him; where he was, scraps of paper coming down. */
export function drawLeap(cam: number): void {
  const L = leapt(), h = W.hero; if (!L || !h || save.branch !== 'raven') return; const pool = (x: number, y: number, k: number): void => { if (k <= 0) return; ell(x - cam, y, 18 * k, 5 * k, RIM); ell(x - cam, y, 18 * k - 1.2, 5 * k - 1, SHADE); };
  if (L.at === null) { if (h.cast === L.cast && h.state === 'move') pool(h.x, h.y, clamp(h.mt / 0.06, 0, 1)); return; }
  const t = game.atime - L.at; if (t < 0 || t > SEEN) return; const J = W.D.skills.imprint.imprint!.jump, r = J.blast.r * bigOf(h), out = clamp(t / 0.13, 0, 1), fade = clamp(1 - (t - 0.1) / 0.16, 0, 1);
  pool(L.x1, L.y1, clamp(1 - t / 0.2, 0, 1)); if (t < 0.07) for (const [x, y] of [[L.x0, L.y0], [L.x1, L.y1]]) { const k = 1 - t / 0.07; g.globalAlpha = 0.9; px(x - cam - 13 * k, y - 20, 26 * k, 1, RIM); px(x - cam - 1, y - 20 - 18 * k, 2, 36 * k, RIM); g.globalAlpha = 1; } // both ends at once, a card turned over
  if (fade > 0) { g.globalAlpha = fade; const ry = r * J.blast.yScale; arc(L.x1 - cam, L.y1, r * out, ry * out, 0, Math.PI * 2, SHADE, 3); arc(L.x1 - cam, L.y1 + 1, r * out - 3, ry * out - 1, 0, Math.PI * 2, RAVEN, 1); /* (gold, it was a boss's warning) */ for (let i = 0; i < 6; i++) { const a = Math.PI * (1.08 + i * 0.168), q = r * out * 0.9; px(L.x1 - cam + Math.cos(a) * q - 2, L.y1 + Math.sin(a) * ry * out * 0.9 - 9 * fade, 3, 9 * fade, SHADE); } g.globalAlpha = 1; }
  const X = L.x0 - cam; if (t < TURNED) { sheet(X, L.y0, L.face, Math.max(0.05, Math.cos(t / TURNED * Math.PI / 2))); return; }
  const u = (t - TURNED) / (SEEN - TURNED); g.globalAlpha = clamp((1 - u) * 1.8, 0, 1); for (const [a, z, d] of PIECES) sheet(X, L.y0, L.face, 0.7 * Math.sin(u * 5 + a), a, z, d * u, (FLAT_HERO[0].length - z) * u * u); g.globalAlpha = 1;
}

/** The mark on the HUD (docs/ART.md 影印（M10）), its middle at (`x`, `y`), logical px: a small shadow, how long it stays running back round it; none left: an empty place. */
export function drawImprintHud(x: number, y: number): { left: number } | null {
  const q = imprintHud(); if (!q) return null; const m = q.mark, r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect((x + u) * S, (y + v) * S, w * S, h * S); }, ring = (k: number, c: string): void => { cx.strokeStyle = c; cx.lineWidth = 1.1 * S; cx.beginPath(); cx.arc(x * S, y * S, 4.4 * S, -Math.PI / 2 - Math.PI * 2 * k, -Math.PI / 2); cx.stroke(); };
  cx.fillStyle = '#0b0d18'; cx.beginPath(); cx.arc(x * S, y * S, 5.2 * S, 0, Math.PI * 2); cx.fill(); ring(1, '#4a3a5a'); if (m) ring(m.left / m.of, RAVEN);
  const c = m ? '#9aabea' : '#262b44'; r(-1, -3, 2, 2, c); r(-1.6, -1, 3.2, 2.4, c); r(-1.6, 1.4, 1.2, 1.8, c); r(0.4, 1.4, 1.2, 1.8, c); if (m) { r(-2.8, -1.2, 1.8, 0.9, SCARF[0]); r(0.9, -1, 0.7, 2.2, RIM); } if (imprintsNow().length > 1) { r(2.4, -5.6, 3.2, 3.2, '#0b0d18'); r(3, -5, 2, 2, RAVEN); } /* one more besides (断链 3 件, BACKLOG 300) */
  return { left: m ? m.left : 0 };
}
/** A small arrow at the edge of the picture, its middle at (`X`, `Y`), pointing `a` (0: right). */
function pointer(X: number, Y: number, a: number, col: string): void {
  cx.save(); cx.translate(X * S, Y * S); cx.rotate(a); for (const [o, c] of [[1.4, '#0b0d18'], [0, col]] as const) { cx.fillStyle = c; cx.beginPath(); cx.moveTo((5 + o * 1.4) * S, 0); cx.lineTo((-3.5 - o) * S, (-5.5 - o * 1.4) * S); cx.lineTo((-1.5 - o) * S, 0); cx.lineTo((-3.5 - o) * S, (5.5 + o * 1.4) * S); cx.closePath(); cx.fill(); } cx.restore();
}
/** Half of a shadow on its feet, px. */
const HALF = 20;
/** Where it points: past the left or right end of the picture, or down, where the skill bar (`bar`, view px) lies over the spot. */
export type Edge = 'left' | 'right' | 'under';
function pointAt(m: { x: number; y: number } | null, x0: number, w: number, top: number, bar: { left: number; top: number } | null, col: string, lift = 0, /** how much of it (px from its feet) must be under the bar: one that stands is in sight with only its feet there */ deep = 0): Edge | null {
  if (!m) return null; const x = m.x - x0, y = top + m.y; if (x <= -6 || x >= w + 6) { const d = x < 0 ? -1 : 1; pointer(d < 0 ? 7 : w - 7, (d > 0 && bar ? Math.min(y - 3, bar.top - 9) /* clear of the skill bar */ : y - 3) - lift, d < 0 ? Math.PI : 0, col); return d < 0 ? 'left' : 'right'; }
  if (bar && x > bar.left && y - deep > bar.top) { pointer(Math.min(x, w - 7), bar.top - 8 - lift, Math.PI / 2, col); return 'under'; } return null;
}
/** The 影印 out of sight: an arrow at that edge. `x0`: the room px at the picture's left, `w`: how wide it is. */
export const drawImprintArrow = (x0: number, w: number, top: number, bar: { left: number; top: number } | null = null): Edge | null => pointAt(save.branch === 'raven' ? twinNow() ?? imprintNow() : null /* where a press takes him */, x0, w, top, bar, RAVEN, 0, twinNow() ? HALF : 0);
/** The 影分身 out of sight (BACKLOG 305): the same in its own dimmed gold, a little higher. */
export const drawDecoyArrow = (x0: number, w: number, top: number, bar: { left: number; top: number } | null = null): Edge | null => pointAt(decoyNow(), x0, w, top, bar, RIM, 14, HALF);
