// 元素师's own gear (BACKLOG 266, SPEC M9 魔法师的套装和史诗, docs/CLASS.md 元素师 专属装备):
// - 天气房 (冰墙): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 reactions as wide, and their marks handed on as far, × `react`; 5 件 his own fire on
//   his own wall: all of it goes up in hot steam (`melt`), rolling out to the side the enemies are on, and 冰墙 is back sooner (BACKLOG 279); his thunder on it: it flies to pieces both ways (`shards`). Either way the wall is gone.
// - 三色 (雷击): 2 件 `more` bolts; 3 件 the kth reaction of a cast × (1 + `chain` (k − 1)).
// - 三相: every `every`th of his own 元素 skills brings all three marks: whoever it strikes reacts there and then (logic/reaction.ts).
// - 避雷针: whoever has reacted has a rod in the head for `life` s; each skill he sends out brings a bolt down on every rod, `gap` s apart at least.
// The steam, the pieces and the rods' bolts are 跟出来的伤害: counted under the set's or the staff's name, no mark, setting nothing off.
// Numbers: data/sets.json, data/epics.json.
import { game, sfx, W } from './state';
import { inert, ROOM, VW } from './consts';
import { rnd } from './util';
import { flyLift, shake } from './fx';
import { heroDot } from './damage';
import { fixedHit } from './ways';
import { extraHit } from './extraHit';
import { epicName, setBonus } from './sets';
import { recordEpicFx, recordGear, recordSetFx } from './stats';
import { isSkillKey, skillSpec } from './branch';
import { save } from './state';
import { striking } from './machines';
import { rangeK } from './pace';
import { wallHalf, wallsNow } from './weather';
import type { Melt, Shards, ThreePhase, Rod } from './data';
import type { DartProj, Hero, Mon, WallProj } from './types';

interface Room { react?: number; melt?: Melt; shards?: Shards }
interface Colours { more?: number; chain?: number }
const room = (): Room => setBonus('weatherRoom'), colours = (): Colours => setBonus('threeColors');
/** 天气房 3 件: reactions this much wider. */
export const reactWide = (): number => room().react ?? 1;
/** 三色 2 件: how many 雷击 strikes, its own `n` and these. */
export const strikeMany = (n: number): number => n + (colours().more ?? 0);
/** 三色 3 件: the `k`th reaction of a cast is this much harder. */
export function chainK(k: number): number { const c = colours().chain; if (!c || k < 2) return 1; if (k === 2) recordSetFx('threeColors', 3); return 1 + c * (k - 1); }

export const chained = (): boolean => !!colours().chain;

/** A wall gone up in steam: `wall` where it stood, `t` s ago, `n` of its ticks dealt; `r` px to either side of `x`, the middle of it. */
export interface Mist { wall: number; x: number; r: number; t: number; n: number; M: Melt }
/** A bolt down on a rod, `at` (game time) (the drawing). */
export interface RodBolt { x: number; y: number; top: number; at: number; seed: number }
const S = { mists: [] as Mist[], pins: new Map<Mon, { left: number; at: number }>(), struck: -Infinity, bolts: [] as RodBolt[], seed: 0, turn: 0, three: new Set<number>(), cloud: false };
/** How long a bolt on a rod is seen, s; how long the rod shines before it. */
export const ROD_BOLT = 0.2;
export function resetElementGear(): void { Object.assign(S, { mists: [], pins: new Map(), struck: -Infinity, bolts: [], turn: 0, three: new Set(), cloud: false }); }
/** A new room: what stood in the last one stays there. */
export function elementGearLeaves(): void { S.mists = []; S.pins.clear(); S.bolts = []; }
export const mistsNow = (): readonly Mist[] => S.mists;
export const rodBolts = (): readonly RodBolt[] => S.bolts;
/** The rod in `m`'s head: s left, s since a bolt struck it; null: none. */
export const pinOf = (m: Mon): { left: number; struck: number } | null => { const p = S.pins.get(m); return p ? { left: p.left, struck: game.atime - p.at } : null; };

