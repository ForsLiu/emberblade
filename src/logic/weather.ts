// 冰墙, 雷云 and 火雨 (BACKLOG 259, SPEC M9 魔法师技能总表, docs/CLASS.md 元素师): the three skills an 元素师 has from chapter two's star cores. The wall
// and the rain stay where they were called, among what flies (logic/projectiles.ts steps them, a new room leaves them behind); the cloud goes
// with the hero. What their marks do: logic/reaction.ts. Numbers: `wall`, `cloud` and `rain` in data/skills.json.
import { game, sfx, W } from './state';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { afflict, tierOf } from './afflict';
import { crowdSpot, WALL } from './arcane';
import { blast } from './blast';
import { strikeSpots } from './choice';
import { go, hitTarget } from './combat';
import { striking } from './machines';
import { bigOf, rangeK } from './pace';
import { strikable } from './props';
import { dye } from './reaction';
import { cloudPhase, fireOnWall } from './elementGear';
import type { CloudSpec, MoveSpec, WallSpec } from './data';
import type { Hero, Mon, RainProj, WallProj } from './types';

const ICE = '#bcd7ff', FROST = '#eef5ff', STAR = '#fff6d8', FIRE = '#ff8a2a', LAMP = '#ffb347', THUNDER = '#e6d98a', SMOKE = '#3b3340';
/** Each step of a move with one of the three: its time come, it is out. */
export function weatherMove(e: Hero, d: MoveSpec, t: number): void {
  const { wall: A, cloud: C, rain: R } = d; if ((!A && !C && !R) || e.hitDone.has(-1) || t < (A ?? C ?? R)!.t) return;
  e.hitDone.add(-1); dye(e.mkey ?? ''); const big = bigOf(e), by = { isProj: true, face: e.face, t: 0, src: e.mkey ?? 'other', cast: e.cast, big } as const;
  if (A) raise(e, { ...by, k: 'wall', x: wallAt(e, A), y: e.y, A, n: 0, seen: new Map() });
  if (C) { Object.assign(S, { C, left: C.time, since: game.atime }); burst(e.x, e.y, e.z + CLOUD_Z, 8, '#6d6878', 50, 0.4, 3); sfx('cloud'); }
  if (R) {
    const w = R.wide / 2, { x, y } = crowdSpot(e, { near: R.near + w, far: R.far - w, plain: R.plain, see: R.far }, w * big, (R.deep + R.r * R.yScale) * big);
    W.projs.push({ ...by, k: 'rain', x, y, R, n: 0 }); sfx('rain');
  }
}

