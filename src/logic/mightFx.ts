// What 龙威 throws about it (BACKLOG 334, docs/ART.md 龙威（334）): cinders where something was burnt up, the shield's foot in the floor, its fire and the shove, the wind with sparks in it, the floor broken under two paws. The rest is drawn: render/might.ts.
import { W } from './state';
import { burst, dust } from './fx';
import { rnd } from './util';
import type { Hero } from './types';

const FIRE = '#ff8a2a', LAMP = '#ffb347', CORE = '#fff6d8', RED = '#c8322a', MIX = [RED, FIRE, LAMP, CORE], ASH = '#4a3a3a', STONE = ['#8a6a4a', '#6b4a2f', '#3f2b20'];
const ember = (x: number, y: number, z: number, vx: number, vz: number, i: number, life = 0.3): void => { W.parts.push({ t: 'ember', x, y, z, vx, vz, life, max: life, size: i % 3 ? 2 : 3, col: MIX[i % 4] }); };
/** Something that flew at him is ashes. */
export function burntFx(x: number, y: number, z: number): void {
  burst(x, y, z, 8, LAMP, 90, 0.25, 2); for (let i = 0; i < 6; i++) W.parts.push({ t: 'smoke', x: x + rnd(-4, 4), y, z: z + rnd(-4, 4), vx: rnd(-14, 14), vz: rnd(-30, -8), life: 0.5, max: 0.5, size: rnd(2, 4), col: ASH });
}
export function plantFx(h: Hero): void { const x = h.x + h.face * 20; dust(x, h.y, 8); for (let i = 0; i < 6; i++) W.parts.push({ t: 'spark', x, y: h.y, z: 2, vx: (i - 2.5) * 34, vz: rnd(60, 130), life: 0.4, max: 0.4, size: 3, col: STONE[i % 3], g: 500 }); }
/** Each time its fire strikes. */
export function wallFx(h: Hero, far: number): void { for (let i = 0; i < 9; i++) ember(h.x + h.face * rnd(12, far), h.y + rnd(-9, 9), rnd(2, 20), h.face * rnd(0, 30), rnd(60, 150), i, 0.35); }
export function shoveFx(h: Hero, far: number): void { dust(h.x + h.face * 24, h.y, 7); for (let i = 0; i < 18; i++) ember(h.x + h.face * rnd(20, 40), h.y + rnd(-8, 8), rnd(4, 46), h.face * rnd(1.2, 3.2) * far, rnd(0, 60), i, 0.32); burst(h.x + h.face * 34, h.y, 24, 8, CORE, 130, 0.2, 2); }
/** The wind runs out before him `far` px and, weaker, `back` px behind. */
export function gustFx(h: Hero, far: number, back: number): void {
  for (let i = 0; i < 16; i++) ember(h.x + h.face * rnd(14, 50), h.y + rnd(-24, 24), h.z + rnd(4, 46), h.face * rnd(1.4, 2.8) * far, rnd(-10, 50), i, 0.4);
  for (let i = 0; i < 5; i++) ember(h.x - h.face * rnd(12, 30), h.y + rnd(-18, 18), h.z + rnd(6, 40), -h.face * rnd(1.2, 2.4) * back, rnd(0, 40), i, 0.3);
  if (h.z < 20) for (let i = 0; i < 6; i++) dust(h.x + h.face * (20 + i * far / 7), h.y + rnd(-16, 16), 2);
}
export function stampFx(h: Hero, far: number): void {
  for (let i = -6; i <= 6; i++) { const x = h.x + (i / 6) * far; dust(x, h.y + rnd(-10, 10), 2); W.parts.push({ t: 'spark', x, y: h.y + rnd(-14, 14), z: 2, vx: i * 9, vz: rnd(110, 210), life: 0.5, max: 0.5, size: 4 - (Math.abs(i) >> 1 > 1 ? 1 : 0), col: STONE[(i + 6) % 3], g: 620 }); ember(x, h.y, 3, i * 8, rnd(40, 130), i + 6, 0.35); }
}