// ---- 天气房 5 件
const gone = (p: WallProj): void => { p.dead = true; for (let i = 0; i < 16; i++) W.parts.push({ t: 'spark', x: p.x + rnd(-8, 8), y: rnd(ROOM.top, ROOM.bot), z: rnd(4, 42), vx: rnd(-40, 40), vz: rnd(20, 90), life: 0.4, max: 0.4, size: rnd(2, 4), col: '#ffffff', g: 300 }); };
/** His own wall between `x0` and `x1` that fire flying through would send up, the nearest to `x0`; null: none, or no 5 件. */
export function wallInWay(x0: number, x1: number): WallProj | null {
  if (!room().melt) return null; const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
  return wallsNow().filter((p) => p.x + wallHalf(p) >= lo && p.x - wallHalf(p) <= hi).sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0))[0] ?? null;
}
/** The steam of wall `p`: from its near edge `wide` px out, to the side more enemies would stand in it on (as many: the way it was put up). */
function steamOf(p: WallProj, M: Melt): { x: number; r: number; on: number } {
  const r = (M.wide * p.big) / 2, to = (face: number): { x: number; r: number; on: number } => { const x = p.x + face * (r - wallHalf(p)); return { x, r, on: W.ents.filter((m) => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && Math.abs(m.x - x) - m.w / 2 <= r).length }; };
  const ahead = to(p.face), back = to(-p.face); return back.on > ahead.on ? back : ahead;
}
/** His fire went off at `x`, `r` px round. */
export function fireOnWall(x: number, r: number): void {
  const M = room().melt; if (!M) return; let any = false;
  for (const p of wallsNow()) if (Math.abs(p.x - x) <= r + wallHalf(p)) { any = true; const at = steamOf(p, M); gone(p); S.mists.push({ wall: p.x, x: at.x, r: at.r, t: 0, n: 0, M }); shake(3); sfx('reactSteam', { step: 0 }); }
  const cds = W.hero?.cds as Record<string, number> | undefined, k = W.D.sets.weatherRoom.skill; if (any && cds?.[k]) cds[k] = Math.max(0, cds[k] - M.wallCd);
}
/** His thunder came down between `lo` and `hi`: the walls there; where each stood. */
export function thunderOnWall(lo: number, hi: number, cast: number): number[] {
  const A = room().shards; if (!A) return []; const on = wallsNow().filter((p) => p.x + wallHalf(p) >= lo && p.x - wallHalf(p) <= hi);
  for (const p of on) {
    gone(p); shake(4); sfx('wallBreak'); const D = { ...A, t: 0, spread: 0 };
    for (const face of [-1, 1]) for (let i = 0; i < A.n; i++) { const q: DartProj = { isProj: true, k: 'dart', extra: W.D.sets.weatherRoom.name, x: p.x + face * wallHalf(p), x0: p.x, from: p.x, y: ROOM.top + ((ROOM.bot - ROOM.top) * (i + 0.5)) / A.n, z: 22, vy: 0, face, t: 0, src: W.D.sets.weatherRoom.name, cast, big: p.big, D, hit: new Set() }; W.projs.push(q); }
  }
  return on.map((p) => p.x);
}
/** 元素天灾's waves come down all over the picture. */
export function stormOnWall(mark: 'fire' | 'ice' | 'thunder', cast: number): void { const lo = game.camX, hi = lo + VW; if (mark === 'fire') fireOnWall((lo + hi) / 2, VW / 2); else if (mark === 'thunder') thunderOnWall(lo, hi, cast); }

