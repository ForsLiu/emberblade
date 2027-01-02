// What 圣光护盾, 圣域 and 光之冲锋 look like (BACKLOG 330, docs/ART.md 骑士的技能特效（M11）, 物件 圣域、光路): a skin of light in six-cornered plates about him, fewer the less it still takes, the one struck bright; a wide
// flat ring of twelve candles drawn on the floor, faint, a wave of the colour of dawn running out of the middle of it each time it is lit; a strip of light with a worn edge along the row he came. On
// the floor everything lies under every warning. The rules: logic/aegis.ts, logic/sanctum.ts.
import { wardGone, wardNow } from '../logic/aegis';
import { groundsNow, haloNow, pathsNow } from '../logic/sanctum';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { flush, rect } from './batch';
import { ell, g, px } from './gfx';
import { cx, S } from './screen';

const DAWN = '#f2b48a', STAR = '#fff6d8', GOLD = '#ffd36b', INK = '#14101c';
const ring = (x: number, y: number, rx: number, ry: number, col: string, w: number): void => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.stroke(); };
/** What a 圣光护盾 left in 行走圣坛 (BACKLOG 335): six of its plates lying flat in a ring, a candle drawn on each, `k` there, `lit` (`u` of it gone). */
function shard(x: number, y: number, rx: number, ry: number, k: number, lit: number, u: number): void {
  g.globalAlpha = k * (0.08 + 0.24 * lit); ell(x, y, rx, ry, DAWN); g.globalAlpha = k * (0.42 + 0.5 * lit); ring(x, y, rx, ry, DAWN, 1); if (lit) { const e = 1 - (1 - u) ** 2; g.globalAlpha = k * lit; ring(x, y, rx * e, ry * e, STAR, 2); }
  for (let i = 0; i < 6; i++) { const w = ((i + 0.5) / 6) * Math.PI * 2, X = Math.round(x + Math.cos(w) * rx), Y = Math.round(y + Math.sin(w) * ry), c = lit ? STAR : DAWN; rect(c, X - 3, Y - 2, 6, 1); rect(c, X - 5, Y - 1, 1, 2); rect(c, X + 4, Y - 1, 1, 2); rect(c, X - 3, Y + 1, 6, 1); rect(DAWN, X - 1, Y - 5, 3, 5); rect(GOLD, X, Y - 7, 1, 2); } g.globalAlpha = k * (0.65 + 0.35 * lit); flush(g);
}
/** On the floor, under the warnings: the strips, then the rings. */
export function drawHolyFloor(cam: number): void {
  const t = game.atime, a0 = g.globalAlpha;
  for (const p of pathsNow()) {
    const k = clamp((p.K.time - p.t) / 0.8, 0, 1), y = Math.round(p.y), x0 = Math.round(p.x0 - cam) - 8, x1 = Math.round(p.x1 - cam) + 8;
    for (let v = -p.half; v < p.half; v += 2) { const u = Math.abs(v + 1) / p.half, rag = (i: number): number => Math.round((3 + 7 * u) * (0.5 + 0.5 * Math.sin(v * 2.3 + i))); g.globalAlpha = a0 * k * (0.3 - 0.2 * u); px(x0 + rag(1), y + v, Math.max(1, x1 - x0 - rag(1) - rag(4)), 2, DAWN); }
    for (let i = 0; i < (x1 - x0) / 16; i++) { const q = (t * 0.7 + i * 0.37) % 1; g.globalAlpha = a0 * k * 0.7 * (1 - q); px(x0 + 8 + i * 16 + ((i * 5) % 7), y - Math.round(q * 12) + ((i * 11) % 17) - 8, 1, 2, i % 3 ? GOLD : STAR); }
    const h = W.hero; if (h && Math.abs(h.y - p.y) <= p.half && h.x > p.x0 - 8 && h.x < p.x1 + 8 && h.z <= 0) { g.globalAlpha = a0 * k * 0.45; ell(Math.round(h.x - cam), Math.round(h.y), 15, 5, GOLD); }
  }
  for (const c of groundsNow()) {
    const on = clamp(c.t / 0.25, 0, 1), k = on * clamp((c.K.time - c.t) / 0.8, 0, 1), x = Math.round(c.x - cam), y = Math.round(c.y), u = (t - c.litAt) / 0.42, lit = u < 1 ? 1 - u : 0, grow = 0.3 + 0.7 * on;
    if (c.small) { shard(x, y, c.rx, c.ry, a0 * k, lit, u); continue; }
    g.globalAlpha = a0 * k * (0.08 + 0.24 * lit); ell(x, y, c.rx * grow, c.ry * grow, DAWN);
    g.globalAlpha = a0 * k * (0.42 + 0.5 * lit); ring(x, y, c.rx * grow, c.ry * grow, DAWN, 1); g.globalAlpha = a0 * k * (0.2 + 0.4 * lit); ring(x, y, c.rx * 0.72 * grow, c.ry * 0.72 * grow, DAWN, 1);
    if (lit) { const e = 1 - (1 - u) ** 2; g.globalAlpha = a0 * k * lit * 0.55; ring(x, y, c.rx * e, c.ry * e, DAWN, 6); g.globalAlpha = a0 * k * lit; ring(x, y, c.rx * e, c.ry * e, STAR, 2); }
    for (let i = 0; i < 12; i++) { // the candles: drawn on the slabs in light, standing up with a flame for a moment as it is lit
      const w = ((i + 0.5) / 12) * Math.PI * 2, X = Math.round(x + Math.cos(w) * c.rx * 0.86 * grow), Y = Math.round(y + Math.sin(w) * c.ry * 0.86 * grow), tall = 5 + Math.round(4 * lit), f = Math.floor(t * 8 + i) % 2;
      g.globalAlpha = a0 * k * (0.5 + 0.5 * lit); px(X - 1, Y - tall, 3, tall, DAWN); px(X - 2, Y, 5, 1, DAWN); g.globalAlpha = a0 * k * (0.55 + 0.45 * lit); px(X, Y - tall - 2 - (lit ? 2 + f : 0), 1, 2 + (lit ? 2 + f : 0), lit ? STAR : GOLD); if (lit > 0.3) { px(X - 1, Y - tall - 3, 3, 2, GOLD); }
    }
  }
  g.globalAlpha = a0;
}

