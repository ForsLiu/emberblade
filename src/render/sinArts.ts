// What 焚罪, 威压 and 处刑 look like (BACKLOG 331, docs/ART.md 骑士的技能特效（M11）): a seal stamped on the floor under each who has something against him and a pillar of fire out of it, higher the more there is;
// a heavy dark wave along the floor from under his boot; notches lit one by one along the blade held over his head, then one straight white line down and a thin cleft in the floor. The rules: logic/sinArts.ts.
import { cutNow, FLAME, flamesNow, notches, waveNow } from '../logic/sinArts';
import { nightOn } from '../logic/night'; import { emberK } from '../logic/judgeGear';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { ell, g, px } from './gfx';

const WAX = '#8a2436', WAX_LT = '#b8405a', RED = '#c8322a', FIRE = '#ff8a2a', LAMP = '#ffb347', CORE = '#fff6d8', INK = '#14101c', NIGHT = '#232a44', IRON = '#7d92c4', PALE = '#b8c6e6', GOLD = '#ffd36b';
const ring = (x: number, y: number, rx: number, ry: number, col: string, w: number): void => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.stroke(); };
/** s a wave is on its way; s the cleft stays. */
const WAVE = 0.5, CLEFT = 0.9;

/** On the floor, under the warnings. */
export function drawSinFloor(cam: number): void {
  const a0 = g.globalAlpha, t = game.atime;
  for (const q of flamesNow()) {
    const u = (t - q.at) / FLAME; if (u >= 1) continue; const x = Math.round(q.x - cam), y = Math.round(q.y), s = u < 0.12 ? 1.5 - 4 * u : 1; g.globalAlpha = a0 * (u > 0.7 ? (1 - u) / 0.3 : 1);
    ell(x, y, 17 * s, 6 * s, WAX); ring(x, y, 13 * s, 4.4 * s, WAX_LT, 1); px(x - 5, y - 1, 11, 2, WAX_LT); px(x - 1, y - 3, 2, 6, WAX_LT); // a seal: a bar and a cross-bar in a ring of wax
  }
  const w = waveNow(), u = w ? (t - w.at) / WAVE : 1;
  if (w && u < 1) {
    const e = 1 - (1 - u) ** 2, x = Math.round(w.x - cam), y = Math.round(w.y), r = w.r * e; g.globalAlpha = a0 * 0.42 * (1 - u); ell(x, y, r, r * 0.35, INK);
    for (const [k, c, l, o] of [[1, INK, 13, 0.75], [1, NIGHT, 8, 0.95], [1, IRON, 1, 0.7], [0.72, NIGHT, 5, 0.6], [0.46, NIGHT, 3, 0.4]] as const) { g.globalAlpha = a0 * o * (1 - u * u); ring(x, y, r * k, r * k * 0.35, c, l); }
    g.globalAlpha = a0 * (1 - u); for (const [dx, dy, l] of [[-14, 3, 12], [5, 5, 15], [10, -3, 10], [-20, -2, 8]] as const) px(x + dx, y + dy, l, 1, INK); // slabs cracked under the boot
  }
  const c = cutNow(), v = c ? (t - c.at) / CLEFT : 1;
  if (c && v < 1) { const x = Math.round(c.x - cam), y = Math.round(c.y), n = Math.round(c.r), k = v < 0.15 ? 1 : 1 - (v - 0.15) / 0.85; g.globalAlpha = a0 * k; px(c.face > 0 ? x : x - n, y - 1, n, 3, INK); px(c.face > 0 ? x + 2 : x - n + 2, y, n - 4, 1, v < 0.3 ? CORE : PALE); }
  g.globalAlpha = a0;
}

