// 火球 and 冰锥 (BACKLOG 250, SPEC M9 7., docs/CLASS.md 元素师): what the two skills have in the air, each going on by itself once it is
// out (logic/projectiles.ts steps them); 雷击 (BACKLOG 252), which is there at once. What their marks do: logic/reaction.ts. Numbers: `ball`, `darts`
// and `strike` in data/skills.json.
import { game, sfx, W } from './state';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { dye } from './reaction';
import { breakable, hitTarget } from './combat';
import { blast } from './blast';
import { strikeSpots } from './choice';
import { strikable } from './props';
import { bigOf } from './pace';
import { goesThrough, splitOut } from './portal';
import { pastThrow } from './past';
import { dealt } from './arcane';
import { extraHit } from './extraHit';
import { fireOnWall, strikeMany, thunderOnWall, wallInWay } from './elementGear';
import type { MoveSpec, StrikeSpec } from './data';
import type { BallProj, DartProj, Hero, Mon } from './types';

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', STAR = '#fff6d8', SMOKE = '#3b3340', ICE = '#bcd7ff', THUNDER = '#e6d98a';
/** Where they leave the 法杖, px in front; how high the ball and the icicles fly. */
const TIP = 16, BALL_Z = 24, DART_Z = 22;
/** How long the floor stays scorched where a 火球 went off, s (the drawing). */
export const SCORCH = 0.9;
/** The hero's side of a blow in flight: thrown on the way it flies. */
const BEHIND = 40;

/** Each step of a move with either: its time come, it is out. */
export function elementMove(e: Hero, d: MoveSpec, t: number): void {
  const { ball: B, darts: D, strike: K } = d; if ((!B && !D && !K) || e.hitDone.has(-1) || t < (B ?? D ?? K)!.t) return;
  e.hitDone.add(-1); dye(e.mkey ?? ''); const by = { isProj: true, x: e.x + e.face * TIP, y: e.y, x0: e.x, from: e.x, face: e.face, t: 0, src: e.mkey ?? 'other', cast: e.cast, big: bigOf(e) } as const;
  if (B) { const p: BallProj = { ...by, k: 'ball', z: e.z + BALL_Z, B, out: null }; W.projs.push(p); pastThrow(e, p); burst(by.x, e.y, e.z + BALL_Z, 6, LAMP, 70, 0.25, 2); sfx('fireball'); }
  if (D) { for (let i = 0; i < D.n; i++) { const p: DartProj = { ...by, k: 'dart', z: e.z + DART_Z, vy: (i - (D.n - 1) / 2) * D.spread * D.speed, D, hit: new Set() }; W.projs.push(p); pastThrow(e, p); } burst(by.x, e.y, e.z + DART_Z, 6, ICE, 80, 0.25, 2); sfx('icicle'); }
  if (K) strikeDown(e, K);
}

