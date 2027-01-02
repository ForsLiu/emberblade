// 火花 as his mount as she is drawn (BACKLOG 333, docs/ART.md 火花落地（333：骑乘）; the rules: logic/mount.ts; the poses: mountKit.ts, mountCards.ts): all of her in one picture with him, so that the outline goes round both; he is
// lifted onto the saddle, his scarf for reins. Before a boss the picture is seen through. What her blows leave about them: mountLight.ts.
import { game, W } from '../logic/state';
import { VW } from '../logic/consts';
import { mounted, mountSeen } from '../logic/mount';
import { shapeAge } from '../logic/shapes';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { poly } from './bossFigure';
import { dragonSeat } from './bigDragon';
import { stepBack } from './clearView';
import { bitmap, limb, type Ramp } from './figure';
import { g, px, setTint, tinted } from './gfx';
import { BEASTS, beatAt, between, HEAD_OPEN, HEAD_SHUT, lineAt, RIDE_BEATS, RISE_BEATS, SEAT_OFF, SEAT_UP, stride, type Beast, type P } from './mountKit';

const A = '#e06a50', B = '#c8322a', C = '#7c1a24', RED: Ramp = [A, B, C], FAR: Ramp = [B, C, C], BELLY = '#d39a74', EMB = '#ff7a3a', GLOW = '#ffd36b', CLAW = '#f0c09a', CLAWD = '#b08d57', FIRE = '#ff8a2a';
/** Her scales lit from within (人龙一体, BACKLOG 337). */
export function warmMount(c: string): void { (RED as unknown as string[])[0] = c; COL.a = c; }
const COL: Record<string, string> = { a: A, b: B, c: C, h: CLAW, i: CLAWD, w: '#fff6d8', k: '#10142a', e: EMB, E: GLOW, y: BELLY }, HOOK: P = [5, 12];
/** She is there, under him (till then fire on her way). */
export const rideOn = (h: Hero): boolean => h === W.hero && mounted() && shapeAge().t >= 0.13 && !h.dead;
/** He has both hands at something of hers, or is about to: no shield on his arm, no sword out. */
type Now = Beast & { hot?: boolean };
/** px to a round of her steps, of her gallop, of a charge. */
const WALK = 48, RUN = 84, CHARGE = 70;
const last = { id: '', from: null as Beast | null, at: -Infinity, b: null as Beast | null, seen: -Infinity };
/** How she is now, before what is left of how she was has gone. */
function aim(h: Hero): Now {
  const t = h.mt, q = mountSeen(), s = h.state, age = shapeAge().t; if (age < 0.24 && (h.mkey === 'shape' || s !== 'move')) return beatAt(RISE_BEATS, age);
  if (s === 'move' && h.mkey) {
    const k = h.mkey === 'dash' ? 'atk1' : h.mkey, l = RIDE_BEATS[k]; if (!l) return BEASTS.站;
    if (k === 'dragonRush' && t > 0.13 && t < 0.5) return stride('冲一', '冲二', (t - 0.13) * 700 / CHARGE);
    const b: Now = { ...beatAt(l, t) }; if (k === 'atk3') { b.open = t >= 0.1 && t < 0.26; if (t > 0.42 && t < 0.52) b.head = [b.head[0], b.head[1] + Math.round(2 * Math.sin((t - 0.42) / 0.05 * Math.PI * 2))]; } if (k === 'atk2') b.front = t >= 0.18 && t < 0.34;
    if (k === 'dragonBreath') { b.open = t >= 0.27 && t < 0.58; b.hot = t > 0.1 && t < 0.34; } return b;
  }
  if (h.z > 0) return between(BEASTS.起跳, BEASTS.下落, clamp(0.5 - h.vz / 300, 0, 1));
  if (s === 'run') return stride('跑一', '跑二', q.ran / RUN); if (s === 'walk') return stride('走一', '走二', q.ran / WALK, 4);
  const u = Math.round(Math.sin(game.atime * Math.PI)), v = Math.round(Math.cos(game.atime * Math.PI)) * 2, n = BEASTS.站, up = ([x, y]: P): P => [x, y + (u > 0 ? 1 : 0)]; return { ...n, chest: up(n.chest), neck: up(n.neck), head: up(n.head), tail: [n.tail[0], [n.tail[1][0], n.tail[1][1] + v], [n.tail[2][0], n.tail[2][1] + v]] };
}
/** … eased out of the last thing she was at; a picture drawn twice in a moment is the same twice. */
export function beastNow(h: Hero): Now {
  const b = aim(h), t = game.atime, id = h.state === 'move' ? `${h.mkey} ${h.cast}` : h.z > 0 ? 'jump' : h.state; if (id !== last.id) { last.from = last.b && t - last.seen < 0.3 && t >= last.seen && h.state !== 'move' ? last.b : null; last.id = id; last.at = t; }
  const q = last.from ? clamp((t - last.at) / 0.1, 0, 1) : 1, n = q < 1 ? { ...b, ...between(last.from!, b, q) } : b; last.b = n; last.seen = t; return n;
}
/** How high he sits, px: in the saddle, on his way into it or off her; on the neck of the 真龙 (BACKLOG 337). */
export function rideSeat(h: Hero): number {
  const on = dragonSeat(h); if (on) return on;
  if (h !== W.hero || h.dead) return 0; const { t, from } = shapeAge();
  if (mounted()) return Math.round(t < 0.22 ? lineAt(SEAT_UP, t) : beastNow(h).seat); if (from !== 'mount' || t > 0.24 || ['hurt', 'air', 'down', 'getup'].includes(h.state)) return 0;
  return Math.round(h.mkey === 'back' ? lineAt(SEAT_OFF, t) : Math.max(0, 17 * (1 - t / 0.08)));
}
/** At the edge of the picture she draws her head in (her own px), and is drawn further in herself. */
const HEAD_OUT = 52, OFF = 4;
function tucked(h: Hero, b: Now, sx: number): Now { const over = h.state === 'move' && h.mkey !== 'shape' ? 0 : clamp(HEAD_OUT + OFF - (h.face > 0 ? VW - sx : sx), 0, 12); return over ? { ...b, head: [b.head[0] - over, b.head[1] - over / 2] } : b; }
export const rideBack = (h: Hero, sx: number): number => (rideOn(h) && !(h.state === 'move' && h.mkey !== 'shape') ? clamp(HEAD_OUT + OFF - 12 - (h.face > 0 ? VW - sx : sx), 0, 14) : 0);
/** How solid the two of them are drawn: a boss behind her is not hidden (BACKLOG 306). */
const veil = {};
export function rideSolid(h: Hero): number { if (tinted()) return 1; const on = W.ents.some((m) => m.kind === 'boss' && !m.dead && m.y <= h.y + 2 && Math.abs(h.x - m.x) < 30 + m.w / 2 && m.z < 60); return stepBack(veil, on ? SEEN : undefined); }
const SEEN = 0.5;

