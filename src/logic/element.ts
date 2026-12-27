// 火球 and 冰锥 (BACKLOG 250, SPEC M9 7., docs/CLASS.md 元素师): what the two skills have in the air, each going on by itself once it is
// out (logic/projectiles.ts steps them). No 元素反应 yet (BACKLOG 252). Numbers: `ball` and `darts` in data/skills.json.
import { sfx, W } from './state';
import { ROOM } from './consts';
import { rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { hitTarget } from './combat';
import { blast } from './blast';
import { strikeSpots } from './choice';
import { strikable } from './props';
import { bigOf } from './pace';
import type { MoveSpec } from './data';
import type { BallProj, DartProj, Hero, Mon } from './types';

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', STAR = '#fff6d8', SMOKE = '#3b3340', ICE = '#bcd7ff';
/** Where they leave the 法杖, px in front; how high the ball and the icicles fly. */
const TIP = 16, BALL_Z = 24, DART_Z = 22;
/** How long the floor stays scorched where a 火球 went off, s (the drawing). */
export const SCORCH = 0.9;
/** The hero's side of a blow in flight: thrown on the way it flies. */
const BEHIND = 40;

/** Each step of a move with either: its time come, it is out. */
export function elementMove(e: Hero, d: MoveSpec, t: number): void {
  const { ball: B, darts: D } = d; if ((!B && !D) || e.hitDone.has(-1) || t < (B ?? D)!.t) return;
  e.hitDone.add(-1); const by = { isProj: true, x: e.x + e.face * TIP, y: e.y, x0: e.x, from: e.x, face: e.face, t: 0, src: e.mkey ?? 'other', cast: e.cast, big: bigOf(e) } as const;
  if (B) { W.projs.push({ ...by, k: 'ball', z: e.z + BALL_Z, B, out: null }); burst(by.x, e.y, e.z + BALL_Z, 6, LAMP, 70, 0.25, 2); sfx('fireball'); }
  if (D) { for (let i = 0; i < D.n; i++) W.projs.push({ ...by, k: 'dart', z: e.z + DART_Z, vy: (i - (D.n - 1) / 2) * D.spread * D.speed, D, hit: new Set() }); burst(by.x, e.y, e.z + DART_Z, 6, ICE, 80, 0.25, 2); sfx('icicle'); }
}

/** Those `p` touches between `x0` (where it was) and where it is now, within `r` px, `depth` px off its row, lower than `top`: the nearest to where it was first. */
function met(p: { x: number; y: number }, x0: number, r: number, depth: number, top: number): Mon[] {
  const lo = Math.min(x0, p.x) - r, hi = Math.max(x0, p.x) + r; dbgPush(lo, hi, p.y, depth, 0, top, 0, 0.04);
  return W.ents.filter((m) => !m.dead && !m.remove && m.state !== 'spawn' && strikable(m) && m.x + m.w / 2 >= lo && m.x - m.w / 2 <= hi && Math.abs(m.y - p.y) < depth && m.z < top).sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0));
}
const spent = (p: BallProj | DartProj, range: number): boolean => Math.abs(p.x - p.x0) >= range * p.big || p.x < 4 || p.x > ROOM.w - 4;

/** 火球, slow along its row: it goes off on the first it meets, or where its way ends; then only the scorched floor is left. */
export function updateBall(p: BallProj, dt: number): void {
  if (p.out !== null) { p.out += dt; if (p.out >= SCORCH) p.dead = true; return; }
  const B = p.B, x0 = p.from ?? p.x; p.from = undefined; p.x += p.face * B.speed * dt;
  const m = met(p, x0, B.r * p.big, B.depth * p.big, B.top * p.big)[0]; if (!m && !spent(p, B.range)) return;
  p.out = 0; fireball(p.x, p.y, B.blast.r * p.big); shake(4); sfx('boom');
  blast(p, B.blast, { big: p.big, src: p.src, cast: p.cast, ...(m ? { on: m, from: p.x - p.face * BEHIND, knock: B.blast.knock } : {}) });
}
/** A lump of lamp orange opening, black smoke, a ring as wide as it strikes. */
function fireball(x: number, y: number, r: number): void {
  for (let i = 0; i < 7; i++) W.parts.push({ t: 'smoke', x: x + rnd(-16, 16), y, z: rnd(18, 38), vx: rnd(-24, 24), vz: rnd(18, 40), life: 0.6, max: 0.6, size: rnd(4, 7), col: SMOKE });
  W.parts.push({ t: 'ringfx', x, y, z: 0, r: 6, vr: (r - 6) / 0.18, life: 0.2, max: 0.2, col: LAMP });
  // a solid lump: laid out like the seeds of a sunflower, the outer fire first, its heart last
  for (const [n, col, size, out, life] of [[26, FIRE, 12, 0.56, 0.2], [16, LAMP, 11, 0.38, 0.17], [7, GOLD, 9, 0.2, 0.13]] as const)
    for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n) * r * out; W.parts.push({ t: 'spark', x: x + Math.cos(a) * q, y, z: 20 + Math.sin(a) * q * 0.7, vx: Math.cos(a) * 40, vz: 24 + Math.sin(a) * 20, life, max: life, size, col }); }
  for (let i = 0; i < 14; i++) W.parts.push({ t: 'spark', x, y, z: 8, vx: rnd(-r * 2.4, r * 2.4), vz: rnd(50, 190), life: 0.4, max: 0.4, size: rnd(2, 4), col: i % 3 ? FIRE : LAMP, g: 460 });
  dust(x, y, 6);
}

/** 冰锥, one of them: through everybody on its way, once each; it breaks a little shorter each time. */
export function updateDart(p: DartProj, dt: number): void {
  const D = p.D, x0 = p.from ?? p.x; p.from = undefined; p.x += p.face * D.speed * dt; p.y += p.vy * dt;
  const depth = D.depth * p.big, top = D.top * p.big;
  for (const m of met(p, x0, 6, depth, top)) {
    if (p.hit.has(m)) continue; p.hit.add(m); hitTarget(W.hero!, m, p.hit.size > 1 ? { ...D, stop: 0 } : D /* one stop a dart */, p.x - p.face * BEHIND, p.src, p.cast);
    for (let i = 0; i < 4; i++) W.parts.push({ t: 'spark', x: m.x - p.face * rnd(2, m.w / 3), y: m.y + 0.5, z: m.z + p.z + rnd(-6, 6), vx: 0, vz: 0, life: 0.5, max: 0.5, size: 2, col: i % 2 ? ICE : STAR }); // what stays in it
    burst(p.x, p.y, p.z, 4, ICE, 90, 0.3, 2);
  }
  strikeSpots((s) => { const on = !p.hit.has(s) && Math.abs(s.x - p.x) < 6 + s.w / 2 && Math.abs(s.y - p.y) < depth && s.z < top; if (on) p.hit.add(s); return on; }, { cast: p.cast, key: p.src });
  if (spent(p, D.range) || p.y < ROOM.top - 6 || p.y > ROOM.bot + 6) { p.dead = true; burst(p.x, p.y, p.z, 5, ICE, 60, 0.25, 2); }
}
