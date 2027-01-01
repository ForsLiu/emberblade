// What 火花's fire and teeth look like as they land (BACKLOG 324, docs/ART.md 龙火: lamp orange, white inside, an edge of 龙红). She herself: render/pet.ts.
import { W } from './state';
import { burst, dust } from './fx';
import { rnd } from './util';
import type { Hero, Mon } from './types';

const FIRE = '#ff8a2a', LAMP = '#ffb347', CORE = '#fff6d8', RED = '#c8322a', MIX = [RED, FIRE, LAMP, CORE];
/** Fire out before him, `far` px, `k` times as much. */
export function breathFx(h: Hero, far: number, k = 1): void {
  for (let i = 0; i < 9 * k; i++) { const q = rnd(0, 1); W.parts.push({ t: 'ember', x: h.x + h.face * (18 + q * (far - 18)), y: h.y + rnd(-7, 7), z: h.z + 24 + rnd(-1, 1) * (4 + 14 * q), vx: h.face * rnd(60, 170), vz: rnd(5, 55), life: 0.3, max: 0.3, size: i % 3 ? 2 : 3, col: MIX[i % 4] }); }
  for (let i = 0; i < 2; i++) W.parts.push({ t: 'smoke', x: h.x + h.face * rnd(far * 0.6, far), y: h.y, z: h.z + rnd(30, 44), vx: h.face * rnd(5, 30), vz: rnd(14, 34), life: 0.5, max: 0.5, size: rnd(3, 5), col: '#4a3a3a' });
}
/** One breath of the fire from above: it runs out over the floor to where it reaches. */
export function pillarFx(f: { x: number; y: number }, r: number): void {
  W.parts.push({ t: 'ringfx', x: f.x, y: f.y, z: 0, r: 6, vr: (r - 6) / 0.16, life: 0.18, max: 0.18, col: FIRE });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + rnd(0, 0.5); W.parts.push({ t: 'ember', x: f.x + Math.cos(a) * 6, y: f.y + Math.sin(a) * 3, z: 3, vx: Math.cos(a) * r * 3, vz: rnd(20, 90), life: 0.28, max: 0.28, size: i % 3 ? 2 : 3, col: MIX[i % 4] }); }
}
/** Her teeth; as his shield, a mouthful of fire. */
export function biteFx(h: Hero, m: Mon, fire: boolean): void {
  const z = m.z + m.h * 0.55; if (fire) { breathFx(h, Math.min(60, Math.abs(m.x - h.x) + 10), 0.6); burst(m.x, m.y, z, 6, FIRE, 100, 0.3, 3); return; }
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) W.parts.push({ t: 'spark', x: m.x + (i - 1.5) * 4, y: m.y, z: z + s * (9 - Math.abs(i - 1.5) * 2), vx: 0, vz: -s * 90, life: 0.12, max: 0.12, size: 3, col: i % 2 ? CORE : LAMP, g: 0 }); // (two rows of them, shut)
  burst(m.x, m.y, z, 5, RED, 90, 0.25, 2);
}
/** A drill's blow (BACKLOG 325): sparks wound about it as far as it reaches; the one that ends the three, a burst of fire off the point. */
export function drillFx(h: Hero, K: { box: readonly number[]; heavy?: boolean }): void {
  const far = K.box[1], a0 = rnd(0, Math.PI * 2); for (let i = 0; i < 8; i++) { const u = i / 7, a = a0 + u * 7; W.parts.push({ t: 'spark', x: h.x + h.face * (22 + u * (far - 22)), y: h.y + Math.cos(a) * 3, z: h.z + 21 + Math.sin(a) * (8 - 5 * u), vx: h.face * 60, vz: Math.cos(a) * 110, life: 0.14, max: 0.14, size: i % 3 ? 2 : 3, col: MIX[i % 4], g: 0 }); }
  if (K.heavy) { burst(h.x + h.face * far, h.y, h.z + 21, 14, FIRE, 160, 0.35, 3); burst(h.x + h.face * far, h.y, h.z + 21, 8, CORE, 120, 0.25, 2); dust(h.x, h.y, 5); }
}
/** She has come down on somebody. */
export function landFx(m: Mon): void { dust(m.x, m.y, 7); burst(m.x, m.y, m.z + m.h * 0.5, 9, CORE, 140, 0.25, 2); burst(m.x, m.y, m.z + m.h * 0.5, 9, FIRE, 110, 0.35, 3); W.parts.push({ t: 'ringfx', x: m.x, y: m.y, z: 0, r: 6, vr: 170, life: 0.2, max: 0.2, col: RED }); }
