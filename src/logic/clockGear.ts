// 发条师's own gear (BACKLOG 222, SPEC M8 枪手的套装和史诗, docs/CLASS.md 发条师 专属装备):
// - 发条工坊 (发条兵): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 every machine's spring × `spring` from when it is set down; 5 件 where a
//   发条兵 went off (by itself or in 超载) `crumbs.n` little ones tumble out, each off to somebody else, to go up too.
// - 钥匙串 (哨戒炮台): 2 件 a 后跳 or 前滚翻 winds what is within `windReach` px; 3 件 a 炮台 walks after the hero, stopping within `legs.near` px.
// - 蜂后: every machine set down sends `n` little 旋翼蜂 out of the muzzle, about the hero for `life` s: each follows the hero's own hits.
// - 发条心: `after` s after a 齐射 every machine that was in it goes at its enemy once more, × `mult`, no 重击.
// 钥匙串's and the springs are the machines themselves. The little 发条兵, the little 旋翼蜂 and the second round are 跟出来的伤害, counted
// under the set's or the gun's name: machines too, so the 发条军团 makes them harder; but they are none of the 军团 themselves,
// take no orders (齐射, 超载), and bring nothing of their own kind. Numbers: data/sets.json, data/epics.json.
import { game, W, sfx } from './state';
import { ROOM } from './consts';
import { clamp } from './util';
import { hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { extraBig, extraHit } from './extraHit';
import { boonHit } from './boonHits';
import { boonScrap } from './boonGun';
import { epicName, setBonus } from './sets';
import { recordSetFx } from './stats';
import { foe, gap, sendCrumb, striking, type Machine, type Volley } from './machines';
import type { ClockHeart, HitSpec, QueenBee } from './data';
import type { Hero, Mon } from './types';

export interface Crumbs { n: number; hop: number; air: number; r: number; yScale: number; top: number; mult?: number }
interface Works { spring?: number; crumbs?: Crumbs }
interface Ring { windReach?: number; legs?: { speed: number; near: number } }
const works = (): Works => setBonus('clockwork'), ring = (): Ring => setBonus('keyring');

/** 发条工坊 3 件: how much longer a spring lasts. */
export const springK = (): number => works().spring ?? 1;
/** 发条工坊 5 件's little ones (the skill info too), else null. */
export const crumbsOf = (k: string | null | undefined): Crumbs | null => (k === W.D.sets.clockwork?.skill ? works().crumbs ?? null : null);
/** 上发条 reaches this far: the branch's own `reach`, or 钥匙串 2 件's. */
export const windFar = (reach: number): number => Math.max(reach, ring().windReach ?? 0);
/** 钥匙串 2 件 wound `q`, too far off for anybody else: keys of light from the hero's back to it (looks only). */
export function farWound(h: Hero, q: Machine): void {
  recordSetFx('keyring', 2); const n = 7;
  for (let i = 1; i < n; i++) { const u = i / n; W.parts.push({ t: 'key', x: h.x + (q.x - h.x) * u, y: Math.max(h.y, q.y) + 0.5, z: 14 + Math.sin(u * Math.PI) * 26, vx: 0, vz: -14, life: 0.24 + u * 0.22, max: 0.46, size: 3, col: '#efe3c8' }); }
}

let names: { src: object; set: Set<string> } | null = null;
/** `key` (a hit's) is one of this gear's: a machine's blow, whatever it is counted under. */
export function clockGearKey(key: string): boolean {
  if (names?.src !== W.D) names = { src: W.D, set: new Set([W.D.sets.clockwork?.name ?? '', W.D.well.boons.tighten?.name ?? '', ...W.D.equipment.filter((q) => q.fx === 'queenBee' || q.fx === 'clockHeart').map((q) => q.name)]) };
  return names.set.has(key);
}

/** Machine `q` went off: a big 发条兵 (not a little one) leaves its own little ones in the smoke, each off to somebody else; whom it ran to comes last. */
export function spill(q: Machine): void {
  if (!q.small && q.M.kind === 'windup') boonScrap(q); // 备件 (BACKLOG 224)
  const B = works().crumbs, h = W.hero; if (!B || !h || h.dead || q.small || q.M.kind !== 'windup') return;
  const see = q.M.sight, l = W.ents.filter((m) => foe(m) && gap(q, m) <= see).sort((a, b) => Number(a === q.target) - Number(b === q.target) || Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y));
  for (let i = 0; i < B.n; i++) { const m = l.length ? l[i % l.length] : null; sendCrumb(h, B, W.D.sets.clockwork.name, q, i % 2 ? -q.face : q.face, m); }
}

/** 钥匙串 3 件: 炮台 `q` walks after the hero, `row` px off their row (several do not stand on one spot), and stands once it is near. */
export function stroll(q: Machine, h: Hero, row: number, dt: number): void {
  const L = ring().legs; q.walk = false; if (!L || q.stay || h.dead) { q.far = false; return; }
  const away = Math.hypot(h.x - q.x, h.y - q.y); if (away > L.near) q.far = true; else if (away <= L.near - 8) q.far = false; // (a few px in, or it would start and stop at every step)
  if (!q.far) return;
  const dx = h.x - q.x, dy = clamp(h.y + row, ROOM.top, ROOM.bot) - q.y, d = Math.hypot(dx, dy), s = Math.min(1, (L.speed * dt) / Math.max(d, 1e-9));
  q.x = clamp(q.x + dx * s, 20, ROOM.w - 20); q.y += dy * s; q.ran += d * s; q.walk = true; if (!q.target && Math.abs(dx) > 1) q.face = Math.sign(dx);
}
/** 钥匙串 3 件 works: the 炮台 stand on legs (the picture). */
export const legsOn = (): boolean => !!ring().legs;

