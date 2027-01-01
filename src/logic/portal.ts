// 传送门 (BACKLOG 261, SPEC M9 魔法师技能总表, docs/CLASS.md 奇术师): two doors, one at the hero's feet and one some way in front. He walks into one and out of the other; so
// does what he sends along the floor. What an enemy shoots into one comes out of the other as his: it goes for one of their own, never for
// him. Enemies do not go through. Both always stand in the room, short of its way out, so nobody leaves by them. One pair at a time; a new room, a fall,
// another branch: gone. Numbers: `portal` in data/skills.json.
import { game, sfx, W } from './state';
import { ROOM } from './consts';
import { clamp } from './util';
import { burst, dbgPush, shake } from './fx';
import { hitTarget } from './combat';
import { strikable } from './props';
import { striking } from './machines';
import { corridorOpens } from './corridor';
import { lobStep } from './gift';
import { splitDone, splitNow } from './chronoGear';
import type { MoveSpec, PortalSpec } from './data';
import type { BackProj, BallProj, BoltProj, DartProj, Hero, Mon } from './types';

const TIME = '#9b6bff', BRASS = '#c9a24a';
/** `puff`: game time something last came through it (the drawing). */
export interface Door { x: number; y: number; puff: number }
/** As near the walls as one may stand: on the right short of the room's way out (logic/flow.ts), locked or not. */
export const DOOR_MIN = 24, DOOR_MAX = ROOM.w - 80;
const S = { K: null as PortalSpec | null, doors: [] as Door[], left: 0, since: 0, cast: -1, /** the hero: no door takes him before */ until: -Infinity, /** he has not stepped out of the one he stands in */ inside: false, x: 0 };
/** A new run or room, 一键复位, a fall, another branch or class: none. */
export function resetPortal(): void { Object.assign(S, { K: null, doors: [], left: 0, cast: -1, until: -Infinity, inside: false }); }
/** The two there are now; s left, s since they opened. Null: none. */
export const portalNow = (): { doors: readonly Door[]; left: number; age: number; half: number } | null => (S.K && S.left > 0 ? { doors: S.doors, left: S.left, age: game.atime - S.since, half: S.K.half } : null);

/** Where the two would stand if `e` opened them now: the far one against the wall if it is near; with hardly any room in front of him, behind him. */
export function doorsAt(e: { x: number; y: number; face: number }, K: PortalSpec): [number, number] {
  const at = (x: number): number => clamp(x, DOOR_MIN, DOOR_MAX), a = at(e.x), b = at(e.x + e.face * K.ahead); return [a, Math.abs(b - a) >= K.least ? b : at(a - e.face * K.ahead)];
}
/** Each step of the skill: at `t` they open. */
export function portalMove(e: Hero, d: MoveSpec, t: number): void {
  const K = d.portal; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  Object.assign(S, { K, doors: doorsAt(e, K).map((x) => ({ x, y: e.y, puff: -Infinity })), left: K.time, since: game.atime, cast: e.cast, until: game.atime + K.lock, inside: true, x: e.x });
  for (const q of S.doors) { dbgPush(q.x - K.half, q.x + K.half, q.y, K.deep, 0, K.top, 0, 0.2); burst(q.x, q.y, 24, 12, TIME, 90, 0.35, 2); burst(q.x, q.y, 24, 5, BRASS, 70, 0.35, 2); } shake(2); sfx('portal'); corridorOpens(e, S.doors); // 时空回廊 (BACKLOG 265)
}
const deep = (q: Door, y: number): boolean => Math.abs(y - q.y) < S.K!.deep;
const puff = (...l: Door[]): void => { for (const q of l) { q.puff = game.atime; burst(q.x, q.y, 24, 7, TIME, 80, 0.3, 2); } sfx('portalPass'); };
const other = (q: Door): Door => S.doors[q === S.doors[0] ? 1 : 0];
/** The door in row `y` met first on the way from `x0` to `x1` (its middle passed; something `r` px round: as it touches whoever stands in the door), or undefined. */
function inWay(x0: number, x1: number, y: number, r = 0): Door | undefined {
  if (S.left <= 0 || x0 === x1) return undefined; const s = Math.sign(x1 - x0), to = x1 + s * (r && r + S.K!.half * 2);
  return S.doors.filter((q) => deep(q, y) && (q.x - x0) * s > 0 && (to - q.x) * s >= 0).sort((a, b) => (a.x - b.x) * s)[0];
}

