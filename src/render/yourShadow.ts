// 你的影子 (BACKLOG 164, docs/ART.md 首领·你的影子): the hero's own sprite three times as big, all night ink with a cold rim
// (monsterSprites drawCardBoss), in the outfit of the branch the hero is now. No face, two cold cyan eyes; the hair an ink
// flame drifting up; the red scarf a trail of black smoke; in the chest a four-pointed hollow, the weak spot: ink with a
// dark gold edge, red in rage, starlight white and flashing while a wind-up can be interrupted. It moves like the hero but
// slower, each frame held longer. The shapes of 大横斩 and 烟鞭 are read from bosses.json: what is drawn is what hits.
import { bossMove } from '../logic/boss';
import { breakable } from '../logic/combat';
import { bossOf } from '../logic/rooms';
import { game, W } from '../logic/state';
import type { Mon } from '../logic/types';
import { clamp } from '../logic/util';
import { drawHero, type Pose } from './heroSprite';
import { ell, g, px, setShades, tintColor } from './gfx';

/** The face, the smoke, the cold edge. */
const FACE = '#070914', SMOKE = '#2b3050', SMOKE_D = '#0b0d18', CYAN = '#5fd0e0', CYAN_L = '#a8eef6';
const GOLD = '#b08d57', RED = '#c8323a', LIT = '#fff6d8', HOLLOW = '#04050a';
/** The hero's colours as shades of ink, light ones a little paler: hair, coat, belt and blade can still be told apart. */
const shades = new Map<string, string>();
function ink(c: string): string {
  let out = shades.get(c); if (out) return out;
  const n = parseInt(c.slice(1), 16), k = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
  out = `rgb(${Math.round(14 + k * 40)},${Math.round(17 + k * 50)},${Math.round(38 + k * 74)})`;
  shades.set(c, out); return out;
}
/** Three times the hero's sprite; its poses change this often (s): a slow, heavy body. */
const BIG = 3, HOLD = 0.12;
const held = (t: number): number => Math.floor(t / HOLD) * HOLD;
const ease = (k: number): number => 1 - (1 - k) * (1 - k);

/** The pose for what it is doing (arm: 0 straight ahead, π straight behind, past π up and over the back). */
function pose(e: Mon): Pose {
  const t = held(e.anim), p: Pose = { lean: 0, bob: 0, crouch: 0, legA: 1.5, legB: -1.5, arm: 0.85, rot: 0, spin: false, speed: 0 };
  const A = bossMove(e), s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / w, 0, 1);
  if (s === 'idle' || s === 'spawn') { p.bob = Math.sin(t * 2) > 0.3 ? -1 : 0; p.arm = 0.85 + Math.sin(t * 2) * 0.05; if (e.z > 0) { p.legA = 3; p.legB = -2; p.arm = -0.5; } }
  else if (s === 'walk') { const c = t * 5; p.legA = Math.sin(c) * 4; p.legB = -p.legA; p.bob = Math.abs(Math.sin(c)) > 0.7 ? -1 : 0; p.arm = 1.0; p.speed = 1; }
  else if (s === 'interrupted') { p.lean = -5; p.crouch = 3 + (Math.sin(e.st * 14) > 0 ? 0.5 : 0); p.arm = 2.6; p.legA = 3; p.legB = -3; }
  else if (s === 'flinch') { p.lean = -2; p.arm = 0.9; }
  else if (s === 'dead') { p.crouch = Math.min(6, 2 + e.st * 8); p.lean = 4; p.arm = 0.6; p.legA = 4; p.legB = -3; }
  else if (e.mv === 'sweep') {
    if (s === 'wind') { p.arm = 0.85 + (3.35 - 0.85) * ease(clamp(k * 1.6, 0, 1)); p.lean = -4 * k; p.crouch = 2 * k; p.legA = 3; p.legB = -4; }
    else if (s === 'act') { p.arm = 0.12; p.lean = 5; p.crouch = 2; p.legA = 6; p.legB = -5; }
    else { p.arm = 0.12 + clamp(held(e.st) / 0.6, 0, 1) * 0.7; p.lean = 5 - clamp(held(e.st) / 0.6, 0, 1) * 4; p.crouch = 2; p.legA = 4; p.legB = -3; }
  } else if (e.mv === 'whip') {
    if (s === 'wind') { p.arm = 2.6; p.lean = 5 * k; p.crouch = 3 * k; p.legA = 3; p.legB = -3; }
    else if (s === 'act') { p.arm = 2.6; p.lean = -4; p.crouch = 1; p.legA = -3; p.legB = 3; }
    else { p.arm = 0.7; p.lean = -2; p.crouch = 1; }
  } else if (e.mv === 'tide') { // bent over, drawing the dark in; thrown open as it goes out
    if (s === 'wind') { p.arm = 2.6; p.lean = 8 * ease(k); p.crouch = 5 * k; p.legA = 4; p.legB = -4; } else { p.arm = 2.5; p.lean = -5; p.legA = 3; p.legB = -3; }
  }
  return p;
}