const heart = (): ClockHeart | null => (epicName('clockHeart') ? (W.D.epics.clockHeart as ClockHeart) : null);
/** 齐射 `V` sent machine `q` at `m`: with 发条心 it goes once more, later. A second round brings no third. */
export function heartNext(q: Machine, m: Mon, V: Volley): void { if (V.echo) return; const H = heart(); q.again = H && q.M.kind !== 'windup' ? { m, V, left: H.after } : null; }
const beat = { at: -Infinity };
/** s since the heart last beat (the window in the grip). */
export const heartAge = (): number => game.atime - beat.at;
/** Each step of a machine that is to go once more: its enemy and the round it goes in, once the time is up and it is done with the first; else null. */
export function heartDue(q: Machine, busy: boolean, dt: number): { m: Mon; V: Volley } | null {
  const A = q.again; if (!A) return null; A.left -= dt; if (A.left > 1e-9 || busy) return null;
  q.again = null; const H = heart(), name = epicName('clockHeart'); if (!H || !name) return null;
  if (beat.at !== game.atime) { beat.at = game.atime; sfx('windkey'); }
  return { m: A.m, V: { R: A.V.R, cast: A.V.cast, heavy: false, echo: { name, mult: H.mult } } };
}
/** Blow `h` of a machine in 齐射 `V` on `m` from `x`: 齐射's own, or 发条心's second round. */
export function volleyHit(V: Volley, m: Mon, h: HitSpec, x: number): boolean {
  const E = V.echo; if (E?.boon) return striking(() => boonHit(E.boon!, m, { ...h, mult: (h.mult ?? 1) * E.mult, stop: 0 }, x, V.cast)); if (E) return striking(() => extraHit(m, { ...h, mult: (h.mult ?? 1) * E.mult, stop: 0 }, x, E.name));
  return striking(() => mergedFrom('rally', () => hitTarget(W.hero!, m, h, x, 'rally', V.cast)));
}

/** One of 蜂后's little ones: where, s left, s to its next shot, which of them, its last shot (looks). */
export interface Mite { x: number; y: number; z: number; face: number; t: number; left: number; next: number; i: number; shot: { at: number; x: number; y: number; z: number } | null }
const mites: Mite[] = []; let hatched = 0;
export const mitesNow = (): readonly Mite[] => mites;
const queen = (): QueenBee | null => (epicName('queenBee') ? (W.D.epics.queenBee as QueenBee) : null);
/** The hero has set down `n` machines (logic/machines.ts machineMove): two little ones each. */
export function hatch(h: Hero, n: number): void {
  const Q = queen(); if (!Q) return; sfx('bee');
  for (let i = 0; i < n * Q.n; i++) mites.push({ x: h.x + h.face * 24, y: h.y, z: h.z + 22, face: h.face, t: 0, left: Q.life, next: (i * Q.every) / (n * Q.n), i: hatched++, shot: null });
}
/** Each step (logic/machines.ts machineTick); `hit`: whom the hero's own hand has struck since the last one. */
export function miteTick(h: Hero, hit: Mon | null, dt: number): void {
  if (!mites.length) return; const Q = queen(), name = epicName('queenBee'); if (!Q || !name) { mites.length = 0; return; }
  const n = mites.length, on = hit && !h.dead && foe(hit) && W.ents.includes(hit) ? hit : null;
  mites.forEach((q, i) => {
    q.t += dt; q.left -= dt; q.next = Math.max(0, q.next - dt);
    const a = game.atime * Q.spin + (i / n) * Math.PI * 2, k = Math.min(1, 9 * dt); q.x += (h.x + Math.cos(a) * Q.r - q.x) * k; q.y += (h.y + Math.sin(a) * Q.r * 0.35 - q.y) * k; q.z += (h.z + Q.z + Math.sin(q.t * 8 + q.i * 2) * 3 - q.z) * k;
    q.face = on && Math.abs(on.x - q.x) > 1 ? Math.sign(on.x - q.x) : h.face; if (!on || on.dead || q.next > 1e-9) return;
    q.next = Q.every; q.shot = { at: game.atime, x: on.x - (q.face * on.w) / 4, y: on.y, z: on.z + Math.min(on.h * 0.6, 30) };
    striking(() => extraHit(on, { mult: Q.mult, knock: Q.knock, stun: Q.stun }, q.x, name));
  });
  for (let i = mites.length - 1; i >= 0; i--) if (mites[i].left <= 1e-9) mites.splice(i, 1);
}
/** A new room: they are about the hero there too. */
export function mitesFollow(h: Hero): void { for (const q of mites) Object.assign(q, { x: h.x, y: h.y, shot: null }); }
export function resetClockGear(): void { mites.length = 0; hatched = 0; beat.at = -Infinity; }
/** The little 发条兵's blast is as big as any 跟出来的 one. */
export const crumbBig = (): number => extraBig(); // (looked up when asked: the modules import one another in a ring)
