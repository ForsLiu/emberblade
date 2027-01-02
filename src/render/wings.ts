// 火花 his wings as they are drawn (BACKLOG 332, docs/ART.md 火花落地（332：翼形）; the rules: logic/wings.ts; the poses: wingKit.ts): both behind him, darker towards the body so that the scarf is seen over them, her head over his
// shoulder; and what they leave about them: the light off their tips at each beat, warm air under them as he hangs, the tail of fire of 俯冲 and the ring where it ends, the two lines of 空中冲刺. In the sprite's frame, or on the floor's.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { aloft, cutCard, winged, wingMarks, wingTimes, type WingMark } from '../logic/wings';
import { shapeAge } from '../logic/shapes';
import type { Hero } from '../logic/types';
import type { Pose } from './heroPose';
import { poly } from './bossFigure';
import { bitmap, INK_LINE, limb, type Ramp } from './figure';
import { ell, g, px, setTint } from './gfx';
import { drawHero } from './heroSprite';
import { HORN, PET_COLS, RED_SCALE } from './pet';
import { bodyBusy } from '../logic/oneBody';
import { beatAt, between, roundOf, WING, WING_BALL, WING_BEATS, WING_HEAD, type Spread, type Wing } from './wingKit';

const [A, B, C] = RED_SCALE, SKIN = ['#ffd36b', '#ff7a3a', C] as const, DARK = [C, C, C] as const, FAR: Ramp = [B, C, C], FIRE = '#ff8a2a', LAMP = '#ffc266', CORE = '#fff6d8', RED = '#c8322a';
/** She is on his back by now (till then fire on her way). */
export const wingOn = (): boolean => winged() && shapeAge().t >= 0.13 && !bodyBusy();
/** s of one round of slow beats; of those behind the shield; from so long before the end of a stop twice as fast. */
const SLOW = 0.5, HELD = 0.4, LAST = 0.3, LAST_HELD = 0.2;
/** How they are held now; `t`: another moment of the move he is at. */
function spread(h: Hero, t = h.mt): Spread {
  const s = h.state, T = wingTimes(h), now = game.atime;
  if (s === 'move' && h.move) {
    const k = h.mkey === 'air' ? cutCard(h.move) : h.mkey!; if (h.mkey === 'air' && aloft(h)?.hangs && t >= h.move.cancel) return hover(T.stop); const list = h.mkey === 'atk3' || h.mkey?.startsWith('air') || h.mkey?.startsWith('dragon') || h.mkey === 'shape' ? WING_BEATS[k] : undefined;
    if (list) return h.mkey === 'shape' ? beatAt(list, shapeAge().t) : beatAt(list, t); return h.mkey === 'dash' ? WING.拖 : h.mkey === 'back' ? WING.压 : WING.收;
  }
  if (s === 'guard' && h.z > 0) return roundOf(['平', '压'], now, T.stop < LAST_HELD ? HELD / 2 : HELD);
  if (s === 'jump') { if (aloft(h)?.hangs) return hover(T.stop); if (T.jump < 0.16) return T.jump < 0.04 ? WING.举 : between(WING.举, WING.压, (T.jump - 0.04) / 0.08); return h.vz > 0 ? between(WING.平, WING.压, h.vz / 120) : between(WING.平, WING.举, -h.vz / 120); }
  if (s === 'hurt') return WING.平; if (s === 'air') return WING.举; if (s === 'down' || s === 'dead') return WING.垂;
  const to = s === 'run' ? WING.拖 : WING.收; return T.land < 0.18 ? between(WING.撑, to, (T.land - 0.06) / 0.12) : to;
}
const hover = (left: number): Spread => roundOf(['举', '平', '压', '平'], game.atime, left < LAST ? SLOW / 2 : SLOW);