// ---- 冰墙
/** Half as thick as it is, px. */
export const wallHalf = (p: WallProj): number => p.A.half * p.big;
const standing = (p: { k: string; dead?: boolean }): p is WallProj => p.k === 'wall' && !p.dead;
export const wallsNow = (): WallProj[] => W.projs.filter(standing);
/** Its edge and `m`'s, px apart (0: they touch). */
const off = (p: WallProj, m: Mon): number => Math.max(0, Math.abs(m.x - p.x) - m.w / 2 - wallHalf(p));
/** Where it comes up in front of `e`: at the feet of the nearest there, if that one is nearer than it would stand: nobody is left on his side of it (BACKLOG 275). */
export function wallAt(e: Hero, A: WallSpec): number {
  const d = W.ents.filter((m) => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && (m.x - e.x) * e.face + m.w / 2 >= 0).map((m) => (m.x - e.x) * e.face);
  return clamp(e.x + e.face * clamp(Math.min(A.ahead, ...d), A.close, A.ahead), WALL, ROOM.w - WALL);
}
/** Up it comes, all the way across the room: whoever stands there is struck, and from then on is on its far side. */
function raise(e: Hero, p: WallProj): void {
  const A = p.A, r = wallHalf(p); W.projs.push(p); shake(3); sfx('wall'); dbgPush(p.x - r, p.x + r, (ROOM.top + ROOM.bot) / 2, ROOM.bot - ROOM.top, 0, A.top, 0, 0.16);
  for (let i = 0; i < 9; i++) dust(p.x + rnd(-r, r), ROOM.top + ((ROOM.bot - ROOM.top) * i) / 8, 1);
  for (const m of W.ents) {
    if (m.dead || m.remove || m.state === 'spawn' || !strikable(m) || off(p, m) > 0 || m.z >= A.top) continue;
    p.seen.set(m, { x: m.x, side: p.face }); hitTarget(e, m, A.hit, e.x, p.src, p.cast);
  }
  strikeSpots((s) => Math.abs(s.x - p.x) <= r + s.w / 2 && s.z < A.top, { cast: p.cast, key: p.src });
}
/** An elite, a boss, a post standing in for either: it breaks the wall. A small monster: held up by it. Nobody of a story, no other post. */
const breaks = (m: Mon): boolean => !inert(m.kind) && tierOf(m) !== 'mob';
const heldUp = (m: Mon): boolean => !inert(m.kind) && m.kind !== 'post' && tierOf(m) === 'mob';
/** A run that ends where it was to end: held up by the wall, it is over (石像鬼's horn, 晶甲虫's ram, the 墨影's leap). */
const RUNS = ['horn', 'ram', 'leap'];
export function updateWall(p: WallProj, dt: number): void {
  const A = p.A, r = wallHalf(p); if (p.t >= A.time) { p.dead = true; crumble(p, 14); return; }
  for (const m of W.ents) {
    if (m.dead || m.remove || m.state === 'spawn') continue; const s = p.seen.get(m);
    if (breaks(m)) {
      const swept = !!s && (s.x - p.x) * (m.x - p.x) < 0; p.seen.set(m, { x: m.x, side: 0 });
      if (p.t >= A.rise && (off(p, m) <= 0 || swept) && m.z < A.top) { shatter(p, m); return; } continue;
    }
    if (!heldUp(m)) continue; if (!s) { p.seen.set(m, { x: m.x, side: Math.sign(m.x - p.x) || p.face }); continue; }
    // it only holds up: nobody is pushed, not even out of it, so nobody ends in a corner
    const edge = p.x + s.side * (r + m.w / 2), at = Math.max((s.x - edge) * s.side, 0) > 0 ? edge : s.x;
    if ((m.x - s.x) * s.side < 0 && (m.x - edge) * s.side < 0) { m.x = at; if (dt > 0) stopped(m); }
    s.x = m.x;
  }
  if (p.t < (p.n + 1) * A.every) return; p.n++;
  for (const m of W.ents) if (!m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && off(p, m) <= A.near && m.z < A.top) afflict(m, A.chill, p.src);
}
/** Held up: it stands and waits, or its run is over. */
function stopped(m: Mon): void {
  m.vx = 0; if (m.state === 'walk' && !m.vy) m.state = 'idle';
  if (m.state === 'lunge' && RUNS.includes(m.mv)) go(m, 'recover');
}
function crumble(p: WallProj, n: number): void { for (let i = 0; i < n; i++) W.parts.push({ t: 'spark', x: p.x + rnd(-10, 10), y: rnd(ROOM.top, ROOM.bot), z: rnd(4, 40), vx: rnd(-30, 30), vz: rnd(0, 60), life: 0.5, max: 0.5, size: rnd(2, 4), col: i % 2 ? ICE : FROST, g: 420 }); }
/** Run into by `m`: it goes to pieces, and they strike as they go. */
function shatter(p: WallProj, m: Mon): void {
  p.dead = true; crumble(p, 20); const at = { x: p.x, y: m.y };
  for (let i = 0; i < 18; i++) W.parts.push({ t: 'spark', x: p.x, y: m.y + rnd(-14, 14), z: rnd(6, 40), vx: rnd(-190, 190), vz: rnd(20, 170), life: 0.45, max: 0.45, size: rnd(2, 5), col: i % 3 ? ICE : FROST, g: 460 });
  shake(5); sfx('wallBreak'); blast(at, p.A.burst, { big: p.big, src: p.src, cast: p.cast });
}
/** The wall between `lo` and `hi` nearest to `from`, or undefined. */
const inWay = (lo: number, hi: number, from: number): WallProj | undefined => wallsNow().filter((p) => p.x + wallHalf(p) >= lo && p.x - wallHalf(p) <= hi).sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from))[0];
/** Something an enemy sent along the floor went from `x0` to `x1` (`r` px round, `z` up): a wall stood there, and it is gone. What comes down from above goes over it. */
export function wallStops(x0: number, x1: number, y: number, z: number, r = 0): boolean {
  const p = inWay(Math.min(x0, x1) - r, Math.max(x0, x1) + r, x0); if (!p) return false; const s = Math.sign(x0 - p.x) || 1, x = p.x + s * wallHalf(p);
  p.rang = { at: game.atime, y }; sfx('ting'); for (let i = 0; i < 8; i++) W.parts.push({ t: 'spark', x, y, z: z + rnd(-4, 4), vx: s * rnd(20, 110), vz: rnd(10, 110), life: 0.35, max: 0.35, size: rnd(1, 3), col: i % 2 ? ICE : FROST, g: 420 }); return true;
}
/** Where on the strip `L` a shot coming from `from` would stop at a wall, or null (the aim line: render/warnings.ts). */
export const wallLine = (L: { x0: number; x1: number }, from: number): number | null => { const p = inWay(L.x0, L.x1, from); return p ? clamp(p.x + Math.sign(from - p.x) * wallHalf(p), L.x0, L.x1) : null; };

