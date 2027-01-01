// 火花 a drill in his right hand (BACKLOG 325, docs/ART.md 剑形): all of her wound into one screw, a light turn and a dark one; her head is the guard, its teeth in the grip, the left horn short of its tip; sparks off the point.
// She turns slowly while he stands and too fast to follow while he strikes. 钻地: nothing is seen of him but the floor heaved up, and where he went in. In the sprite's frame, the blade along +x.
import { under } from '../logic/burrow';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { g, px } from './gfx';
import { HORN, RED_SCALE } from './pet';
import { cardDrills } from './dragonCards';

const INK = '#1b1420', CORE = '#fff6d8', LAMP = '#ffc266', FIRE = '#ff8a2a', SOIL = ['#8a6a4a', '#6b4a2f', '#3f2b20'] as const;
/** From the guard to the point, px; how wide it is at the guard. */
const LONG = 32, WIDE = 6, FROM = 12;
/** She is at it: how many pixels of her turn go by in a second. */
const turning = (h: Hero | null): boolean => !!h && h.state === 'move' && cardDrills(h.mkey);
export function drillBlade(h: Hero | null): void {
  const fast = turning(h), T = Math.floor(game.atime * (fast ? 60 : 7)) * (fast ? 2 : 1);
  for (let u = 0; u < LONG; u++) {
    const r = Math.max(0.5, WIDE * (1 - u / LONG) ** 0.85), top = -Math.round(r), n = Math.max(1, Math.round(r * 2));
    for (let i = 0; i < n; i++) { const v = top + i, q = (((u + v * 0.9 - T) % 8) + 8) % 8, lit = i < n * 0.35 ? 0 : 1; px(FROM + u, v, 1, 1, q < 3 ? RED_SCALE[lit] : q < 6 ? RED_SCALE[1] : RED_SCALE[2]); }
  }
  if (fast) for (let i = 0; i < 3; i++) { const u = ((i * 11 + T * 1.3) % (LONG - 4)), r = WIDE * (1 - u / LONG); px(Math.round(FROM + u), Math.round(-r), 4, 1, i % 2 ? LAMP : CORE); } // the turns run together into lines aslant
  px(4, -1, 4, 2, '#6b4a2f'); // the grip, between her teeth
  px(7, -5, 7, 10, RED_SCALE[1]); px(7, -5, 7, 2, RED_SCALE[0]); px(7, 3, 7, 2, RED_SCALE[2]); px(6, -4, 2, 3, RED_SCALE[1]); px(6, 1, 2, 3, RED_SCALE[2]); px(6, -1, 1, 2, CORE); px(8, -3, 2, 2, INK); px(8, -3, 1, 1, CORE); px(11, 1, 3, 2, FIRE);
  px(12, -8, 2, 3, HORN[0]); px(13, -10, 2, 2, HORN[0]); px(15, -11, 2, 1, HORN[1]); px(12, 5, 2, 3, HORN[1]); px(13, 7, 2, 1, HORN[1]); // (the left one short)
  const f = Math.floor(game.atime * 14) % 3; px(FROM + LONG + 1 + f, -1 - f, 1, 1, LAMP); if (f) px(FROM + LONG - f, 2 + f, 1, 1, FIRE);
}
/** The floor heaved up over him, drawn where he would be (its edge is his: what cannot be struck is this). */
export function mound(h: Hero): void {
  const q = under(h) ?? 0, T = Math.floor(game.atime * 30), high = Math.round(12 * clamp(q / 0.15, 0.4, 1) + (T % 2));
  for (let y = 0; y < high; y++) { const w = Math.round(17 * Math.sqrt(1 - (y / high) ** 2)) + ((y * 5 + T) % 2); px(-w, -y - 1, w * 2, 1, y > high * 0.66 ? SOIL[0] : y > high * 0.3 ? SOIL[1] : SOIL[2]); }
  for (let i = 0; i < 4; i++) { const u = ((i * 9 + T * 3) % 30) - 15, v = ((i * 7 + T) % 8); px(u, -high - v + Math.abs(u) / 3, 3 - (i % 2), 2, SOIL[i % 3]); }
  px(-2, -high + 2, 4, 2, FIRE); px(-1, -high + 2, 2, 1, LAMP); // she glows through the crack on top
}
/** Before him on the floor: the furrow he leaves behind under it, and the hole he comes out of. */
export function drawFurrow(cam: number): void {
  const h = W.hero, K = h?.state === 'move' ? h.move?.burrow : undefined; if (!h || !K || h.mt < K.down) return; if (F.cast !== h.cast) Object.assign(F, { cast: h.cast, x: h.x, y: h.y });
  const out = h.mt - K.up, a = out > 0 ? clamp(1 - out / 0.22, 0, 1) : 1; if (!a) return; g.globalAlpha = a * 0.85;
  const n = Math.ceil(Math.hypot(h.x - F.x, h.y - F.y) / 7); for (let i = 0; i < n; i++) { const q = i / n, x = Math.round(F.x + (h.x - F.x) * q - cam), y = Math.round(F.y + (h.y - F.y) * q); px(x - 5, y - 2 - (i % 2), 9, 3, SOIL[1]); px(x - 4, y - 3 - (i % 2), 6, 1, SOIL[0]); px(x - 3, y + 1, 6, 1, SOIL[2]); }
  if (out > 0) for (let i = 0; i < 12; i++) { const s = (i / 11) * 2 - 1, x = Math.round(h.x - cam + s * 30), v = Math.round((1 - s * s) * 46 * clamp(out / 0.08, 0, 1) * (0.6 + ((i * 7) % 5) / 10)); px(x - 2, Math.round(h.y) - v, 4, Math.max(3, Math.round(v * 0.35)), SOIL[i % 3]); if (i % 3 === 1) px(x - 1, Math.round(h.y) - v - 4, 2, 4, FIRE); }
  g.globalAlpha = 1;
}
const F = { cast: -1, x: 0, y: 0 };
