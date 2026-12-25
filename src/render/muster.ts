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
  if (on) { g.globalAlpha = a * (1 - lit * 0.5); g.strokeStyle = LAMP; g.lineWidth = 3; g.stroke(); g.strokeStyle = STAR; g.lineWidth = 1; g.stroke(); }
  else { g.globalAlpha = a * 0.55; g.strokeStyle = BRASS_LT; g.lineWidth = 1; g.stroke(); }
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
const REST = [27, -30] as const, SHOULDER = [14, -66] as const;
/** After a blow the fist stays down, then goes back, s. */
const STAY = 0.14, BACK = 0.24;
/** The body, 96 px: legs of iron, a 铁卫 for a trunk, a 炮台 for its left fist, 旋翼蜂 in a ring for eyes, a key as tall as a man on its back. */
export function drawColossus(cam: number): void {
  const q = colossusNow(); if (!q) return; const up = clamp((q.t - q.C.join * 0.6) / (q.C.join * 0.4), 0, 1); if (up <= 0) return;
  const x = Math.round(q.x - cam); if (x < -80 || x > VW + 80) return; const a = g.globalAlpha, t = game.atime, end = q.C.join + q.C.time - q.t, bob = Math.round(Math.sin(t * 3)), lean = q.fist ? 4 : 0;
  g.globalAlpha = a * 0.92 * up * (end < 0.4 && Math.floor(t * 20) % 2 ? FAINT : 1); g.save(); g.translate(x, Math.round(q.y - 3 + (1 - up) * 18)); g.scale(q.face, 1);
  px(-19, -24, 13, 24, DARK); px(-18, -24, 11, 22, IRON_DK); px(-18, -15, 11, 3, BRASS_DK); px(-22, -5, 18, 5, DARK); px(-21, -4, 16, 3, IRON); // the legs
  px(5, -24, 13, 24, DARK); px(6, -24, 11, 22, IRON); px(6, -24, 2, 22, IRON_LT); px(6, -15, 11, 3, BRASS); px(3, -5, 19, 5, DARK); px(4, -4, 17, 3, IRON_LT);
  g.translate(lean, bob);
  const w = Math.abs(Math.cos(t * 2.2)), h = Math.max(2, Math.round(w * 17)); px(-34, -53, 14, 6, DARK); px(-34, -52, 14, 4, BRASS_DK); px(-41, -51 - h, 9, h * 2 + 2, DARK); px(-40, -50 - h, 7, h * 2, BRASS_LT); if (h > 6) { px(-38, -47 - h, 3, h - 5, DARK); px(-38, -47, 3, h - 5, DARK); } // the key
  px(8, -70, 16, 13, DARK); px(9, -69, 14, 11, BRASS_DK); // the far shoulder
  px(-23, -72, 44, 50, DARK); px(-22, -71, 42, 48, BRASS); px(-22, -71, 42, 5, BRASS_LT); px(-22, -66, 6, 43, '#c9a06a'); px(13, -66, 7, 43, BRASS_DK); px(-22, -27, 42, 4, BRASS_DK); // the trunk
  px(-22, -54, 42, 2, DARK); for (let i = 0; i < 7; i++) px(-20 + i * 6, -57, 2, 2, STAR);
  const hot = 0.6 + 0.4 * Math.sin(t * 9); px(-10, -50, 25, 21, DARK); px(-8, -48, 21, 17, FIRE); px(-6, -41 - Math.round(hot * 5), 17, 10 + Math.round(hot * 5), LAMP); px(-1, -37, 7, 6, GOLD); for (const u of [-4, 1, 6]) px(u, -50, 2, 21, DARK); // the furnace and its bars
  px(-2, -65, 8, 7, DARK); px(-1, -64, 6, 5, GOLD); px(1, -63, 3, 3, STAR); // its heart
  px(-12, -93, 27, 23, DARK); px(-11, -92, 25, 21, IRON); px(-11, -92, 25, 3, IRON_LT); px(-14, -75, 31, 4, BRASS_DK); px(-6, -96, 12, 4, BRASS); // the head
  px(-2, -90, 17, 15, DARK); for (let i = 0; i < 6; i++) { const r = t * 3 + (i * Math.PI) / 3; px(Math.round(6 + Math.cos(r) * 6) - 1, Math.round(-83 + Math.sin(r) * 5) - 1, 3, 3, i % 2 ? LAMP : STAR); } px(5, -84, 3, 3, FIRE); // the ring of eyes
  px(-31, -70, 16, 15, DARK); px(-30, -69, 14, 13, BRASS_DK); px(-30, -69, 14, 3, BRASS_LT); px(-28, -56, 9, 16, DARK); px(-27, -56, 7, 15, IRON); px(-33, -42, 20, 16, DARK); px(-32, -41, 18, 14, BRASS); px(-32, -41, 18, 3, BRASS_LT); px(-14, -38, 11, 8, DARK); px(-14, -37, 10, 6, IRON); px(-14, -37, 10, 1, IRON_LT); px(-5, -36, 2, 4, DARK); px(-27, -36, 4, 4, GOLD); // its left: a 炮台 at the end of the arm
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
  g.save(); g.translate(x, y); g.scale(q.face, 1); px(-14, -13, 29, 27, DARK); px(-13, -12, 27, 25, IRON); px(-13, -12, 27, 4, IRON_LT); px(-13, 9, 27, 4, IRON_DK); px(-13, -12, 6, 25, BRASS); px(-13, -12, 6, 4, BRASS_LT); for (let i = 0; i < 3; i++) px(3, -6 + i * 6, 11, 1, DARK); px(2, -8, 1, 18, DARK); px(-4, -3, 4, 4, GOLD); g.restore();
  g.globalAlpha = a;
}
