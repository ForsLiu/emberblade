// 龙威 (BACKLOG 334, SPEC M11 9., docs/CLASS.md 龙骑士), one key, five ways. 守护 (`orbit`): a ring of her fire about him, what flies at him burns up in it, whoever is in it is burnt once every so often; it goes on to its end
// whatever she is by then. 龙盾格挡 (`plant`): 举盾 (logic/guard.ts) with the shield's foot in the floor: he cannot walk, its first moments are 完美, a wall of fire stands before it; the key again, or its time up, and it is
// shoved forward. 螺旋绞杀 (`suck`): what is small is drawn in to him while it turns. 振翼 (`gust`): two gusts, half as hard behind him. 践踏 is data only. Numbers: `forms` of `dragonMight` in data/skills.json. The drawing: render/might.ts.
import { game, sfx, W } from './state';
import { G, inert } from './consts';
import { inp, BUF_T } from './input';
import { boxHit, hitTarget } from './combat';
import { dbgBox, dust, shake } from './fx';
import { has, tierOf } from './afflict';
import { startMove } from './hero';
import { heroSpeeds, rangeK } from './pace';
import { roomX } from './physics';
import { strikable } from './props';
import { strikeSpots } from './choice';
import { branchTally, recordUse } from './stats';
import { skillSpec } from './branch';
import { skillCd } from './sets';
import { skillCast } from './absorb';
import { statusOf } from './status';
import { petFrom, petNow } from './pet';
import { burntFx, gustFx, plantFx, shoveFx, stampFx, wallFx } from './mightFx';
import type { Box, MoveSpec, SkillSpec } from './data';
import type { Hero, Mon } from './types';

const KEY = 'dragonMight';
type Orbit = NonNullable<SkillSpec['orbit']>;
type Plant = NonNullable<SkillSpec['plant']>;
/** The ring of fire: `t` s old; whom it has burnt, and when. */
interface Ring { K: Orbit; t: number; cast: number; big: number; on: Map<Mon, number> }
/** The shield in the floor: `t` s it has stood, `n` times its fire has struck. `cd`: what 龙威's cooldown stays at till it is over. */
const S = { ring: null as Ring | null, plant: null as { K: Plant; t: number; n: number; cast: number; cd: number } | null, downAt: -Infinity, burntAt: -Infinity, /** when each gust went out (the drawing) */ gust: null as { at: number; x: number; y: number; z: number; face: number; n: number } | null };
export function resetMight(): void { Object.assign(S, { ring: null, plant: null, downAt: -Infinity, burntAt: -Infinity, gust: null }); }
/** Another room: the ring comes along with him, whom it burnt and the wind stay behind. */
export function mightLeaves(): void { S.ring?.on.clear(); S.gust = null; }
/** The ring about him, its radius now; null: none (the drawing, the tests, the bots). */
export const orbitNow = (): { t: number; left: number; r: number; yScale: number; since: number } | null => (S.ring ? { t: S.ring.t, left: S.ring.K.time - S.ring.t, r: S.ring.K.r * S.ring.big, yScale: S.ring.K.yScale, since: game.atime - S.burntAt } : null);
/** Where the head of it is `t` s in, radians: a round every 0.9 s. */
export const orbitAt = (t: number): number => t * (Math.PI * 2 / 0.9);
/** The shield stands in the floor: s it has, how long it can, how far its fire reaches; null: it does not. */
export const plantNow = (h: Hero | null = W.hero): { t: number; full: number; far: number; rising: boolean } | null => { const p = S.plant; return p && h?.state === 'guard' ? { t: p.t, full: p.K.full, far: p.K.box[1] * rangeK(KEY), rising: h.st < 0 } : null; };
export const gustNow = (): Readonly<NonNullable<typeof S.gust>> | null => S.gust;
export const planted = (): boolean => !!S.plant;

