// The 通用防具套 on a 魔法师 (BACKLOG 256, docs/ART.md 套装和史诗的特效·魔法师的; the rules: logic/mageSets.ts): 引星 held overhead on a rope of light,
// from a fist to a bucket, the ring where it is to come down; 扫光 going round like a beacon's, thin and dark behind the hero, broad and bright
// in front, a ring of ash left along the floor; the balls of fire along 闪现's way. No random number is asked for.
import { ROOM } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { firesNow, hoardNow, sweepAt, type MageMove } from '../logic/mageSets';
import type { Hero } from '../logic/types';
import { g, px } from './gfx';
import { drawLight } from './clearView';
import { heroPose } from './heroPose';
import { STAFF } from './staffCards';
import { heldAt } from './swordArm';

const STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#c9a24a', FIRE = '#ff8a2a', BRASS = '#c9a24a', BRASS_DK = '#7a5a22', ASH = ['#efe3c8', '#b9b0a0', '#7a7a8c'];
const TURN = Math.PI * 2;
function disc(x: number, y: number, r: number, c: string): void { for (let v = -Math.floor(r); v <= Math.floor(r); v++) { const u = Math.round(Math.sqrt(Math.max(0, r * r - v * v))); if (u) px(x - u, y + v, u * 2, 1, c); } }
function hoop(x: number, y: number, rx: number, ry: number, c: string, w: number): void { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TURN); g.stroke(); }

/** How big the star held is, px, and how high its middle over the feet: over the head, whatever its size. */
export const starSize = (p: number): number => 3 + 8 * p;
export const starHigh = (p: number): number => 58 + starSize(p);
/** A star in the hand: gold about a white heart, four points that glint. */
export function heldStar(x: number, y: number, r: number, t: number): void {
  const a = g.globalAlpha, k = 0.5 + 0.5 * Math.sin(t * 14); g.globalAlpha = a * 0.3; disc(x, y, r * 1.6, GOLD); g.globalAlpha = a; disc(x, y, r, GOLD_DK); disc(x, y, r * 0.85, GOLD); disc(x, y, r * 0.55, STAR);
  const l = Math.round(r * (1.5 + 0.4 * k)); px(x - l, y, l * 2, 1, STAR); px(x, y - l, 1, l * 2, STAR);
  for (let i = 0; i < 6; i++) { const u = (t * 1.6 + i / 6) % 1, q = i * 2.4, d = r + 16 * (1 - u); g.globalAlpha = a * u; px(x + Math.cos(q) * d - 1, y + Math.sin(q) * d - 1, 2, 2, i % 2 ? STAR : GOLD); } g.globalAlpha = a; // motes drawn into it: it grows
}
/** On the floor: where the star will come down, as wide as it will strike by now. */
function hoardSpot(cam: number): void {
  const G = hoardNow(); if (!G) return; const a = g.globalAlpha, x = G.x - cam, ry = G.r * G.yScale;
  g.globalAlpha = a * 0.85; hoop(x, G.y, G.r, ry, GOLD, 1); g.globalAlpha = a * (0.3 + 0.4 * G.p); hoop(x, G.y, G.r * (1 - G.p), ry * (1 - G.p), STAR, 1);
  g.globalAlpha = a; for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + game.atime * 1.5; px(x + Math.cos(q) * G.r - 1, G.y + Math.sin(q) * ry - 1, 3, 2, STAR); } px(x - 3, G.y, 7, 1, GOLD); px(x, G.y - 1, 1, 3, GOLD);
}
/** Over the hero's head: the star, and the rope of light trembling taut from the free hand to it. */
function hoardStar(h: Hero, cam: number): void {
  const G = hoardNow(); if (!G) return; const t = game.atime, x = Math.round(h.x - cam - h.face * 3), y = Math.round(h.y - h.z - starHigh(G.p)), far = heroPose(h).cut?.far ?? [9, -41], hx = Math.round(h.x - cam + h.face * far[0]), hy = Math.round(h.y - h.z + far[1]), n = 10;
  for (let i = 0; i <= n; i++) { const u = i / n, w = Math.sin(u * Math.PI) * Math.sin(t * 60 + i) * (1 + 1.5 * G.p); px(hx + (x - hx) * u + w - 1, hy + (y + starSize(G.p) - hy) * u - 1, 2, 3, i % 2 ? STAR : GOLD); }
  heldStar(x + Math.round(Math.sin(t * 50) * G.p), y, starSize(G.p), t);
}