/** Over everybody: the pillars, the line of the blade. */
export function drawSinLight(cam: number): void {
  const a0 = g.globalAlpha, t = game.atime;
  const hotter = emberK() > 1; // 判词 2 件 (BACKLOG 339): one layer more at its heart
  for (const q of flamesNow()) {
    const s = t - q.at, u = s / FLAME; if (u >= 1 || s < 0.03) continue; const x = Math.round(q.x - cam), y = Math.round(q.y), tall = (24 + 15 * q.n) * clamp((s - 0.03) / 0.09, 0, 1) * (u > 0.6 ? 1 - (u - 0.6) * 1.2 : 1), wide = 7 + 1.2 * q.n, thin = u > 0.5 ? 1 - (u - 0.5) * 1.6 : 1;
    for (const [c, k, h, o] of [[RED, 1, 1, 0.5], [FIRE, 0.72, 0.9, 0.75], [LAMP, 0.42, 0.72, 0.85], [CORE, 0.16, 0.46, 0.9], ...(hotter ? [[GOLD, 0.3, 0.6, 0.9], ['#ffffff', 0.14, 0.52, 1]] as const : [])] as const) {
      g.globalAlpha = a0 * o * thin * (q.m.kind === 'boss' ? 0.65 : 1) /* (what a boss is about shows through) */; for (let j = 0; j < tall * h; j += 4) { const f = j / (tall * h), w = Math.max(1, wide * k * (1 - f * f) * (1 + 0.18 * Math.sin(j * 0.5 - t * 30 + q.x))), sway = Math.round(Math.sin(j * 0.16 - t * 16 + q.x) * 2.5 * f); px(Math.round(x - w) + sway, y - j - 4, Math.round(w * 2), 4, c); }
    }
    g.globalAlpha = a0 * thin; for (let i = 0; i < 2 + q.n; i++) { const p = (s * 2.2 + i * 0.31) % 1; px(x + Math.round(Math.sin(i * 2.7 + q.x) * wide), y - Math.round(tall * (0.4 + 0.8 * p)), 2, 2, i % 2 ? LAMP : FIRE); }
  }
  const h = W.hero, at = W.D.skills.burnSin.sinFire!.t; if (h?.state === 'move' && h.mkey === 'burnSin' && h.mt >= at && h.mt < at + 0.18) { const x = Math.round(h.x + h.face * (nightOn() ? 23 : 19) - cam), y = Math.round(h.y); px(x - 7, y + 1, 14, 5, INK); px(x - 5, y, 10, 1, '#4a3f4a'); px(x - 9, y + 2, 3, 2, '#4a3f4a'); px(x + 6, y + 2, 4, 2, '#4a3f4a'); if (h.mt < at + 0.06) px(x - 2, y - 3, 4, 3, CORE); } // the slab broken where the blade went in, over its point
  const c = cutNow(), v = c ? (t - c.at) / 0.2 : 1;
  if (c && v < 1) { const x = Math.round(c.x + c.face * c.r * 0.55 - cam), y = Math.round(c.y), tall = nightOn() ? 104 : 80; for (const [w, o, col] of [[8, 0.3, IRON], [4, 0.7, PALE], [2, 1, CORE]] as const) { const n = Math.max(1, Math.round(w * (1 - v))); g.globalAlpha = a0 * o * (1 - v * v); px(x - Math.floor(n / 2), y - tall, n, tall, col); } } // straight, from over his head to the floor
  g.globalAlpha = a0;
}

/** In the sword's own frame (render/heroSprite.ts): a notch of it lit for each 罪状. */
export function verdictBlade(h: Hero): void {
  if (h !== W.hero) return; const n = notches(h); if (!n) return; const night = nightOn(), x0 = night ? 15 : 11, step = night ? 6 : 4, tall = night ? 6 : 4, y = -tall / 2;
  px(x0 - 1, y - 1, step * 5 + 1, tall + 2, INK); for (let i = 0; i < 5; i++) { const x = x0 + i * step, on = i < n; px(x, y, step - 1, tall, on ? GOLD : '#474d61'); if (on) px(x, y, step - 1, tall / 2, CORE); } // five cells, dark till each is lit
}
