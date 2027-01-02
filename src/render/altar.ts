// 行走圣坛 and 黎明降临 seen (BACKLOG 335, docs/ART.md 骑士的技能特效（M11）): twelve candles that really stand, on the edge of what goes with him, turning about him; a beat, and all of them leap; a shaft of light where a
// 重锤 comes down. 黎明降临: the picture dims, a slit opens over his head, the flames fly up into it, a column of light comes down and is pushed out to both sides. All of it lies on the floor and the background, under every
// warning and everybody; nothing in the sky is round or bent. One fill a colour (render/batch.ts). The rules: logic/altar.ts.
import { altarSlammed, altarSpec, beatAt, dawnBeats } from '../logic/altar';
import { awakeNow } from '../logic/awake';
import { ROOM, VH, VW } from '../logic/consts';
import { footNow } from '../logic/sanctum';
import { skillSpec } from '../logic/branch';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { flush, rect } from './batch';
import { g, px } from './gfx';
import { placeNow } from './places';
import { cx } from './screen';

const WAX = '#f4ead4', STAR = '#fff6d8', GOLD = '#ffd36b', DAWN = '#f2b48a', INK = '#14101c', SMOKE = '#cfc8cc';
/** How many candles; s they take to be all up, one round of them, a beat seen, the last of the state, going out. */
export const CANDLES = 12;
const GROW = 0.5, TURN = 12, LIT = 0.42, LAST = 3, OUT = 0.4;
/** Beats for one flame flown up. */
const FLAME = 3;
const ring = (x: number, y: number, rx: number, ry: number, col: string, w: number): void => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.stroke(); };
/** Where he was in the state last, and when (the drawing of its end). */
let was: { x: number; y: number; rx: number; ry: number; at: number; face: number } | null = null;
/** … and how far 黎明降临 had come, when it was last seen: broken off, it fades. */
let dawnWas: { t: number; x: number; y: number; at: number; n: number } | null = null;

/** How far he is in 黎明降临, s; null: not in it. */
export function dawnT(): number | null { const h = W.hero; return h && h.state === 'move' && h.mkey === 'altar' && h.move?.name === skillSpec('altar')?.unleash?.name ? h.mt : null; }
const angle = (i: number): number => ((i + 0.5) / CANDLES) * Math.PI * 2 + (game.atime / TURN) * Math.PI * 2;
/** How many flames go up after `n` beats; how wide the column is then. */
export const flames = (n: number): number => Math.min(CANDLES, Math.floor(n / FLAME));
export const columnWide = (n: number): number => 32 + 4 * flames(n);

