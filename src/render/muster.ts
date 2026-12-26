// 总动员 and 总装巨像 (BACKLOG 219, docs/ART.md 发条师): the arcs between machines, faint, bright for a moment at each skill; the colossus put
// together out of them, behind the hero and everybody, so it hides no one; its right fist over the crowd as it comes down. No outline: it takes no hits.
import { arcAge, arcs } from '../logic/muster';
import { colossusNow, type Colossus } from '../logic/colossus';
import type { Machine } from '../logic/machines';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { VW } from '../logic/consts';
import { g, px } from './gfx';
import { FAINT } from './summons';

const BRASS = '#b08d57', BRASS_DK = '#7a5c34', BRASS_LT = '#e0c088', IRON = '#565668', IRON_LT = '#8a8a9c', IRON_DK = '#363644', DARK = '#241d1a', GOLD = '#ffd36b', STAR = '#fff6d8', FIRE = '#ff8a2a', LAMP = '#ffb347';

/** How high on a machine an arc takes hold, px. */
const HOLD = { windup: 8, turret: 13, bee: 0, guard: 30 };
/** All the arcs, each a thin crooked line; lit: brass outside, starlight within. One stroke for them all, or a crowd of machines would cost a call each. */
export function drawArcs(cam: number): void {
  const l = arcs(); if (!l.length) return; const lit = arcAge(), on = lit < 1, a = g.globalAlpha, n = on ? 7 : 4, f = Math.floor(game.atime * (on ? 40 : 9));
  g.beginPath();
  l.forEach(([p, q], k) => {
    const x0 = p.x - cam, y0 = p.y - p.z - HOLD[p.M.kind], x1 = q.x - cam, y1 = q.y - q.z - HOLD[q.M.kind], d = Math.max(1, Math.hypot(x1 - x0, y1 - y0)), w = Math.min(on ? 4 : 3, d / 7); if (Math.max(x0, x1) < 0 || Math.min(x0, x1) > VW) return;
    g.moveTo(x0, y0); for (let i = 1; i < n; i++) { const u = i / n, j = Math.sin(i * 12.9 + k * 7.3 + f * 4.1) * w * (i % 2 ? 1 : -1); g.lineTo(x0 + (x1 - x0) * u - ((y1 - y0) / d) * j, y0 + (y1 - y0) * u + ((x1 - x0) / d) * j); } g.lineTo(x1, y1);
  });
  g.globalAlpha = a * (on ? 0.8 - lit * 0.4 : 0.3); g.strokeStyle = DARK; g.lineWidth = on ? 5 : 2; g.stroke(); // a dark edge, or it is lost before a bright fence (BACKLOG 229); a heavy one on a faint arc was a dirty rope (230)
  if (on) { g.globalAlpha = a * (1 - lit * 0.5); g.strokeStyle = LAMP; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = STAR; g.lineWidth = 1; g.stroke(); }
  else { g.globalAlpha = a * 0.8; g.strokeStyle = BRASS_LT; g.lineWidth = 1; g.stroke(); }
  g.globalAlpha = a;
}

/** Seconds a machine takes to fly home from it. */
const HOME = 0.3;
/** Where machine `q` is drawn, px off where it is: on its way into the colossus, or home; null: it is part of it, not drawn at all. */
export function flight(q: Machine): { dx: number; dy: number } | null {
  const w = q.way; if (!w) return q.joined ? null : { dx: 0, dy: 0 }; const age = game.atime - w.at, C = colossusNow();
  if (q.joined) { if (!C || age >= C.C.join) return null; const u = (age / C.C.join) ** 2; return { dx: (C.x - q.x) * u, dy: (C.y - 50 - q.y) * u - Math.sin(u * Math.PI) * 30 }; }
  const u = clamp(1 - age / HOME, 0, 1); return { dx: (w.x - q.x) * u, dy: (w.y - 50 - q.y) * u };
}

