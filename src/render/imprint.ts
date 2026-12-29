// 影印 and 背刺 (BACKLOG 287, docs/ART.md 主角的影子, 背后那半圈, 影印（M10）): the hero's outline lying on the floor, the jump back to it, one end grown out of the shadow, the other
// fallen to paper; the half ring at the feet of whoever has its back to him; the mark on the HUD, and the arrow at the edge of the picture.
import { game, save, W } from '../logic/state';
import { clamp } from '../logic/util';
import { atBackOf } from '../logic/back';
import { imprintHud, imprintNow, leapt } from '../logic/shade';
import { bigOf } from '../logic/pace';
import { SCARF } from './heroBody';
import { ell, g, px } from './gfx';
import { FLAT_HERO, RAVEN, RIM, SHADE } from './ravenOutfit';
import { cx, S } from './screen';

/** An arc on the floor, 2 px thick, from `a0` to `a1` (0: right), in whole pixels. */
function arc(x: number, y: number, rx: number, ry: number, a0: number, a1: number, c: string, h = 2): void {
  const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * rx / 1.5)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); px(x + Math.cos(a) * rx - 1, y + Math.sin(a) * ry - 1, 2, h, c); }
}
/** How long the last of the jump is seen, s. */
const SEEN = 0.42;

/** On the floor, under every warning: the 影印, the half rings. */
export function drawImprint(cam: number): void {
  if (save.branch !== 'raven') return; const h = W.hero, m = imprintNow(); if (!h) return;
  if (m) {
    const x = Math.round(m.x - cam), y = Math.round(m.y), age = game.atime - m.born, seen = clamp(age / 0.12, 0, 1) * (m.left < 1.5 && Math.sin(m.left * 18) < -0.2 ? 0.45 : 1), d = h.x - m.x, to = Math.sign(d) || 1, far = Math.round(clamp((Math.abs(d) - 30) / 220, 0, 1) * 14), f = m.face;
    for (let i = 0; i < far; i++) { g.globalAlpha = seen * 0.7 * (1 - i / far); px(x + to * (13 + i) - (to < 0 ? 1 : 0), y - 1, 1, i < far / 2 ? 3 : 2, SHADE); } // drawn out towards him
    const glow = 0.6 + 0.4 * Math.sin(game.atime * 3.2); FLAT_HERO.forEach((r, v) => { for (let u = 0; u < r.length; u++) { const c = r[u]; if (c === '.') continue; g.globalAlpha = seen * (c === 'R' ? glow : 0.92); px(x + (f > 0 ? 15 - u : u - 16), y - 4 + v, 1, 1, c === 'R' ? RIM : c === 'a' ? SCARF[1] : SHADE); } });
    g.globalAlpha = 1;
  }
  const V = W.D.view.backArc; for (const e of W.ents) {
    if (Math.abs(e.x - h.x) > V.far || Math.abs(e.y - h.y) > V.row || !atBackOf(h, e)) continue; const s = Math.sign(-e.face), rx = e.w / 2 + 7, ry = Math.max(4, rx * 0.34), a0 = s > 0 ? -Math.PI / 2 : Math.PI / 2, x = e.x - cam;
    g.globalAlpha = 0.55; arc(x, e.y + 1, rx + 1, ry + 1, a0, a0 + Math.PI, '#1a1024', 3); g.globalAlpha = 1; arc(x, e.y, rx, ry, a0, a0 + Math.PI, RAVEN); g.globalAlpha = 0.35; arc(x, e.y, rx - 3, ry - 1, a0, a0 + Math.PI, RAVEN, 1); g.globalAlpha = 1;
  }
}

