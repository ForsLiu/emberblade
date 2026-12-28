// What a 魔法师's skills leave on the floor (BACKLOG 249, SPEC M9 7., docs/CLASS.md 魔法师): 引星's star on its way down, the well of
// 引力井 and the line of 空间切割, each going on by itself once it is out; and 扫光's light. The hero's move only sets them off
// (logic/hero.ts moveStep), logic/projectiles.ts steps them. Numbers: `star`, `pit`, `slit` and `multi` in data/skills.json.
import { sfx, W } from './state';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { boxHit, hitTarget } from './combat';
import { blast } from './blast';
import { strikeSpots } from './choice';
import { strikable } from './props';
import { roomX } from './physics';
import { bigOf } from './pace';
import { inEllipse } from './zones';
import { tierOf } from './afflict';
import { statusOf } from './status';
import { byHim, pastBroken, pastThrow } from './past';
import { halted } from './ledger';
import { hoarded } from './mageSets';
import { doorLine } from './chronoGear';
import { lineIn } from './portal';
import { thunderBlast } from './thunderFlaw';
import type { Box, MoveSpec, PitSpec } from './data';
import type { Hero, Mon, PitProj, SlitProj, StarProj } from './types';

const STAR = '#fff6d8', GOLD = '#ffd36b', TIME = '#9b6bff';
/** Kept off the walls, px. */
export const WALL = 20;
/** The dragged stop this near the middle of the well, px: a heap, not one on top of the other. */
const HEAP = 7;
/** How long the line that has split is still seen, s (the drawing). */
export const SPLIT = 0.26;
/** How long 引星's light stands where it came down, s (the drawing). */
export const FLARE = 0.34;

/** Whom a skill that looks for a crowd counts: anyone a 飞弹 would go after. */
const foes = (): Mon[] => W.ents.filter((m) => !m.dead && !m.remove && m.state !== 'spawn' && strikable(m));
interface Reach { near: number; far: number; plain: number; /** looks for them this far off (none: `far`) */ see?: number }
/**
 * Where a throw comes down: `near` to `far` px in front, where an ellipse `rx` × `ry` takes in the most enemies (as many in two places: with a
 * boss or an elite first, then the nearer one); nobody there: `plain` px in front, on the hero's row. `n`: how many it takes in, `big`: bosses and elites of them.
 */
export function crowdSpot(h: Hero, R: Reach, rx: number, ry: number): { x: number; y: number; n: number; big: number } {
  const ms = foes().filter((m) => { const d = (m.x - h.x) * h.face; return d + m.w / 2 >= 0 && d - m.w / 2 <= (R.see ?? R.far); });
  const put = (x: number, y: number): { x: number; y: number } => ({ x: clamp(h.x + h.face * clamp((x - h.x) * h.face, R.near, R.far), WALL, ROOM.w - WALL), y: clamp(y, ROOM.top, ROOM.bot) });
  let best: { x: number; y: number; n: number; big: number } | null = null, top = [0, 0, 0];
  // on each of them, and half-way between any two
  ms.forEach((a, i) => { for (const b of ms.slice(i)) {
    const p = put((a.x + b.x) / 2, (a.y + b.y) / 2), z = { ...p, rx, ry }, got = ms.filter((m) => inEllipse(z, p.x + Math.sign(m.x - p.x) * Math.max(0, Math.abs(m.x - p.x) - m.w / 2), m.y));
    const v = [got.length, got.filter((m) => tierOf(m) !== 'mob').length, -Math.hypot(p.x - h.x, p.y - h.y)], k = v.findIndex((q, j) => q !== top[j]);
    if (got.length && (!best || (k >= 0 && v[k] > top[k]))) { best = { ...p, n: v[0], big: v[1] }; top = v; }
  } });
  return best ?? { ...put(h.x + h.face * R.plain, h.y), n: 0, big: 0 };
}