/** States he goes through a door in: not thrown, not down. */
const ON_FOOT = ['idle', 'walk', 'run', 'jump', 'move', 'guard', 'charge'];
/** Each step (game time; logic/hero.ts), before he does anything: he stands where the last one left him. */
export function portalTick(h: Hero, dt: number): void {
  if (S.left <= 0) return; if (h.dead) { resetPortal(); return; } S.left = Math.max(0, S.left - dt); const x0 = S.x; S.x = h.x;
  if (S.left <= 0) { for (const q of S.doors) burst(q.x, q.y, 24, 8, TIME, 60, 0.4, 2); sfx('portalShut'); return; }
  const K = S.K!, at = S.doors.find((q) => Math.abs(h.x - q.x) <= K.half && deep(q, h.y)); if (S.inside) { S.inside = !!at; return; }
  if (game.atime < S.until - 1e-9 || !ON_FOOT.includes(h.state) || h.move?.turn || h.z >= K.top) return;
  const q = at ?? (Math.abs(h.x - x0) < 60 ? inWay(x0, h.x, h.y) : undefined); if (!q) return; // (`at`, or run right over it in one step)
  const o = other(q); h.x = o.x; h.y = clamp(o.y + (h.y - q.y), ROOM.top, ROOM.bot); Object.assign(S, { x: h.x, inside: true, until: game.atime + K.lock }); puff(q, o);
}

/** One of the hero's own flying along its row went from `x0` to where it is: through a door in the way, once. A 飞弹 after somebody only when that brings it nearer to them. */
export function goesThrough(p: BallProj | DartProj | BoltProj, x0: number): boolean {
  if (S.left <= 0 || p.ported) return false; const q = inWay(x0, p.x, p.y); if (!q) return false; const o = other(q), m = p.k === 'bolt' ? p.aim : null;
  if (m && Math.hypot(m.x - o.x, m.y - o.y) >= Math.hypot(m.x - p.x, m.y - p.y)) return false;
  p.ported = true; const dx = o.x - q.x; p.x += dx; p.y = clamp(p.y + o.y - q.y, ROOM.top, ROOM.bot); if (p.k !== 'bolt') p.x0 += dx; else { p.was = []; p.t = 0; } puff(q, o); return true;
}

