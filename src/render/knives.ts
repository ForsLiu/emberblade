// What the 刺客 throws and leaves about (BACKLOG 282, docs/ART.md 刺客的技能特效; himself: knifeOutfit.ts, knifeCards.ts): the 飞刀 on its way and stuck in somebody,
// the belt on the HUD, the smoke.
import { game, save, W } from '../logic/state';
import { FOG, seepDrop } from './venomFx';
import { drawShot } from './huntFx';
import { arrowsIn, stuckIn, beltNow } from '../logic/knives';
import { DIGITS } from './ailments';
import { arrow } from './traps';
import { clouds, hiddenIn, type Cloud } from '../logic/smoke';
import { inEllipse } from '../logic/zones';
import { inert } from '../logic/consts';
import { drawFilings } from './knifeSets';
import type { KnifeProj, Mon } from '../logic/types';
import { ell, g, px } from './gfx';
import { SCARF } from './heroBody';
import { cx, S } from './screen';

const STEEL = '#b9c0cc', STEEL_LT = '#e6ebf2', GRIP = '#4a3020', BAND = '#b08d57', STAR = '#fff6d8', GOLD = '#ffd36b', INK = '#0b0d18', CLOTH = '#efe3c8';

/** One 飞刀 end over end, a strip of cloth behind it. */
export function drawKnife(p: KnifeProj, cam: number): void {
  if (p.h.arrow) { drawShot(p, cam); return; } // (BACKLOG 289)
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z), q = Math.floor(p.t * 30) % 4;
  if (p.shade) { g.globalAlpha = 0.5; px(p.face > 0 ? x - 16 : x + 6, y, 10, 1, '#535f96'); g.globalAlpha = 1; if (q % 2) px(x - 1, y - 3, 2, 6, '#2c3660'); else px(x - 3, y - 1, 6, 2, '#2c3660'); px(x, y, 1, 1, '#d8ab4a'); return; } // his shadow's (影缚, BACKLOG 297)
  // 8 px of bright steel, 10 px of light behind it, less and less (BACKLOG 313b: far off, 6 px of it were a speck)
  for (const [i, a] of [0.7, 0.4, 0.18].entries()) { g.globalAlpha = a; px(p.face > 0 ? x - 9 - i * 4 : x + 5 + i * 4, y - 1, i > 1 ? 2 : 4, i ? 1 : 2, STAR); } g.globalAlpha = 1; px(p.face > 0 ? x - 9 : x + 5, y + (q % 2), 4, 1, CLOTH);
  if (q % 2) { px(x - 2, y - 6, 4, 13, INK); const up = q === 1; px(x - 1, up ? y - 5 : y - 2, 2, 8, STEEL_LT); px(x, up ? y - 5 : y - 2, 1, 8, STEEL); px(x, up ? y - 5 : y + 5, 1, 1, INK); px(x - 1, up ? y + 3 : y - 5, 2, 3, GRIP); }
  else { px(x - 6, y - 2, 13, 4, INK); const on = p.face * (q ? -1 : 1) > 0; px(on ? x - 2 : x - 5, y - 1, 8, 2, STEEL_LT); px(on ? x - 2 : x - 5, y, 8, 1, STEEL); px(on ? x + 5 : x - 5, y, 1, 1, INK); px(on ? x - 5 : x + 3, y - 1, 3, 2, GRIP); }
}
/** Where the ones in a body stand out of it: share of its half width and of its height, the slant. */
const SEAT: readonly (readonly [number, number, number])[] = [[-0.5, 0.62, -0.5], [0.35, 0.72, 0.4], [-0.15, 0.45, -0.2], [0.6, 0.5, 0.6], [-0.7, 0.4, -0.8], [0.1, 0.84, 0.1]];
/** An arrow as it sticks out of somebody, its point at (13, 2): painted once, one call each from then on (six in each of a pack: the canvas budget, BACKLOG 302). */
let stuckPic: HTMLCanvasElement | null = null;
function stuckArrow(): HTMLCanvasElement {
  if (stuckPic) return stuckPic; const c = document.createElement('canvas'); c.width = 15; c.height = 5; const k = c.getContext('2d')!; arrow(11, (x, y, w, h, col) => { k.fillStyle = col; k.fillRect(x + 13, y + 2, w, h); }); return (stuckPic = c);
}
/** Every 飞刀 that sticks in `e`: grip and cloth out, plain to count; past six the number of them by its head (docs/ART.md). */
export function drawStuck(e: Mon, sx: number, sy: number): void {
  stuckArrow(); /* painted with the first enemy seen, not in the middle of a fight (BACKLOG 188) */ const all = stuckIn(e), n = Math.min(all, SEAT.length); if (!n) return; const h = e.state === 'down' ? 12 : e.h, sway = Math.sin(game.atime * 5) * 0.6, shot = arrowsIn(e), toxic = save.branch === 'venom'; // (a 毒牙's: green cloth round the grip, a drop running out)
  for (let i = 0; i < n; i++) {
    const [u, v, a] = SEAT[i]; g.save(); g.translate(Math.round(sx + u * e.w * 0.5), Math.round(sy - v * h)); g.rotate(a);
    if (shot[i]) { g.rotate(Math.PI / 2 - 0.5 * e.face); g.drawImage(stuckArrow(), -13, -2); g.restore(); continue; } // 箭雨's (BACKLOG 285)
    px(-2, -7, 4, 8, INK); px(-1, -2, 2, 3, STEEL); px(-1, -6, 2, 4, GRIP); px(-1, -6, 1, 4, BAND); px(1, -7 + Math.round(sway), 3, 1, toxic ? '#b6e04a' : CLOTH); if (toxic) { px(-1, -4, 2, 2, '#6f9430'); g.rotate(-a); seepDrop(i); } g.restore();
  }
  if (all > n) { // a small knife and how many
    const s = String(all), x = Math.round(sx + e.w * 0.5) + 2, y = Math.round(sy - h) - 6; px(x - 1, y - 1, 5 + s.length * 4, 7, INK); px(x, y, 1, 3, STEEL); px(x, y + 3, 1, 2, BAND);
    [...s].forEach((c, i) => DIGITS[c].forEach((r, v) => { for (let u = 0; u < 3; u++) if (r[u] === '#') px(x + 3 + i * 4 + u, y + v, 1, 1, CLOTH); }));
  }
}
/** An enemy left staring: a small tilted question mark over its head; one that has lost him in the smoke: a spot going round there. */
export function drawPuzzled(e: Mon, sx: number, sy: number, staring: boolean): void {
  const y = sy - e.h - ((e.fx && Object.keys(e.fx).length) || e.coat ? 26 : 13); // over the ailments' icons (BACKLOG 285)
  if (!staring) { for (let i = 0; i < 3; i++) { const a = game.atime * 5 - i * 0.6; g.globalAlpha = 1 - i * 0.3; px(sx - 1 + Math.cos(a) * 5, y + Math.sin(a) * 2, 2, 2, CLOTH); } g.globalAlpha = 1; return; }
  const M = ['.XXX.', 'X...X', '....X', '..XX.', '..X..', '.....', '..X..']; // (leaning: the upper half a px to the right)
  for (const o of [1, 0]) M.forEach((r, v) => { for (let u = 0; u < 5; u++) if (r[u] === 'X') px(sx - 2 + u + (v < 3 ? 1 : 0) - o, y - 4 + v - o, 1 + 2 * o, 1 + 2 * o, o ? INK : CLOTH); });
}

