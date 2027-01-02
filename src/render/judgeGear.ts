// What a 惩戒骑士's own gear looks like at work (BACKLOG 339, docs/ART.md 套装和史诗的特效·骑士的; the rules: logic/judgeGear.ts): 铁律's long split, lit cell by cell as it runs; 判词's great seal of wax slapped on the floor; the
// iron feathers and broken bars flung out as 空匣子 bursts. 判罪's strokes and 铁律's iron rims are on the locks (render/sins.ts). Iron, wax and pale star: none of the long night's cold. No random number is asked for.
import { BURST_SEEN, burstsNow, SPLIT_SEEN, splitsNow, STAMP_SEEN, stampsNow } from '../logic/judgeGear';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { flush, rect } from './batch';
import { ell, g, px } from './gfx';

const INK = '#14101c', STAR = '#fff6d8', PALE = '#b8c6e6', IRON = '#7d92c4', IRON_DK = '#3a3f52', GREY = '#6c7387', WAX = '#8a2436', WAX_LT = '#b8405a', WAX_DK = '#5c1626';
const ring = (x: number, y: number, rx: number, ry: number, col: string, w: number): void => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.stroke(); };
/** One cell of the split, px; how far up or down of its row it wanders, cell by cell. */
const CELL = 13, WAY = [0, 1, -1, 2, 0, -2, 1, -1, 0, 2, -1, 1] as const;

/** On the floor, under the warnings. */
export function drawJudgeFloor(cam: number): void {
  const now = game.atime, a0 = g.globalAlpha;
  for (const q of splitsNow()) {
    const age = now - q.at, out = clamp(1 - (age - q.len / q.speed - 0.15) / (SPLIT_SEEN - 0.15), 0, 1); if (out <= 0) continue; g.globalAlpha = a0 * out;
    for (let i = 0; i * CELL < q.ran; i++) { // each lit as the split comes to it, then going out
      const lit = age - (i * CELL) / q.speed, w = Math.min(CELL, q.len - i * CELL), x = Math.round(q.x - cam + q.face * i * CELL) - (q.face < 0 ? w : 0), y = Math.round(q.y) + WAY[i % WAY.length], h = lit < 0.06 ? 7 : 5;
      rect(INK, x - 1, y - (h >> 1), w + 2, h); if (i % 3 === 1) { rect(INK, x + 3, y + 3, 2, 3); rect(INK, x + 7, y - 6, 2, 3); } rect(lit < 0.1 ? STAR : lit < 0.3 ? PALE : IRON, x + 1, y - 1, w - 3, lit < 0.1 ? 3 : 2); // (the gap between two cells stays dark)
    } flush(g);
  }
  for (const q of stampsNow()) {
    const t = now - q.at, k = clamp((STAMP_SEEN - t) / 0.35, 0, 1), s = t < 0.08 ? 1.25 - 3.1 * t : 1, x = Math.round(q.x - cam), y = Math.round(q.y), rx = q.r * s, ry = q.ry * s; if (k <= 0) continue;
    // how far it reaches in iron, a broken line; the wax itself no wider than half of that: a red field as wide as the blow would be a warning of an enemy's
    g.globalAlpha = a0 * k; for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; rect(i % 3 ? IRON : PALE, Math.round(x + Math.cos(a) * q.r) - 3, Math.round(y + Math.sin(a) * q.ry), i % 3 ? 5 : 7, i % 3 ? 1 : 2); } flush(g);
    g.globalAlpha = a0 * k * 0.85; ell(x, y, rx * 0.5, ry * 0.5, WAX_DK); ell(x, y, rx * 0.44, ry * 0.42, WAX); g.globalAlpha = a0 * k; ring(x, y, rx * 0.36, ry * 0.34, WAX_LT, 1);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.2; rect(WAX_DK, Math.round(x + Math.cos(a) * rx * 0.5) - 4, Math.round(y + Math.sin(a) * ry * 0.5) - 1, 6 + (i % 3) * 2, 3); } // the wax pressed out at its edge
    const u = Math.round(rx * 0.2), v = Math.round(ry * 0.2); rect(WAX_LT, x - u, y - v, u * 2, 3); rect(WAX_LT, x - 2, y - v, 5, v * 2); rect(WAX_LT, x - u, y - v, 3, v); rect(WAX_LT, x + u - 3, y - v, 3, v); rect(WAX_LT, x - Math.round(u * 0.5), y + v - 2, u, 3); // a pair of scales cut into it
    flush(g);
  }
  for (const q of burstsNow()) { const t = (now - q.at) / BURST_SEEN; if (t >= 1) continue; const e = 1 - (1 - Math.min(1, t * 1.8)) ** 2, x = Math.round(q.x - cam), y = Math.round(q.y); g.globalAlpha = a0 * 0.35 * (1 - t); ell(x, y, q.r * e, q.ry * e, INK); g.globalAlpha = a0 * (1 - t); ring(x, y, q.r * e, q.ry * e, GREY, 3); ring(x, y, q.r * e, q.ry * e, PALE, 1); }
  g.globalAlpha = a0;
}
/** Over everybody: the iron feathers and the bars. */
export function drawJudgeGear(cam: number): void {
  const now = game.atime, a0 = g.globalAlpha;
  for (const q of stampsNow()) { const t = (now - q.at) / 0.1; if (t >= 1) continue; g.globalAlpha = a0 * (1 - t) * 0.9; px(Math.round(q.x - cam - q.r * 0.8), Math.round(q.y - 2), Math.round(q.r * 1.6), 3, STAR); } // the slap of it
  for (const q of burstsNow()) {
    const t = (now - q.at) / BURST_SEEN; if (t >= 1) continue; const e = 1 - (1 - t) ** 2; g.globalAlpha = a0 * clamp((1 - t) * 2, 0, 1);
    for (let i = 0; i < 20; i++) {
      const w = ((i + 0.5) / 20) * Math.PI * 2, far = q.r * (0.7 + 0.3 * ((i * 7) % 5) / 4), x = Math.round(q.x - cam + Math.cos(w) * far * e), y = Math.round(q.y + Math.sin(w) * far * 0.35 * e - 30 * (1 - e) - 34 * Math.sin(Math.PI * Math.min(1, e))), turn = (Math.floor(t * 14) + i) % 4;
      if (i % 2) { const [a, b] = turn % 2 ? [3, 13] : [13, 3]; rect(INK, x - (a >> 1) - 1, y - (b >> 1) - 1, a + 2, b + 2); rect(GREY, x - (a >> 1), y - (b >> 1), a, b); rect(PALE, x - (a >> 1), y - (b >> 1), turn % 2 ? 1 : a, turn % 2 ? b : 1); } // a bar of the window, end over end
      else for (let j = 0; j < 5; j++) { const n = 5 - j, s = Math.cos(w) < 0 ? -1 : 1, X = x + s * j * 2, Y = y + (turn < 2 ? j : -j); rect(INK, X - 1, Y - 1, n + 2, 4); rect(j ? IRON_DK : IRON, X, Y, n, 2); } // a feather of iron
    }
    flush(g); if (t < 0.25) { g.globalAlpha = a0 * (1 - t * 4); const x = Math.round(q.x - cam), y = Math.round(q.y) - 28; px(x - 14, y - 2, 28, 4, STAR); px(x - 2, y - 14, 4, 28, STAR); }
  }
  g.globalAlpha = a0;
}