/** One puff of the scarf's smoke at (x, y), `r` px: a dark heart in a paler edge, so it shows on ink. */
function puff(x: number, y: number, r: number): void { ell(x, y, r + 1, r * 0.7 + 1, SMOKE); ell(x, y, r - 0.5, r * 0.7 - 0.5, SMOKE_D); }

/** The scarf at rest: smoke trailing about 56 px behind the neck; through 烟鞭's wind-up it gathers, rising behind the back. */
function scarf(neck: number, gather: number): void {
  const t = game.atime;
  for (let i = 9; i >= 0; i--) {
    const u = i / 9, x = -8 - u * 48 * (1 - gather * 0.35), y = -neck + u * 12 - gather * u * 44 + Math.sin(t * 4 - i * 0.8) * (1 + u * 4);
    puff(x, y, 3 + u * 3 + gather * 4 * u);
  }
  if (gather > 0) { g.globalAlpha *= 0.7; g.strokeStyle = tintColor() ?? CYAN; g.lineWidth = 1; g.beginPath(); g.arc(-34, -neck - 20 * gather, 10 + 8 * gather, t * 8, t * 8 + 4); g.stroke(); g.globalAlpha /= 0.7; }
}

/** 烟鞭 out: the smoke lashes from behind round to the front along the box's two ends, thinning over the recovery. */
function lash(box: readonly number[], k: number, fade: number): void {
  const y0 = -30, ry = 13, a0 = Math.PI, a1 = Math.PI - k * Math.PI * 1.9, rad = Math.max(-box[0], box[1]) - 7; // the puffs are 7 px: the smoke ends where the hit does
  g.save(); g.globalAlpha *= fade;
  for (let i = 0; i <= 26; i++) { const a = a0 + (a1 - a0) * (i / 26), tail = i / 26; puff(Math.cos(a) * rad, y0 + Math.sin(a) * ry, 3 + 3.5 * tail); }
  g.strokeStyle = tintColor() ?? CYAN; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, y0, rad + 5, ry + 4, 0, a0, a1, true); g.stroke();
  g.restore();
}

/** 大横斩's track: a flat crescent of ink from in front of its feet round to the sword's tip, only ahead, where the box is, its edge cold cyan. */
function crescent(reach: number, fade: number): void {
  g.save(); g.globalAlpha *= fade; const y = -42;
  g.fillStyle = SMOKE; g.beginPath(); g.ellipse(0, y, reach, 28, 0, Math.PI * 0.52, -0.25, true); g.ellipse(-8, y - 3, reach - 22, 14, 0, -0.25, Math.PI * 0.52, false); g.fill();
  g.strokeStyle = CYAN; g.lineWidth = 2; g.beginPath(); g.ellipse(0, y, reach - 1, 27, 0, Math.PI * 0.5, -0.25, true); g.stroke();
  g.strokeStyle = CYAN_L; g.lineWidth = 1; g.beginPath(); g.ellipse(0, y, reach - 1, 27, 0, Math.PI * 0.25, -0.25, true); g.stroke();
  g.restore();
}