function one(w: Wing, x: number, by: number, far: boolean, k: number, low: number): void {
  const [r0, r1] = w[0], e = w.map(([u, v]): [number, number] => [Math.round(r0 + (u - r0) * k + x), Math.round(Math.min(low, r1 + (v - r1) * k + by))]), [r, el, tip, n1, f1, n2, f2, n3, root] = e, m = far ? DARK : SKIN, c = far ? FAR : RED_SCALE, n = far ? 0 : 1;
  poly([el, tip, n1, f1], m[0]); poly([el, f1, n2, f2], m[1]); poly([r, el, f2, n3, root], m[2]);
  limb(el[0], el[1], f2[0], f2[1], 1, 1, c); limb(el[0], el[1], f1[0], f1[1], 1 + n, 1, c); limb(r[0], r[1], el[0], el[1], 3 + n, 2 + n, c); limb(el[0], el[1], tip[0], tip[1], 2 + n, 1, c); px(el[0] - 1, el[1] - 3, 2, 3, HORN[far ? 1 : 0]);
}
/** He lies along the way he flies (俯冲, 空中冲刺). */
const level = (p: Pose): boolean => p.rot > 0.9;
/** Both of them and her neck, behind him. */
export function wingsBack(h: Hero, p: Pose, x: number, by: number, hx: number, hy: number): void {
  const s = spread(h), t = shapeAge().t, k = t < 0.15 ? 0.3 + 35 * (t - 0.13) : 1, floor = h.z > 0 || Math.abs(p.rot) > 0.05 ? 99 : -1, tint = t < 0.15 ? FIRE : null; if (tint) setTint(tint);
  one(s.far, x, by, true, k, floor); one(s.near, x, by, false, k, floor); limb(hx + (level(p) ? -9 : -8), hy + 2, Math.round(x) - 6, -27 + by, 4, 4, RED_SCALE); if (tint) setTint(null);
}
/** Her head, over his shoulder; over his own as he lies along his way. */
export function wingHead(h: Hero, p: Pose, hx: number, hy: number): void {
  if (shapeAge().t < 0.15) return; const shut = h.state === 'down' || h.state === 'dead' || game.atime % 2 < 0.1, cols = { ...PET_COLS, a: A, b: B, c: C, k: INK_LINE, e: SKIN[1], E: SKIN[0], y: '#d39a74', w: shut ? B : CORE };
  if (level(p)) { g.save(); g.translate(hx - 15, hy + 2); g.rotate(-Math.PI / 2); bitmap(0, 0, WING_HEAD, cols); g.restore(); } else bitmap(hx - 14, hy - 6, WING_HEAD, cols);
}
/** In a 前滚翻. */
export function wingBall(): void { for (const [c, e] of WING_BALL) { poly(e, c); limb(...e[0], ...e[1], 2, 2, RED_SCALE); limb(...e[1], ...e[2], 2, 1, RED_SCALE); } }

