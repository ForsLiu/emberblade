// 围猎 and 终猎 seen (BACKLOG 299, docs/ART.md 刺客的技能特效, 动作卡：猎人): a whistle in thin rings from his lips, and every trap on the floor starts up; one in the air at the 猎物, its jaws open, a strip of moss after it; the red
// string on the 猎物's neck pulled taut, pointing at the one that comes next; a bow twice as tall as he is, the light on its arrow on his face; let go, one broad band of light through the picture. The rules: logic/chase.ts.
import { game, W } from '../logic/state';
import { VW } from '../logic/consts';
import { clamp } from '../logic/util';
import { awakeNow } from '../logic/awake';
import { skillSpec } from '../logic/branch';
import { chaseNext, chaseSpec, lastShot } from '../logic/chase';
import { LINK_SEEN, linksNow } from '../logic/boonKnife';
import { POP, popsNow, trapsNow, type Trap } from '../logic/traps';
import type { Hero } from '../logic/types';
import { flush, rect } from './batch';
import { ell, g, px } from './gfx';
import { pot } from './hunterArts';
import { cx } from './screen';
import { jaws } from './traps';

const INK = '#0b0d18', STAR = '#fff6d8', GOLD = '#ffd36b', RED = '#e0423a', MOSS = '#86a35c', MOSS_DK = '#4a6b3a', WOOD = '#9a7044', WOOD_LT = '#c79a64', WOOD_DK = '#5a3a22', STEEL = '#b9c0cc', EDGE = '#e6ebf2';
/** Stable 0–1 noise. */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** When he whistles, s after the state began; how long the traps stir for it. */
const CALL = 0.3, STIR = 0.45;

/** How far off the floor trap `q` starts up at the whistle, px. */
export function stirs(q: Trap): number { const a = awakeNow(); if (!a || !chaseSpec()) return 0; const u = (a.time - a.left - CALL - 0.12 * hash(q.x, 3)) / STIR; return u <= 0 || u >= 1 ? 0 : Math.round(Math.abs(Math.sin(u * Math.PI * 2)) * 5 * (1 - u)); }