/** 钟楼 5 件 (BACKLOG 268): what has just come out of the far door is two, one going up the room and one down it, each × `mult`. */
export function splitOut(p: BallProj | DartProj | BoltProj): void {
  const K = splitNow(); if (!K || p.dead) return; splitDone(); const less = <T extends { mult?: number }>(s: T): T => ({ ...s, mult: (s.mult ?? 1) * K.mult });
  const y = (d: number): number => clamp(p.y + d * K.gap, ROOM.top, ROOM.bot), up = y(-1), down = y(1);
  if (p.k === 'ball') { p.B = { ...p.B, blast: less(p.B.blast) }; const v = p.B.speed * K.slant; W.projs.push({ ...p, y: down, vy: v, half: 1 }); Object.assign(p, { y: up, vy: -v, half: -1 }); }
  else if (p.k === 'dart') { p.D = less(p.D); const v = p.D.speed * K.slant; W.projs.push({ ...p, y: down, vy: p.vy + v, half: 1, hit: new Set(p.hit) }); Object.assign(p, { y: up, vy: p.vy - v, half: -1 }); }
  else { p.h = less(p.h); const v = Math.atan(K.slant * 3) /* it bends back to whom it is after */, s = Math.sign(Math.cos(p.dir)) || 1; W.projs.push({ ...p, y: down, dir: p.dir + s * v, half: 1, was: [] }); Object.assign(p, { y: up, dir: p.dir - s * v, half: -1 }); }
}
/** One of the two a line comes out of the far door as: from (`x`, `y`) `l` px on, `slant` px across the room for each. */
export interface Out { x: number; y: number; z: number; face: number; l: number; slant: number }
/** A line from `q` that reaches `reach` px (扫光, 空间切割) with 钟楼 5 件: the door he stands in or the first in its way, and the two that come out of the other as well, with what was left of it there (itself it goes on to its end). Null: no door, no set. */
export function lineIn(q: { x: number; y: number; z: number; face: number }, reach: number): { doors: [Door, Door]; outs: Out[] } | null {
  const K = splitNow(); if (!K || S.left <= 0 || q.z >= S.K!.top) return null; const d = S.doors.find((o) => Math.abs(o.x - q.x) <= S.K!.half && deep(o, q.y)) /* he stands in it */ ?? inWay(q.x, q.x + q.face * reach, q.y); if (!d) return null;
  const o = other(d), l = Math.abs(d.x - q.x), y = clamp(o.y + q.y - d.y, ROOM.top, ROOM.bot); return { doors: [d, o], outs: [-1, 1].map((s) => ({ x: o.x, y, z: q.z, face: q.face, l: reach - l, slant: s * K.slant })) };
}
/** Something has gone through both of `l`: they bulge; a line that stays, once in a while. */
export function doorsBulge(l: readonly Door[]): void { if (l.some((q) => game.atime - q.puff > 0.3)) puff(...l); }

/** The door that takes what an enemy sent from `x0` to `x1` in row `y` (`r` px round), or null (the shot stops there; the aim line: render/warnings.ts). */
export const doorOn = (x0: number, x1: number, y: number, r = 0): number | null => inWay(x0, x1, y, r)?.x ?? null;
/** What door `x` just took, going the way of `vx`, comes out of the other, `z` px up: the way it went, or back if only there one of their own is in its row. */
export function sendBack(x: number, y: number, z: number, vx: number, look: BackProj['look']): void {
  const K = S.K, q = S.doors.find((d) => d.x === x); if (!K || !q) return; const o = other(q), at = clamp(o.y + (y - q.y), ROOM.top, ROOM.bot), s = Math.sign(vx) || 1, B = K.back;
  const there = (f: number): boolean => W.ents.some((m) => foe(m) && Math.abs(m.y - at) < B.deep && (m.x - o.x) * f + m.w / 2 > 0 && (m.x - o.x) * f - m.w / 2 <= B.range);
  const f = there(s) || !there(-s) ? s : -s; puff(q, o);
  W.projs.push({ isProj: true, k: 'back', x: o.x, y: at, z, x0: o.x, face: f, vx: f * Math.max(B.speed, Math.abs(vx)), look, B, cast: S.cast, t: 0 });
}
const foe = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && strikable(m);
/** It strikes the first of them it meets: a blow of the hero's, not of his own hand. */
export function updateBack(p: BackProj, dt: number): void {
  const B = p.B, h = W.hero, x0 = p.x; if (!h) return; if (p.bomb) { lobStep(p, dt); return; } p.x += p.vx * dt; const lo = Math.min(x0, p.x) - B.r, hi = Math.max(x0, p.x) + B.r; dbgPush(lo, hi, p.y, B.deep, 0, B.top, 0, 0.03);
  const m = W.ents.filter((e) => foe(e) && e.x + e.w / 2 >= lo && e.x - e.w / 2 <= hi && Math.abs(e.y - p.y) < B.deep && e.z < B.top).sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0))[0];
  if (m) { striking(() => hitTarget(h, m, B.hit, p.x - p.face * 40, p.shield ? 'guard' : 'portal', p.cast)); burst(p.x, p.y, p.z, 9, p.shield ? '#ffd36b' : TIME, 110, 0.3, 2); }
  if (m || Math.abs(p.x - p.x0) >= B.range || p.x < 4 || p.x > ROOM.w - 4) p.dead = true;
}
