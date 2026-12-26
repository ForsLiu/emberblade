// The 枪手's 重火器 (BACKLOG 205, docs/CLASS.md 重炮手): what 加农炮's shell does where it ends, the fire of 火焰喷射器, 星光炮's light (BACKLOG 214;
// its charge is logic/draw.ts, 加特林 logic/gatling.ts, 迫击炮 logic/barrage.ts). Their
// numbers are in data/skills.json; the shell flies as the other bullets do (logic/projectiles.ts). Each time one fires it heats 重炮手 up (logic/heat.ts).
import { W, sfx } from './state';
import { random } from './rng';
import { rnd } from './util';
import { burst, dust, shake } from './fx';
import { blast } from './blast';
import { fireFx } from './machines';
import { bigOf } from './pace';
import { heatFire } from './heat';
import { lickFloor, shellHeat, shellSkip } from './cannonGear';
import { armStrikes, mouthAt } from './exosuit';
import type { MeleeHit, MoveSpec } from './data';
import type { Hero, Mon, WaveProj } from './types';

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', SMOKE = '#5a5a68';
/** Height and distance in front of the hero of 加农炮's mouth, on the shoulder, and of 火焰喷射器's nozzle, px. */
export const MOUTH = { x: 34, z: 30 }, NOZZLE = { x: 24, z: 21 };

/** 加农炮 goes off: a big mouthful of fire, the dust the kick throws up behind. */
export function shellOut(e: Hero): void {
  const at = mouthAt(MOUTH), x = e.x + e.face * at.x, z = e.z + at.z;
  W.parts.push({ t: 'spark', x, y: e.y, z, vx: 0, vz: 0, life: 0.05, max: 0.05, size: armStrikes() ? 19 : 13, col: FIRE }, { t: 'spark', x, y: e.y, z, vx: 0, vz: 0, life: 0.05, max: 0.05, size: armStrikes() ? 9 : 6, col: GOLD });
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'smoke', x: x + e.face * rnd(0, 8), y: e.y, z: z + rnd(-3, 4), vx: e.face * rnd(10, 50), vz: rnd(4, 20), life: 0.5, max: 0.5, size: rnd(3, 6), col: SMOKE });
  burst(x, e.y, z, 8, LAMP, 120, 0.18, 2); dust(e.x - e.face * 8, e.y, 7); shake(4); sfx('cannon'); heatFire(e, e.mkey, shellHeat(e.mkey, e.move));
}
/** A shell's flight ends, in `m` or nowhere: it goes off (once). Any other bullet: nothing. */
export function shellBlow(p: WaveProj, m?: Mon): void {
  const L = p.h.boom; if (!L) return;
  const big = p.big ?? 1; shake(4); sfx('boom'); fireFx(p.x, p.y, L.r * big);
  blast(p, L, { big, src: p.src, cast: p.cast, ...(m ? { on: m, from: p.x - p.face * 40, knock: p.h.knock } : {}) }); shellSkip(p);
}

/** One tick of 火焰喷射器: sparks and smoke off the tongue (render/gunner.ts draws it), a breath of wind. False: another move. */
export function flameTick(e: Hero, d: MoveSpec): boolean {
  if (d.multi?.status !== 'burn') return false;
  heatFire(e, e.mkey); lickFloor(e);
  const at = mouthAt(NOZZLE), dz = at.z - NOZZLE.z, far = d.multi.box[1] - at.x, x = (): number => e.x + e.face * (at.x + random() * far);
  for (let i = 0; i < 4; i++) W.parts.push({ t: 'ember', x: x(), y: e.y + rnd(-6, 6), z: Math.max(1, e.z + dz + rnd(8, 34)), vx: e.face * rnd(20, 80), vz: rnd(15, 50), life: 0.35, max: 0.35, size: 2, col: i % 2 ? FIRE : GOLD });
  for (let i = 0; i < 2; i++) W.parts.push({ t: 'smoke', x: x(), y: e.y, z: e.z + dz + rnd(26, 40), vx: e.face * rnd(5, 30), vz: rnd(14, 34), life: 0.6, max: 0.6, size: rnd(3, 6) * Math.min(2, bigOf(e)), col: SMOKE });
  sfx('flame'); return true;
}

/** 星光炮 lets go (BACKLOG 214): a column of starlight out past the edge of the picture, stardust along it, the kick back in the dust. */
export function starOut(e: Hero, h: MeleeHit): void {
  const x = e.x + e.face * MOUTH.x, z = e.z + MOUTH.z, k = h.box[2] / W.D.skills.starCannon.release!.beam!.box[2], /* as deep, so tall: 天降重装's, 闷雷's (BACKLOG 221) */ STAR = '#fff6d8';
  W.parts.push({ t: 'beam', x, y: e.y, z, face: e.face, h: 30 * k, w: h.box[2] * 2, life: 0.34, max: 0.34, col: STAR });
  for (let i = 0; i < 30; i++) W.parts.push({ t: 'ember', x: x + e.face * rnd(0, 440), y: e.y, z: z + rnd(-20, 20) * k, vx: e.face * rnd(30, 120), vz: rnd(-14, 26), life: rnd(0.3, 0.7), max: 0.7, size: i % 4 ? 1 : 2, col: i % 3 ? STAR : GOLD });
  dust(e.x - e.face * 10, e.y, 10); shake(7); sfx('starBeam');
}
