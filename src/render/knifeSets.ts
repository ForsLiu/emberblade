// The 通用防具套 on a 刺客 (BACKLOG 291, docs/ART.md 套装和史诗的特效·刺客的; the rules: logic/knifeSets.ts, logic/smoke.ts): 甩刀's knives in the floor, the cloth at their grips blowing,
// then up all at once and home in arcs like birds; the ring of ash and the faint figures of him going round in 乱刺; 烟雾弹's three balls rolling, brass filings bright in their smoke.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { homeAt, homingNow, plantedNow, plantOf, roundGhosts, roundNow, type KnifeMove } from '../logic/knifeSets';
import { ballsNow, clouds, hiddenIn } from '../logic/smoke';
import type { Hero } from '../logic/types';
import { ell, g, px, setTint } from './gfx';
import { drawHero } from './heroSprite';

const STEEL = '#b9c0cc', STEEL_LT = '#e6ebf2', INK = '#0b0d18', GRIP = '#8a6340', CLOTH = '#efe3c8', STAR = '#fff6d8', GOLD = '#ffd36b';
const BRASS = '#c9a24a', BRASS_DK = '#7a5a22', ASH = ['#efe3c8', '#b9b0a0', '#7a7a8c'];

/** One standing in the floor at (`x`, `y`), leaning a little back the way it came; nearly gone it blinks. */
function planted(x: number, y: number, i: number, left: number, age: number): void {
  if (left < 0.6 && Math.floor(left * 12) % 2) return; const lean = i % 2 ? 1 : 0, X = Math.round(x), Y = Math.round(y), wave = Math.sin(game.atime * 9 + i * 1.7), jolt = age < 0.12 ? Math.round(Math.sin(age * 120) * 1.5) : 0;
  ell(X, Y, 5, 1.6, 'rgba(0,0,0,0.4)'); g.save(); g.translate(X + jolt, Y);
  px(-2, -9, 5, 9, INK); px(-1, -8, 3, 8, STEEL); px(-1, -8, 1, 8, STEEL_LT); px(-3 + lean, -11, 7, 3, INK); px(-2 + lean, -10, 5, 1, GOLD); px(-1 + lean, -17, 4, 7, INK); px(lean, -16, 2, 6, GRIP);
  for (let j = 0; j < 4; j++) px(lean - 2 - j * 2, -16 + Math.round(wave * j * 0.6), 2, 2, j % 2 ? '#c8bda4' : CLOTH); // the cloth at its grip
  g.restore(); if (age < 0.15) { g.globalAlpha = 1 - age / 0.15; px(X - 4, Y - 1, 9, 1, STAR); g.globalAlpha = 1; }
}
/** One in the air, its point ahead, a tail of light the way it came. */
function homing(cam: number, h: Hero): void {
  const fly = plantOf('knifeFan')?.fly ?? 0.3;
  for (const q of homingNow()) {
    const u = clamp(q.t / fly, 0, 1), p = homeAt(q, h, u), at = (v: number): { x: number; y: number } => { const o = homeAt(q, h, Math.max(0, v)); return { x: o.x - cam, y: o.y - o.z }; };
    if (u > 0) for (let i = 7; i > 0; i--) { const o = at(u - i * 0.035); g.globalAlpha = 0.7 * (1 - i / 8); px(o.x - 1, o.y - 1, i < 3 ? 3 : 2, 2, i < 4 ? STAR : GOLD); }
    const a = at(u), b = at(u - 0.04); g.globalAlpha = 1; g.save(); g.translate(Math.round(p.x - cam), Math.round(a.y)); g.rotate(u > 0 ? Math.atan2(a.y - b.y, a.x - b.x) : -Math.PI / 2);
    px(-7, -2, 14, 4, INK); px(0, -1, 6, 2, STEEL_LT); px(-3, -1, 3, 2, GRIP); px(-7, -1, 4, 1, CLOTH); g.restore();
  }
  g.globalAlpha = 1;
}
/** Where he has been round it: a ring of ash along the floor as far as he has come, and the figures of him left there. */
function round(h: Hero, cam: number): void {
  const R = roundNow(h); if (!R) return; const x = R.x - cam, N = 56, turn = R.u * Math.PI * 2, from = R.side;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; if (a > turn) break; const j = (i * 0.618) % 1, k = 0.92 + 0.22 * j; g.globalAlpha = 0.95 - 0.5 * (turn - a) / (Math.PI * 2); px(x + from * Math.cos(a) * R.rx * k - 1, R.y + Math.sin(a) * (R.ry + 3) * k - 1 - (i * 7) % 4, i % 3 ? 3 : 2, 2, ASH[i % 3]); }
  g.globalAlpha = 1;
}
/** A step up from his shadow's indigo: on the dark floor that was one or two smudges (playtest 291). */
const GHOST = '#6474b4';
/** His own shape where he was a moment ago, of one deep indigo. */
function ghosts(h: Hero, cam: number): void {
  const a = g.globalAlpha; for (const o of roundGhosts()) {
    const k = 1 - (game.atime - o.at) / 0.45; if (k <= 0 || Math.abs(o.x - h.x) + Math.abs(o.y - h.y) < 6) continue;
    g.globalAlpha = a * Math.min(0.85, 1.7 * k); setTint(GHOST); drawHero({ ...h, face: o.face } as Hero, Math.round(o.x - cam), Math.round(o.y), undefined, undefined, true); setTint(null);
  }
  g.globalAlpha = a;
}
/** Under everybody. */
export function drawKnifeSetFloor(cam: number): void {
  const h = W.hero; if (!h) return; for (const q of plantedNow()) { const age = game.atime - q.born - q.i * 0.011 - 0.03; if (age >= 0) planted(q.x - cam, q.y, q.i, q.left, age); }
  if ((h.move as KnifeMove | null)?.round) round(h, cam); if (roundGhosts().length) ghosts(h, cam);
}
/** Each ball on its way, brass, a thread of copper-coloured smoke behind it; the one that is next swells. */
function balls(cam: number): void {
  for (const q of ballsNow()) {
    const u = clamp((game.atime - q.from) / Math.max(0.01, q.at - q.from), 0, 1), x = Math.round(q.x0 + (q.x - q.x0) * u - cam), y = Math.round(q.y - 5 - 7 * Math.abs(Math.sin(u * Math.PI * (q.i + 1)))), dir = Math.sign(q.x - q.x0) || 1, s = Math.floor(game.atime * 24) % 2;
    ell(x, q.y, 6, 2, 'rgba(0,0,0,0.4)'); for (let i = 1; i < 6; i++) { g.globalAlpha = 0.6 - i * 0.09; ell(x - dir * i * 6 * u, y - i * 1.5, 3 + i * 0.7, 2.5 + i * 0.4, i % 2 ? '#9a7a4a' : '#77778a'); } g.globalAlpha = 1;
    ell(x, y, 6, 6, INK); ell(x, y, 5, 5, BRASS_DK); ell(x - 1, y - 1, 3.6, 3.6, BRASS); px(x - 2 + s * 2, y - 3, 2, 2, GOLD); px(x - 1, y - 9, 2, 3, INK); px(x - 1 + s, y - 10, 2, 2, STAR);
  }
}
/** In 黄铜 5 件's smoke: filings that turn and catch the light, no star white (that is his eyes'), under his eyes and scarf (render/knives.ts drawSmoke); and a thin ring at his feet, so many clouds on end. */
export function drawFilings(cam: number): void {
  for (const c of clouds()) {
    if (!c.brass) continue; const age = c.time - c.left, k = Math.min(1, age / 0.1) * Math.min(1, c.left / 0.5), out = Math.min(1, 0.4 + age / 0.25);
    for (let i = 0; i < 16; i++) { const a = i * 2.4 + game.atime * (i % 2 ? 0.7 : -0.5), q = (0.25 + 0.65 * ((i * 0.618) % 1)) * out, lit = Math.sin(game.atime * 7 + i * 2.1), x = c.x - cam + Math.cos(a) * c.r * q, y = c.y - 8 - (i * 13) % 34 + Math.sin(a) * c.ry * q; g.globalAlpha = k * (lit > 0.2 ? 1 : 0.55); px(x, y, lit > 0 ? 3 : 2, lit > 0.6 ? 1 : 2, lit > 0 ? GOLD : BRASS); }
  }
  const h = W.hero; if (h && hiddenIn()?.brass) { g.globalAlpha = 0.7; g.strokeStyle = GOLD; g.lineWidth = 1; g.beginPath(); g.ellipse(Math.round(h.x - cam), Math.round(h.y), 15, 4.5, 0, 0, Math.PI * 2); g.stroke(); }
  g.globalAlpha = 1;
}
/** Over the crowd, after the smoke. */
export function drawKnifeSets(cam: number): void { const h = W.hero; if (!h) return; balls(cam); homing(cam, h); }
