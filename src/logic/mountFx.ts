// What 火花 throws about her with him on her back (BACKLOG 333, docs/ART.md 火花落地（333：骑乘）): dust under her, sparks off her claws and teeth, the ring a stamp leaves, the roll of fire out of her mouth, the floor torn up behind a charge.
import { W } from './state';
import { dust } from './fx';
import { rnd } from './util';
import type { Hero } from './types';

const FIRE = '#ff8a2a', LAMP = '#ffb347', CORE = '#fff6d8', RED = '#c8322a', MIX = [RED, FIRE, LAMP, CORE];
const ember = (x: number, y: number, z: number, vx: number, vz: number, i: number, life = 0.3): void => { W.parts.push({ t: 'ember', x, y, z, vx, vz, life, max: life, size: i % 3 ? 2 : 3, col: MIX[i % 4] }); };
/** Her claw (0), her tail (1: behind him too), her teeth (2). */
export function clawFx(h: Hero, which: 0 | 1 | 2): void {
  if (which === 1) { for (const u of [-64, -44, -24, 10, 28]) dust(h.x + h.face * u, h.y + rnd(-3, 3), 1); return; }
  const x = h.x + h.face * (which ? 66 : 58); for (let i = 0; i < 6; i++) ember(x + rnd(-6, 6), h.y, h.z + rnd(12, which ? 40 : 30), h.face * rnd(40, 120), which ? rnd(-20, 80) : -rnd(20, 90), i, 0.25); if (!which) dust(x, h.y, 3);
}
export function stampRing(h: Hero, r: number): void { W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 8, vr: (r - 8) / 0.18, life: 0.2, max: 0.2, col: LAMP }); for (let i = 0; i < 6; i++) dust(h.x + (i - 2.5) * 14, h.y + rnd(-3, 3), 1); }
/** 龙息: as it leaves her mouth; the roll itself is the drawing's (render/mount.ts). */
export function breathRoll(h: Hero, far: number): void { for (let i = 0; i < 16; i++) { const q = i / 16; ember(h.x + h.face * (30 + q * (far - 30)), h.y + rnd(-8, 8), h.z + 20 + rnd(-10, 14), h.face * rnd(60, 180), rnd(0, 90), i, 0.3 + 0.15 * q); } }
/** 龙骑冲锋, a step: the floor behind her. */
export function chargeWake(h: Hero): void { if (rnd(0, 1) < 0.5) dust(h.x - h.face * rnd(10, 34), h.y + rnd(-3, 3), 2); for (let i = 0; i < 2; i++) ember(h.x - h.face * rnd(10, 36), h.y, h.z + rnd(2, 30), -h.face * rnd(30, 120), rnd(0, 50), i); }
