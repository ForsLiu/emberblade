// 火花 a drill in his right hand (BACKLOG 325, docs/ART.md 剑形): all of her wound into one screw, a light turn and a dark one; her head is the guard, its teeth in the grip, the left horn short of its tip; sparks off the point.
// She turns slowly while he stands and too fast to follow while he strikes. 钻地: nothing is seen of him but the floor heaved up, and where he went in. In the sprite's frame, the blade along +x.
import { under } from '../logic/burrow';
import { rushFrom } from '../logic/haul';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { g, px } from './gfx';
import { HORN, RED_SCALE } from './pet';
import { bitmap, INK_LINE } from './figure';
import { giftNow } from '../logic/gift';
import { heroShape, shapeAge } from '../logic/shapes';

const CORE = '#fff6d8', LAMP = '#ffc266', FIRE = '#ff8a2a', SOIL = ['#8a6a4a', '#6b4a2f', '#3f2b20'] as const;
/** From his hand to her point, px. */
export const DRILL = 34;
const HEAD = ['..........hh', '........hhi.', '.aaa..hhhi..', 'aabbaaahi...', 'abwkbbbbe...', 'bbbbbbbbEe..', 'kkkkccbbEE..', '..kkkcbbEE..', 'bbbbbbbcEe..', 'ccbbbbcee...', '..cccchhi...', '......hhi...', '.......h....'];
/** Half her width at each px from 11 to 33 out of the hand. */
const HALVES = [5, 5, 5, 5, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 1, 1, 1, 1], GLOW = '#ffd36b', HAND = 9;
/** She is in his hand by now (till then fire on her way). */
export const drillOn = (): boolean => heroShape() === 'drill' && shapeAge().t >= 0.13;
const striking = (h: Hero | null): boolean => !!h && h.state === 'move' && (h.mkey === 'dragonRush' || h.mkey === 'dragonBreath' || !!h.mkey?.startsWith('atk'));
/** `h`: in his hand now; null: put by, she hangs or stands still. */
export function drillBlade(h: Hero | null = null): void {
  const fast = striking(h), frame = h ? Math.floor(game.atime / (fast ? 1 / 30 : h.state === 'run' || h.mkey === 'back' ? 0.1 : 0.2)) % 3 : 0, s = frame * 2, m = (v: number): number => ((v % 6) + 6) % 6, [A, B, C] = RED_SCALE;
  const lit = h && h.state === 'move' && h.mkey === 'atk3' && (giftNow()?.v ?? 0) > 0 ? 11 + 24 * clamp((h.mt - 0.1) / 0.28, 0, 1) : 0; // what the shield has taken runs out along her
  px(HAND - 5, -1, 6, 2, '#6b4a2f');
  HALVES.forEach((h0, i) => { const d = 11 + i, r = h0 + (m(d - s) < 2 && h0 > 1 && h0 < 5 ? 1 : 0); for (let y = -r; y < r; y++) { const q = m(d - s + Math.round(y * 0.7)), low = y >= r - 1 && r > 1; px(HAND + d, y, 1, 1, q < (fast ? 3 : 2) ? (low ? B : d < lit ? GLOW : A) : q < (fast ? 5 : 4) ? (low ? C : B) : C); } });
  bitmap(HAND + 1, -7, HEAD, { a: A, b: B, c: C, h: HORN[0], i: HORN[1], k: INK_LINE, w: CORE, e: '#ff7a3a', E: GLOW }); px(HAND + 33, -1, 1, 2, HORN[0]);
  if (fast) for (let i = 0; i < 2; i++) px(HAND + 13 + ((frame * 5 + i * 9) % 17), i ? 1 : -2, 4, 1, i ? GLOW : CORE); // the turns run together
}
/** Put by while both his hands are at something else: down his back; or stuck in the floor behind him while one is held. */
export function drillBack(x: number, by: number): void { g.save(); g.translate(Math.round(x) - 9, -50 + by); g.rotate(Math.PI / 2 + 0.06); drillBlade(); g.restore(); }
export function drillStuck(): void { g.save(); g.translate(-13, -40); g.rotate(Math.PI / 2 - 0.06); drillBlade(); g.restore(); }
/** The light of her hops, in her own frame (the hand 9 px out): two lines wound about her, drawn together to a point where the blow ends; at each hop a star on the point and a flat ring running on. */
export function drillLight(h: Hero): void {
  const d = h.move; if (h.state !== 'move' || !d?.hits || !h.mkey?.startsWith('atk')) { if (Math.floor(game.atime / 0.3) % 2) px(HAND + DRILL + 1, -2 - Math.floor((game.atime % 0.3) * 14), 1, 1, LAMP); return; }
  const ts = d.hits, t = h.mt, t0 = ts[0].t - 0.03, t1 = ts.at(-1)!.t, a0 = g.globalAlpha; if (t < t0 || t > t1 + 0.1) return; const fade = t > t1 ? 1 - (t - t1) / 0.1 : 1, far = HAND + DRILL + 16, spin = game.atime * 40, long = h.mkey === 'atk3';
  for (const s of [0, Math.PI]) for (let u = HAND + 8; u < far; u += 1) { const q = (u - HAND - 8) / (far - HAND - 8), a = u * 0.3 - spin + s, near = Math.cos(a) > 0, r = 7 - 6 * q; g.globalAlpha = a0 * fade * (near ? 0.95 : 0.45); px(u, Math.round(Math.sin(a) * r) - (near ? 1 : 0), 1, near ? 2 : 1, q > 0.72 ? CORE : near ? FIRE : RED_SCALE[1]); }
  ts.forEach((b, i) => { const v = t - b.t; if (v < 0 || v > 0.12) return; const last = long && i === ts.length - 1, x = HAND + DRILL + Math.round(v / 0.12 * (last ? 16 : 9)), tall = long ? [9, 10, 12, 14, 18][i] ?? 9 : 9;
    g.globalAlpha = a0 * (1 - v / 0.12); px(x, -Math.round(tall / 2), 1, tall, LAMP); px(x + 1, -Math.round(tall / 2) + 1, 1, tall - 2, FIRE); px(x - 1, -Math.round(tall / 2) + 2, 1, tall - 4, LAMP);
    if (v < 0.05) { g.globalAlpha = a0; const c = HAND + DRILL; px(c - 3, -1, 7, 1, CORE); px(c, -4, 1, 7, CORE); px(c - 1, -2, 3, 3, CORE); }
    if (last) for (let u = 0; u < 20; u += 2) { const r = Math.round(7 * (u / 20) * (1 - v / 0.16)) + 1; px(HAND + DRILL + u, -r, 2, r * 2, u > 12 ? RED_SCALE[1] : u > 5 ? FIRE : CORE); } });
  g.globalAlpha = a0;
}
/** The floor heaved up over him, drawn where he would be (its edge is his: what cannot be struck is this). */
export function mound(h: Hero): void {
  const q = under(h) ?? 0, T = Math.floor(game.atime * 30), high = Math.round(12 * clamp(q / 0.15, 0.4, 1) + (T % 2));
  for (let y = 0; y < high; y++) { const k = Math.sqrt(1 - (y / high) ** 2), a = Math.round(21 * k), b = Math.round(13 * k ** 0.6) + ((y * 5 + T) % 2); px(-a, -y - 1, a + b, 1, y > high * 0.66 ? SOIL[0] : y > high * 0.3 ? SOIL[1] : SOIL[2]); } // (steep before, long behind)
  px(-2, -high + 2, 4, 2, FIRE); px(-1, -high + 2, 2, 1, LAMP); // she glows through the crack on top
}
/** Before him on the floor: the furrow he leaves behind under it, and the hole he comes out of. */
export function drawFurrow(cam: number): void {
  const h = W.hero, K = h?.state === 'move' ? h.move?.burrow : undefined; if (!h || !K || h.mt < K.down) return; if (F.cast !== h.cast) Object.assign(F, { cast: h.cast, x: h.x, y: h.y });
  const out = h.mt - K.up, a = out > 0 ? clamp(1 - out / 0.22, 0, 1) : 1; if (!a) return; g.globalAlpha = a * 0.85;
  const n = Math.ceil(Math.hypot(h.x - F.x, h.y - F.y) / 7); for (let i = 0; i < n; i++) { const q = i / n, x = Math.round(F.x + (h.x - F.x) * q - cam), y = Math.round(F.y + (h.y - F.y) * q); px(x - 5, y - 2 - (i % 2), 9, 3, SOIL[1]); px(x - 4, y - 3 - (i % 2), 6, 1, SOIL[0]); px(x - 3, y + 1, 6, 1, SOIL[2]); }
  if (out < 0) for (let i = 0; i < 5; i++) { const q = (game.atime * 5 + i * 0.37) % 1, w = (i % 2 ? 1 : -1) * (8 + 12 * q); px(Math.round(h.x - cam + w), Math.round(h.y - 7 - 26 * q * (1 - q)), 3 - (i % 2), 2, SOIL[i % 3]); } // stones off it
  if (out > 0) for (let i = 0; i < 12; i++) { const s = (i / 11) * 2 - 1, x = Math.round(h.x - cam + s * 30), v = Math.round((1 - s * s) * 46 * clamp(out / 0.08, 0, 1) * (0.6 + ((i * 7) % 5) / 10)); px(x - 2, Math.round(h.y) - v, 4, Math.max(3, Math.round(v * 0.35)), SOIL[i % 3]); if (i % 3 === 1) px(x - 1, Math.round(h.y) - v - 4, 2, 4, FIRE); }
  g.globalAlpha = 1;
}
const F = { cast: -1, x: 0, y: 0 };
/** 螺旋突刺: at each hop on the way a ring of fire left standing, wider and paler. */
export function drawHoops(cam: number): void {
  const h = W.hero, d = h?.state === 'move' && h.mkey === 'dragonRush' && drillOn() ? h.move : null, M = d?.multi, lu = d?.lunge; if (!h || !M || !lu) return; const x0 = rushFrom(h), a0 = g.globalAlpha;
  for (let t = M.from; t <= M.to; t += M.every) { const v = h.mt - t, x = x0 + h.face * (t - lu[0]) * lu[2]; if (v < 0 || v > 0.25 || (h.x - x) * h.face < -4) continue; const ry = Math.round(11 + 24 * v), rx = Math.round(3 + 6 * v), y = h.y - h.z - 20; g.globalAlpha = a0 * (1 - v / 0.25) * 0.9; for (let i = -ry; i <= ry; i++) { const w = Math.round(rx * Math.sqrt(1 - (i / ry) ** 2)); px(Math.round(x - cam - w), Math.round(y + i), 1, 1, FIRE); px(Math.round(x - cam + w), Math.round(y + i), 2, 1, i % 3 ? FIRE : LAMP); } }
  g.globalAlpha = a0;
}
