// 双枪客's three of chapter two (BACKLOG 216, SPEC M8 枪手技能总表, docs/CLASS.md 双枪客, docs/ART.md 枪手的技能特效): 枪舞 (turning, a ring of
// fire round him, a last blow that throws them off), 双枪连射 (a gun ahead and one behind as he runs), 致命一枪 (held to aim by
// logic/draw.ts, let go one bullet). What each kind of bullet does is logic/ammo.ts. Numbers: data/skills.json.
import { W, sfx } from './state';
import { rnd } from './util';
import { dust, shake } from './fx';
import { meleeHits } from './combat';
import { bigOf } from './pace';
import { blowAt } from './grenade';
import { flash, SHELL, tint } from './gunner';
import { ammoCol } from './ammo';
import { aimedFull } from './pistolGear';
import type { Box, MeleeHit, MoveSpec } from './data';
import type { Actor, Hero, WaveProj } from './types';

const GOLD = '#ffd36b', STAR = '#fff6d8', FIRE = '#ff8a2a';
/** 枪舞 turns so many times round a second: the picture (render/gunner.ts) and the fire of each shot. */
export const SPINS = 3.4;

/** `multi` with `back`: a bullet ahead and one behind, each its own; nobody takes both. */
export function bothWays(e: Hero, m: NonNullable<MoveSpec['multi']>): void {
  const got = new Set<Actor>(), b = m.box; meleeHits(e, m, true, got);
  meleeHits(e, { ...m, box: [-b[1], -b[0], b[2], b[3], b[4]] as Box }, true, got);
}
/** One tick of 枪舞 or 双枪连射, as it looks and sounds, and the 手雷 it sets off. False: another move. */
export function twinTick(e: Hero, d: MoveSpec): boolean {
  const m = d.multi!; if (d.runs) { runShot(e, m.box); return true; }
  if (e.mkey !== 'gunDance') return false;
  blowAt(e, m.box); const a = e.mt * SPINS * Math.PI * 2, big = bigOf(e), col = tint() ?? FIRE;
  for (const q of [a, a + Math.PI]) line(e, Math.cos(q), Math.sin(q) * 0.4, 30, m.box[1] - 20, 27);
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y - 24, z: 0, r: 26, vr: 90 * big, life: 0.13, max: 0.13, col });
  shell(e, 1); sfx('gun'); return true;
}
/** A shot either way out of the two level guns. */
function runShot(e: Hero, b: Box): void {
  blowAt(e, b); blowAt({ x: e.x, y: e.y, z: e.z, face: -e.face } as Hero, b);
  for (const f of [1, -1]) { line(e, f * e.face, 0, 24, b[1] - 20, 25); muzzle(e, f * e.face, 24, 25); }
  shell(e, 1); shell(e, -1); if (Math.abs(e.vx) > 40) dust(e.x - e.face * 6, e.y, 1); sfx('gun');
}
/** A short bright dash out from (`from` px that way) toward `to`, two more after it, in the colour of the kind loaded. */
function line(e: Hero, ux: number, uy: number, from: number, to: number, z: number): void {
  const life = 0.13, v = (to - from) / life; for (let i = 0; i < 3; i++) W.parts.push({ t: 'spark', x: e.x + ux * (from - i * 7), y: e.y + uy * (from - i * 7), z: e.z + z, vx: ux * v, vy: uy * v, vz: 0, life, max: life, size: i ? 2 : 3, col: i ? tint() ?? GOLD : STAR, g: 0 });
}
function muzzle(e: Hero, way: number, x: number, z: number): void { W.parts.push({ t: 'muzzle', x: e.x + way * x, y: e.y, z: e.z + z, face: way, vx: 0, vz: 0, life: 0.05, max: 0.05, size: 6, col: tint() ?? FIRE }); }
function shell(e: Hero, way: number): void { W.parts.push({ ...SHELL, life: 0.5, max: 0.5, face: e.face, x: e.x + way * e.face * 8, y: e.y, z: e.z + 26, vx: rnd(-50, 50), vz: rnd(40, 100) }); }
/** 枪舞's last: both guns knocked out to the sides, everyone about thrown off. */
export function danceOut(e: Hero, h: MeleeHit): void {
  const r = h.box[1], life = 0.2, col = tint() ?? FIRE;
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: r * 0.35, vr: (r * 0.65) / life, life, max: life, col }, { t: 'ringfx', x: e.x, y: e.y, z: 2, r: r * 0.2, vr: (r * 0.7) / life, life, max: life, col: STAR });
  for (const f of [1, -1]) { muzzle(e, f, 26, 25); for (let i = 0; i < 6; i++) W.parts.push({ t: 'spark', x: e.x + f * 26, y: e.y, z: e.z + 25, vx: f * rnd(160, 340), vy: rnd(-60, 60), vz: rnd(-60, 90), life: 0.2, max: 0.2, size: 2 + (i % 2), col: i % 3 ? col : STAR, g: 0 }); }
  dust(e.x, e.y, 10); sfx('gunHeavy');
}

/** How high he holds it, down on his knee, px: where the line he aims along runs too (render/gunner.ts drawAim). */
const LOW = 17;
/** 致命一枪 (BACKLOG 216) leaves the gun as bullet `p`; `full`: aimed full. */
export function snipeOut(e: Hero, p: WaveProj, full: boolean): void {
  p.look = 'snipe'; p.z = LOW; if (full) { p.full = true; aimedFull(e.cast); }
  flash(e, full ? 13 : 9, [24, LOW]); dust(e.x - e.face * 8, e.y, full ? 8 : 4); shake(full ? 5 : 3); sfx('snipe');
}
/** Its thin straight line, left behind it a step at a time. */
export function snipeTrail(p: WaveProj, dx: number): void {
  const life = p.full ? 0.26 : 0.16, col = (p.extra ? ammoCol(p.ammo?.[0]) : tint()) ?? STAR, y = p.y;
  W.parts.push({ t: 'streak', x: p.x - dx - p.face, y, z: p.z, x1: p.x, life, max: life, col, halo: col }); if (p.full) W.parts.push({ t: 'streak', x: p.x - dx - p.face, y, z: p.z + 1, x1: p.x, life: life * 0.6, max: life * 0.6, col: STAR });
}