/** The smoke of 黄铜 5 件 (docs/ART.md 铜烟): the greys of any, warmed by the brass. */
const GREYS = ['#565668', '#77778a', '#8a8a9c', '#a6a6b8'];
const COPPER = ['#5e5258', '#83726c', '#a08a76', '#bda584'];
/** Three of 黄铜 5 件's over one another: each half as solid (BACKLOG 291). */
const baseOf = (c: Cloud): number => (c.brass ? 0.5 : 1);
const within = (c: Cloud, e: Mon): boolean => !e.dead && !e.remove && !inert(e.kind) && inEllipse({ x: c.x, y: c.y, rx: c.r + e.w / 2, ry: c.ry }, e.x, e.y);
/** How solid each of the grey clouds is now: with an enemy in it thinner, so that whom he goes for is seen (BACKLOG 313b); a big one, or several over the same enemy, thinner still. */
const solid = new WeakMap<Cloud, { k: number; at: number }>();
function solidOf(c: Cloud): number {
  const V = W.D.view.smoke, all = clouds().filter((q) => q.fog === undefined), deep = Math.max(0, ...W.ents.filter((e) => within(c, e)).map((e) => all.filter((q) => within(q, e)).length)), now = game.atime, s = solid.get(c);
  const to = deep ? Math.min(baseOf(c), V.foe * Math.min(1, W.D.skills.smoke.smoke!.blast.r / c.r) / deep) : baseOf(c);
  if (!s) { solid.set(c, { k: to, at: now }); return to; } const by = Math.max(0, now - s.at) * (1 - V.foe) / V.ease; s.k += Math.max(-by, Math.min(by, to - s.k)); s.at = now; return s.k;
}
/** The clouds over whoever is in them, some six tenths solid, turning; of him, hidden, only the light of his eyes and a corner of the scarf. */
/** `under`: only a 毒牙's fog, on the floor under everybody and every warning; over them it is a thin veil (docs/ART.md 毒雾). */
export function drawSmoke(cam: number, under = false): void {
  for (const c of clouds()) {
    if (under && c.fog === undefined) continue; const thin = c.fog === undefined ? solidOf(c) : (under ? 0.75 : 0.22) * baseOf(c); /* (three of them over one another: whoever is in them can still be seen, BACKLOG 291) */
    const age = c.time - c.left, k = Math.min(1, age / 0.12) * Math.min(1, c.left / 0.5), r = c.r * (0.7 + 0.3 * Math.min(1, age / 0.18));
    const all = [[11, '#565668', 0.5, 8, 0.72, 0.26], [12, '#77778a', 0.42, 20, 0.6, 0.27], [10, '#8a8a9c', 0.36, 32, 0.42, 0.24], [7, '#a6a6b8', 0.22, 40, 0.3, 0.16]] as const; for (const [j, [n, grey, a, up, far, size]] of all.entries()) { const col = c.fog !== undefined ? FOG[j] : c.brass ? COPPER[j] : grey;
      g.globalAlpha = a * k * thin; g.fillStyle = col; const third = [new Path2D(), new Path2D(), new Path2D()]; /* (every third one a path: they hardly meet, and one fill does for them all: the canvas budget, BACKLOG 301) */ for (let i = 0; i < n; i++) { const p = third[i % 3], w = (i / n) * Math.PI * 2 + game.atime * (up % 3 ? 0.5 : -0.4), q = far + 0.12 * Math.sin(game.atime * 1.7 + i * 2.1), X = c.x - cam + Math.cos(w) * r * q, Y = c.y - up + Math.sin(w) * r * q * 0.25; p.moveTo(X + r * size, Y); p.ellipse(X, Y, r * size, r * size * 0.62, 0, 0, Math.PI * 2); } for (const p of third) g.fill(p);
    }
  }
  g.globalAlpha = 1; if (!under) drawFilings(cam); /* 291 */ const h = W.hero; if (under || !h || !hiddenIn()) return;
  const on = hiddenIn()!, wisp = on.fog !== undefined ? 0.42 : 0.42 * Math.min(1, (1 - solidOf(on) / baseOf(on)) / (1 - W.D.view.smoke.foe)), shades = on.fog !== undefined ? FOG : on.brass ? COPPER : GREYS;
  if (wisp > 0) { for (const [dx, dy, r, q] of [[0, 14, 17, 1], [-6, 26, 14, 2], [7, 28, 14, 2], [0, 36, 13, 3]] as const) { g.globalAlpha = wisp; ell(h.x - cam + dx, h.y - h.z - dy, r, r * 0.72, shades[q]); } g.globalAlpha = 1; } // he himself is hidden all the same
  if (!hiddenIn()!.brass) { g.globalAlpha = 0.45; g.strokeStyle = '#d8ab4a'; g.lineWidth = 1; g.beginPath(); g.ellipse(Math.round(h.x - cam), Math.round(h.y), 13, 4, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; } /* where his feet are (BACKLOG 305) */
  const x = Math.round(h.x - cam), y = Math.round(h.y - h.z) - (h.state === 'idle' || h.state === 'walk' ? 32 : 30), f = h.face;
  px(x + f * 3 - 1, y, 2, 2, STAR); px(x + f * 7 - 1, y, 2, 2, STAR); px(x - f * 6 - 2, y + 7, 5, 3, SCARF[0]); px(x - f * 9 - 1, y + 9, 3, 3, SCARF[1]);
}

/** The belt on the HUD (docs/ART.md 腰带): six small knives upright; one thrown leaves its sheath, the next to come back fills from below; a spot under as many of them as stick in somebody. (`x`, `y`): the middle of the first, logical px. */
export function drawBeltHud(x: number, y: number): { left: number; n: number; stuck: number } | null {
  const b = beltNow(); if (!b) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(u * S, v * S, w * S, h * S); };
  for (let i = 0; i < b.n; i++) {
    const u = x + i * 2.9 - 1.1, v = y - 5, fill = i < b.left ? 1 : i === b.left ? b.next : 0; r(u - 0.4, v - 0.4, 3, 9.2, INK); r(u, v, 2.2, 8.4, '#33384a');
    if (fill > 0) { const h = 8.4 * fill; cx.globalAlpha = fill < 1 ? 0.6 : 1; r(u, v + 8.4 - h, 2.2, h, STEEL); if (fill === 1) { r(u, v, 2.2, 3, BAND); r(u + 0.3, v + 3, 0.7, 5, STAR); for (const [d, w] of [[5.8, 0.3], [6.8, 0.6], [7.6, 0.85]] as const) { r(u, v + d, w, 8.4 - d, INK); r(u + 2.2 - w, v + d, w, 8.4 - d, INK); } /* to a point: beside the vials six blunt ones were six more vials (305b) */ } cx.globalAlpha = 1; }
    if (i >= b.left && i - b.left < b.own) r(u + 0.4, v + 9.6, 1.4, 1.4, GOLD);
  }
  return { left: b.left, n: b.n, stuck: b.stuck };
}
/** Hidden, beside the buffs: a puff of smoke, how long the cloud lasts (whole s). */
export function drawSmokeHud(x: number, y: number): number | null {
  const c = hiddenIn(); if (!c) return null; const o = (u: number, v: number, r: number, col: string): void => { cx.fillStyle = col; cx.beginPath(); cx.arc((x + u) * S, (y + v) * S, r * S, 0, Math.PI * 2); cx.fill(); };
  for (const [d, col] of [[0.6, INK], [0, '#b4b4c4']] as const) { o(-1.6, 0.8, 2 + d, col); o(1.7, 0.9, 1.9 + d, col); o(0.1, -1, 2.3 + d, col); } o(0.6, -0.6, 0.6, INK); o(2, -0.6, 0.6, INK);
  return Math.ceil(c.left);
}