/** Paid for (logic/hero.ts): the shield's foot goes down; `st` below 0 until it stands, so that the 完美 moments begin there (status.guardInv). */
export function startPlant(h: Hero): void {
  const K = skillSpec(KEY)?.plant; if (!K) return; h.cast++; recordUse(KEY); S.plant = { K, t: 0, n: 0, cast: h.cast, cd: h.cds[KEY] ?? skillCd(KEY, skillSpec(KEY)!.cd) }; h.st = -K.rise / (1 + heroSpeeds(KEY).cspd); S.downAt = -Infinity;
}
/** 人龙一体 (BACKLOG 337): its cooldown, which waits while it stands, is `s` s shorter. */
export function plantSooner(s: number): void { if (S.plant) S.plant.cd = Math.max(0, S.plant.cd - s); }
/** It is over (logic/guard.ts): shoved, broken off, or struck out of it. */
export function plantOver(): boolean { if (!S.plant) return false; S.plant = null; skillCast(KEY); return true; }
/** One frame of it, before anything else a press could do (logic/hero.ts). True: it was shoved forward. */
export function shoveStep(h: Hero, dt: number): boolean {
  const p = S.plant, K = p?.K; if (!p || !K) return false; h.cds[KEY] = p.cd; h.vx = h.vy = 0;
  if (h.st < 0) { if (inp.buf === KEY && game.atime - inp.bufT >= BUF_T) inp.buf = null; return false; }
  if (S.downAt === -Infinity) { S.downAt = game.atime; sfx('mightPlant'); shake(2); plantFx(h); }
  p.t += dt; while (p.n < Math.floor(K.full / K.every + 1e-9) && p.t >= p.n * K.every - 1e-9) { p.n++; wallHits(h, K, p.cast); }
  const again = inp.buf === KEY && game.atime - inp.bufT < BUF_T; if (!again && p.t < K.full - 1e-9) return false;
  if (again) inp.buf = null; const f = h.face; startMove(h, skillSpec(KEY), KEY, true); h.face = f; return true;
}
function wallHits(h: Hero, K: Plant, cast: number): void {
  const k = rangeK(KEY), box = K.box.map((v, i) => (i < 3 ? v * k : v)) as unknown as Box; dbgBox(h, box, 0.12); wallFx(h, box[1]); sfx('petFire'); strikeSpots((s) => boxHit(h, box, s), { heavy: false, cast, key: KEY });
  for (const m of W.ents) if (!m.dead && boxHit(h, box, m)) hitTarget(h, m, K.hit, h.x, KEY, cast);
}

/** Each step of a move of his, `t` s in (logic/hero.ts). */
export function mightStep(h: Hero, d: MoveSpec, t: number, dt: number): void {
  const { orbit: O, suck: P, gust: U } = d as SkillSpec, big = (d as { big?: number }).big ?? 1;
  if (O && t >= O.t && !h.waved) { h.waved = true; S.ring = { K: O, t: 0, cast: h.cast, big, on: new Map() }; S.burntAt = -Infinity; sfx('petLeap'); sfx('petFire'); }
  if (P && t >= P.from && t - dt < P.from) sfx('mightTurn'); if (P && t >= P.from && t <= P.to) drawIn(h, P, big, dt);
  if (h.mkey === KEY && d.armor === true && !P && t >= 0.08 && t - dt < 0.08) sfx('beastRoar'); // 践踏: she rears up
  if (!U) return; if (h.z > 0 && t < U.at[U.at.length - 1]) { h.vz = G * dt; h.vx *= 0.8; } // (the wings that throw the wind hold him up)
  U.at.forEach((at, i) => { if (t < at || h.hitDone.has(i)) return; h.hitDone.add(i); blow(h, U, big, i); });
}
/** What is small, and not held where it is, comes towards him. */
function drawIn(h: Hero, P: NonNullable<SkillSpec['suck']>, big: number, dt: number): void {
  const r = P.r * big; for (const m of W.ents) {
    if (m.dead || m.remove || inert(m.kind) || m.state === 'spawn' || tierOf(m) !== 'mob' || m.km === 0 || has(m, 'bind') || statusOf(m) === 'inv' || !strikable(m)) continue;
    const dx = h.x - m.x, dy = h.y - m.y; if (Math.abs(dx) > r || Math.abs(dy) > P.deep * big) continue;
    const go = P.speed * dt, far = Math.abs(dx) - P.near; if (far > 0) m.x = roomX(m.x + Math.sign(dx) * Math.min(far, go)); m.y += Math.sign(dy) * Math.min(Math.abs(dy), go * 0.5);
  }
}
/** One gust: all before him, thrown that way; those behind him, half as hard, the other. */
function blow(h: Hero, U: NonNullable<SkillSpec['gust']>, big: number, i: number): void {
  const wide = (b: Box): Box => [b[0] * big, b[1] * big, b[2] * big, b[3] - h.z, b[4]], F = wide(U.box), B = wide(U.back.box); dbgBox(h, F, 0.16); dbgBox(h, B, 0.16); S.gust = { at: game.atime, x: h.x, y: h.y, z: h.z, face: h.face, n: i }; gustFx(h, F[1], -B[0]); shake(2); sfx('mightGust', { step: i }); sfx('wing');
  strikeSpots((s) => boxHit(h, F, s) || boxHit(h, B, s), { heavy: U.hit.heavy, cast: h.cast, key: KEY });
  for (const m of W.ents) { if (m.dead) continue; const on = boxHit(h, F, m); if (!on && !boxHit(h, B, m)) continue; hitTarget(h, m, on ? U.hit : { ...U.hit, mult: (U.hit.mult ?? 1) * U.back.k }, h.x + (on ? -1 : 1) * h.face * 200, KEY, h.cast); }
}