/** On the floor, over the 圣域 laid down. */
export function drawAltarFloor(cam: number): void {
  const h = W.hero, a = awakeNow(), t = game.atime, a0 = g.globalAlpha; if (!h) return; const c = footNow(h);
  if (!c || !a || !altarSpec()) {
    if (was && t >= was.at && t - was.at < OUT + 0.5) { const q = was; for (let i = 0; i < CANDLES; i++) { const w = (i / CANDLES) * Math.PI * 2, X = Math.round(q.x - cam + Math.cos(w) * q.rx), Y = Math.round(q.y + Math.sin(w) * q.ry), u = (t - q.at) - (0.5 + 0.5 * Math.cos(w) * q.face) * OUT; if (u < 0) { rect(WAX, X - 1, Y - 2, 2, 2); rect(GOLD, X - 1, Y - 4, 1, 2); } else if (u < 0.5) for (let j = 0; j < 3; j++) rect(SMOKE, X + Math.round(Math.sin(u * 9 + j)), Y - 3 - Math.round(u * 24) - j * 3, 1, 2); } g.globalAlpha = a0 * 0.8; flush(g); g.globalAlpha = a0; }
    else if (was && Math.abs(t - was.at) > 2) was = null; return;
  }
  was = { x: c.x, y: c.y, rx: c.rx, ry: c.ry, at: t, face: h.face };
  const age = a.time - a.left, x = Math.round(c.x - cam), y = Math.round(c.y), u = (t - beatAt()) / LIT, lit = u >= 0 && u < 1 ? 1 - u : 0, d = dawnT(), tall = Math.max(2, Math.round(6 * Math.min(1, a.left / LAST + 0.33))), back = h.vx > 5 ? -1 : h.vx < -5 ? 1 : 0, gone = d !== null && d < 0.9 ? flames(dawnBeats()) * clamp((d - 0.3) / 0.5, 0, 1) : 0;
  if (lit) { g.globalAlpha = a0 * 0.12 * lit; g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y, c.rx, c.ry, 0, 0, Math.PI * 2); g.fill(); const e = (1 - (1 - u) ** 2) * 0.94; g.globalAlpha = a0 * 0.5 * lit; ring(x, y, c.rx * e, c.ry * e, GOLD, 5); g.globalAlpha = a0 * lit; ring(x, y, c.rx * e, c.ry * e, STAR, 2); }
  g.globalAlpha = a0 * 0.35 * clamp(age / GROW, 0, 1); g.setLineDash([5, 7]); g.lineDashOffset = -Math.round(t * 4); ring(x, y, c.rx, c.ry, GOLD, 1); g.setLineDash([]); g.lineDashOffset = 0; g.globalAlpha = a0;
  for (let i = 0; i < CANDLES; i++) {
    const w = angle(i), X = Math.round(x + Math.cos(w) * c.rx), Y = Math.round(y + Math.sin(w) * c.ry), at = 0.2 + (GROW - 0.2) * (0.5 - 0.5 * Math.cos(w) * h.face), up = clamp((age - at) / 0.08, 0, 1); if (!up) continue; const H = Math.max(1, Math.round(tall * up)), f = Math.floor(t * 9 + i) % 2;
    rect(INK, X - 2, Y - H - 1, 4, H + 3); rect(WAX, X - 1, Y - H, 2, H); rect(GOLD, X - 2, Y, 4, 1);
    const since = age - at; if (since < 0.25) { const k = since / 0.25; rect(GOLD, X, Y - H - 34 * k - 6, 1, 34 * (1 - k)); }
    if (i < gone) continue; // (its flame is on its way up)
    const F = d !== null && d < 0.9 ? 1 : lit ? 3 + Math.round(3 * lit) : 2 + f; rect(lit ? STAR : GOLD, X - 1 + (d === null ? back : 0), Y - H - F, 2, F); rect(STAR, X - 1 + (d === null ? back : 0), Y - H - F, 1, 1);
  }
  flush(g);
  const s = altarSlammed(), v = s ? t - s.at : 9; if (s && v >= 0 && v < 0.34) { const X = Math.round(s.x - cam + s.face * 16), e = v / 0.34; g.globalAlpha = a0 * (1 - e); ring(X, s.y, c.rx * e, c.ry * e, GOLD, 9); ring(X, s.y, c.rx * e, c.ry * e, STAR, 4); if (v < 0.15) px(X - 3, s.y - 24, 6, 24, STAR); g.globalAlpha = a0; }
}

