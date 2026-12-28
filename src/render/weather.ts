// 冰墙, 雷云 and 火雨 (BACKLOG 259, docs/ART.md 魔法师的技能特效; the rules: logic/weather.ts): ice in pale blue white one sees through, a small dark cloud with
// straw-yellow light in it, lamp-orange fire. The hero's side: star white at the edges, no ink line, no cold cyan. No random number is asked for.
import { CLOUD_Z, cloudNow, dropAt, LICK, wallHalf, wallsNow, ZAP, zapsNow } from '../logic/weather';
import { ROOM, VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { leapDip } from '../logic/hudDodge';
import type { RainProj, WallProj } from '../logic/types';
import { MARK_COL } from './elementOutfit';
import { threeEdges } from './elementGear';
import { allThree, cloudThree } from '../logic/elementGear';
import { g, px } from './gfx';

const ICE = MARK_COL.ice, ICE_DK = '#7fa3dc', FROST = '#eef5ff', THUNDER = MARK_COL.thunder, STAR = '#fff6d8', FIRE = '#ff8a2a', FIRE_DK = '#c4501a', LAMP = '#ffb347', GOLD = '#ffd36b';
/** A crack in the ice, seen against it. */
const CRACK = '#35558f';
const CLOUD = ['#3f3b49', '#565162', '#77728a'] as const;
const hash = (i: number, s: number): number => { const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5453; return v - Math.floor(v); };
type Pts = readonly (readonly [number, number])[];
/** One path a call: a wall is many small shapes, the canvas is asked once for each. */
const path = (pts: Pts): Path2D => { const q = new Path2D(); pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); return q; };
const line = (pts: Pts, w: number, c: string): void => { g.strokeStyle = c; g.lineWidth = w; g.stroke(path(pts)); };
const shape = (pts: Pts, c: string): void => { const q = path(pts); q.closePath(); g.fillStyle = c; g.fill(q); };

// ---- 冰墙
/** How many pillars of ice there are from the back of the room to the front. */
const PILLARS = 9;
const rowOf = (i: number): number => ROOM.top + ((ROOM.bot - ROOM.top) * i) / (PILLARS - 1);
/** One pillar: broad at its foot, broken off slantwise at the top, lit along one edge; cracks as its time runs out. */
function pillar(p: WallProj, i: number, cam: number): void {
  const s = p.cast % 97, up = clamp((p.t - i * 0.012) / 0.1, 0, 1), left = p.A.time - p.t, sink = clamp(left / 0.2, 0, 1); if (up <= 0) return;
  const tall = (i % 2 ? 22 + 10 * hash(i, s) : 34 + 12 * hash(i, s)) * (1 - (1 - up) ** 2) * (0.4 + 0.6 * sink), w = wallHalf(p) * (0.5 + 0.2 * hash(i, s + 3)), x = Math.round(p.x - cam + ((i % 2 ? 0.42 : -0.42) + (hash(i, s + 1) - 0.5) * 0.3) * wallHalf(p)), y = Math.round(rowOf(i)), lean = (hash(i, s + 2) - 0.5) * 8, a = g.globalAlpha;
  const hit = p.rang && Math.abs(p.rang.y - rowOf(i)) < 9 ? clamp(1 - (game.atime - p.rang.at) / 0.15, 0, 1) : 0;
  const L: [number, number] = [x - w, y], R: [number, number] = [x + w, y], T: [number, number] = [x + lean + w * 0.15, y - tall], TL: [number, number] = [x + lean - w * 0.6, y - tall * 0.82], TR: [number, number] = [x + lean + w * 0.75, y - tall * 0.7];
  g.globalAlpha = a * (0.34 + 0.4 * hit); shape([L, TL, T, TR, R], ICE); g.globalAlpha = a * 0.38; shape([[x + w * 0.1, y], T, TR, R], ICE_DK); // its far side darker
  g.globalAlpha = a * 0.85; line([L, TL, T], 1, FROST); g.globalAlpha = a * 0.5; line([T, [x + w * 0.1, y]], 1, FROST); g.globalAlpha = a * 0.6; line([R, TR, T], 1, ICE_DK); const c = i % 2 ? 1 : -1; shape([[x + c * w * 0.5, y + 1], [x + c * (w + 4), y - 7 - 4 * hash(i, s + 5)], [x + c * (w + 1), y + 1]], ICE); // its outer edge, a splinter by its foot
  const worn = clamp((p.t / p.A.time - 0.3) / 0.6, 0, 1), n = Math.floor(worn * 4.99); if (n) { // dark on the pale ice, a white lip under each; in its last second they flash
    const q = new Path2D(), lip = new Path2D(); for (let k = 0; k < n; k++) { const v = y - tall * (0.18 + 0.19 * k), d = (hash(k, s + i) - 0.5) * w, b = k % 2 ? 1 : -1; for (const [P, o] of [[q, 0], [lip, 1]] as const) { P.moveTo(x - b * w * 0.8 + d * 0.3, v + o); P.lineTo(x + d * 0.4, v - 5 + o); P.lineTo(x + b * w * 0.35, v - 1 + o); P.lineTo(x + b * w * 0.85, v - 7 + o); P.moveTo(x + d * 0.4, v - 5 + o); P.lineTo(x + d * 0.4 - b * 2, v - 11 + o); } }
    const pale = left < 1 && Math.floor(left * 8) % 2 === 1; g.globalAlpha = a * (0.5 + 0.4 * worn); for (const [P, c] of [[lip, '#ffffff'], [q, pale ? '#ffffff' : CRACK]] as const) { g.strokeStyle = c; g.lineWidth = pale ? 2 : 1; g.stroke(P); }
  }
  if (allThree(p.cast)) { g.globalAlpha = a * 0.9 * sink; for (const [d, c] of [[-2, MARK_COL.fire], [2, MARK_COL.thunder]] as const) line([[x - w + d, y], [x + lean * 0.5 + d + w * Math.sin(p.t * 6 + i), y - tall * 0.5], [x + lean + d, y - tall]], 1, c); } // 三相 (BACKLOG 266)
  g.globalAlpha = a;
}
/** The pillars whose feet are in the rows after `from` up to `to`, for render/scene.ts to put between the actors. */
export function drawWallRows(cam: number, from: number, to: number): void {
  for (const p of wallsNow()) if (p.x - cam > -30 && p.x - cam < VW + 30) for (let i = 0; i < PILLARS; i++) { const y = rowOf(i); if (y > from && y <= to) pillar(p, i, cam); }
}