function leg(x: number, y: number, [fx, fy]: P, back: boolean, far: boolean, big = false): void {
  const c = far ? FAR : RED, up = -fy, kx = (x + fx) / 2 + (back ? -4 : 3), ky = (y + fy) / 2 + (back ? 1 : 0) - up * 0.15;
  limb(x, y, kx, ky, far ? 7 : back ? 10 : 8, 5, c); limb(kx, ky, fx, fy - 2, 5, 4, c);
  px(Math.round(fx) - 3, Math.round(fy) - 3, 7, 3, far ? C : B); if (!far) px(Math.round(fx) - 3, Math.round(fy) - 3, 6, 1, A);
  for (const u of [0, 2, 4]) { if (big) { for (let i = 0; i < 4; i++) px(Math.round(fx) + 3 + (i >> 1), Math.round(fy) - 4 + u + i, 2, 1, CLAW); } else px(Math.round(fx) + u, Math.round(fy) - 1, 1, 1, far ? CLAWD : CLAW); }
}
const mid = (a: P, b: P, q = 0.5): P => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
function tail(b: Beast): void {
  const [p, q, r] = b.tail, s: P = [b.hip[0] - 3, b.hip[1] - 1];
  limb(...s, ...p, 12, 7, RED); limb(...p, ...q, 7, 4, RED); limb(...q, ...r, 4, 2, RED);
  const f = Math.floor(game.atime * 10) % 2; const dx = Math.sign(r[0] - q[0]) || -1; const X = r[0] + dx, Y = r[1]; px(X - 2, Y - 3, 5, 4, EMB); px(X - 1, Y - 5, 3, 2, EMB); px(X - (f ? 1 : 0), Y - 8 + f, 1, 3, EMB); px(X - 1, Y - 2, 3, 3, GLOW); px(X, Y - 4, 1, 2, GLOW); px(X, Y - 1, 1, 2, '#fff6d8');
  for (const [u, v] of [mid(s, p, 0.6), mid(p, q, 0.3), mid(p, q, 0.8)]) px(Math.round(u) - 1, Math.round(v) - 5, 2, 2, C);
}
function wing(b: Beast): void {
  const [x, y] = [b.hip[0] + 10, b.hip[1] - 6];
  if (b.wing) { const e: [number, number][] = [[x, y], [x - 8, y - 22], [x - 34, y - 26], [x - 27, y - 17], [x - 30, y - 8], [x - 19, y - 8], [x - 16, y], [x - 6, y + 4]]; poly([e[1], e[2], e[3], e[4]], GLOW); poly([e[1], e[4], e[5], e[6]], EMB); poly([e[0], e[1], e[6], e[7]], C); limb(...e[1], ...e[6], 1, 1, RED); limb(...e[1], ...e[4], 2, 1, RED); limb(...e[0], ...e[1], 4, 3, RED); limb(...e[1], ...e[2], 3, 1, RED); px(e[1][0] - 1, e[1][1] - 3, 2, 3, CLAW); return; }
  const e: [number, number][] = [[x, y], [x - 5, y - 9], [x - 27, y + 1], [x - 20, y + 3], [x - 14, y + 7], [x - 6, y + 7]];
  poly([e[1], e[2], e[3]], GLOW); poly([e[1], e[3], e[4]], EMB); poly([e[0], e[1], e[4], e[5]], C); limb(...e[1], ...e[4], 1, 1, RED); limb(...e[1], ...e[3], 1, 1, RED); limb(...e[0], ...e[1], 3, 3, RED); limb(...e[1], ...e[2], 3, 1, RED); px(e[1][0] - 1, e[1][1] - 3, 2, 3, CLAW);
}
/** All of her; the floor is at 0. */
function paint(b: Now): void {
  const [nf, ff, nb, fb] = b.feet, c = b.chest, h = b.hip, m = mid(h, c);
  leg(c[0] + 5, c[1] + 4, ff, false, true); leg(h[0] + 2, h[1] + 3, fb, true, true); if (!b.front) tail(b);
  // neck behind the chest
  const n = b.neck, hd = b.head, k: P = [(n[0] + hd[0]) / 2 - 2, (n[1] + hd[1]) / 2 + 1];
  limb(...h, m[0], m[1] + 1, 17, 15, RED); limb(m[0], m[1] + 1, ...c, 15, 19, RED); px(h[0] - 8, h[1] - 6, 2, 11, B); px(h[0] - 8, h[1] - 6, 2, 2, A); px(c[0] + 1, c[1] - 9, 7, 16, B); px(c[0] + 8, c[1] - 8, 2, 12, B); 
  limb(h[0] - 2, h[1] + 7, m[0], m[1] + 7, 2, 3, [BELLY, BELLY, C]); limb(m[0], m[1] + 7, c[0] + 4, c[1] + 8, 3, 4, [BELLY, BELLY, C]);
  limb(...n, ...k, 13, 10, RED); limb(...k, ...hd, 10, 8, RED);
  // throat: the under side
  const th: Ramp = b.hot ? [GLOW, GLOW, GLOW] : [GLOW, GLOW, EMB]; limb(n[0] + 5, n[1] + 3, k[0] + 4, k[1] + 2, 3, 3, th); limb(k[0] + 4, k[1] + 2, hd[0] + 3, hd[1] + 3, 3, 2, th);
  // spines down the neck
  for (const q of [0.15, 0.55, 0.95]) { const [u, v] = mid(n, k, q); px(Math.round(u) - 7, Math.round(v) - 4, 2, 3, C); } { const [u, v] = mid(k, hd, 0.5); px(Math.round(u) - 6, Math.round(v) - 3, 2, 3, C); }
  g.save(); g.translate(Math.round(hd[0]), Math.round(hd[1])); if (b.turn) g.rotate(b.turn); bitmap(-HOOK[0], -HOOK[1], b.open ? HEAD_OPEN : HEAD_SHUT, game.atime % 2 < 0.1 ? { ...COL, w: B } : COL); g.restore();
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const q = (i + (r % 2) * 0.5) / 6, [u, v] = mid(h, c, q); if (Math.abs(u) < 8 && r < 2) continue; px(Math.round(u) - 1, Math.round(v) - 4 + r * 3, 3, 1, A); px(Math.round(u) - 1, Math.round(v) - 3 + r * 3, 1, 1, C); px(Math.round(u) + 1, Math.round(v) - 3 + r * 3, 1, 1, C); }
  leg(h[0] - 1, h[1] + 4, nb, true, false); leg(c[0] + 2, c[1] + 5, nf, false, false, b.claw);
  wing(b);
}
/** The saddle under him, in his own frame. */
export function saddle(): void { px(-9, -14, 17, 2, '#6b4a2f'); px(-10, -17, 3, 4, '#6b4a2f'); px(7, -16, 3, 3, '#6b4a2f'); px(-10, -17, 3, 1, '#b08d57'); px(7, -16, 3, 1, '#b08d57'); px(-6, -12, 12, 7, '#4a3020'); px(-6, -12, 12, 1, '#6b4a2f'); px(-1, -5, 2, 6, '#4a3020'); }
/** In his own frame, `seat` over the floor: all of her and the saddle (`front` false), before he is; after him the tail that has come round before her. */
export function rideHer(h: Hero, sx: number, front: boolean): void {
  const b = tucked(h, beastNow(h), sx), t = shapeAge().t, k = t < 0.15 ? 0.3 + 35 * (t - 0.13) : 1, seat = rideSeat(h), tint = tinted() ? null : t < 0.15 ? FIRE : t < 0.17 ? A : null; if (front && !b.front) return;
  g.save(); g.translate(0, seat); if (k < 1) { g.translate(-4, 0); g.scale(k, k); g.translate(4, 0); } if (tint) setTint(tint); if (front) tail(b); else paint(b); if (tint) setTint(null); g.restore(); if (!front && t >= 0.15) saddle();
}
/** His scarf, from his hand (`hx`, `hy`) to the corner of her mouth; what the shield has taken runs down it into her teeth. */
export function reinsOf(h: Hero, hx: number, hy: number, sx: number, gift: boolean): void {
  if (shapeAge().t < 0.15) return; const b = tucked(h, beastNow(h), sx), ca = Math.cos(b.turn), sa = Math.sin(b.turn), mx = b.head[0] + 4 * ca - 2 * sa, my = b.head[1] + rideSeat(h) + 4 * sa + 2 * ca, lit = gift && h.mkey === 'atk3' ? clamp((h.mt - 0.14) / 0.1, 0, 1) : 0;
  for (let i = 0; i <= 14; i++) { const q = i / 14, x = Math.round(hx + (mx - hx) * q), y = Math.round(hy + (my - hy) * q + Math.sin(q * Math.PI) * 1.5); px(x, y, 2, 1, q < lit && h.mt < 0.3 ? GLOW : EMB); px(x, y + 1, 2, 1, '#9c2f14'); } px(Math.round(mx), Math.round(my) - 1, 2, 3, CLAWD);
}
/** Where she was as he got off her: she burns there for a moment and is a ball of fire. Before he is drawn. */
export function drawLeft(cam: number): void {
  const { t, from } = shapeAge(), q = mountSeen(); if (from !== 'mount' || mounted() || t > 0.05 || !last.b) return; const k = 1 - 0.8 * clamp(t / 0.05, 0, 1);
  g.save(); g.translate(Math.round(q.x - cam), Math.round(q.y)); g.scale(q.face * k, k); g.translate(0, -20 * (1 - k)); setTint(FIRE); paint({ ...last.b, front: false }); setTint(null); g.restore();
}