/** Where its right fist is at rest, and the shoulder it hangs from, in its own space. */
const REST = [31, -30] as const, SHOULDER = [14, -66] as const;
/** After a blow the fist stays down, then goes back, s. */
const STAY = 0.14, BACK = 0.24;
/** One ring of the key, 11 px round, 4 thick, open in the middle, `w` of its width seen. */
function keyRing(x: number, y: number, w: number): void {
  const half = (r: number, v: number): number => (Math.abs(v) < r ? Math.sqrt(r * r - v * v) * w : 0);
  const ring = (out: number, hole: number, c: string): void => { for (let v = -out; v < out; v++) { const o = Math.round(half(out, v + 0.5)), i = Math.round(half(hole, v + 0.5)); if (i < 1) px(x - o, y + v, o * 2, 1, c); else { px(x - o, y + v, Math.max(1, o - i), 1, c); px(x + Math.min(i, o - 1), y + v, Math.max(1, o - i), 1, c); } } };
  ring(12, 6, DARK); ring(11, 7, '#c9a24a'); px(x - Math.round(6 * w), y - 11, Math.round(12 * w), 2, BRASS_LT);
}
/** The body, 96 px: legs of iron, a 铁卫 for a trunk, a 炮台 for its left fist, 旋翼蜂 in a ring for eyes, a key as tall as a man on its back. */
export function drawColossus(cam: number): void {
  const q = colossusNow(); if (!q) return; const up = clamp((q.t - q.C.join * 0.6) / (q.C.join * 0.4), 0, 1); if (up <= 0) return;
  const x = Math.round(q.x - cam); if (x < -80 || x > VW + 80) return; const a = g.globalAlpha, t = game.atime, end = q.C.join + q.C.time - q.t, bob = Math.round(Math.sin(t * 3)), lean = q.fist ? 4 : 0;
  g.globalAlpha = a * 0.92 * up * (end < 0.4 && Math.floor(t * 20) % 2 ? FAINT : 1); g.save(); g.translate(x, Math.round(q.y - 3 + (1 - up) * 18)); g.scale(q.face, 1);
  px(-19, -24, 13, 24, DARK); px(-18, -24, 11, 22, IRON_DK); px(-18, -15, 11, 3, BRASS_DK); px(-22, -5, 18, 5, DARK); px(-21, -4, 16, 3, IRON); // the legs
  px(5, -24, 13, 24, DARK); px(6, -24, 11, 22, IRON); px(6, -24, 2, 22, IRON_LT); px(6, -15, 11, 3, BRASS); px(3, -5, 19, 5, DARK); px(4, -4, 17, 3, IRON_LT);
  g.translate(lean, bob);
  const w = 0.35 + 0.65 * Math.abs(Math.cos(t * 1.6)); px(-52, -58, 32, 8, DARK); px(-52, -57, 32, 6, BRASS_DK); px(-52, -57, 32, 2, BRASS_LT); px(-30, -63, 8, 18, DARK); px(-29, -62, 6, 16, BRASS_DK); px(-29, -62, 6, 2, BRASS_LT); // the key: its shaft with a square tooth at the root, then two open rings one over the other, turning edge on and back
  for (const v of [-1, 1]) keyRing(-54, -54 + v * 12, w);
  px(8, -70, 16, 13, DARK); px(9, -69, 14, 11, BRASS_DK); // the far shoulder
  px(-23, -72, 44, 50, DARK); px(-22, -71, 42, 48, BRASS); px(-22, -71, 42, 5, BRASS_LT); px(-22, -66, 6, 43, '#c9a06a'); px(13, -66, 7, 43, BRASS_DK); px(-22, -27, 42, 4, BRASS_DK); // the trunk
  px(-22, -54, 42, 2, DARK); for (let i = 0; i < 7; i++) px(-20 + i * 6, -57, 2, 2, BRASS_DK);
  const hot = 0.6 + 0.4 * Math.sin(t * 9); px(-10, -50, 25, 21, DARK); px(-8, -48, 21, 17, FIRE); px(-6, -41 - Math.round(hot * 5), 17, 10 + Math.round(hot * 5), LAMP); px(-1, -37, 7, 6, GOLD); for (const u of [-4, 1, 6]) px(u, -50, 2, 21, DARK); // the furnace and its bars
  
  px(-14, -75, 31, 4, BRASS_DK); px(-9, -99, 22, 27, DARK); px(-13, -95, 30, 19, DARK); px(-8, -98, 20, 25, IRON_DK); px(-12, -94, 28, 17, IRON_DK); px(-8, -98, 20, 2, IRON_LT); // the head: a round dark hollow
  for (let i = 0; i < 4; i++) { const u = t * 1.8 + (i * Math.PI) / 2, bx = Math.round(2 + Math.cos(u) * 8), by = Math.round(-86 + Math.sin(u) * 8), f = Math.floor(t * 30 + i) % 2; px(bx - 4, by - 3, 9, 1, BRASS_LT); px(bx - 3 + f, by - 3, 3, 1, IRON_LT); px(bx - 3, by - 1, 7, 3, BRASS); px(bx - 1, by - 1, 3, 3, i % 2 ? LAMP : FIRE); } // 旋翼蜂 going round in it, an eye in each
  px(-31, -70, 16, 15, DARK); px(-30, -69, 14, 13, BRASS_DK); px(-30, -69, 14, 3, BRASS_LT); px(-28, -56, 9, 16, DARK); px(-27, -56, 7, 15, IRON); for (const [u, v] of [[-34, -25], [-24, -23], [-15, -25]]) { px(u, v, 5, 9, DARK); px(u + 1, v, 3, 8, BRASS_LT); } px(-34, -43, 21, 20, DARK); px(-33, -42, 19, 18, BRASS); px(-33, -42, 19, 3, BRASS_LT); px(-14, -39, 17, 10, DARK); px(-14, -38, 15, 8, IRON); px(-14, -38, 15, 2, IRON_LT); px(1, -41, 5, 14, DARK); px(2, -40, 3, 12, BRASS_DK); px(-29, -48, 11, 7, DARK); px(-28, -47, 9, 5, BRASS_DK); px(-24, -46, 4, 3, LAMP); // its left: a 炮台 at the end of the arm, legs, barrel, eye and all
  g.restore(); g.globalAlpha = a; if (!fistFar(q)) fist(q, cam, up);
}
/** The fist is out at somebody, or on its way back. */
const fistFar = (q: Colossus): boolean => !!q.fist || (!!q.hit && game.atime - q.hit.at < STAY + BACK);
/** Its right fist while it strikes, over the crowd. */
export function drawColossusFist(cam: number): void { const q = colossusNow(); if (q && fistFar(q)) fist(q, cam, 1); }
function fist(q: Colossus, cam: number, up: number): void {
  const bob = Math.round(Math.sin(game.atime * 3)), rx = q.x + q.face * REST[0], ry = q.y - 3 + REST[1] + bob, sx = q.x + q.face * SHOULDER[0] - cam, sy = q.y - 3 + SHOULDER[1] + bob; let x = rx, y = ry, a0 = 1;
  if (q.fist) { const f = q.fist, u = clamp(f.t / q.C.wind, 0, 1), v = u * u; x = rx + (f.x - rx) * v; y = ry + (f.y - 13 - ry) * v - Math.sin(Math.sqrt(u) * Math.PI) * 46; }
  else if (q.hit && fistFar(q)) { const k = q.hit, u = clamp((game.atime - k.at - STAY) / BACK, 0, 1); x = k.x + (rx - k.x) * u; y = k.y - 13 + (ry - k.y + 13) * u; a0 = u > 0 ? 0.8 : 0.9; }
  const a = g.globalAlpha; g.globalAlpha = a * a0 * up; x = Math.round(x - cam); y = Math.round(y);
  const n = Math.max(3, Math.ceil(Math.hypot(x - sx, y - sy) / 11)); for (let i = 0; i < n; i++) { const u = i / n, ax = Math.round(sx + (x - sx) * u), ay = Math.round(sy + (y - sy) * u - Math.sin(u * Math.PI) * 6); px(ax - 6, ay - 6, 12, 12, DARK); px(ax - 5, ay - 5, 10, 10, i % 2 ? IRON : BRASS); px(ax - 5, ay - 5, 10, 2, i % 2 ? IRON_LT : BRASS_LT); }
  g.save(); g.translate(x, y); g.scale(q.face, 1); px(-19, -10, 9, 21, DARK); px(-18, -9, 7, 19, BRASS); px(-18, -9, 7, 3, BRASS_LT); // the cuff
  px(-11, -15, 24, 30, DARK); px(-10, -14, 22, 28, IRON); px(-10, -14, 22, 4, IRON_LT); px(-10, 10, 22, 4, IRON_DK); // the back of the hand
  for (let i = 0; i < 4; i++) { const v = -14 + i * 7; px(9, v - 1, 12, 9, DARK); px(10, v, 10, 7, IRON); px(10, v, 10, 2, IRON_LT); px(17, v + 2, 3, 5, IRON_DK); } // four fingers shut, a knuckle each
  px(-3, 3, 15, 10, DARK); px(-2, 4, 13, 8, IRON_LT); px(-2, 10, 13, 2, IRON); for (const v of [-9, -3]) px(-6, v, 3, 3, BRASS_LT); g.restore(); // the thumb across, its rivets
  g.globalAlpha = a;
}