/** A blow of `p`: the hero's own, or his 旧我's (BACKLOG 254). */
export function dealt<T>(p: { past?: true }, f: () => T): T { return p.past ? byHim(f) : f(); }
/** Each step of a move with one of the three: its time come, it is out. */
export function arcaneMove(e: Hero, d: MoveSpec, t: number): void {
  const { star: S, pit: P, slit: L } = d; if ((!S && !P && !L) || e.hitDone.has(-1) || t < (S ?? P ?? L)!.t) return;
  e.hitDone.add(-1); const big = bigOf(e), by = { isProj: true, face: e.face, t: 0, src: e.mkey ?? 'other', cast: e.cast, big } as const;
  if (S) { const G = hoarded(e, d), r = S.r * big, { x, y } = G ?? crowdSpot(e, S, r, r * S.yScale); const p: StarProj = { ...by, k: 'star', x, y, T: S.land - S.t, S: G?.S ?? S, ...(G && G.p > 0.1 ? { hung: { x: e.x, y: e.y, p: G.p } } : {}) }; W.projs.push(p); pastThrow(e, p); sfx('starfall'); }
  if (P) { const r = P.r * big, { x, y } = crowdSpot(e, P, r, r * P.yScale); const p: PitProj = { ...by, k: 'pit', x, y, x0: e.x + e.face * 12, y0: e.y, n: 0, P }; W.projs.push(p); pastThrow(e, p); sfx('pit'); }
  if (L) { const b = L.box; const p: SlitProj = { ...by, k: 'slit', x: e.x, y: e.y, z: e.z, box: big === 1 ? b : [b[0], b[1] * big, b[2] * big, b[3], b[4] * big] as Box, L, split: false }; W.projs.push(p); pastThrow(e, p); sfx('slit'); }
}

/** 引星: down where it was called to, whoever is there by now. */
export function updateStar(p: StarProj): void {
  if (p.down) { if (p.t >= p.T + FLARE) p.dead = true; return; }
  if (p.t < p.T) return; p.down = true; const r = p.S.r * p.big;
  W.parts.push({ t: 'ringfx', x: p.x, y: p.y, z: 0, r: 8, vr: (r - 8) / 0.2, life: 0.24, max: 0.24, col: STAR }, { t: 'ringfx', x: p.x, y: p.y, z: 0, r: 4, vr: (r - 4) / 0.32, life: 0.32, max: 0.32, col: GOLD });
  burst(p.x, p.y, 8, 14, '#ffffff', 90, 0.16, 5); burst(p.x, p.y, 6, 20, GOLD, 170, 0.45, 3); burst(p.x, p.y, 10, 10, STAR, 120, 0.5, 2); dust(p.x, p.y, 10); if (!p.past) shake(5); sfx('starhit', { past: p.past });
  dealt(p, () => blast(p, p.S, { big: p.big, src: p.src, cast: p.cast, own: !p.past }));
  if (!p.past) thunderBlast(p.src, p.x, p.y, r, r * p.S.yScale); // 晴雷 (BACKLOG 257): after the blow, so its mark is for the next
}

/** How much of the well's pull enemy `m` feels: a mob all of it, an elite `elite`, a boss, a training post and what stands in a story none. */
export function pitPull(m: Mon, P: PitSpec): number { if (inert(m.kind)) return 0; const t = tierOf(m); return t === 'boss' ? 0 : t === 'elite' ? P.elite : 1; }
/** Is `m` inside the ellipse the well `p` draws from? */
const inPit = (p: PitProj, m: Mon): boolean => { const r = p.P.r * p.big; return inEllipse({ x: p.x, y: p.y, rx: r, ry: r * p.P.yScale }, m.x, m.y); };
/** 引力井: it draws them in, a small blow every `every` s, then shuts with one more. */
export function updatePit(p: PitProj, dt: number): void {
  const P = p.P, h = W.hero; if (!h) return;
  if (p.t >= P.time) {
    p.dead = true; const r = P.blast.r * p.big;
    W.parts.push({ t: 'ringfx', x: p.x, y: p.y, z: 0, r: 2, vr: r / 0.2, life: 0.22, max: 0.22, col: TIME }); burst(p.x, p.y, 8, 18, TIME, 150, 0.35, 3); burst(p.x, p.y, 8, 8, STAR, 100, 0.3, 2); dust(p.x, p.y, 8); if (!p.past) shake(3); sfx('pitShut', { past: p.past });
    dealt(p, () => blast(p, P.blast, { big: p.big, src: p.src, cast: p.cast, own: !p.past })); return;
  }
  const v = P.speed * dt, m0 = foes().filter((m) => inPit(p, m));
  for (const m of m0) {
    const k = pitPull(m, P), dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy); if (k <= 0 || statusOf(m) === 'inv' || halted(m)) continue; // (one getting up is let be, as by every pull)
    if (m.state === 'hurt' || m.state === 'air' || m.state === 'down') { m.vx = 0; m.vy = 0; } // struck, it goes where the well takes it
    const go = Math.min(v * k, Math.max(0, d - HEAP)); if (go > 0) { m.x = roomX(m.x + (dx / d) * go); m.y = clamp(m.y + (dy / d) * go, ROOM.top, ROOM.bot); }
  }
  if (p.t < p.n * P.every) return; p.n++;
  const r = P.r * p.big; dbgPush(p.x - r, p.x + r, p.y, r * P.yScale, 0, P.blast.top * p.big, 0, 0.1);
  for (const m of m0) if (m.z < P.blast.top * p.big) { const kb = m.kb; dealt(p, () => hitTarget(h, m, P.hit, m.x, p.src, p.cast)); m.kb = kb; } // (nor is a boss pushed off by it)
}
/** How hard the wells out now draw `m`, 0 to 1 (the drawing: it is stretched). */
export function drawnIn(m: Mon): number {
  let k = 0; for (const p of W.projs) if (p.k === 'pit' && !p.dead && !m.dead && inPit(p, m) && Math.hypot(p.x - m.x, p.y - m.y) > HEAP + 3) k = Math.max(k, pitPull(m, p.P)); return k;
}