/** The move of h is 终猎's, and how far in it he is, s; null: no such. */
const last = (h: Hero | null): { t: number; at: number } | null => { const u = h && h.state === 'move' && h.mkey === 'hunt' ? skillSpec('hunt')?.unleash : null; return u?.last && h!.move?.name === u.name ? { t: h!.mt, at: u.last.t } : null; };
/** The kick of it throws him head over heels, backwards: from, for so long, s after he lets go. */
const KICK = 0.1, OVER = 0.36;
/** How far round he is (radians), or null. */
export function tumbles(h: Hero): number | null { const q = last(h), u = q ? (q.t - q.at - KICK) / OVER : -1; return u >= 0 && u <= 1 ? -u * Math.PI * 2 : null; }
/** How far back 终猎 throws him, px. */
const THROWN = 14;
/** How far his own bow throws him, and how high (px): 终猎 head over heels, 蓄力射击 a step; then he walks back into his place (BACKLOG 305c). Looks only. */
export function thrownBack(h: Hero): { back: number; up: number } | null {
  const q = last(h), out = (t: number, to: number, there: number, home: number, px: number): number => (t <= 0 || t >= home ? 0 : t < to ? px * (1 - (1 - t / to) ** 2) : t < there ? px : px * (1 - (t - there) / (home - there)));
  if (q) { const t = q.t - q.at - KICK, u = t / OVER; return t <= 0 ? null : { back: out(t, OVER, OVER + 0.02, OVER + 0.22, THROWN) /* home before another move may cut it short, or he would jump there (playtest 305c) */, up: u < 1 ? Math.round(16 * Math.sin(u * Math.PI)) : 0 }; }
  if (h.state !== 'move' || h.mkey !== 'fullDraw' || !(h.move?.hits || (h.move as { stars?: unknown } | null)?.stars)) return null; return { back: out(h.mt - 0.03, 0.04, 0.12, 0.3, 6), up: 0 };
}
/** How long the bow in his hand is, from the middle to an end, px; 0: his own as ever. */
export function greatLen(h: Hero): number { const q = last(h); if (!q || q.t < 0.3 || q.t > q.at + KICK) return 0; return Math.round(18 + 16 * clamp((q.t - 0.3) / 0.3, 0, 1)); }
/** … how far its string is drawn, px, his hands `apart` px from each other. */
export const greatPull = (h: Hero, apart: number): number => { const q = last(h); return q && q.t < q.at && q.t > 0.4 ? Math.min(40, apart) : 0; };
/** The bow as `longBow` draws it (render/hunterOutfit.ts), `len` px to either end. */
export function greatBow(len: number, pull: number): void {
  const bend = 5 + Math.min(10, pull * 0.3), at = (u: number): number => Math.round(bend * (1 - (u / len) ** 2) - bend * 0.55), end = at(len);
  if (pull > 0) for (let i = 0; i <= len; i++) { const y = Math.round(end - (end + pull) * (1 - i / len)); px(i, y, 1, 2, EDGE); px(-i, y, 1, 2, EDGE); } else px(-len, end - 1, len * 2, 1, EDGE);
  for (let u = -len; u <= len; u++) { const y = at(u), grip = Math.abs(u) < 4; px(u, y - 1, 1, 5, INK); px(u, y, 1, 3, grip ? WOOD_DK : WOOD); px(u, y + 2, 1, 1, grip ? WOOD_DK : WOOD_LT); if (Math.abs(u) % 9 === 6) px(u, y, 1, 3, GOLD); }
  for (const s of [-1, 1]) { const x = s > 0 ? len : -len - 7; px(x, end - 1, 7, 4, INK); px(x, end, 6, 2, STEEL); px(x, end, 6, 1, EDGE); }
  if (pull > 0) { g.save(); g.rotate(Math.PI / 2); const y = -Math.round(pull); px(y, -1, 24 - y, 4, INK); px(y, 0, 22 - y, 2, WOOD_LT); px(20, -2, 4, 6, STEEL); px(24, -1, 3, 4, EDGE); px(27, 0, 2, 2, STAR); px(y, -2, 6, 2, RED); px(y, 2, 6, 2, '#96222a'); g.restore(); }
}

