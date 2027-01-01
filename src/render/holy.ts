// 圣能 seen (BACKLOG 321, docs/ART.md 圣骑士, 骑士的技能特效（M11）: 复苏、祈祷; 圣能（M11，圣骑士）): a small candle behind his head for each stage, one for each beat of 复苏 farther out; blown out, threads of smoke;
// a ray of light on whoever a blow has struck with all three on; the three candles on the HUD.
import { beatsOut, heldNow } from '../logic/held';
import { holyNow, raysNow } from '../logic/holy';
import { game } from '../logic/state';
import { g, px } from './gfx';
import { cx, S } from './screen';

const WAX = '#f4ead4', WAX_DK = '#b8a98c', STAR = '#fff6d8', GOLD = '#ffd36b', DAWN = '#f2b48a', INK = '#14101c', SMOKE = '#cfc8cc';
/** Where the `i`th of `n` is, `r` px from the middle of his head: round the back of it, upward. */
const seat = (i: number, n: number, r: number): [number, number] => { const a = -2.75 + (i + 0.5) * (1.9 / n); return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r + Math.sin(game.atime * 2.4 + i * 1.7))]; };
/** A candle standing in the air, `k` of it left. */
function candle(x: number, y: number, k: number, small: boolean, fresh: number): void {
  const h = Math.max(1, Math.round((small ? 3 : 5) * k)), f = Math.floor(game.atime * 9 + x) % 2, a = g.globalAlpha, big = fresh < 0.16 ? 2 : 0;
  g.globalAlpha = a * 0.3; px(x - 2 - big, y - h - 4 - big, 6 + big * 2, 6 + big * 2, DAWN); g.globalAlpha = a;
  px(x - 1, y - h, 4, h + 1, INK); px(x, y - h, 2, h, WAX); px(x + 1, y - h, 1, h, WAX_DK); px(x, y - h - 3 - f, 2, 3 + f, GOLD); px(x, y - h - 2, 1, 2, STAR);
}
/** A thread of smoke from where one stood, `t` s after it went out. */
function smoke(x: number, y: number, t: number): void { const a = g.globalAlpha; for (let i = 0; i < 7; i++) { const u = t * 26 - i * 2.2; if (u < 0) continue; g.globalAlpha = a * Math.min(1, 1.6 - t * 2) * (1 - i / 9); px(x + Math.round(Math.sin(u * 0.35 + x) * 2), y - Math.round(u), i < 4 ? 2 : 1, 3, SMOKE); } g.globalAlpha = a; }
/** Behind his head, whose corner is at (`hx`, `hy`) in his own frame. */
export function drawCandles(hx: number, hy: number): void {
  const q = holyNow(), x = hx + 5, y = hy + 5; if (q) { for (let i = 0; i < q.n; i++) { const [u, v] = seat(i, q.max, 14); if (i || q.left > 2 || Math.floor(game.atime * 8) % 2) candle(x + u, y + v, i ? 1 : 0.35 + 0.65 * q.share, false, i === q.n - 1 ? q.sinceLit : 9); } if (q.sinceOut < 0.8) for (let i = 0; i < Math.min(3, Math.max(1, q.out)); i++) { const [u, v] = seat(i, q.max, 14); smoke(x + u, y + v, q.sinceOut); } }
  const H = heldNow(), r = q ? 21 : 15, out = beatsOut(); if (H?.k === 'revive') for (let i = 0; i < H.n; i++) { const [u, v] = seat(i, 5, r); candle(x + u, y + v, 1, true, i === H.n - 1 ? H.sinceBeat : 9); } else if (out.t < 0.8) for (let i = 0; i < Math.min(3, out.n); i++) { const [u, v] = seat(i, 5, r); smoke(x + u, y + v, out.t); }
}
/** Over everybody: the rays, straight down. */
export function drawRays(cam: number): void {
  for (const q of raysNow()) { const u = q.t / 0.22; if (u >= 1) continue; const x = Math.round(q.x - cam), y0 = Math.round(q.y - q.h - 34), n = Math.round((q.h + 30) * Math.min(1, 0.4 + u * 3)), w = u < 0.4 ? 3 : 1; g.globalAlpha = (1 - u) * 0.45; px(x - w - 2, y0, w * 2 + 4, n, DAWN); g.globalAlpha = 1 - u; px(x - Math.ceil(w / 2), y0, w, n, STAR); px(x - 4, y0 + n - 1, 8, 1, GOLD); g.globalAlpha = 1; }
}
/** Three candles on the HUD, (`x`, `y`) their left upper corner, 4 by 10 each (logical px): lit as many as are on, the next to go out burning down. */
export function drawHolyHud(x: number, y: number): { n: number; end: number } | null {
  const q = holyNow(); if (!q) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(u * S, v * S, w * S, h * S); };
  for (let i = 0; i < q.max; i++) {
    const u = x + i * 5.4, on = i < q.n, k = on && i === 0 ? q.share : 1, h = on ? 1.2 + 4.8 * k : 6, v = y + 10 - h; r(u - 0.5, v - 0.5, 4, h + 1, INK); r(u, v, 3, h, on ? WAX : '#4a4656'); r(u + 2, v, 1, h, on ? WAX_DK : '#35313f'); if (!on) { r(u + 1.2, v - 1.2, 0.6, 1.2, '#35313f'); continue; }
    if (i === 0 && q.left < 2 && Math.floor(game.atime * 8) % 2) continue; r(u - 0.1, v - 3.6, 3.2, 3.6, INK); r(u + 0.4, v - 3.1, 2.2, 3, GOLD); r(u + 0.9, v - 2, 1.1, 1.9, STAR);
  }
  return { n: q.n, end: x + q.max * 5.4 };
}
