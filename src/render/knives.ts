// 刺客's looks so far (BACKLOG 282, docs/ART.md 匕首的动作, 刺客的技能特效): a 匕首 in each hand on the body as it is (its own: BACKLOG 286), how he holds them, the 飞刀 on its way and stuck in somebody,
// the belt on the HUD, the smoke.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { arrowsIn, diveOver, stuckIn, beltNow } from '../logic/knives';
import { DIGITS } from './ailments';
import { shadePose } from './shade';
import { arrow, handsOff } from './traps';
import { clouds, hiddenIn } from '../logic/smoke';
import type { Hero, KnifeProj, Mon } from '../logic/types';
import type { Pose } from './heroPose';
import { ell, g, px } from './gfx';
import { SCARF } from './heroBody';
import { cx, S } from './screen';

const STEEL = '#b9c0cc', STEEL_LT = '#e6ebf2', STEEL_DK = '#6e7686', GRIP = '#4a3020', BAND = '#b08d57', STAR = '#fff6d8', GOLD = '#ffd36b', INK = '#0b0d18', CLOTH = '#efe3c8';

/** One 匕首 along +x, its grip about the origin: 9 px of blade. */
function dagger(): void { px(-2, -1, 4, 2, GRIP); px(-3, -1, 1, 2, BAND); px(2, -2, 1, 4, BAND); px(3, -1, 7, 2, STEEL); px(3, -1, 8, 1, STEEL_LT); px(3, 0, 6, 1, STEEL_DK); px(11, -1, 1, 1, STEEL_LT); }
/** The one in the near hand, along +x from the shoulder (the caller turns it); 格挡: across the other. */
export function drawDaggers(h: Hero | null): void {
  if (!h || h.state === 'guard') { for (const a of [0.8, -0.8]) { g.save(); g.translate(12, 0); g.rotate(a); g.translate(-3, 0); dagger(); g.restore(); } return; }
  if (h.state === 'move' && (h.mkey === 'smoke' || handsOff(h) || (h.move?.knives && h.mt < h.move.knives[0].t))) return; // the hand is at the belt, in the sleeve
  g.save(); g.translate(10, 0); if (h.state === 'run' || h.mkey === 'atk2') g.rotate(Math.PI); dagger(); g.restore(); // (held the other way round)
}
/** The other one, in the far hand. */
export function farDagger(p: Pose, x: number, by: number): void { const [u, v] = p.far!; g.save(); g.translate(x + u, v + by); g.rotate(p.farTurn ?? 0); dagger(); g.restore(); }

