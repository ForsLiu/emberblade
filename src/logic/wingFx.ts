// What 火花's wings throw about them (BACKLOG 332, docs/ART.md 火花落地（332：翼形）): sparks beaten down, the tail of fire of 俯冲 and its ring, the two lines off the wings' tips in 空中冲刺.
import { W } from './state';
import { dust } from './fx';
import { rnd } from './util';
import type { Hero } from './types';

const FIRE = '#ff8a2a', LAMP = '#ffb347', CORE = '#fff6d8', RED = '#c8322a', MIX = [RED, FIRE, LAMP, CORE];
const ember = (x: number, y: number, z: number, vx: number, vz: number, i: number, life = 0.3): void => { W.parts.push({ t: 'ember', x, y, z, vx, vz, life, max: life, size: i % 3 ? 2 : 3, col: MIX[i % 4] }); };
/** One beat of both: down (`way` 1) or back. */
export function flapFx(h: Hero, way: 1 | -1): void { for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; ember(h.x + s * rnd(8, 26), h.y, h.z + rnd(18, 34), way > 0 ? s * rnd(10, 50) : -h.face * rnd(60, 160), way > 0 ? -rnd(60, 150) : rnd(-20, 30), i); } if (h.z < 8) dust(h.x, h.y, 5); }
/** 俯冲, each step: fire left along the way he comes. */
export function diveFx(h: Hero): void { for (let i = 0; i < 4; i++) ember(h.x - h.face * rnd(4, 20), h.y, h.z + rnd(16, 42), -h.face * rnd(20, 90), rnd(20, 90), i, 0.35); }
export function landRing(h: Hero, r: number): void {
  W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 8, vr: (r - 8) / 0.18, life: 0.2, max: 0.2, col: FIRE });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; ember(h.x + Math.cos(a) * 10, h.y + Math.sin(a) * 4, 3, Math.cos(a) * r * 3, rnd(40, 130), i, 0.35); }
}
export function wakeFx(h: Hero): void { for (const z of [14, 46]) for (let i = 0; i < 2; i++) ember(h.x - h.face * rnd(12, 26), h.y, h.z + z + rnd(-2, 2), -h.face * rnd(30, 90), rnd(-8, 8), i + 1, 0.28); }