/** Each step (logic/shapes.ts): the ring goes round him. */
export function mightTick(h: Hero, dt: number): void {
  const q = S.ring; if (!q) return; if (h.dead) { S.ring = null; return; } q.t += dt; const K = q.K, r = K.r * q.big; if (q.t >= K.time - 1e-9) { S.ring = null; const a = orbitAt(q.t), p = petNow(); if (p && (p.act === 'fly' || p.act === 'chin' || p.act === 'sit')) petFrom(h, { x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r * K.yScale, z: h.z + 12 }, 0.3); return; } // she flies back from where its head was
  const near = (x: number, y: number, w = 0): boolean => { const dx = Math.max(0, Math.abs(x - h.x) - w / 2) / r, dy = (y - h.y) / (r * K.yScale); return dx * dx + dy * dy <= 1; };
  for (const p of W.projs) { // what flies at him: no cart, no ring along the floor
    if (p.dead || (p.k !== 'shot' && p.k !== 'orb' && p.k !== 'bomb') || (p.k === 'bomb' && p.fuse) || !(Math.hypot(p.x - h.x, p.y - h.y) <= r)) continue;
    p.dead = true; S.burntAt = game.atime; branchTally.burnt++; burntFx(p.x, p.y, p.k === 'shot' ? 21 : p.z); sfx('petFire');
  }
  for (const m of W.ents) {
    if (m.dead || m.remove || inert(m.kind) || m.state === 'spawn' || m.z > h.z + K.top || m.z + m.h < h.z || !near(m.x, m.y, m.w) || q.t - (q.on.get(m) ?? -Infinity) < K.every - 1e-9) continue;
    if (hitTarget(h, m, { ...K.hit, light: true, still: true }, h.x, KEY, q.cast)) q.on.set(m, q.t);
  }
}
/** What the blows that are only data look and sound like as they land: the shove, 践踏. False: none of them. */
export function mightBlow(h: Hero, far: number): boolean { if (h.mkey !== KEY) return false; const s = (h.move as SkillSpec | null)?.plant ? 'shove' : h.move?.armor === true && !(h.move as SkillSpec).suck ? 'stamp' : 'turn'; if (s === 'shove') { shoveFx(h, far); sfx('shieldBlow'); sfx('breath'); } else if (s === 'stamp') { stampFx(h, far); shake(6); sfx('slam'); sfx('beast', { step: 2 }); } else { sfx('rushEnd'); dust(h.x, h.y, 10); } return true; }