/** A bolt of 雷击 as it came down, `at` (game time), the `i`th of its cast (the drawing). */
export interface Bolt { x: number; y: number; top: number; i: number; at: number; seed: number; cast: number }
const bolts: Bolt[] = [];
/** How long what it burnt into the floor is seen, s. */
export const FORK = 0.9;
export const boltsNow = (): readonly Bolt[] => bolts;
export function resetStrike(): void { bolts.length = 0; }
/** 雷击: one bolt each on the nearest in front, whoever can be broken off first; nobody there: one on the floor. */
function strikeDown(e: Hero, K: StrikeSpec): void {
  const range = K.range * bigOf(e), ahead = (m: { x: number }): number => (m.x - e.x) * e.face, key = e.mkey ?? 'other', far = (m: Mon): number => Math.hypot(m.x - e.x, m.y - e.y);
  const on = W.ents.filter((m) => !m.dead && !m.remove && m.state !== 'spawn' && strikable(m) && ahead(m) + m.w / 2 >= 0 && ahead(m) - m.w / 2 <= range).sort((a, b) => Number(breakable(b)) - Number(breakable(a)) || far(a) - far(b)).slice(0, strikeMany(K.n));
  while (bolts.length && game.atime - bolts[0].at > FORK) bolts.shift();
  const down = (x: number, y: number, top: number, i: number): void => { bolts.push({ x, y, top, i, at: game.atime, seed: e.cast * 7 + i, cast: e.cast }); for (let q = 0; q < (i ? 6 : 12); q++) W.parts.push({ t: 'spark', x: x + rnd(-4, 4), y, z: 2, vx: rnd(-110, 110), vz: rnd(40, i ? 130 : 200), life: 0.3, max: 0.3, size: i ? 2 : 3, col: q % 3 ? THUNDER : STAR, g: 460 }); };
  on.forEach((m, i) => { down(m.x, m.y, m.z + m.h, i); dbgPush(m.x - m.w / 2, m.x + m.w / 2, m.y, 10, 0, 60, 0, 0.12); hitTarget(e, m, i ? { ...K, heavy: false, stop: 0 } : K, e.x, key, e.cast); });
  const walls = thunderOnWall(Math.min(e.x, e.x + e.face * range), Math.max(e.x, e.x + e.face * range), e.cast); walls.forEach((x, i) => down(x, e.y, 0, on.length + i)); // 天气房 5 件 (BACKLOG 266)
  if (!on.length && !walls.length) down(clamp(e.x + e.face * K.plain, 10, ROOM.w - 10), e.y, 0, 0);
  strikeSpots((s) => ahead(s) >= 0 && ahead(s) <= range, { heavy: K.heavy, cast: e.cast, key }); shake(4); game.flashT = Math.max(game.flashT, 0.07); sfx('strike');
}

/** Those `p` touches between `x0` (where it was) and where it is now, within `r` px, `depth` px off its row, lower than `top`: the nearest to where it was first. */
function met(p: { x: number; y: number; past?: true }, x0: number, r: number, depth: number, top: number): Mon[] {
  const lo = Math.min(x0, p.x) - r, hi = Math.max(x0, p.x) + r; dbgPush(lo, hi, p.y, depth, 0, top, 0, 0.04);
  return W.ents.filter((m) => !m.dead && !m.remove && m.state !== 'spawn' && strikable(m) && !(p.past && inert(m.kind)) && m.x + m.w / 2 >= lo && m.x - m.w / 2 <= hi && Math.abs(m.y - p.y) < depth && m.z < top).sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0));
}
const spent = (p: BallProj | DartProj, range: number): boolean => Math.abs(p.x - p.x0) >= range * p.big || p.x < 4 || p.x > ROOM.w - 4;

