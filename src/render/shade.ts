// What the 刺客's skills of BACKLOG 284 look like (docs/ART.md 刺客的技能特效, 匕首的动作): 甩刀's fan coming down, 影步's streak along the floor, 锁链钩's chain; and how he moves in them and in 乱刺.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { hookNow, slipped } from '../logic/shade';
import type { Hero } from '../logic/types';
import type { Pose } from './heroPose';
import { trapPose } from './traps';
import { ell, g, px } from './gfx';

const STEEL = '#b9c0cc', STEEL_LT = '#e6ebf2', STEEL_DK = '#6e7686', INK = '#0b0d18', CLOTH = '#efe3c8', STAR = '#fff6d8', GOLD = '#ffd36b';
/** The hero's own shadow: deep indigo, and just inside its edge a line of star gold a shade down (docs/ART.md 主角的影子). */
const SHADE = '#232a4a', RIM = '#d8ab4a';

/** Of one of these moves, `t` s in; false: not one of them. */
export function shadePose(h: Hero, p: Pose, t: number): boolean {
  const k = h.mkey, d = h.move!;
  if (k === 'knifeFan') { // leaning back; over backwards, the fan flung as his head is down; on one knee, the hand still open
    const at = d.hits![0].t, u = clamp((t - 0.06) / (at + 0.12), 0, 1);
    if (t < 0.06) { p.lean = -6; p.crouch = 4; p.arm = 2.2; p.legA = 5; p.legB = -3; p.far = [-9, -20]; }
    else if (u < 1) { p.hop = 40 * Math.sin(Math.PI * u); p.rot = -Math.PI * 2 * u; p.lean = -2; p.legA = 5; p.legB = -2; p.liftA = 7; p.liftB = 5; const out = t > at - 0.06; p.arm = out ? -0.1 : 1.8; p.far = out ? [13, -30] : [2, -22]; p.farTurn = out ? -0.4 : 1.6; }
    else { p.crouch = 8; p.lean = 5; p.legA = 9; p.legB = -7; p.arm = 0.25; p.far = [-10, -26]; p.farTurn = 3.4; }
  } else if (k === 'jabs') { // brow to brow, the hands by turns; the last with both, torn out to the sides
    const last = d.hits![0].t, n = Math.floor((t - d.multi!.from) / (d.multi!.every / 2)), q = n % 2 === 0;
    if (t < d.multi!.from) { p.crouch = 6; p.lean = -2; p.arm = 1.8; p.far = [-2, -20]; p.farTurn = 0.3; }
    else if (t < last - 0.1) { p.crouch = 4 + (q ? 1 : 0); p.lean = 8; p.nod = 2; const up = [-0.3, 0.2, -0.05, 0.35][Math.floor(n / 2) % 4]; p.arm = q ? up : 1.7; p.far = q ? [0, -19] : [15, -22 - up * 14]; p.farTurn = q ? 0.6 : up * 0.5; p.legA = 8 + (n % 4 < 2 ? 1 : -1); p.legB = -7; }
    else if (t < last) { p.crouch = 7; p.lean = 1; p.arm = 1.3; p.far = [2, -18]; p.farTurn = 0.4; p.legA = 5; p.legB = -7; }
    else { const o = clamp((t - last - 0.02) / 0.07, 0, 1); p.crouch = 4; p.lean = 9 - 8 * o; p.arm = 0.1 - 1.5 * o; p.far = [13 - 24 * o, -21 - 3 * o]; p.farTurn = 3.4 * o; p.legA = 10; p.legB = -7; p.over = true; }
  } else if (k === 'slipBehind') { // straight down into the floor, straight up out of it, the blade in already
    const at = d.slip!.t, hit = d.hits![0].t; p.lean = 1; p.legA = 3; p.legB = -3;
    if (t < at) { p.sink = clamp(t / at, 0, 1); p.crouch = 3; p.arm = 1.5; } else { p.sink = clamp(1 - (t - at) / (hit - at), 0, 1); const back = clamp((t - hit - 0.08) / 0.1, 0, 1); p.arm = t > hit - 0.03 ? 0.05 + 0.6 * back : 1.9; p.lean = t > hit - 0.03 ? 6 - 5 * back : 0; p.crouch = t > hit - 0.03 ? 3 : 2; p.legA = 7; p.legB = -5; }
  } else if (k === 'hookChain') { // two rounds at his side, each wider; flung to the arm's end; hand over hand, or pulled off his feet
    const at = d.hook!.t, H = hookNow(h); p.far = [-6, -20];
    if (t < at || !H) { p.crouch = 2; p.lean = -3; p.arm = 0.6 - (t / at) * Math.PI * 4; p.legA = 5; p.legB = -5; p.noGun = true; }
    else if (H.m && H.gone === null) {
      if (H.self) { p.lean = 11; p.arm = -0.05; p.legA = -7; p.legB = -12; p.liftA = 7; p.liftB = 9; p.far = [13, -24]; } else { const q = Math.floor(t * 24) % 2; p.lean = -7; p.crouch = 5; p.arm = q ? 0 : 0.9; p.far = q ? [4, -22] : [14, -25]; p.legA = 9; p.legB = -7; }
    } else { p.lean = H.m ? 2 : 8; p.crouch = 3; p.arm = 0; p.legA = 9; p.legB = -7; p.far = [-10, -23]; }
  } else return trapPose(h, p, t);
  return true;
}