/** Where the scraps come from: [x, up, w, h] of the outline as it stood, the scarf last. */
const SCRAPS: readonly (readonly [number, number, number, number])[] = [[-4, 34, 7, 5], [-5, 28, 5, 4], [2, 27, 5, 4], [-6, 23, 5, 5], [0, 22, 6, 5], [-5, 17, 6, 4], [2, 16, 4, 4], [-6, 12, 4, 6], [1, 11, 5, 5], [-7, 5, 5, 5], [3, 5, 5, 5], [-9, 29, 5, 2]];
/** Over everybody: the shadow he goes into and comes out of, the ring about him; where he was, scraps of paper coming down. */
export function drawLeap(cam: number): void {
  const L = leapt(), h = W.hero; if (!L || !h || save.branch !== 'raven') return; const pool = (x: number, y: number, k: number): void => { if (k <= 0) return; ell(x - cam, y, 18 * k, 5 * k, RIM); ell(x - cam, y, 18 * k - 1.2, 5 * k - 1, SHADE); };
  if (L.at === null) { if (h.cast === L.cast && h.state === 'move') pool(h.x, h.y, clamp(h.mt / 0.06, 0, 1)); return; }
  const t = game.atime - L.at; if (t < 0 || t > SEEN) return; const J = W.D.skills.imprint.imprint!.jump, r = J.blast.r * bigOf(h), out = clamp(t / 0.13, 0, 1), fade = clamp(1 - (t - 0.1) / 0.16, 0, 1);
  pool(L.x1, L.y1, clamp(1 - t / 0.2, 0, 1)); if (t < 0.07) for (const [x, y] of [[L.x0, L.y0], [L.x1, L.y1]]) { const k = 1 - t / 0.07; g.globalAlpha = 0.9; px(x - cam - 13 * k, y - 20, 26 * k, 1, RIM); px(x - cam - 1, y - 20 - 18 * k, 2, 36 * k, RIM); g.globalAlpha = 1; } // both ends at once, a card turned over
  if (fade > 0) { g.globalAlpha = fade; const ry = r * J.blast.yScale; arc(L.x1 - cam, L.y1, r * out, ry * out, 0, Math.PI * 2, SHADE, 3); arc(L.x1 - cam, L.y1 + 1, r * out - 3, ry * out - 1, 0, Math.PI * 2, RIM, 1); for (let i = 0; i < 6; i++) { const a = Math.PI * (1.08 + i * 0.168), q = r * out * 0.9; px(L.x1 - cam + Math.cos(a) * q - 2, L.y1 + Math.sin(a) * ry * out * 0.9 - 9 * fade, 3, 9 * fade, SHADE); } g.globalAlpha = 1; }
  const u = t / SEEN; SCRAPS.forEach(([x, z, w, l], i) => {
    const s = Math.sin(i * 5.3), X = L.x0 - cam + (L.face * x + (L.face < 0 ? -w : 0)) + s * 22 * u, Y = L.y0 - z * (1 - u * u) + Math.sin(u * 9 + i) * 2 - 6 * Math.sin(Math.PI * u), W0 = Math.max(1, Math.round(w * Math.abs(Math.cos(u * 6 + i * u * 2)))); g.globalAlpha = clamp((1 - u) * 2, 0, 1); const red = i === SCRAPS.length - 1;
    px(X, Y, W0, l, red ? SCARF[1] : SHADE); if (!red) { px(X, Y, W0, 1, RIM); if (i % 2) px(X, Y, 1, l, RIM); }
  }); g.globalAlpha = 1;
}

/** The mark on the HUD (docs/ART.md 影印（M10）), its middle at (`x`, `y`), logical px: a small shadow, how long it stays running back round it; none left: an empty place. */
export function drawImprintHud(x: number, y: number): { left: number } | null {
  const q = imprintHud(); if (!q) return null; const m = q.mark, r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect((x + u) * S, (y + v) * S, w * S, h * S); }, ring = (k: number, c: string): void => { cx.strokeStyle = c; cx.lineWidth = 1.1 * S; cx.beginPath(); cx.arc(x * S, y * S, 4.4 * S, -Math.PI / 2 - Math.PI * 2 * k, -Math.PI / 2); cx.stroke(); };
  cx.fillStyle = '#0b0d18'; cx.beginPath(); cx.arc(x * S, y * S, 5.2 * S, 0, Math.PI * 2); cx.fill(); ring(1, '#4a3a5a'); if (m) ring(m.left / m.of, RAVEN);
  const c = m ? '#5a68a4' : '#262b44'; r(-1, -3, 2, 2, c); r(-1.6, -1, 3.2, 2.4, c); r(-1.6, 1.4, 1.2, 1.8, c); r(0.4, 1.4, 1.2, 1.8, c); if (m) { r(-2.8, -1.2, 1.8, 0.9, SCARF[0]); r(0.9, -1, 0.7, 2.2, RIM); }
  return { left: m ? m.left : 0 };
}
/** The 影印 out of the picture: a small arrow at that edge. `x0`: the room px at the picture's left, `w`: how wide it is. */
export function drawImprintArrow(x0: number, w: number, top: number): 'left' | 'right' | null {
  const m = save.branch === 'raven' ? imprintNow() : null; if (!m) return null; const x = m.x - x0; if (x > -6 && x < w + 6) return null; const d = x < 0 ? -1 : 1, X = d < 0 ? 5 : w - 5, Y = top + m.y - 3;
  for (const [o, c] of [[1.2, '#0b0d18'], [0, RAVEN]] as const) { cx.fillStyle = c; cx.beginPath(); cx.moveTo((X + d * (3 + o)) * S, Y * S); cx.lineTo((X - d * (2.5 + o)) * S, (Y - 4 - o * 1.4) * S); cx.lineTo((X - d * (2.5 + o)) * S, (Y + 4 + o * 1.4) * S); cx.closePath(); cx.fill(); }
  return d < 0 ? 'left' : 'right';
}