/** Over what is the same for every class (heroPose.ts): low, one hand forward, the other by the ribs; each blow from a crouch to its full length and back. */
export function knifePose(h: Hero, p: Pose, steps: () => void): void {
  const s = h.state, k = h.mkey, t = h.mt; p.far = [-3, -20]; p.farTurn = 2.6;
  if (s === 'idle') { p.crouch += 2; p.lean = 2; p.legA = 4; p.legB = -4; p.arm = 0.75; }
  else if (s === 'walk') { p.crouch = 2; p.lean = 2; p.arm = 0.8; }
  else if (s === 'run') { p.lean = 7; p.crouch = 4; p.arm = 2.7; p.far = [-10, -19]; p.farTurn = 3.1; }
  else if (s === 'jump') { p.arm = 0.4; p.far = [-7, -26]; p.farTurn = 3.6; }
  else if (s === 'guard') { p.noGun = true; p.far = [7, -25]; }
  else if (s === 'move' && h.move) {
    const at = h.move.hits?.[0]?.t ?? h.move.knives?.[0]?.t ?? h.move.smoke?.t ?? 0.1, hit = t >= at - 0.02, back = clamp((t - at - 0.05) / 0.09, 0, 1), over = diveOver(h);
    if (shadePose(h, p, t)) { /* BACKLOG 284 */ } else if (h.move.knives) {
      if (h.vx || h.vy) steps(); const two = h.move.knives.length > 1; p.crouch = 1; p.lean = hit ? 3 : -1; p.arm = hit ? -0.1 + 0.25 * back : 2.1; p.far = two && hit ? [11, -22] : [-3, -20]; p.farTurn = two && hit ? 0.3 : 2.6;
    } else if (k === 'atk1') { p.crouch = hit ? 3 : 4; p.lean = hit ? 6 - 5 * back : -1; p.arm = hit ? 0.05 + 0.6 * back : 1.9; p.legA = hit ? 8 : 2; p.legB = -5; }
    else if (k === 'atk2') { p.crouch = hit ? 1 : 5; p.lean = hit ? 2 : 4; p.arm = hit ? -1.25 : 1.7; p.legA = 5; p.legB = -4; p.far = hit ? [-6, -17] : [2, -19]; p.twist = hit ? -0.6 : 0.5; }
    else if (k === 'atk3') { const out = clamp((t - at - 0.07) / 0.08, 0, 1); p.crouch = hit ? 4 - 2 * out : 6; p.lean = hit ? 8 - 10 * out : -2; p.arm = hit ? 0.1 - 0.7 * out : 1.4; p.far = hit ? [11 - 17 * out, -21] : [1, -18]; p.farTurn = hit ? 2.8 * out : 0.4; p.legA = hit ? 9 - 5 * out : 3; p.legB = -6; p.over = hit; }
    else if (k === 'dash') { p.crouch = 5; p.lean = hit ? 9 - 7 * back : 7; p.arm = hit ? 0.2 : 2.6; p.legA = 9; p.legB = -9; p.far = [-9, -18]; p.farTurn = 3.1; }
    else if (k === 'air') {
      if (over !== null) { p.ball = true; p.rot = over * Math.PI * 2; } else { p.lean = 6; p.arm = hit ? 1.1 : -1.4; p.far = hit ? [9, -16] : [2, -34]; p.farTurn = hit ? 1.1 : -1; p.liftA = 7; p.liftB = 5; p.rot = 0.35; }
    } else if (k === 'sweep') { const u = clamp((t - 0.05) / 0.2, 0, 1); p.crouch = u < 1 ? 9 : 4; p.lean = -2; p.legA = u > 0 && u < 1 ? 15 : 5; p.legB = -3; p.liftA = u > 0 && u < 1 ? 2 : 0; p.flip = u > 0.3 && u < 0.7; p.arm = 1.5; p.far = [-8, -14]; }
    else if (k === 'smoke') { p.arm = hit ? 1.4 : -1.5; p.crouch = hit ? 7 : 0; p.lean = hit ? 4 : -2; p.legA = 4; p.legB = -4; }
    else if (k === 'back') { const u = clamp(t / 0.3, 0, 1); p.ball = true; p.rot = -Math.PI * 2 * u; }
  } else if (s === 'down' || s === 'dead') { p.noGun = true; p.far = undefined; }
  if (p.kneel) p.far = undefined;
}

/** One 飞刀 end over end, a strip of cloth behind it. */
export function drawKnife(p: KnifeProj, cam: number): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z), q = Math.floor(p.t * 30) % 4;
  px(x - p.face * 9 - (p.face > 0 ? 0 : 0), y + (q % 2), 4, 1, CLOTH); g.globalAlpha = 0.5; px(p.face > 0 ? x - 20 : x + 8, y, 12, 1, GOLD); g.globalAlpha = 1;
  if (q % 2) { px(x - 1, y - 3, 2, 4, STEEL_LT); px(x - 1, y + 1, 2, 2, GRIP); } else { px(x - 3, y - 1, 6, 2, STEEL_LT); px(p.face * (q ? -1 : 1) > 0 ? x - 4 : x + 2, y - 1, 2, 2, GRIP); }
}
/** Where the ones in a body stand out of it: share of its half width and of its height, the slant. */
const SEAT: readonly (readonly [number, number, number])[] = [[-0.5, 0.62, -0.5], [0.35, 0.72, 0.4], [-0.15, 0.45, -0.2], [0.6, 0.5, 0.6], [-0.7, 0.4, -0.8], [0.1, 0.84, 0.1]];
/** Every 飞刀 that sticks in `e`: grip and cloth out, plain to count; past six the number of them by its head (docs/ART.md). */
export function drawStuck(e: Mon, sx: number, sy: number): void {
  const all = stuckIn(e), n = Math.min(all, SEAT.length); if (!n) return; const h = e.state === 'down' ? 12 : e.h, sway = Math.sin(game.atime * 5) * 0.6, shot = arrowsIn(e);
  for (let i = 0; i < n; i++) {
    const [u, v, a] = SEAT[i]; g.save(); g.translate(Math.round(sx + u * e.w * 0.5), Math.round(sy - v * h)); g.rotate(a);
    if (shot[i]) { g.rotate(Math.PI / 2 - 0.5 * e.face); arrow(11); g.restore(); continue; } // 箭雨's (BACKLOG 285)
    px(-2, -7, 4, 8, INK); px(-1, -2, 2, 3, STEEL); px(-1, -6, 2, 4, GRIP); px(-1, -6, 1, 4, BAND); px(1, -7 + Math.round(sway), 3, 1, CLOTH); g.restore();
  }
  if (all > n) { // a small knife and how many
    const s = String(all), x = Math.round(sx + e.w * 0.5) + 2, y = Math.round(sy - h) - 6; px(x - 1, y - 1, 5 + s.length * 4, 7, INK); px(x, y, 1, 3, STEEL); px(x, y + 3, 1, 2, BAND);
    [...s].forEach((c, i) => DIGITS[c].forEach((r, v) => { for (let u = 0; u < 3; u++) if (r[u] === '#') px(x + 3 + i * 4 + u, y + v, 1, 1, CLOTH); }));
  }
}
/** An enemy left staring: a small tilted question mark over its head; one that has lost him in the smoke: a spot going round there. */
export function drawPuzzled(e: Mon, sx: number, sy: number, staring: boolean): void {
  const y = sy - e.h - (e.fx && Object.keys(e.fx).length ? 26 : 13); // over the ailments' icons (BACKLOG 285)
  if (!staring) { for (let i = 0; i < 3; i++) { const a = game.atime * 5 - i * 0.6; g.globalAlpha = 1 - i * 0.3; px(sx - 1 + Math.cos(a) * 5, y + Math.sin(a) * 2, 2, 2, CLOTH); } g.globalAlpha = 1; return; }
  const M = ['.XXX.', 'X...X', '....X', '..XX.', '..X..', '.....', '..X..']; // (leaning: the upper half a px to the right)
  for (const o of [1, 0]) M.forEach((r, v) => { for (let u = 0; u < 5; u++) if (r[u] === 'X') px(sx - 2 + u + (v < 3 ? 1 : 0) - o, y - 4 + v - o, 1 + 2 * o, 1 + 2 * o, o ? INK : CLOTH); });
}