/** On the floor: the way 影步 took, a band of shadow thinning out, darkest where he comes up; the two ends as he sinks and rises. */
export function drawSlip(cam: number): void {
  const h = W.hero; if (!h || h.state !== 'move' || !h.move?.slip) return; const t = h.mt, s = slipped(h), K = h.move.slip;
  const pool = (x: number, y: number, k: number): void => { if (k <= 0) return; ell(x - cam, y, 17 * k, 5 * k, RIM); ell(x - cam, y, 17 * k - 1.2, 5 * k - 1, SHADE); };
  if (!s) { pool(h.x, h.y, clamp(t / K.t, 0, 1)); const u = clamp((t - K.t * 0.4) / (K.t * 0.6), 0, 1); if (u > 0) { g.globalAlpha = 0.7; ell(h.x + h.face * 22 * u - cam, h.y, 20 * u, 3, SHADE); g.globalAlpha = 1; } return; }
  const fade = clamp(1 - (t - K.t) / (h.move.dur - K.t), 0, 1), n = Math.max(2, Math.ceil(Math.abs(s.x1 - s.x0) / 8));
  for (let i = 0; i <= n; i++) { const u = i / n, w = 2 + 3 * u; g.globalAlpha = fade * (0.35 + 0.5 * u); const x = s.x0 + (s.x1 - s.x0) * u - cam, y = s.y0 + (s.y1 - s.y0) * u; px(x - 5, y - w / 2, 10, w, SHADE); px(x - 5, y + w / 2 - 1.5, 10, 1, RIM); }
  g.globalAlpha = 1; pool(s.x0, s.y0, fade * 0.7); pool(s.x1, s.y1, fade);
}

