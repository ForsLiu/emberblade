// Projectiles and area attacks: sword wave, ground slam, imp bombs, boss shock ring.
import { random } from './rng';
import { G, ROOM } from './consts';
import { W, sfx } from './state';
import { rnd, clamp } from './util';
import { arcFx, dbgPush, dust, shake, stop } from './fx';
import { hitTarget } from './combat';
import { blastHits, land, ringDist, smashSpot } from './warnings';
import type { SlamSpec, WaveSpec } from './data';
import type { Actor, BombProj, Facing, Mon, RingProj } from './types';

/** The hero move that spawned a projectile, for damage stats. */
const srcKey = (e: object): string => (e === W.hero && W.hero.mkey) || 'other';

export function spawnWaveP(e: Facing, w: WaveSpec): void {
  W.projs.push({ isProj: true, k: 'wave', x: e.x + e.face * 16, y: e.y, z: 16, vx: e.face * w.speed, face: e.face, life: w.range / w.speed, h: w, hit: new Set(), t: 0, src: srcKey(e) });
  arcFx(e.x + e.face * 6, e.y, e.z + 22, e.face, 24, 1.0, -0.7, '#ffcf8a'); sfx('skill');
}
export function doSlam(e: Actor, s: SlamSpec): void {
  shake(6); sfx('slam'); stop(0.08); dust(e.x, e.y, 14);
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 6, vr: 260, life: 0.35, max: 0.35, col: '#ffb347' });
  dbgPush(e.x - s.range, e.x + s.range, e.y, s.depth, 0, 30, 0, 0.25);
  for (const m of W.ents) if (!m.dead && Math.abs(m.x - e.x) < s.range && Math.abs(m.y - e.y) < s.depth && m.z < 30) hitTarget(e, m, { mult: s.mult, knock: 80, lift: s.lift, stun: 0.6, stop: 0.1, heavy: s.heavy }, e.x);
  if (s.wave) for (const d of [-1, 1]) W.projs.push({ isProj: true, k: 'gwave', x: e.x + d * 20, y: e.y, z: 0, vx: d * s.wave.speed, face: d, life: s.wave.range / s.wave.speed, h: { mult: s.wave.mult, knock: 70, lift: 150, stun: 0.5 }, hit: new Set(), t: 0, src: srcKey(e) });
}
/** Lobs a bomb at the hero's spot (±aim); it lands on its marker exactly `flight` s later (BACKLOG 19). */
export function throwBomb(e: Mon): void {
  const A = W.D.monsters.imp.attacks.throw, h = W.hero!, T = A.flight, z0 = 20, x0 = e.x + e.face * 4;
  const tx = clamp(h.x + rnd(-A.aim[0], A.aim[0]), 20, ROOM.w - 20), ty = clamp(h.y + rnd(-A.aim[1], A.aim[1]), ROOM.top, ROOM.bot);
  W.projs.push({ isProj: true, k: 'bomb', x: x0, y: e.y, z: z0, vx: (tx - x0) / T, vy: (ty - e.y) / T, vz: (0.5 * G * T * T - z0) / T, tx, ty, t: 0, T, atk: e.atk }); sfx('swing');
}
/** Imp close-range move: a bomb slammed down in front of it, exploding after the fuse (BACKLOG 18). */
export function smashBomb(e: Mon): void {
  const S = W.D.monsters.imp.attacks.smash, tx = smashSpot(e);
  W.projs.push({ isProj: true, k: 'bomb', x: tx, y: e.y, z: 0, vx: 0, vy: 0, vz: 0, tx, ty: e.y, t: 0, T: S.fuse, atk: e.atk, fuse: true }); sfx('slam'); dust(tx, e.y, 4);
}
export function bossRing(e: Mon): void {
  const R = W.D.monsters.boss.attacks.stomp.ring;
  W.projs.push({ isProj: true, k: 'ring', x: e.x, y: e.y, r: R.start, max: R.max, sp: R.speed, hitHero: false, atk: e.atk, t: 0 }); shake(7); sfx('slam'); dust(e.x, e.y, 14);
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 8, vr: 300, life: 0.3, max: 0.3, col: '#ffd27a' });
}
function explode(p: BombProj): void {
  const hero = W.hero;
  shake(3); sfx('boom');
  for (let i = 0; i < 14; i++) W.parts.push({ t: 'spark', x: p.x, y: p.y, z: 4, vx: rnd(-90, 90), vz: rnd(40, 160), life: 0.4, max: 0.4, size: rnd(2, 3), col: random() < 0.5 ? '#ffb347' : '#ff5a2a', g: 400 });
  for (let i = 0; i < 8; i++) W.parts.push({ t: 'smoke', x: p.x + rnd(-10, 10), y: p.y, z: rnd(2, 14), vx: rnd(-20, 20), vz: rnd(10, 30), life: 0.7, max: 0.7, size: rnd(4, 7), col: '#3b3340' });
  W.parts.push({ t: 'ringfx', x: p.x, y: p.y, z: 0, r: 4, vr: 160, life: 0.22, max: 0.22, col: '#ffb347' });
  const B = W.D.monsters.imp.bomb;
  dbgPush(p.x - B.radius, p.x + B.radius, p.y, B.depth, 0, B.height, 1, 0.25);
  if (hero && !hero.dead && blastHits(p.x, p.y, hero)) hitTarget({ team: 1, atk: p.atk }, hero, B.hit, p.x);
}
/** The ring hits a grounded hero once, when its edge passes within `width` px of their feet. */
function updateRing(p: RingProj): void {
  const hero = W.hero, R = W.D.monsters.boss.attacks.stomp;
  if (!p.hitHero && hero && !hero.dead && hero.z < R.ring.height && Math.abs(ringDist(p.x, p.y, hero.x, hero.y) - p.r) < R.ring.width) { p.hitHero = true; hitTarget({ team: 1, atk: p.atk }, hero, R.hit ?? {}, p.x); }
}