// ---- 三相
const three = (): ThreePhase | null => (epicName('threePhase') ? (W.D.epics.threePhase as ThreePhase) : null);
/** He used skill `k`, its move `cast` (logic/hero.ts): each `every`th of his own 元素 skills is the one. */
export function phaseCast(h: Hero, k: string): void {
  if (isSkillKey(k) && skillSpec(k)?.cloud) S.cloud = false; // another cloud: what the last one never struck with is gone
  const T = three(), s = isSkillKey(k) ? skillSpec(k) : null; if (!T || !s?.mark || s.school !== save.branch || s.awaken) return;
  S.turn = (S.turn + 1) % T.every; if (S.turn) return;
  if (s.cloud) S.cloud = true; else { S.three.add(h.cast); if (S.three.size > 12) S.three.delete([...S.three][0]); } // the cloud itself strikes nobody: its first bolt does
  recordEpicFx(epicName('threePhase')!); sfx('orbs');
  ['#ff8a2a', '#bcd7ff', '#e6d98a'].forEach((col, i) => W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 4 + i * 5, vr: 100, life: 0.24, max: 0.24, col }));
}
/** Cast `cast` brings all three marks. */
export const allThree = (cast: number): boolean => S.three.has(cast);
/** The cloud strikes, a cast of its own: the first one after a 雷云 that was the one brings them too. */
export function cloudPhase(cast: number): void { if (S.cloud) { S.cloud = false; if (three()) S.three.add(cast); } }
/** The cloud overhead still has them to bring (the drawing). */
export const cloudThree = (): boolean => S.cloud && !!three();
/** How many of his 元素 skills since the last one with all three (the twigs of the staff); null: another staff. */
export const phaseTurn = (): number | null => (three() ? S.turn : null);

// ---- 避雷针
const rod = (): Rod | null => (epicName('rod') ? (W.D.epics.rod as Rod) : null);
/** `m` has reacted. */
export function pin(m: Mon): void { const R = rod(); if (R && !m.dead && !inert(m.kind)) S.pins.set(m, { left: R.life, at: S.pins.get(m)?.at ?? -Infinity }); }
/** The hero sent out a skill (logic/hero.ts startMove): a bolt on every rod. It staggers nobody and sets a boss back by nothing. */
export function rodStrikes(h: Hero): void {
  const R = rod(), name = epicName('rod'); if (!R || !name || !S.pins.size || game.atime - S.struck < R.gap - 1e-9) return;
  S.struck = game.atime; sfx('cloudZap');
  for (const [m, p] of [...S.pins]) {
    if (m.dead || m.remove) continue; p.at = game.atime; S.bolts.push({ x: m.x, y: m.y, top: m.z + (m.held ?? 0) + flyLift(m) + m.h + 8, at: game.atime, seed: ++S.seed });
    for (let i = 0; i < 5; i++) W.parts.push({ t: 'spark', x: m.x, y: m.y, z: m.z + m.h, vx: rnd(-90, 90), vz: rnd(20, 120), life: 0.25, max: 0.25, size: 2, col: i % 2 ? '#e6d98a' : '#fff6d8', g: 420 });
    striking(() => extraHit(m, R.hit, h.x, name));
  }
}

/** Each step (logic/hero.ts): the steam burns whoever is in it, the rods run out. */
export function elementGearTick(dt: number): void {
  for (const [m, p] of S.pins) { p.left -= dt; if (p.left <= 1e-9 || m.dead || m.remove || !rod()) S.pins.delete(m); }
  if (S.bolts.length) S.bolts = S.bolts.filter((b) => game.atime - b.at < ROD_BOLT);
  if (!S.mists.length) return; const seen = game.focus, name = W.D.sets.weatherRoom.name, due = new Map<Mon, Melt>();
  for (const c of S.mists) {
    c.t += dt; if (c.t < (c.n + 1) * c.M.every - 1e-9) continue; c.n++;
    for (const m of W.ents) if (!m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && m.z < c.M.top && Math.abs(m.x - c.x) - m.w / 2 <= c.r) due.set(m, c.M); // two on one spot: one of them
  }
  for (const [m, M] of due) { const got = fixedHit(m, heroDot(m, M.mult, name), 'dot', name, 'burn'); if (got > 0) recordGear(name, got); }
  S.mists = S.mists.filter((c) => c.t < c.M.time - 1e-9); if (seen && !seen.dead) game.focus = seen; // the HP bar stays with whom the hero fights
}
/** The bots: a wall of his ahead of him, within `to` px, that 天气房 5 件 would send up; null: none. */
export const wallToBreak = (h: Hero, to: number): WallProj | null => { const M = room().melt; if (!M) return null; return wallsNow().find((p) => (p.x - h.x) * h.face > 0 && Math.abs(p.x - h.x) <= to * rangeK('fireball') && steamOf(p, M).on > 0) ?? null; };
export const breaksWalls = (): boolean => !!room().melt;