/** Before he is drawn: 俯冲's fire and the floor burnt where it ended, 空中冲刺's lines, himself left behind in red. */
export function drawWingFire(cam: number): void {
  const h = W.hero, a0 = g.globalAlpha; for (const m of wingMarks()) { const v = game.atime - m.at; if (m.kind === 'dive') dive(m, v, cam); else if (m.kind === 'dash') dash(m, v, cam); else burnt(m, v, cam); } g.globalAlpha = a0;
  const S = h?.state === 'move' ? h.move?.swoop : undefined, K = h?.state === 'move' ? h.move?.glide : undefined; if (!h || !winged() || !((S && h.mt > S.from + 0.03 && h.z > 0) || (K && h.mt > 0.08 && h.mt < K.to))) return;
  for (const [i, a] of [[2, 0.15], [1, 0.35]] as const) { g.globalAlpha = a0 * a; setTint(RED); drawHero(h, Math.round(h.x - cam - h.face * 15 * i), Math.round(h.y - h.z - (S ? 7 * i : 0)), undefined, undefined, true); setTint(null); } g.globalAlpha = a0;
}
function dive(m: WingMark, v: number, cam: number): void {
  const u = m.u, n = Math.hypot(m.r, m.z), far = Math.min(90, n * u), fade = 1 - clamp(v / 0.3, 0, 1); if (!fade || far < 2) return; const dx = -m.face * m.r / (n || 1), dz = m.z / (n || 1), up = m.z * (1 - u), T = Math.floor(game.atime * 24), x = m.x - cam, y = m.y - Math.max(0, up) - 20;
  for (const [c, wide] of [[RED, 1], [FIRE, 0.66], [CORE, 0.26]] as const) for (let d = 0; d < far; d += 3) { const q = d / far, half = (7 - 6 * q) * wide * (1 + 0.2 * Math.sin(d * 0.5 - T * 1.7)); if (half < 0.6) continue; g.globalAlpha = fade * (0.66 - 0.4 * q); px(Math.round(x + dx * d), Math.round(y - dz * d - half), 4, Math.max(1, Math.round(half * 2)), c); }
  for (const s of [-1, 1]) for (let d = 0; d < far; d += 2) { g.globalAlpha = fade * 0.7 * (1 - d / far); px(Math.round(x + dx * d), Math.round(y - dz * d + s * 13), 2, 1, LAMP); }
}
function dash(m: WingMark, v: number, cam: number): void {
  const fade = 1 - clamp(v / 0.2, 0, 1), lo = Math.min(m.x0, m.x) - cam, n = Math.abs(m.x - m.x0), y = m.y - m.z; if (!fade) return;
  for (const z of [44, 8]) { for (let d = 0; d < n; d += 4) { const q = m.face > 0 ? d / n : 1 - d / n; g.globalAlpha = fade * (0.25 + 0.7 * q); px(Math.round(lo + d), Math.round(y - z), 4, 1, LAMP); px(Math.round(lo + d), Math.round(y - z + 1), 4, 1, FIRE); } if (v > 0.02) for (let i = 0; i < 4; i++) px(Math.round(m.x - cam + m.face * i), Math.round(y - z - i), 1, 1, LAMP); }
  const u = clamp(n / 90, 0, 1); if (u < 1) { g.globalAlpha = 1 - u; for (let i = -11; i <= 11; i++) { const w = Math.round(3 * Math.sqrt(1 - (i / 11) ** 2)); px(Math.round(m.x0 - cam - w), Math.round(y - 24 + i), 1, 1, FIRE); px(Math.round(m.x0 - cam + w), Math.round(y - 24 + i), 1, 1, FIRE); } }
}
function burnt(m: WingMark, v: number, cam: number): void {
  const x = m.x - cam, u = clamp(v / 0.18, 0, 1), f = 1 - clamp((v - 0.1) / 0.25, 0, 1), dim = 1 - clamp((v - 0.3) / 0.5, 0, 1); g.globalAlpha = 0.5 * dim; ell(x, m.y, 20, 7, '#1a1420'); g.globalAlpha = dim; for (const [a, b] of [[-13, 0], [-6, -2], [1, 1], [8, -1]] as const) px(Math.round(x + a), Math.round(m.y + b), 5, 1, v < 0.3 ? LAMP : FIRE);
  if (f > 0) for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = 10 + (m.r - 10) * u, t = Math.round((12 + ((i * 5) % 7)) * f), X = Math.round(x + Math.cos(a) * r), Y = Math.round(m.y + Math.sin(a) * r * 0.4); g.globalAlpha = 0.8 * f; px(X - 2, Y - t, 4, t, i % 3 ? FIRE : RED); px(X - 1, Y - Math.round(t * 0.6), 2, Math.round(t * 0.6), i % 2 ? CORE : LAMP); }
  if (v < 0.3) for (let i = 0; i < 6; i++) { const s = (i / 5) * 2 - 1, q = v / 0.3; g.globalAlpha = 1; px(Math.round(x + s * (10 + 26 * q)), Math.round(m.y - 2 - 60 * q * (1 - q) * (1 + (i % 3) * 0.3)), 4, 3, i % 2 ? '#6b4a2f' : '#8a6a4a'); }
}
/** After him: the way his wings' tips have come in the last moment, and the warm air beaten down as he hangs. */
export function drawWingLight(cam: number): void {
  const h = W.hero; if (!h || h.dead || !wingOn()) return; const a0 = g.globalAlpha, x = h.x - cam, y = h.y - h.z, cut = h.state === 'move' && (h.mkey === 'air' || h.mkey === 'atk3') ? h.move!.hits![0].t : null;
  if (cut !== null && h.mt > cut - 0.06 && h.mt < cut + 0.1) for (const side of ['near', 'far'] as const) for (let i = 0; i < 9; i++) { const [u, v] = spread(h, h.mt - i * 0.008)[side][2]; g.globalAlpha = a0 * (1 - i / 9) * (1 - clamp((h.mt - cut) / 0.1, 0, 1)); px(Math.round(x + h.face * u), Math.round(y + v), 2, 1, LAMP); px(Math.round(x + h.face * u), Math.round(y + v + 1), 2, 1, FIRE); }
  if (aloft(h)?.hangs || (h.state === 'guard' && h.z > 0)) { const q = (game.atime / (h.state === 'guard' ? HELD : SLOW)) % 1, w = Math.round(5 + 3 * q); for (const u of [-32, 20]) { g.globalAlpha = a0 * 0.55 * (1 - q); const X = Math.round(x + h.face * u), Y = Math.round(y - 12 + 8 * q); px(X - w, Y, w * 2, 1, LAMP); px(X - w + 2, Y + 1, w * 2 - 4, 1, LAMP); } }
  if (h.mkey === 'atk3' && cut !== null && h.mt > cut && h.mt < cut + 0.14) { const q = (h.mt - cut) / 0.14; for (const s of [-1, 1]) for (let i = 0; i < 24 * Math.min(1, q * 3); i++) { g.globalAlpha = a0 * (1 - q); const u = s * (13 + Math.round(3 * Math.sin(i * 0.35))); px(Math.round(x + u - 2), Math.round(h.y - i), 4, 1, RED); px(Math.round(x + u - 1), Math.round(h.y - i), 2, 1, LAMP); } }
  g.globalAlpha = a0;
}