/** The plates of the skin of light: middle, from the middle of him. Those over his head and behind it last, so that they are the last to go: clear of his own shield. */
const PLATES: readonly (readonly [number, number])[] = [[0, -14], [-9, 4], [8, 7], [-8, -5], [0, 24], [14, 20], [-14, 20], [-20, 9], [20, 9], [20, -5], [7, -25], [-20, -12], [13, -16], [-7, -25]];
function plate(x: number, y: number, r: number, fill: number, edge: string, line: number): void {
  const a = g.globalAlpha; g.beginPath(); for (let i = 0; i < 6; i++) { const w = (i / 6) * Math.PI * 2 + Math.PI / 6; if (i) g.lineTo(x + Math.cos(w) * r, y + Math.sin(w) * r); else g.moveTo(x + Math.cos(w) * r, y + Math.sin(w) * r); } g.closePath();
  g.globalAlpha = a * fill; g.fillStyle = DAWN; g.fill(); g.globalAlpha = a * line; g.strokeStyle = edge; g.lineWidth = 1; g.stroke(); g.globalAlpha = a;
}
/** Over everybody: the light about him; the light before the shield of a 光之冲锋 and what trails off it. */
export function drawHolyLight(cam: number): void {
  const h = W.hero; if (!h) return; const x = Math.round(h.x - cam), y = Math.round(h.y - h.z - 24), q = wardNow(), f = h.face, a0 = g.globalAlpha;
  if (q) {
    const n = Math.max(3, Math.ceil(PLATES.length * (q.v / q.max))), up = clamp(q.since / 0.18, 0, 1), dying = q.left < 1.5 && Math.floor(game.atime * 8) % 2 ? 0.45 : 1, hit = clamp(1 - q.sinceHit / 0.2, 0, 1);
    PLATES.slice(-n).forEach(([u, v], i) => { const rise = clamp(up * 1.8 - (24 - v) / 60, 0, 1); if (!rise) return; const front = u > 12, few = q.v / q.max < 0.35, glint = Math.sin(game.atime * 2.6 + i * 1.9) > 0.86; g.globalAlpha = a0 * dying * rise; plate(x + f * u, y + v, 8, (Math.abs(u) > 11 || Math.abs(v) > 18 ? 0.17 : 0.07) + (front ? 0.6 * hit : 0), front && hit ? STAR : glint ? GOLD : DAWN, (Math.abs(u) > 11 || Math.abs(v) > 18 ? 0.75 : 0.3) + 0.25 * hit); if (few && Math.floor(game.atime * 6) % 2) plate(x + f * u, y + v, 6, 0.3, STAR, 1); });
    g.globalAlpha = a0;
  }
  const s = wardGone(); if (s < 0.32) PLATES.forEach(([u, v], i) => { const e = 1 - (1 - s / 0.32) ** 2, d = Math.hypot(u, v) || 1; g.globalAlpha = a0 * (1 - s / 0.32); plate(x + (u / d) * (22 + 54 * e), y + (v / d) * (22 + 26 * e), 7 - 4 * e, 0.45, i % 2 ? STAR : DAWN, 1); });
  if (h.state === 'move' && h.mkey === 'lightRush' && h.move?.lunge) {
    const [t0, t1, v] = h.move.lunge, t = h.mt; if (t > t0 && t < t1 + 0.12) { const k = t > t1 ? 1 - (t - t1) / 0.12 : 1, back = Math.min(90, (t - t0) * v); // a tall flat face of light on the shield, long threads of it behind
      for (const [w, c, o] of [[9, DAWN, 0.4], [4, GOLD, 0.7], [2, STAR, 1]] as const) for (let j = -22; j <= 22; j += 2) { const n = Math.max(1, Math.round(w * (Math.abs(j) > 16 ? 0.5 : 1))); g.globalAlpha = a0 * k * o; px(f > 0 ? x + 33 - n : x - 33, y + 2 + j, n, 2, c); } // (upright and straight: no light of his is bent)
      for (let i = 0; i < 9; i++) { const j = -20 + i * 5, l = Math.round(back * (0.45 + 0.55 * (((i * 5) % 9) / 8))), o = 14 - ((i * 7) % 11); g.globalAlpha = a0 * k * 0.55; px(f > 0 ? x + o - l : x - o, y + j, l, i % 3 ? 1 : 2, i % 2 ? DAWN : STAR); }
    }
  }
  g.globalAlpha = a0;
}