/** 火球, slow along its row: it goes off on the first it meets, or where its way ends; then only the scorched floor is left. */
export function updateBall(p: BallProj, dt: number): void {
  if (p.out !== null) { p.out += dt; if (p.out >= SCORCH) p.dead = true; return; }
  const B = p.B, was = p.x, x0 = p.from ?? was; p.from = undefined; p.x += p.face * B.speed * dt; if (p.vy) p.y = clamp(p.y + p.vy * dt, ROOM.top, ROOM.bot);
  const wall = wallInWay(x0, p.x); if (wall) fireOnWall(wall.x, 0); // 天气房 5 件 (BACKLOG 266): his own wall goes up in steam as it flies through
  const m = met(p, x0, B.r * p.big, B.depth * p.big, B.top * p.big)[0]; if (!m && goesThrough(p, was) /* BACKLOG 261 */) { splitOut(p); return; } if (!m && !spent(p, B.range)) return;
  p.out = 0; fireball(p.x, p.y, B.blast.r * p.big); if (!p.past) shake(4); sfx('boom', { past: p.past });
  dealt(p, () => blast(p, B.blast, { big: p.big, src: p.src, cast: p.cast, own: !p.past, ...(m ? { on: m, from: p.x - p.face * BEHIND, knock: B.blast.knock } : {}) })); fireOnWall(p.x, B.blast.r * p.big);
}
/** A lump of lamp orange opening, black smoke, a ring as wide as it strikes. */
function fireball(x: number, y: number, r: number): void {
  for (let i = 0; i < 7; i++) W.parts.push({ t: 'smoke', x: x + rnd(-16, 16), y, z: rnd(18, 38), vx: rnd(-24, 24), vz: rnd(18, 40), life: 0.6, max: 0.6, size: rnd(4, 7), col: SMOKE });
  W.parts.push({ t: 'ringfx', x, y, z: 0, r: 6, vr: (r - 6) / 0.18, life: 0.2, max: 0.2, col: LAMP });
  // a ring of fire, hollow: whoever stands in it is seen (BACKLOG 272); its heart only a flash. `from`: how far out it begins
  for (const [n, col, size, out, from, life] of [[30, FIRE, 12, 0.66, 0.68, 0.2], [18, LAMP, 9, 0.56, 0.74, 0.17], [7, GOLD, 9, 0.22, 0, 0.06]] as const)
    for (let i = 0; i < n; i++) { const a = i * 2.4, q = (from + (1 - from) * Math.sqrt((i + 0.5) / n)) * r * out; W.parts.push({ t: 'spark', x: x + Math.cos(a) * q, y, z: 20 + Math.sin(a) * q * 0.7, vx: Math.cos(a) * (from ? 40 + (i % 4) * 25 : 40), vz: 24 + Math.sin(a) * (from ? 30 + (i % 4) * 14 : 20), life, max: life, size, col }); }
  for (let i = 0; i < 14; i++) W.parts.push({ t: 'spark', x, y, z: 8, vx: rnd(-r * 2.4, r * 2.4), vz: rnd(50, 190), life: 0.4, max: 0.4, size: rnd(2, 4), col: i % 3 ? FIRE : LAMP, g: 460 });
  dust(x, y, 6);
}

/** 冰锥, one of them: through everybody on its way, once each; it breaks a little shorter each time. */
export function updateDart(p: DartProj, dt: number): void {
  const D = p.D, was = p.x, x0 = p.from ?? was; p.from = undefined; p.x += p.face * D.speed * dt; p.y += p.vy * dt;
  const depth = D.depth * p.big, top = D.top * p.big;
  for (const m of met(p, x0, 6, depth, top)) {
    if (p.hit.has(m)) continue; p.hit.add(m); if (p.extra) extraHit(m, p.hit.size > 1 ? { ...D, stop: 0 } : D, p.x - p.face * BEHIND, p.extra, p.cast); else dealt(p, () => hitTarget(W.hero!, m, p.hit.size > 1 ? { ...D, stop: 0 } : D /* one stop a dart */, p.x - p.face * BEHIND, p.src, p.cast));
    for (let i = 0; i < 4; i++) W.parts.push({ t: 'spark', x: m.x - p.face * rnd(2, m.w / 3), y: m.y + 0.5, z: m.z + p.z + rnd(-6, 6), vx: 0, vz: 0, life: 0.5, max: 0.5, size: 2, col: i % 2 ? ICE : STAR }); // what stays in it
    burst(p.x, p.y, p.z, 4, ICE, 90, 0.3, 2);
  }
  if (!p.past && !p.extra) strikeSpots((s) => { const on = !p.hit.has(s) && Math.abs(s.x - p.x) < 6 + s.w / 2 && Math.abs(s.y - p.y) < depth && s.z < top; if (on) p.hit.add(s); return on; }, { cast: p.cast, key: p.src });
  if (goesThrough(p, was)) { splitOut(p); return; } // 传送门 (BACKLOG 261), 钟楼 5 件 (BACKLOG 268)
  if (spent(p, D.range) || p.y < ROOM.top - 6 || p.y > ROOM.bot + 6) { p.dead = true; burst(p.x, p.y, p.z, 5, ICE, 60, 0.25, 2); }
}