// ---- 雷云
/** How high over the hero's feet it hangs, px (the drawing). */
export const CLOUD_Z = 62;
/** A bolt out of the cloud, from where it hung at `at` (the drawing). */
export interface Zap { x0: number; y0: number; x: number; y: number; at: number; seed: number }
const S = { C: null as CloudSpec | null, left: 0, since: -Infinity, last: -Infinity, n: 0, zaps: [] as Zap[] };
/** How long a bolt is seen, s. */
export const ZAP = 0.16;
/** A new run, 一键复位, another branch or class: no cloud. (Not a new room: it goes with the hero.) */
export function resetWeather(): void { Object.assign(S, { C: null, left: 0, since: -Infinity, last: -Infinity, zaps: [] }); }
/** The cloud over the hero: s left, s since it came, s since it struck; null: none. */
export const cloudNow = (): { left: number; age: number; struck: number } | null => (S.left > 0 ? { left: S.left, age: game.atime - S.since, struck: game.atime - S.last } : null);
export const zapsNow = (): readonly Zap[] => S.zaps;
export function cloudTick(h: Hero, dt: number): void {
  if (S.zaps.length) S.zaps = S.zaps.filter((z) => game.atime - z.at < ZAP); if (S.left <= 0) return;
  S.left = h.dead ? 0 : Math.max(0, S.left - dt); if (S.left <= 0) burst(h.x, h.y, h.z + CLOUD_Z, 6, '#6d6878', 40, 0.4, 3);
}
/** The hero sent out a skill, or a 大飞弹 of theirs landed: one bolt on the nearest within reach. It staggers nobody and sets a boss back by nothing (`light`), and counts as a cast of its own. */
export function cloudStrikes(h: Hero): void {
  const C = S.C; if (S.left <= 0 || !C || game.atime - S.last < C.every - 1e-9) return;
  const range = C.range * rangeK('stormCloud'), far = (m: Mon): number => Math.hypot(Math.max(0, Math.abs(m.x - h.x) - m.w / 2), m.y - h.y);
  const m = W.ents.filter((e) => !e.dead && !e.remove && e.state !== 'spawn' && !inert(e.kind) && strikable(e) && far(e) <= range).sort((a, b) => far(a) - far(b))[0]; if (!m) return;
  S.last = game.atime; S.zaps.push({ x0: h.x, y0: h.y - h.z - CLOUD_Z, x: m.x, y: m.y - m.z - m.h * 0.6, at: game.atime, seed: ++S.n });
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'spark', x: m.x, y: m.y, z: m.z + m.h * 0.6, vx: rnd(-90, 90), vz: rnd(20, 120), life: 0.25, max: 0.25, size: 2, col: i % 3 ? THUNDER : STAR, g: 420 });
  sfx('cloudZap'); cloudPhase(-1000 - S.n); striking(() => hitTarget(h, m, C.hit, h.x, 'stormCloud', -1000 - S.n));
}

// ---- 火雨
/** Where the `i`th comes down, from the middle: spread evenly, never two after one another on the same spot. */
export function dropAt(p: { x: number; y: number; big: number; R: Pick<RainProj['R'], 'wide' | 'deep' | 'n' | 'time' | 'fall' | 'r'> }, i: number): { x: number; y: number; at: number } {
  const R = p.R, u = (0.5 + i * 0.618034) % 1; return { x: p.x + (u * 2 - 1) * (R.wide / 2 - R.r) * p.big, y: clamp(p.y + [0, 1, -1][i % 3] * R.deep * p.big, ROOM.top, ROOM.bot), at: R.fall + (i * (R.time - R.fall)) / Math.max(1, R.n - 1) };
}
/** How long small flames stay where one came down, s (the drawing). */
export const LICK = 0.5;
export function updateRain(p: RainProj): void {
  const R = p.R; if (p.t >= R.time + LICK) p.dead = true;
  while (p.n < R.n && p.t >= dropAt(p, p.n).at - 1e-9) {
    const q = dropAt(p, p.n++), r = R.r * p.big; sfx('fireDrop'); shake(2); W.parts.push({ t: 'ringfx', x: q.x, y: q.y, z: 0, r: 5, vr: (r - 5) / 0.14, life: 0.16, max: 0.16, col: LAMP });
    for (let i = 0; i < 9; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-6, 6), y: q.y, z: rnd(2, 10), vx: rnd(-r * 2.6, r * 2.6), vz: rnd(50, 180), life: 0.35, max: 0.35, size: rnd(2, 5), col: i % 3 ? FIRE : LAMP, g: 460 });
    W.parts.push({ t: 'smoke', x: q.x, y: q.y, z: 14, vx: rnd(-10, 10), vz: 26, life: 0.5, max: 0.5, size: 5, col: SMOKE });
    blast(q, R.hit, { big: p.big, src: p.src, cast: p.cast }); fireOnWall(q.x, r); // 天气房 5 件 (BACKLOG 266)
  }
}