export function updateProjs(dt: number): void {
  for (const p of W.projs) {
    p.t += dt;
    if (p.k === 'wave' || p.k === 'gwave') {
      p.x += p.vx * dt;
      if (p.k === 'wave' && random() < 0.7) W.parts.push({ t: 'ember', x: p.x - p.face * rnd(4, 14), y: p.y, z: p.z + rnd(-8, 8), vx: -p.face * 20, vz: rnd(-10, 10), life: 0.3, max: 0.3, size: 2, col: random() < 0.5 ? '#ffb347' : '#ffe2b0' });
      if (p.k === 'gwave' && random() < 0.6) W.parts.push({ t: 'spark', x: p.x + rnd(-4, 4), y: p.y, z: 0, vx: 0, vz: rnd(60, 140), life: 0.25, max: 0.25, size: 2, col: '#ffb347', g: 300 });
      for (const m of W.ents) {
        if (m.dead || p.hit.has(m)) continue;
        if (Math.abs(m.x - p.x) < 14 + m.w / 2 && Math.abs(m.y - p.y) < (p.k === 'wave' ? 18 : 22) && m.z < (p.k === 'wave' ? p.z + 18 : 14)) { p.hit.add(m); hitTarget(W.hero!, m, p.h, p.x - p.face * 40, p.src); }
      }
      if (p.t >= p.life || p.x < 4 || p.x > ROOM.w - 4) p.dead = true;
    } else if (p.k === 'bomb' && p.fuse) {
      if (p.t >= p.T) { p.dead = true; explode(p); }
    } else if (p.k === 'bomb') {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= G * dt; p.z = Math.max(0, p.z + p.vz * dt);
      // it goes off exactly `flight` s after the throw, on its marker (BACKLOG 19)
      if (p.t >= p.T - 1e-9) { p.dead = true; land(p); explode(p); }
    } else if (p.k === 'ring') {
      updateRing(p);
      // it checks once more at exactly `max`, so its reach is max + width, as the warning shows
      if (p.r >= p.max) p.dead = true; else p.r = Math.min(p.max, p.r + p.sp * dt);
    }
  }
}