const hud = (x: number, y: number, rows: readonly string[], cols: Record<string, string>): void => rows.forEach((row, v) => [...row].forEach((c, u) => { if (c !== '.') { cx.fillStyle = cols[c]; cx.fillRect((x + u) * S, (y + v) * S, S + 0.4, S + 0.4); } }));
/** On the HUD, its middle at (`x`, `y`): a six-cornered plate, and the seconds it lasts; a candle in a ring, and the seconds of what he stands in. Null: none. */
export function drawWardHud(x: number, y: number): number | null {
  const q = wardNow(); if (!q) return null; hud(x - 4, y - 4, ['...i...', '.iiaii.', 'iaabbai', 'iabbbai', 'iabbbai', 'iaabbai', '.iiaii.', '...i...'], { i: INK, a: '#5c4a3e', b: '#5c4a3e' }); const ROWS = ['..aa...', '.abba..', '.bbba..', '.bbba..', '.abba..', '..aa...'], k = Math.ceil((q.v / q.max) * 6); hud(x - 4, y - 3, ROWS.map((r, j) => (6 - j <= k ? r : '')), { a: DAWN, b: STAR }); /* (emptied from above as it is used up) */ return Math.ceil(q.left);
}
export function drawHaloHud(x: number, y: number): number | null {
  const q = haloNow(W.hero); if (!q) return null; hud(x - 5.5, y - 3, ['....s....', '.s..g..s.', '.g..a..g.', '.a..a..a.', '.a..a..a.', 'aaaaaaaaa'], { g: GOLD, s: STAR, a: DAWN }); return Math.ceil(q.left);
}