/** 黎明降临, over the background and the floor, under the warnings and everybody. */
export function drawDawn(cam: number): void {
  const h = W.hero, d = dawnT(), a0 = g.globalAlpha; if (!h) return; if (d !== null) dawnWas = { t: d, x: h.x, y: h.y, at: game.atime, n: dawnBeats() };
  const q = dawnWas; if (!q) return; const off = game.atime - q.at; if (off < 0 || off > 0.2) { dawnWas = null; return; } const fade = d === null ? 1 - off / 0.2 : 1, t = q.t; if (d === null && t > 2) return;
  const x = Math.round(q.x - cam), y = Math.round(q.y), n = flames(q.n), all = (c: string, k: number, X: number, Y: number, w: number, H: number): void => { if (k <= 0 || w <= 0 || H <= 0) return; g.globalAlpha = a0 * fade * k; g.fillStyle = c; g.fillRect(X, Y, w, H); };
  const dim = t < 0.15 ? t / 0.15 : t < 1.05 ? 1 : clamp((1.5 - t) / 0.45, 0, 1); all('#0b0d18', 0.35 * dim, 0, 0, VW, VH);
  const down = t - 0.9, sheen = down < 0 ? 0 : t < 1.6 ? 1 : clamp((2.2 - t) / 0.6, 0, 1);
  if (sheen) { const w = g.createLinearGradient(0, 0, 0, ROOM.top); w.addColorStop(0, 'rgba(242,180,138,0.25)'); w.addColorStop(1, 'rgba(242,180,138,0)'); g.globalAlpha = a0 * fade * sheen; g.fillStyle = w; g.fillRect(0, 0, VW, ROOM.top); }
  if (t > 0.3 && t < 1.9 && !game.well && placeNow()?.open) { const k = clamp((t - 0.3) / 0.3, 0, 1) * clamp((1.9 - t) / 0.3, 0, 1); [[6, 62, 48], [14, 41, 56], [9, 78, 66]] /* (below the bars of the HUD: playtest 335) */.forEach(([o, l, v]) => { for (const s of [-1, 1]) rect(DAWN, s > 0 ? x + o : x - o - l, v, l, 1); }); g.globalAlpha = a0 * fade * 0.6 * k; flush(g); } // the edges of the clouds: flat
  if (t > 0.3 && down < 0) { // the slit, and what flies into it
    const k = clamp((t - 0.3) / 0.3, 0, 1), to = t < 0.6 ? 70 * k : 70 + (y - 50 - 70) * clamp((t - 0.6) / 0.28, 0, 1), w = t < 0.6 ? 1 : 3; all(DAWN, 0.5, x - Math.floor(w / 2) - 2, 0, w + 4, to); all(STAR, 1, x - Math.floor(w / 2), 0, w, to);
    const c = footNow(h); for (let i = 0; i < n; i++) { const e = clamp((t - 0.3 - (i / CANDLES) * 0.4) / 0.2, 0, 1); if (!e || e === 1) continue; const a = angle(i), X = x + Math.cos(a) * (c?.rx ?? 90), Y = y + Math.sin(a) * (c?.ry ?? 31) - 8, p = e * e, X1 = Math.round(X + (x - X) * p), Y1 = Math.round(Y + (40 - Y) * p); rect(GOLD, X1 - 1, Y1, 2, 7); rect(STAR, X1 - 1, Y1, 2, 3); } g.globalAlpha = a0 * fade; flush(g);
  }
  if (down >= 0) {
    const full = columnWide(q.n), wide = down < 0.05 ? 3 + (full - 3) * down / 0.05 : t < 1.05 ? full : t < 1.6 ? full * (1 - 0.5 * (t - 1.05) / 0.55) : Math.max(1, full * 0.5 * clamp((1.9 - t) / 0.3, 0, 1)), foot = y * (t > 1.9 ? clamp((2.2 - t) / 0.3, 0, 1) : 1), strong = (down < 0.1 ? 0.8 : 0.6) * (t > 1.9 ? 0.8 : 1);
    for (const [c, o, s] of [[DAWN, 0.375, 1], [GOLD, 0.625, 0.55], [STAR, 1, 0.25]] as const) { const w = Math.max(1, Math.round(wide * s)); all(c, strong * o, x - Math.floor(w / 2), 0, w, foot); }
    if (t < 1.9) { for (let i = 0; i < 3; i++) { const w = Math.round(wide + 8 * (i + 1)); rect(i ? GOLD : STAR, x - Math.floor(w / 2), y - 4 + i * 2, w, 2); } g.globalAlpha = a0 * fade * 0.7 * clamp((1.9 - t) / 0.3, 0, 1); flush(g); }
    if (n === CANDLES && t < 1.6) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) rect(GOLD, Math.round(x + s * (full / 2 + 5 + i * 5)), 0, 1, y - i * 3); g.globalAlpha = a0 * fade * 0.7 * clamp((1.6 - t) / 0.5, 0, 1); flush(g); }
    if (down < 0.15) { const k = down / 0.15, o = (side: number): number => x + side * (full / 2 + (side > 0 ? VW - x - full / 2 : x - full / 2) * k); for (const s of [-1, 1]) { const X = Math.round(o(s)); all(DAWN, 0.35 * (1 - 0.4 * k), s > 0 ? X - 10 : X, 0, 10, VH); all(STAR, 0.35, s > 0 ? X : X - 2, 0, 2, VH); } }
    else if (t < 1.9) { for (let i = 0; i < 9; i++) { const u = (t * 0.6 + i * 0.37) % 1; rect(GOLD, Math.round(x - wide * 0.4 + ((i * 0.618) % 1) * wide * 0.8), Math.round(y - 6 - u * 120), 1, 2); } g.globalAlpha = a0 * fade * 0.8; flush(g); }
  }
  g.globalAlpha = a0;
}
/** Over him, for a moment: the light on his own body. */
export function drawDawnHero(cam: number): void { const h = W.hero, t = dawnT(); if (!h || t === null || t < 0.9 || t > 1.05) return; const a = g.globalAlpha; g.globalAlpha = a * 0.25; px(Math.round(h.x - cam) - 8, Math.round(h.y - h.z) - 48, 16, 48, STAR); g.globalAlpha = a; }

/** The icon of the 觉醒 on the HUD (docs/ART.md 行走圣坛的觉醒图标), 9 × 9 about (`x`, `y`): one blaze on an altar with two feet. */
const ICON = ['....g....', '...ggg...', '...gsg...', '...gsg...', 'aaaaaaaaa', '..ddddd..', '..ddgdd..', '.aaaaaaa.', '.aa...aa.'];
export function altarIcon(x: number, y: number, u: number): void {
  const lit = game.atime - beatAt() < 0.15; for (const o of [0.7, 0]) ICON.forEach((row, v) => { for (let i = 0; i < 9; i++) if (row[i] !== '.') { cx.fillStyle = o ? INK : v < 4 ? (lit || row[i] === 's' ? STAR : GOLD) : row[i] === 'a' ? DAWN : row[i] === 'g' ? GOLD : '#a9704f'; cx.fillRect(x + (i - 4.5 - o) * u, y + (v - 4.5 - o) * u, (1 + 2 * o) * u, (1 + 2 * o) * u); } });
}