/** The clouds over whoever is in them, some six tenths solid, turning; of him, hidden, only the light of his eyes and a corner of the scarf. */
export function drawSmoke(cam: number): void {
  for (const c of clouds()) {
    const age = c.time - c.left, k = Math.min(1, age / 0.12) * Math.min(1, c.left / 0.5), r = c.r * (0.7 + 0.3 * Math.min(1, age / 0.18));
    for (const [n, col, a, up, far, size] of [[11, '#565668', 0.5, 8, 0.72, 0.26], [12, '#77778a', 0.42, 20, 0.6, 0.27], [10, '#8a8a9c', 0.36, 32, 0.42, 0.24], [7, '#a6a6b8', 0.22, 40, 0.3, 0.16]] as const) {
      g.globalAlpha = a * k; for (let i = 0; i < n; i++) { const w = (i / n) * Math.PI * 2 + game.atime * (up % 3 ? 0.5 : -0.4), q = far + 0.12 * Math.sin(game.atime * 1.7 + i * 2.1); ell(c.x - cam + Math.cos(w) * r * q, c.y - up + Math.sin(w) * r * q * 0.25, r * size, r * size * 0.62, col); }
    }
  }
  g.globalAlpha = 1; const h = W.hero; if (!h || !hiddenIn()) return;
  const x = Math.round(h.x - cam), y = Math.round(h.y - h.z) - (h.state === 'idle' || h.state === 'walk' ? 32 : 30), f = h.face;
  px(x + f * 3 - 1, y, 2, 2, STAR); px(x + f * 7 - 1, y, 2, 2, STAR); px(x - f * 6 - 2, y + 7, 5, 3, SCARF[0]); px(x - f * 9 - 1, y + 9, 3, 3, SCARF[1]);
}

/** The belt on the HUD (docs/ART.md 腰带): six small knives upright; one thrown leaves its sheath, the next to come back fills from below; a spot under as many of them as stick in somebody. (`x`, `y`): the middle of the first, logical px. */
export function drawBeltHud(x: number, y: number): { left: number; n: number; stuck: number } | null {
  const b = beltNow(); if (!b) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(u * S, v * S, w * S, h * S); };
  for (let i = 0; i < b.n; i++) {
    const u = x + i * 2.9 - 1.1, v = y - 5, fill = i < b.left ? 1 : i === b.left ? b.next : 0; r(u - 0.4, v - 0.4, 3, 9.2, INK); r(u, v, 2.2, 8.4, '#33384a');
    if (fill > 0) { const h = 8.4 * fill; cx.globalAlpha = fill < 1 ? 0.6 : 1; r(u, v + 8.4 - h, 2.2, h, STEEL); if (fill === 1) { r(u, v, 2.2, 3, BAND); r(u + 0.3, v + 3, 0.7, 5, STAR); r(u, v + 7.2, 0.6, 1.2, INK); r(u + 1.6, v + 7.2, 0.6, 1.2, INK); } cx.globalAlpha = 1; }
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