/** What breaks a cast off: struck, thrown, down. */
const BROKEN = ['hurt', 'air', 'down', 'dead'];
/** 空间切割: the line waits `after` s, then splits, all along it at once. The hero struck before that, it is gone. */
export function updateSlit(p: SlitProj): void {
  const h = W.hero, L = p.L; if (!h) return;
  if (p.split) { if (p.t >= L.after + SPLIT) p.dead = true; return; }
  if (h.dead || (!p.past && BROKEN.includes(h.state))) { p.dead = true; pastBroken(p.cast); for (let i = 0; i < 8; i++) burst(p.x + p.face * rnd(p.box[0], p.box[1]), p.y, p.z + 22, 1, TIME, 30, 0.3, 1); return; }
  if (p.t < L.after) return;
  p.split = true; if (!p.past) shake(3); sfx('slitOpen', { past: p.past }); const via = lineIn(p, p.box[1]); if (via) p.via = { l: via.l, outs: via.outs };
  const b = doorLine(p, p.box, L, (m, s, from) => dealt(p, () => hitTarget(h, m, s, from, p.src, p.cast)), p.past ? undefined : { cast: p.cast, key: p.src }), lo = p.x + p.face * b[0], hi = p.x + p.face * b[1];
  dbgPush(Math.min(lo, hi), Math.max(lo, hi), p.y, b[2], b[3], b[4], 0, 0.16);
  for (let i = 0; i < 14; i++) burst(lo + (hi - lo) * (i / 13), p.y, p.z + 22, 1, i % 3 ? TIME : STAR, 60, 0.35, 2);
  for (const m of W.ents) if (!m.dead && !m.remove && boxHit(p, b, m)) dealt(p, () => hitTarget(h, m, L, p.x, p.src, p.cast));
  strikeSpots((s) => boxHit(p, b, s), { heavy: L.heavy, cast: p.cast, key: p.src, own: !p.past });
}

/** 扫光's next stroke (`multi`) as a 传送门 has it (钟楼 5 件, BACKLOG 268): as far as the door, the rest of it out of the other. */
export function rayStroke(e: Hero, d: MoveSpec): MoveSpec {
  const M = d.multi!; if (!d.moveY) return d; const key = e.mkey ?? 'other', box = doorLine(e, M.box, M, (m, s, from) => hitTarget(e, m, s, from, key, e.cast), { cast: e.cast, key }); return box === M.box ? d : { ...d, multi: { ...M, box } };
}
/** 扫光 strikes once more (`multi`): sparks where the light ends on the floor, its note higher the farther up the room. */
export function rayTick(e: Hero, d: MoveSpec): void {
  const x = roomX(e.x + e.face * d.multi!.box[1]);
  for (let i = 0; i < 3; i++) W.parts.push({ t: 'spark', x: x + rnd(-3, 3), y: e.y, z: rnd(8, 24), vx: -e.face * rnd(10, 90), vz: rnd(40, 150), life: 0.3, max: 0.3, size: 2, col: i % 2 ? GOLD : STAR, g: 420 });
  dust(e.x - e.face * 4, e.y, 1); sfx('ray', { step: Math.round((1 - (e.y - ROOM.top) / (ROOM.bot - ROOM.top)) * (W.D.sfx.sounds.ray.scale!.length - 1)) });
}
