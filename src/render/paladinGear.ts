// What a 圣骑士's own gear looks like at work (BACKLOG 338, docs/ART.md 套装和史诗的特效·骑士的; the rules: logic/paladinGear.ts): 曙光's column as thick as an arm, as if through a gap in the clouds; 晨钟's waves of dark gold
// pushed along the floor; the drops of light like candle wax flung off by 烛台 3 件. All of it straight or flat on the floor: no light of his is bent. No random number is asked for.
import { columnsNow, COLUMN_SEEN, ringsNow, RING_SEEN, spillsNow, SPILL_SEEN } from '../logic/paladinGear';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { flush, rect } from './batch';
import { ell, g, px } from './gfx';

const STAR = '#fff6d8', DAWN = '#f2b48a', GOLD = '#ffd36b', WAX = '#f4ead4', BRONZE = '#b08d57', BRONZE_LT = '#e0c188', PATINA = '#6f8f6a', INK = '#2a1c14';
const ring = (x: number, y: number, rx: number, ry: number, col: string, w: number): void => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.stroke(); };

/** On the floor, under the warnings: where a column stands, the bell's waves, how far the wax goes. */
export function drawPaladinFloor(cam: number): void {
  const now = game.atime, a0 = g.globalAlpha;
  for (const q of columnsNow()) { const k = 1 - (now - q.at) / COLUMN_SEEN; if (k <= 0) continue; const x = Math.round(q.x - cam), y = Math.round(q.y); g.globalAlpha = a0 * k * 0.28; ell(x, y, q.r, q.ry, DAWN); g.globalAlpha = a0 * k * 0.8; ring(x, y, q.r, q.ry, DAWN, 1); g.globalAlpha = a0 * k * 0.6; ell(x, y, q.r * 0.4, q.ry * 0.4, STAR); }
  for (const q of ringsNow()) {
    const t = (now - q.at) / RING_SEEN, x = Math.round(q.x - cam), y = Math.round(q.y); if (t >= 1) continue;
    for (const [late, w, c] of [[0, 4, BRONZE], [0.14, 3, BRONZE_LT], [0.28, 2, BRONZE]] as const) { const u = clamp((t - late) / 0.62, 0, 1); if (u <= 0) continue; const e = 1 - (1 - u) ** 2; g.globalAlpha = a0 * (1 - t) * 0.5; ring(x, y + 1, q.r * e, q.ry * e, INK, w + 2); g.globalAlpha = a0 * Math.min(1, (1 - t) * 1.6); ring(x, y, q.r * e, q.ry * e, c, w); }
    const e = 1 - (1 - clamp(t / 0.62, 0, 1)) ** 2; g.globalAlpha = a0 * (1 - t); for (let i = 0; i < 16; i++) { const w = ((i + 0.5) / 16) * Math.PI * 2; rect(i % 4 ? BRONZE_LT : PATINA, Math.round(x + Math.cos(w) * q.r * e) - 1, Math.round(y + Math.sin(w) * q.ry * e) - 2 - Math.round(4 * Math.sin(Math.PI * e)), 3, 2); } flush(g);
  }
  for (const q of spillsNow()) { const t = (now - q.at) / SPILL_SEEN, e = 1 - (1 - clamp(t / 0.5, 0, 1)) ** 2, x = Math.round(q.x - cam), y = Math.round(q.y); if (t >= 1) continue; g.globalAlpha = a0 * (1 - t); for (let i = 0; i < 36; i++) { const w = (i / 36) * Math.PI * 2; rect(i % 3 ? GOLD : WAX, Math.round(x + Math.cos(w) * q.r * e) - 2, Math.round(y + Math.sin(w) * q.ry * e), i % 3 ? 3 : 2, i % 3 ? 1 : 3); } flush(g); } // (a dripping broken line: no 圣域)
  g.globalAlpha = a0;
}
/** Over everybody: the columns, the drops of wax. */
export function drawPaladinGear(cam: number): void {
  const now = game.atime, a0 = g.globalAlpha;
  for (const q of columnsNow()) {
    const t = now - q.at, k = clamp((COLUMN_SEEN - t) / 0.28, 0, 1), x = Math.round(q.x - cam), y = Math.round(q.y), wide = t < 0.06 ? 0.5 : 1, top = y - 190;
    for (const [w, c, a, up] of [[9, DAWN, 0.4, 0], [5, GOLD, 0.65, 14], [3, STAR, 1, 26]] as const) { const v = Math.max(1, Math.round(w * wide * (0.45 + 0.55 * k))); for (let i = 0; i < 4; i++) { g.globalAlpha = a0 * k * a * (0.25 + 0.25 * i); px(x - v, top + up + i * 14, v * 2, 14, c); } g.globalAlpha = a0 * k * a; px(x - v, top + up + 56, v * 2, y - top - up - 56, c); } // (fading in from above)
    g.globalAlpha = a0 * k; for (let i = 0; i < 7; i++) { const v = (i * 29 + Math.round(t * 260)) % 120; rect(i % 2 ? STAR : GOLD, x - 13 + ((i * 11) % 27), y - v, 2, i % 3 ? 3 : 5); } rect(STAR, x - 9, y - 1, 18, 2); flush(g);
  }
  for (const q of spillsNow()) {
    const t = (now - q.at) / SPILL_SEEN; if (t >= 1) continue; const e = 1 - (1 - t) ** 2; g.globalAlpha = a0 * clamp((1 - t) * 2.2, 0, 1);
    for (let i = 0; i < 18; i++) { // each a drop, its thread towards him
      const w = ((i + 0.5) / 18) * Math.PI * 2, far = 0.75 + 0.25 * ((i * 7) % 5) / 4, at = (u: number): [number, number] => [Math.round(q.x - cam + Math.cos(w) * q.r * far * u), Math.round(q.y + Math.sin(w) * q.ry * far * u - 26 * (1 - u) - 22 * Math.sin(Math.PI * u))];
      for (let j = 5; j > 0; j--) { const [x, y] = at(Math.max(0, e - j * 0.035)); rect(j > 3 ? DAWN : GOLD, x, y, j > 2 ? 1 : 2, 2); } const [x, y] = at(e); rect(WAX, x, y - 3, 1, 2); rect(WAX, x - 1, y - 1, 3, 3); rect(STAR, x, y, 1, 1);
    } flush(g);
  }
  g.globalAlpha = a0;
}