const going = (h: Hero | null): h is Hero & { move: MageMove } => !!h && h.state === 'move' && !!(h.move as MageMove | null)?.sweep;
/** On the floor: the way the light has come, a fan of it still bright behind it, ash all along the ring. */
function sweepFloor(h: Hero, cam: number): void {
  if (!going(h)) return; const d = h.move, S = d.sweep!, turn = sweepAt(d, h.mt), big = (d as { big?: number }).big ?? 1, r = S.r * big, ry = r * S.yScale, x = h.x - cam, a = g.globalAlpha, wide = TURN * S.every * S.hits / S.time; if (h.mt < d.multi!.from) return;
  const at = (q: number, k = 1): [number, number] => [x + Math.cos(q) * r * k * h.face, h.y + Math.sin(q) * ry * k];
  g.save(); g.beginPath(); g.rect(x - r - 10, ROOM.top - 8, 2 * r + 20, 400); g.clip(); // the floor only, not the wall behind it
  for (let i = 0; i < 4; i++) { const q0 = Math.max(0, turn - wide * (i + 1) / 4), q1 = Math.max(0, turn - wide * i / 4); if (q1 <= q0) continue; g.globalAlpha = a * 0.26 * (1 - i / 4); g.fillStyle = GOLD; g.beginPath(); g.moveTo(x, h.y); for (let j = 0; j <= 4; j++) g.lineTo(...at(q0 + (q1 - q0) * j / 4)); g.closePath(); g.fill(); }
  const N = 110; for (let i = 0; i < N; i++) { const q = i / N * TURN; if (q > turn) break; const old = (turn - q) / TURN, k = 0.5 + 0.14 * ((i * 0.618) % 1), [X, Y] = at(q, k); g.globalAlpha = a * (0.95 - 0.6 * old); px(X - 1, Y - 1 - ((i * 7) % 5) * (0.4 + old), i % 3 ? 3 : 2, 2, ASH[i % 3]); }
  g.restore(); g.globalAlpha = a;
}
/** The light itself while it points away from us (`front` false: before anybody is drawn) or toward us (over them). */
function sweepBeam(h: Hero, cam: number, front: boolean): void {
  if (!going(h) || h.mt < h.move.multi!.from - 0.02) return; const d = h.move, S = d.sweep!, turn = sweepAt(d, h.mt), sin = Math.sin(turn), near = sin > -0.02; if (near !== front) return;
  const big = (d as { big?: number }).big ?? 1, s = heldAt(heroPose(h), STAFF.head), x0 = Math.round(h.x - cam + h.face * (s ? s.hand[0] + Math.cos(s.angle) * STAFF.head : 6)), y0 = Math.round(h.y - h.z + (s ? s.hand[1] + Math.sin(s.angle) * STAFF.head : -44));
  const x1 = h.x - cam + Math.cos(turn) * S.r * big * h.face, y1 = h.y + Math.sin(turn) * S.r * S.yScale * big - 3, a = g.globalAlpha, w = (4 + 4 * (0.5 + 0.5 * sin)) * big, fl = Math.floor(game.atime * 30) % 2;
  // broader the nearer to us: a wedge from the crystal to the floor
  const wedge = (k: number, c: string): void => { const dx = x1 - x0, dy = y1 - y0, l = Math.max(1, Math.hypot(dx, dy)), nx = -dy / l, ny = dx / l, e = w * k; g.fillStyle = c; g.beginPath(); g.moveTo(x0 + nx, y0 + ny); g.lineTo(x1 + nx * e, y1 + ny * e); g.lineTo(x1 - nx * e, y1 - ny * e); g.lineTo(x0 - nx, y0 - ny); g.closePath(); g.fill(); };
  const paint = (): void => {
    const dim = front ? 1 : 0.6; g.globalAlpha = a * 0.28 * dim; wedge(1.7, GOLD); g.globalAlpha = a * 0.85 * dim; wedge(0.9, front ? GOLD : GOLD_DK); g.globalAlpha = a * dim; wedge(0.4 + 0.1 * fl, front ? '#ffffff' : GOLD);
    g.globalAlpha = a * 0.7 * dim; px(x1 - 8, y1 + 1, 16, 3, GOLD); g.globalAlpha = a * dim; px(x1 - 4, y1 - 2, 8, 5, STAR); disc(x0, y0, 5 + fl, GOLD); disc(x0, y0, 3, '#ffffff');
  };
  if (front) drawLight(h.mt - d.multi!.from, paint); else paint(); g.globalAlpha = a;
}
/** The balls of fire waiting along the way: brass-gold flames, each bigger than the one before, swelling before it goes. */
function fires(cam: number, under: boolean): void {
  const h = W.hero, now = game.atime, a = g.globalAlpha; for (const f of firesNow()) {
    if ((!!h && Math.abs(f.x - h.x) < 22 && Math.abs(f.y - h.y) < 10) !== under) continue; // the one where he stands burns behind him (BACKLOG 275)
    const u = clamp((now - f.lit) / Math.max(0.03, f.at - f.lit), 0, 1), r = (9 + f.i * 2.5) * (0.6 + 0.4 * u) * f.big, x = Math.round(f.x - cam), y = Math.round(f.y - r - 3), k = Math.floor(now * 20);
    g.globalAlpha = a * 0.3; hoop(x, f.y, f.B.r * f.big * u, f.B.r * f.big * f.B.yScale * u, BRASS, 1); g.globalAlpha = a;
    for (let i = 0; i < 4; i++) { const h = r * (0.7 + 0.5 * ((k + i * 3) % 4) / 3); px(x - r + 1 + i * r * 0.5, y - h, Math.max(2, r * 0.35), h, i % 2 ? FIRE : GOLD); } // tongues
    disc(x, y, r, BRASS_DK); disc(x, y, r * 0.88, BRASS); disc(x, y + 1, r * 0.66, GOLD); disc(x, y + 1, r * 0.42, FIRE); disc(x, y + 1, r * 0.2, STAR); // brass outside, the fire at its heart (BACKLOG 272)
  }
}

/** Under everybody, on the floor. */
export function drawMageSetFloor(cam: number): void { const h = W.hero; if (!h) return; hoardSpot(cam); sweepFloor(h, cam); sweepBeam(h, cam, false); fires(cam, true); }
/** Over the crowd. */
export function drawMageSets(cam: number): void { const h = W.hero; if (!h) return; sweepBeam(h, cam, true); hoardStar(h, cam); fires(cam, false); }