/** Over everybody: the traps in the air, the string, his whistle, the light on the great arrow, the band of it. */
export function drawChase(cam: number): void {
  const h = W.hero;
  for (const q of trapsNow()) if (q.leap) {
    const u = clamp(q.leap.t / q.leap.fly, 0, 1), up = 30 * Math.sin(u * Math.PI) + q.leap.m.h * 0.35 * u, x = Math.round(q.x - cam), y = Math.round(q.y - up), d = Math.sign(q.leap.m.x - q.leap.x0) || 1;
    for (let i = 1; i < 6; i++) { const v = Math.max(0, u - i * 0.07), X = Math.round(x - d * i * 5), Y = Math.round(y + 4 + (30 * Math.sin(u * Math.PI) - 30 * Math.sin(v * Math.PI)) * 0.6 + (i % 2) * 2); rect(INK, X - 2, Y - 1, 6 - (i >> 1), 4); rect(i % 2 ? MOSS : MOSS_DK, X - 1, Y, 4 - (i >> 1), 2); }
    if (q.S.blast) pot(q, x, y + 2, 1); else jaws(x, y, 1); flush(g);
  }
  const pops = popsNow(), many = pops.length > 12; for (const p of pops) { // up off the floor, shut on nothing, a glint, gone
    const u = clamp((game.atime - p.at) / POP, 0, 1), x = Math.round(p.x - cam), y = Math.round(p.y - 22 * Math.sin(Math.min(1, u * 1.15) * Math.PI)); if (u > 0.75 && Math.floor(u * 24) % 2) continue; jaws(x, y, clamp(1 - u * 4, 0, 1));
    if (u > 0.2 && u < 0.6) for (const [a, b] of [[-9, -5], [8, -7], [-6, 6], [9, 4], [0, -11]]) { rect(INK, x + a - 1, y + b - 1, 4, 4); rect(a > 0 ? STAR : GOLD, x + a, y + b, 2, 2); } if (!many) flush(g);
  } flush(g); // (a floor full of them: a fill a colour)
  if (!h) return; const to = chaseNext(), a = awakeNow();
  if (to) { // taut, a stub of it towards the next
    const m = to.m, x0 = m.x - cam, y0 = m.y - m.z - m.h * (m.h > 55 ? 0.78 : 0.68) + 2, dx = to.q.x - cam - x0, dy = to.q.y - y0, l = Math.hypot(dx, dy) || 1, n = Math.min(30, l * 0.7), w = Math.min(6, m.w * 0.17), hum = Math.sin(game.atime * 60) > 0 ? 1 : 0;
    for (const o of [1, 0]) for (let i = w; i < n; i++) rect(o ? INK : i > n - 4 ? GOLD : RED, Math.round(x0 + (dx / l) * i) - o, Math.round(y0 + (dy / l) * i) - o + (i > n / 2 ? hum : 0), 1 + 2 * o, 1 + 2 * o);
    flush(g); // (that one cannot lie still: traps.ts)
  }
  if (a && chaseSpec() && h.state === 'move' && h.mkey === 'hunt' && !last(h)) { const t = h.mt - CALL; if (t > 0 && t < 0.3) for (const o of [0, 0.08]) { const u = (t - o) / 0.22; if (u <= 0 || u >= 1) continue; g.globalAlpha = 1 - u; g.strokeStyle = o ? GOLD : STAR; g.lineWidth = 1; g.beginPath(); g.ellipse(Math.round(h.x - cam + h.face * 9), Math.round(h.y - h.z - 34), 8 + 60 * u, 6 + 36 * u, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; } }
  const q = last(h); if (q && q.t > 0.4 && q.t < q.at) { const u = clamp((q.t - 0.4) / (q.at - 0.4), 0, 1), x = Math.round(h.x - cam + h.face * 44), y = Math.round(h.y - h.z - 33), r = 2 + 5 * u, op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.05 + 0.05 * u; for (const v of [4, 3.2, 2.4, 1.7, 1.1]) ell(x, y, r * v, r * v * 0.8, GOLD); /* soft at its edge */ for (const v of [13, 9, 5]) ell(h.x - cam + h.face * 2, h.y - h.z - 27, v * u, v * u, GOLD); /* his face lit */ g.globalCompositeOperation = op; g.globalAlpha = 1; const s = Math.round(r + (Math.floor(game.atime * 16) % 2) * 3 * u); px(x - s - 1, y - 1, 2 * s + 3, 3, INK); px(x - 1, y - s - 1, 3, 2 * s + 3, INK); px(x - s, y, 2 * s + 1, 1, STAR); px(x, y - s, 1, 2 * s + 1, STAR); px(x - 1, y - 1, 3, 3, STAR); }
  if (q) { const u = (q.t - q.at - KICK - OVER) / 0.28; if (u > 0 && u < 1) { g.globalAlpha = 1 - u; for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1; rect(i % 3 ? '#a89a9c' : '#6a5a62', Math.round(h.x - cam - h.face * THROWN + s * (5 + (i >> 1) * 3 + 14 * u)), Math.round(h.y - 1 - ((i >> 1) % 3) * 5 * u), 4 - (i >> 2), 2); } flush(g); g.globalAlpha = 1; } } // down on one knee
  links(cam); band(cam);
}
/** 连环 (BACKLOG 305c): two rings of moss green, one through the other, where the first was trodden on, a line of them out to the one it wakes. */
function links(cam: number): void {
  for (const q of linksNow()) {
    const t = (game.atime - q.at) / LINK_SEEN, dx = q.x1 - q.x0, dy = q.y1 - q.y0, n = Math.max(2, Math.min(14, Math.round(Math.hypot(dx, dy) / 9))), far = clamp(t * 4, 0, 1); g.globalAlpha = 1 - t * t;
    for (const o of [1, 0]) for (let i = 0; i <= n * far; i++) { const x = Math.round(q.x0 + (dx * i) / n - cam), y = Math.round(q.y0 + (dy * i) / n - 5 - 8 * Math.sin((i / n) * Math.PI)); if (i % 2) rect(o ? INK : STAR, x - 3 - o, y - o, 7 + 2 * o, 1 + 2 * o); else if (o) { rect(INK, x - 4, y - 2, 8, 5); rect(INK, x - 3, y - 3, 6, 7); } else { rect(MOSS, x - 2, y - 2, 4, 1); rect(MOSS, x - 2, y + 2, 4, 1); rect(MOSS, x - 3, y - 1, 1, 3); rect(MOSS, x + 2, y - 1, 1, 3); } } // (round: with corners they were boxes, BACKLOG 305d)
    flush(g); g.globalAlpha = 1;
  }
}
/** How long the band is seen, s. */
const BAND = 0.42;
/** All the width of the picture, broad ahead of him, a thin one behind; thinning from him outward. */
function band(cam: number): void {
  const L = lastShot(); if (!L) return; const t = game.atime - L.at; if (t < 0 || t >= BAND) return; const u = t / BAND, x0 = L.x - cam + L.face * 18, end = L.face > 0 ? VW : 0, y = Math.round(L.y - 31), k = 1 - u * u, tail = x0 + (end - x0) * clamp((u - 0.25) / 0.75, 0, 1) ** 1.6;
  const bar = (a: number, b: number, w: number, c: string, al: number): void => { g.globalAlpha = al * k; if (a === tail) for (let i = 0; i < 7; i++) { const s = Math.sign(end - x0), v = a + s * i * 7, q = (i + 1) / 8; if ((end - v) * s < 7) return; g.globalAlpha = al * k * q; px(Math.min(v, v + s * 7), y - Math.floor((w * q) / 2), 7, Math.max(1, Math.round(w * q)), c); if (i === 6) { a = v + s * 7; g.globalAlpha = al * k; } } /* in steps, not cut off (BACKLOG 305c) */ px(Math.min(a, b), y - Math.floor(w / 2), Math.abs(b - a), w, c); }, w = (v: number): number => Math.max(1, Math.round(v * (1 - 0.6 * u)));
  bar(tail, end, w(26), GOLD, 0.16); bar(tail, end, w(16), GOLD, 0.34); bar(tail, end, w(8), STAR, 0.8); bar(tail, end, w(2), '#ffffff', 1);
  const back = L.face > 0 ? 0 : VW; bar(L.x - cam - L.face * 14, back, w(6), GOLD, 0.25 * (1 - u)); bar(L.x - cam - L.face * 14, back, w(1), STAR, 0.7 * (1 - u));
  g.globalAlpha = k; for (let i = 0; i < 26; i++) { const X = Math.round(x0 + (end - x0) * ((i + hash(i, 3)) / 26)), s = i % 2 ? 1 : -1, v = 8 + hash(i, 5) * 12 + 26 * u; rect(i % 3 ? GOLD : STAR, X, Math.round(y + s * v), 5 - (i % 3), 1); rect(i % 3 ? MOSS : MOSS_DK, X + 4, Math.round(L.y + s * (6 + hash(i, 9) * 8)) - 3, 1, 4); } flush(g); g.globalAlpha = 1;
}

/** The icon of the 觉醒 on the HUD (docs/ART.md 围猎的觉醒图标), 9 × 9 about (`x`, `y`): antlers growing out of an open 捕兽夹. */
const ICON = ['h.h...h.h', 'h.h...h.h', '.hh...hh.', '..hh.hh..', '...hhh...', 's.s.s.s.s', 'sssssssss', '.s.rrr.s.', '..sssss..'];
export function chaseIcon(x: number, y: number, u: number): void {
  for (const o of [0.7, 0]) ICON.forEach((row, v) => { for (let i = 0; i < 9; i++) if (row[i] !== '.') rect(o ? INK : row[i] === 'h' ? MOSS : row[i] === 'r' ? RED : EDGE, x + (i - 4.5 - o) * u, y + (v - 4.5 - o) * u, (1 + 2 * o) * u, (1 + 2 * o) * u); }); flush(cx);
}