/** 甩刀's knives as they fan out of his hands and come down, then stand in the floor a moment; those that struck somebody stick in them instead (render/knives.ts drawStuck). */
function drawFan(h: Hero, cam: number): void {
  const H = h.move!.hits![0], t = h.mt, from = H.t - 0.1, N = 11; if (t < from) return; const u = clamp((t - from) / 0.1, 0, 1), gone = clamp((t - H.t - 0.14) / 0.2, 0, 1); if (gone >= 1) return;
  for (let i = 0; i < N; i++) {
    const v = (i + 0.5) / N, tx = h.x + h.face * (H.box[0] + (H.box[1] - H.box[0]) * v), ty = h.y + Math.sin(i * 2.4) * H.box[2] * 0.8, x = h.x + h.face * 8 + (tx - h.x - h.face * 8) * u, y = h.y + (ty - h.y) * u, z = 58 * (1 - u) * (1 + 0.5 * u);
    const a = Math.atan2(58, (tx - h.x)); g.save(); g.globalAlpha = 1 - gone; g.translate(Math.round(x - cam), Math.round(y - z)); g.rotate(a);
    if (u < 1) { g.globalAlpha = 0.55; px(-22, 0, 18, 1, i % 2 ? GOLD : STAR); g.globalAlpha = 1; }
    px(-7, -2, 9, 4, INK); px(-3, -1, 6, 2, STEEL_LT); px(-6, -1, 3, 2, '#8a6340'); px(-9, -1, 3, 1, CLOTH); g.restore();
  }
}
/** The hook flying right, its shank at the origin [x, y, w, h, colour]: a bow of iron bent back on itself, its point star gold. */
const HOOK: readonly (readonly [number, number, number, number, string])[] = [[-3, -1, 5, 2, STEEL], [2, -2, 3, 2, STEEL_LT], [5, -1, 2, 5, STEEL_LT], [2, 4, 4, 2, STEEL], [-1, 3, 3, 2, STEEL], [-3, 1, 2, 2, GOLD], [-4, 0, 1, 1, STAR]];
/** 锁链钩: iron links one by one from his hand to the hook, star gold at its point; taut and shaking as it hauls. */
function drawChain(h: Hero, cam: number): void {
  const H = hookNow(h); if (!H) return; const K = h.move!.hook!, back = H.gone === null ? 0 : clamp((h.mt - H.gone) / 0.12, 0, 1); if (back >= 1) return;
  const x0 = h.x + h.face * 15, z0 = 25, m = H.m && H.gone === null ? H.m : null, tip = H.x + (x0 - H.x) * back, x1 = m ? m.x - h.face * m.w * 0.2 : tip, y1 = m ? m.y : h.y, z1 = m ? m.z + Math.min(m.h * 0.55, 60) : z0;
  const n = Math.max(1, Math.floor(Math.abs(x1 - x0) / 6)), sag = m ? 0 : 5 * (0.3 + back), dir = Math.sign(x1 - x0) || h.face;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, shake = m ? Math.round(Math.sin(game.atime * 90 + i * 2)) : Math.round(Math.sin(u * 9 - h.mt * 40) * 1.5 * u), x = Math.round(x0 + (x1 - x0) * u - cam), y = Math.round(h.y + (y1 - h.y) * u - (z0 + (z1 - z0) * u) + Math.sin(u * Math.PI) * sag + shake);
    if (i % 2) { px(x - 4, y - 2, 8, 5, INK); px(x - 3, y - 1, 6, 3, STEEL); px(x - 1, y, 2, 1, INK); } else { px(x - 3, y - 1, 6, 3, INK); px(x - 3, y, 6, 1, STEEL_DK); }
  }
  const hx = Math.round(x1 - cam), hy = Math.round(y1 - z1); for (const o of [1, 0]) for (const [u, v, w, l, c] of HOOK) px(hx + (dir > 0 ? u : -u - w) - o, hy + v - o, w + 2 * o, l + 2 * o, o ? INK : c);
  if (H.self && m) for (const dy of [-2, 2]) { const w = Math.abs(h.x - H.from.x); g.globalAlpha = 0.5; px(Math.min(h.x, H.from.x) - cam, h.y + dy, w, 1, '#8a7f78'); g.globalAlpha = 1; } // his two heels along the floor
  if (K && !m && back === 0) { g.globalAlpha = 0.5; px(dir > 0 ? hx - 26 : hx + 6, hy, 20, 1, GOLD); g.globalAlpha = 1; }
}
/** 锁链钩 before it is off: the chain whirled at his side, two rounds, the second wider. */
function drawWhirl(h: Hero, cam: number): void {
  const u = clamp(h.mt / h.move!.hook!.t, 0, 1), r = 9 + 9 * u, x0 = h.x + h.face * 8 - cam, y0 = h.y - 27, a = -u * Math.PI * 4;
  for (let i = 9; i >= 0; i--) { const b = a + i * 0.42, x = Math.round(x0 + Math.cos(b) * r * h.face), y = Math.round(y0 + Math.sin(b) * r); px(x - 2, y - 2, i ? 4 : 5, i ? 4 : 5, INK); px(x - 1, y - 1, i ? 2 : 3, i ? 2 : 3, i ? (i % 2 ? STEEL : STEEL_DK) : STAR); }
}
/** 乱刺's many: close in front of him short bright points, never where they were, thick and fast. */
function drawJabs(h: Hero, cam: number): void {
  const M = h.move!.multi!; if (h.mt < M.from || h.mt > M.to + 0.04) return; const f = Math.floor(h.mt / 0.034), rnd = (i: number): number => { const v = Math.sin((f - i % 3) * 12.9 + i * 78.2) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < 9; i++) { const w = 5 + Math.round(rnd(i) * 6), x = 15 + rnd(i + 20) * (M.box[1] - 20), y = Math.round(h.y - 12 - rnd(i + 40) * 26), sx = Math.round(h.x + h.face * x - (h.face > 0 ? 0 : w) - cam); g.globalAlpha = [1, 0.75, 0.45][i % 3]; px(sx, y, w, i % 3 ? 1 : 2, i % 2 ? GOLD : STAR); }
  g.globalAlpha = 1;
}
/** Over everybody: the fan, the points, the chain. */
export function drawShadeSkills(cam: number): void { const h = W.hero; if (!h || h.state !== 'move' || !h.move) return; if (h.mkey === 'knifeFan') drawFan(h, cam); else if (h.mkey === 'jabs') drawJabs(h, cam); else if (h.move.hook) { if (h.mt < h.move.hook.t) drawWhirl(h, cam); else drawChain(h, cam); } }