// ---- 火雨
/** Under everybody: an orange light where it comes down, small flames where one was. */
export function drawRainFloor(p: RainProj, cam: number): void {
  const R = p.R, a = g.globalAlpha, on = clamp(p.t / 0.15, 0, 1) * clamp((R.time + LICK - p.t) / LICK, 0, 1), rx = (R.wide / 2) * p.big, ry = (R.deep + R.r * R.yScale) * p.big;
  for (const [k, f] of [[1, 0.1], [0.72, 0.13]] as const) { g.globalAlpha = a * f * on * (1 + 0.15 * Math.sin(p.t * 26)); g.fillStyle = LAMP; g.beginPath(); g.ellipse(p.x - cam, p.y, rx * k, ry * k, 0, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = a * 0.6 * on; g.strokeStyle = LAMP; g.lineWidth = 1; g.setLineDash([7, 5]); g.beginPath(); g.ellipse(p.x - cam, p.y, rx, ry, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); // its edge, broken: no warning is
  for (let i = p.n; i < R.n; i++) { const q = dropAt(p, i), u = 1 - (q.at - p.t) / R.fall; if (u < 0) break; const r = R.r * p.big * (1 - 0.45 * u); g.globalAlpha = a * (0.25 + 0.65 * u); g.strokeStyle = u > 0.7 ? GOLD : FIRE; g.beginPath(); g.ellipse(q.x - cam, q.y, r, r * R.yScale, 0, 0, Math.PI * 2); g.stroke(); } // where each is coming down, closing in
  g.globalAlpha = a * on; threeEdges(p.cast, p.x - cam, p.y, rx * 0.95, ry * 0.95, p.t * 0.3); // 三相 (BACKLOG 266)
  for (let i = 0; i < R.n; i++) {
    const q = dropAt(p, i), u = (p.t - q.at) / LICK; if (u < 0 || u >= 1) continue; const x = q.x - cam, r = R.r * p.big;
    g.globalAlpha = a * 0.4 * (1 - u * u); g.fillStyle = '#1c1416'; g.beginPath(); g.ellipse(x, q.y, r * 0.6, r * 0.6 * R.yScale, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = a * (1 - u * u);
    for (let k = 0; k < 5; k++) { const h = Math.round((3 + 5 * hash(k, i) + 2 * ((Math.floor(p.t * 14) + k) % 2)) * (1 - u * 0.6)), X = Math.round(x + (k - 2) * r * 0.27), Y = Math.round(q.y + ((k * 2) % 5) - 2); px(X - 1, Y - h, 3, h, k % 2 ? FIRE : FIRE_DK); px(X, Y - (h >> 1), 1, h >> 1, k % 2 ? GOLD : LAMP); }
  }
  g.globalAlpha = a;
}
/** Over everybody: those on their way, slantwise down from the top, a tail of flame behind each. */
export function drawFireRain(cam: number): void {
  const a = g.globalAlpha;
  for (const p of W.projs) if (p.k === 'rain') for (let i = p.n; i < p.R.n; i++) {
    const q = dropAt(p, i), u = 1 - (q.at - p.t) / p.R.fall; if (u < 0) break; const X = q.x - cam - p.face * 70 * (1 - u), Y = q.y - 220 * (1 - u) - 4;
    const X0 = X - p.face * 20, Y0 = Y - 62, nx = 0.95, ny = p.face * -0.31, wag = (k: number): number => Math.sin(p.t * 45 + i + k * 5) * 2.2 * k; // from its head back to the end of its tail
    const at = (k: number, w: number): [number, number] => [X + (X0 - X) * k + nx * w + wag(k), Y + (Y0 - Y) * k + ny * w];
    for (const [w, len, c, f] of [[7, 1, FIRE_DK, 0.75], [5.5, 0.78, FIRE, 0.95], [3.5, 0.5, LAMP, 1], [2, 0.28, GOLD, 1]] as const) {
      g.globalAlpha = a * f; shape([at(-0.1 * len, 0), at(0.02, w * 0.75), at(0.13, w), at(len * 0.38, w * 0.55), at(len * 0.52, w * 0.75), at(len * 0.72, w * 0.18), at(len, 0), at(len * 0.6, -w * 0.3), at(len * 0.44, -w * 0.8), at(len * 0.3, -w * 0.5), at(0.13, -w), at(0.02, -w * 0.75)], c); // a round head, tongues licking off both sides
    }
    if (allThree(p.cast)) for (const [d, c] of [[-1, MARK_COL.ice], [1, MARK_COL.thunder]] as const) line([0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => at(k, d * (9 - 5 * k) * Math.cos(k * 9 + p.t * 20))), 2, c); // 三相: every drop with the other two wound about it
    g.globalAlpha = a; px(Math.round(X) - 1, Math.round(Y) - 3, 2, 3, STAR); for (let k = 0; k < 3; k++) { const q = at(0.5 + 0.25 * k, (hash(k, i) - 0.5) * 16); px(Math.round(q[0]), Math.round(q[1]), 2, 2, k % 2 ? LAMP : FIRE); }
  }
  g.globalAlpha = a;
}

// ---- 雷云
/** The lumps it is made of: px from its middle, their size. */
const LUMPS = [[-10, 1, 4], [-5, -2, 5], [1, -3, 6], [7, -1, 5], [11, 1, 3], [-2, 2, 5], [5, 2, 4]] as const;
/** Over the hero's head, and what comes out of it. */
export function drawCloud(cam: number): void {
  const a = g.globalAlpha, C = cloudNow(), h = W.hero;
  if (C && h && !h.dead) {
    const grow = clamp(C.age / 0.18, 0, 1), going = clamp(C.left / 0.6, 0, 1), dip = C.struck < 0.2 ? 5 * (1 - C.struck / 0.2) : 0, x = Math.round(h.x - cam), y = Math.round(h.y - h.z + leapDip(h) - CLOUD_Z * (0.55 + 0.45 * grow) + Math.sin(game.atime * 2.2) * 1.5 + dip);
    const lit = C.struck < 0.12 || Math.floor(game.atime * 11) % 9 === 0, low = C.left < 2 && Math.floor(game.atime * 8) % 2 === 0 ? 0.55 : 1; // it thins out before it goes
    g.globalAlpha = a * 0.92 * going * low;
    for (const [col, dy, k] of [[CLOUD[0], 1, 1], [CLOUD[1], 0, 0.85], [CLOUD[2], -2, 0.5]] as const) for (const [i, [dx, v, r]] of LUMPS.entries()) { const R = Math.max(1, Math.round((r + (Math.sin(game.atime * 3 + i * 2) > 0.4 ? 1 : 0)) * k * grow)); px(x + dx - R, y + v + dy - (R >> 1), R * 2, R, col); px(x + dx - (R >> 1), y + v + dy - R + (R >> 2), R, R * 2 - (R >> 1), col); }
    if (cloudThree()) for (let i = 0; i < 18; i++) { const q = (i / 18) * Math.PI * 2 + game.atime * 4; px(Math.round(x + Math.cos(q) * 19), Math.round(y + Math.sin(q) * 9), 2, 1, [MARK_COL.fire, MARK_COL.ice, MARK_COL.thunder][Math.floor(i / 2) % 3]); } // 三相 (BACKLOG 266)
    if (lit) { px(x - 4, y, 3, 1, THUNDER); px(x - 2, y + 1, 4, 1, THUNDER); px(x + 1, y + 2, 3, 1, STAR); }
  }
  for (const z of zapsNow()) {
    const u = (game.atime - z.at) / ZAP; if (u < 0 || u >= 1) continue; const x0 = z.x0 - cam, y0 = z.y0 + 4, dx = z.x - cam - x0, dy = z.y - y0, l = Math.hypot(dx, dy) || 1, pts: [number, number][] = [];
    for (let i = 0; i <= 6; i++) { const k = i / 6, w = i && i < 6 ? (i % 2 ? 1 : -1) * (4 + 7 * hash(i, z.seed)) : 0; pts.push([x0 + dx * k - (dy / l) * w, y0 + dy * k + (dx / l) * w]); } // first to one side of its way, then to the other
    for (const [w, c, f] of [[5, THUNDER, 0.35], [2.5, THUNDER, 1], [1, STAR, 1]] as const) { g.globalAlpha = a * f * (1 - u * u); line(pts, w, c); }
  }
  g.globalAlpha = a;
}