/** The hair (sprite units, the head's corner at hx, hy): four tongues of ink licking up and back off the head. */
function flame(hx: number, hy: number, c: string): void {
  const t = game.atime; g.fillStyle = c;
  for (let i = 0; i < 4; i++) {
    const x = hx - 2 + i * 2.6, up = 7 - i * 0.9 + Math.sin(t * 4 + i * 2.1) * 1.6, back = 3 + Math.sin(t * 3 + i * 1.3) * 1.5;
    g.beginPath(); g.moveTo(x - 1.2, hy + 1); g.quadraticCurveTo(x - 1.5, hy - up * 0.6, x - back, hy - 2 - up); g.quadraticCurveTo(x + 2.2, hy - up * 0.7, x + 2.6, hy + 1); g.closePath(); g.fill();
  }
}

/** A four-pointed star `r` px from middle to point. */
function star(x: number, y: number, r: number, c: string): void {
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * 0.42 : r; if (i) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.fill();
}

/** The ink drawn in through 夜潮's wind-up, streaming to the hollow from all round. */
function drawnIn(e: Mon, y: number): void {
  for (let i = 0; i < 14; i++) {
    const u = 1 - ((e.st * 1.3 + i * 0.31) % 1), a = i * 2.4, r = 10 + u * 90;
    g.globalAlpha = 0.75 * (1 - u); px(Math.cos(a) * r, Math.min(-2, y + Math.sin(a) * r * 0.6), 3, 2, i % 3 ? SMOKE : CYAN);
  }
  g.globalAlpha = 1;
}

/** Drawn round its feet at (0, 0), facing right (drawCardBoss moves and mirrors it). */
export function drawYourShadow(e: Mon): void {
  const h = W.hero; if (!h) return;
  const outer = tintColor(), B = bossOf(e), p = pose(e), s = e.state, by = Math.round(p.bob + p.crouch), neck = (28 - by) * BIG, sweep = B.attacks.sweep, whip = B.attacks.whip;
  const out = e.mv === 'whip' && s === 'act', after = e.mv === 'whip' && s === 'recover' ? 1 - e.st / 0.3 : 0;
  if (e.mv === 'tide' && s === 'wind' && !outer) drawnIn(e, -B.weak[1]);
  if (out || after > 0) lash(whip.box!, out ? clamp(e.st / (whip.hitAt ?? 0.05), 0.2, 1) : 1, out ? 1 : after);
  else scarf(neck, e.mv === 'whip' && s === 'wind' ? clamp(e.st / 0.5, 0, 1) : 0);
  g.save(); g.scale(BIG, BIG);
  if (!outer) setShades(ink);
  drawHero({ ...h, face: 1, state: 'idle', move: null, mkey: null }, 0, 0, (hx, hy, cx) => {
    // the hair: ink licking up off the head
    flame(hx, hy, outer ?? ink('#b9b0a6'));
    if (outer) return;
    setShades(null);
    px(hx + 1, hy + 1, 7, 7, FACE);
    px(hx + 3, hy + 3, 1, 2, CYAN); px(hx + 6, hy + 3, 1, 2, CYAN_L);
    const lit = breakable(e), on = lit && Math.floor(game.atime * 12) % 2 === 0, x = cx + B.weak[0] / BIG, y = -B.weak[1] / BIG + by;
    if (on) { g.globalAlpha *= 0.35; ell(x, y, 5, 5, LIT); g.globalAlpha /= 0.35; }
    star(x, y, 2.9, on ? LIT : e.phase === 2 ? RED : GOLD); star(x, y, 1.9, on ? '#ffffff' : HOLLOW);
  }, { pose: p, hand: 'great' });
  setShades(null);
  g.restore();
  if (!outer && e.mv === 'sweep' && (s === 'act' || (s === 'recover' && e.st < 0.15))) crescent(sweep.box![1], s === 'act' ? clamp(e.st / (sweep.hitAt ?? 0.06), 0.3, 1) : 1 - e.st / 0.15);
}
