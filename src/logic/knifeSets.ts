// The 通用防具套 on a 刺客 (BACKLOG 291, SPEC M10 刺客的套装和史诗, docs/CLASS.md 四套通用防具套，穿在刺客身上): 巡夜者 changes 甩刀 (3 件 how long and deep its fan; 5 件 the
// knives stay in the floor a while, pressed again all of them fly back, through whoever is in the way, what sticks in somebody drawn out with them), 灰烬 乱刺 (3 件 its
// reach; 5 件 once round the nearest as he stabs, then the finisher of logic/setMoves.ts in place of the last one), 黄铜 烟雾弹 (3 件 how wide; 5 件 three balls rolled out ahead,
// logic/smoke.ts), 晨曦 扫腿 (logic/setForms.ts: the reach, the pillar). These are the skill itself (改技能本身的). Numbers: data/sets.json.
import { game, sfx, W } from './state';
import { inert, DOOR_STOP, ROOM } from './consts';
import { clamp } from './util';
import { burst, dbgPush, dust } from './fx';
import { roomX } from './physics';
import { bigOf } from './pace';
import { hitTarget } from './combat';
import { strikable } from './props';
import { strikeSpots } from './choice';
import { statusOf } from './status';
import { backstab } from './back';
import { pullFrom, pullOut, stuckIn } from './knives';
import { skillBonus } from './sets';
import type { Box, MoveSpec, Plant, Rolls, Round } from './data';
import type { SetMove } from './setMoves';
import type { Hero, Mon } from './types';

/** A move as these sets make it. */
export type KnifeMove = MoveSpec & { plant?: Plant; round?: Round; rolls?: Rolls };
const STAR = '#fff6d8', IRON = '#b9c0cc';

/** Skill move `d` as bonus `b` of the set that changes it makes it (logic/setMoves.ts setMove, before setForms.ts formMove and 技能范围). */
export function knifeForm(b: Record<string, unknown>, d: MoveSpec): MoveSpec {
  const reach = b.reach as number | undefined, wide = b.blast as number | undefined, P = b.plant as Plant | undefined, R = b.round as Round | undefined, O = b.rolls as Rolls | undefined;
  if (reach && d.multi) { const m = d.multi.box; d = { ...d, multi: { ...d.multi, box: [m[0], m[1] * reach, m[2], m[3], m[4]] } }; }
  if (reach && d.hits) d = { ...d, hits: d.hits.map((h) => (h.box[0] < 0 ? { ...h, box: [h.box[0] * reach, h.box[1], h.box[2], h.box[3], h.box[4]] as Box } : h)) }; // (扫腿 goes behind him too; ahead: formMove)
  if (wide && d.smoke) d = { ...d, smoke: { ...d.smoke, blast: { ...d.smoke.blast, r: d.smoke.blast.r * wide } } };
  if (O && d.smoke) d = { ...d, rolls: O, smoke: { ...d.smoke, blast: { ...d.smoke.blast, mult: O.mult } } } as KnifeMove;
  if (P && d.hits) d = { ...d, plant: P } as KnifeMove;
  // once round, then the finisher in place of the last stab: nothing cuts it short before (as 扫光's, BACKLOG 256)
  if (R && d.multi) d = { ...d, hits: undefined, dur: d.multi.to + R.after, cancel: d.multi.to + R.after + 1, round: R } as KnifeMove;
  return d;
}

// ---- 巡夜者 5 件

/** `hitDone` of a 甩刀 whose knives are in the floor, of a call whose knives are off. */
const DOWN = -97;
/** One knife in the floor: seconds left, game time it came down, its place in the fan. */
export interface Planted { x: number; y: number; left: number; born: number; i: number }
/** One on its way back to his hand: from where, how long it has been (below 0: not off yet), whose body it came out of, where it was a step ago. */
export interface Homing { x0: number; y0: number; z0: number; t: number; m: Mon | null; x: number; y: number }
const F = { floor: [] as Planted[], home: [] as Homing[], /** whom the knives of this call have struck */ hit: new Set<Mon>(), cast: -1, P: null as Plant | null, k: '', big: 1 };
export const plantedNow = (): readonly Planted[] => F.floor;
export const homingNow = (): readonly Homing[] => F.home;
/** Where he is, how high the hand that catches them. */
const HAND = 24;
/** Skill `k`'s 巡夜者 5 件 while it works, else null. */
export const plantOf = (k: string | null | undefined): Plant | null => (k ? (skillBonus(k).plant as Plant | undefined) ?? null : null);
/** Where knife `i` of `n` thrown from (`x`, `y`) comes down, the nearest first, all over the fan `box`. */
export function fanSpot(o: { x: number; y: number; face: number }, box: Box, i: number, n: number): { x: number; y: number } {
  return { x: roomX(o.x + o.face * (box[0] + (box[1] - box[0]) * ((i + 0.5) / n))), y: clamp(o.y + ((i * 5) % n / (n - 1) * 2 - 1) * box[2] * 0.8, ROOM.top, ROOM.bot) };
}
/** Each step of a 甩刀 with `plant`: as it strikes, its knives are in the floor (those of the last one are gone). Of a call: at its moment all of them are off. */
export function plantStep(e: Hero, d: MoveSpec, t: number): void {
  const P = (d as KnifeMove).plant, H = d.hits?.[0], fx = (d as SetMove).setFx; if (e.hitDone.has(DOWN)) return;
  if (fx?.kind === 'call') { const C = plantOf(e.mkey); if (C && t >= C.call.t) { e.hitDone.add(DOWN); calls(e, C); } return; }
  if (!P || !H || t < H.t) return; e.hitDone.add(DOWN);
  F.floor = Array.from({ length: P.n }, (_, i) => ({ ...fanSpot(e, H.box, i, P.n), left: P.time, born: game.atime, i }));
}
/** 甩刀 pressed again with its knives in the floor: the call, no mana, the cooldown stays the first one's; else null. */
export function callPress(h: Hero, k: string): SetMove | null {
  const P = plantOf(k); if (!P || h.z > 0 || !F.floor.length) return null;
  return { dur: P.call.dur, cancel: P.call.cancel, inv: null, setFx: { kind: 'call' } } as SetMove;
}
/** How much longer 甩刀 `k` pressed again calls them back, 1 to 0 (the HUD, as 炮匠's second shell); 0: nothing to call. */
export const callShare = (k: string): number => { const P = plantOf(k); return P && F.floor.length ? clamp(F.floor[0].left / P.time, 0, 1) : 0; };
/** Everybody who can be struck by them. */
const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && strikable(m) && statusOf(m) !== 'inv';
/** All of them up: out of the floor, and out of whoever they stick in (each once more, as any drawn out). */
function calls(e: Hero, P: Plant): void {
  const fly = (x: number, y: number, z: number, i: number, m: Mon | null): Homing => ({ x0: x, y0: y, z0: z, t: -i * P.gap, m, x, y });
  F.home = F.floor.map((q, i) => fly(q.x, q.y, 0, i, null)); for (const q of F.floor) dust(q.x, q.y, 2); F.floor = [];
  for (const m of W.ents) { const n = m.dead || m.remove ? 0 : stuckIn(m); if (!n) continue; pullFrom(m, backstab(m, e.mkey ?? '', e)); for (let i = 0; i < n; i++) F.home.push(fly(m.x, m.y, m.z + m.h * (0.4 + 0.1 * (i % 4)), i, m)); }
  Object.assign(F, { hit: new Set(), cast: e.cast, P, k: e.mkey ?? 'other', big: bigOf(e) }); pullOut(e); sfx('pull', { step: 2 }); sfx('knife');
}
/** Where one on its way is, `u` of it (0 to 1): up off the floor, over, into his hand. */
export function homeAt(q: Homing, h: Hero, u: number): { x: number; y: number; z: number } { const k = u ** 1.5; return { x: q.x0 + (h.x - q.x0) * k, y: q.y0 + (h.y - q.y0) * k, z: q.z0 + (h.z + HAND - q.z0) * k + 26 * Math.sin(Math.PI * u) }; }
/** Each step (logic/setMoves.ts setTick): those in the floor go by themselves in the end; those on their way strike whoever they pass, each enemy once a call, out of whoever they came. */
export function knifeSetsTick(dt: number): void {
  const h = W.hero; if (!h || h.dead) { resetKnifeSets(); return; }
  if (F.floor.length) { for (const q of F.floor) q.left -= dt; F.floor = F.floor.filter((q) => q.left > 0); }
  const P = F.P; if (!F.home.length || !P) return; let got = 0;
  for (const q of F.home) {
    q.t += dt; if (q.t <= 0) continue; const u = Math.min(1, q.t / P.fly), p = homeAt(q, h, u), lo = Math.min(q.x, p.x), hi = Math.max(q.x, p.x), y0 = Math.min(q.y, p.y) - P.depth, y1 = Math.max(q.y, p.y) + P.depth, from = q.x0; q.x = p.x; q.y = p.y; dbgPush(lo, hi, p.y, P.depth, 0, P.top, 0, 0.04);
    for (const m of W.ents) if (m !== q.m && !F.hit.has(m) && there(m) && m.z < P.top && m.x + m.w / 2 >= lo && m.x - m.w / 2 <= hi && m.y > y0 && m.y < y1 && hitTarget(h, m, P.hit, from, F.k, F.cast)) { F.hit.add(m); burst(m.x, m.y, m.z + m.h * 0.5, 4, STAR, 90, 0.2, 2); }
    if (game.choice) strikeSpots((s) => s.x + s.w / 2 >= lo && s.x - s.w / 2 <= hi && s.y > y0 && s.y < y1 && s.z <= P.top, { cast: F.cast, key: F.k, own: false }); // (no last blow of his: DECISIONS 巡夜者的踏地)
    if (u >= 1) got++;
  }
  if (got) { F.home = F.home.filter((q) => q.t < P.fly); burst(h.x, h.y, h.z + HAND, 2, IRON, 40, 0.15, 1); sfx('stick'); }
}
/** The bots: pressed again as soon as his hands are free and somebody is in the way of one or has one in them. */
export function callPick(h: Hero): string | null {
  if (!F.floor.length || !plantOf('knifeFan') || h.z > 0 || !(['idle', 'walk', 'run'].includes(h.state) || (h.state === 'move' && !!h.move && h.mt >= h.move.cancel))) return null; const P = plantOf('knifeFan')!;
  return W.ents.some((m) => there(m) && !inert(m.kind) && (stuckIn(m) > 0 || F.floor.some((q) => { const lo = Math.min(q.x, h.x), hi = Math.max(q.x, h.x), u = hi > lo ? clamp((m.x - h.x) / (q.x - h.x), 0, 1) : 0; return m.x + m.w / 2 >= lo && m.x - m.w / 2 <= hi && Math.abs(h.y + (q.y - h.y) * u - m.y) < P.depth; }))) ? 'knifeFan' : null;
}

// ---- 灰烬 5 件

/** The round under way: whose cast, about whom (null: nobody near, he stabs ahead as ever) or, once they are gone, where they stood; from which side; where he set off. */
const O = { cast: -1, m: null as Mon | null, on: false, x: 0, y: 0, w: 0, side: -1, x0: 0, y0: 0 };
/** Past poses of him going round, the newest last (the drawing). */
const ghosts: { x: number; y: number; face: number; at: number }[] = [];
export const roundGhosts = (): readonly { x: number; y: number; face: number; at: number }[] => ghosts;
/** Whom he goes round now and how far round he is (0 to 1); null: nobody. */
export const roundNow = (h: Hero): { x: number; y: number; rx: number; ry: number; u: number; side: number } | null => { const d = h.move as KnifeMove | null; return h.state === 'move' && d?.round && O.on && O.cast === h.cast ? { x: O.x, y: O.y, ...ringOf(d), u: turned(d, h.mt), side: O.side } : null; };
const ringOf = (d: KnifeMove): { rx: number; ry: number } => { const rx = O.w / 2 + d.round!.off; return { rx, ry: Math.min(rx * d.round!.yScale, d.multi!.box[2] * 0.75) }; }; // (never out of his own reach)
const turned = (d: KnifeMove, t: number): number => clamp((t - d.multi!.from) / (d.multi!.to - d.multi!.from), 0, 1);
/** Each step of a move with `round`: right up to the nearest in front, then once round it, his face to it all the way. */
export function roundStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d as KnifeMove, R = K.round, M = d.multi; if (!R || !M) return;
  if (O.cast !== e.cast) {
    const m = W.ents.filter((q) => !q.dead && !q.remove && q.state !== 'spawn' && !inert(q.kind) && strikable(q) && (q.x - e.x) * e.face > -q.w / 2 && Math.abs(q.x - e.x) - q.w / 2 <= M.box[1] && Math.abs(q.y - e.y) <= M.box[2] + R.see).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0] ?? null;
    Object.assign(O, { cast: e.cast, m, on: !!m, w: m?.w ?? 0, x: m?.x ?? 0, y: m?.y ?? 0, side: m && Math.abs(e.x - m.x) > 1 ? Math.sign(e.x - m.x) : -e.face, x0: e.x, y0: e.y }); ghosts.length = 0;
  }
  if (!O.on) return; if (O.m && !O.m.dead && !O.m.remove) { O.x = O.m.x; O.y = O.m.y; }
  const { rx, ry } = ringOf(K), a = turned(K, t) * Math.PI * 2, k = Math.min(1, t / M.from), x = O.x + O.side * Math.cos(a) * rx, y = O.y + Math.sin(a) * ry;
  e.vx = 0; e.vy = 0; e.x = Math.min(roomX(O.x0 + (x - O.x0) * k), game.doorOpen ? ROOM.w : DOOR_STOP); e.y = clamp(O.y0 + (y - O.y0) * k, ROOM.top, ROOM.bot); if (Math.abs(O.x - e.x) > 2) e.face = Math.sign(O.x - e.x);
  const g = ghosts.at(-1); if (t >= M.from && (!g || Math.hypot(g.x - e.x, (g.y - e.y) * 2) > rx * 0.7)) { ghosts.push({ x: e.x, y: e.y, face: e.face, at: game.atime }); if (ghosts.length > 4) ghosts.shift(); }
}

/** What 黄铜 5 件 makes of 烟雾弹 while it works, else null. */
export const rollsOf = (k: string): Rolls | null => (skillBonus(k).rolls as Rolls | undefined) ?? null;
/** Another room, a new run, 一键复位, another branch or class. */
export function resetKnifeSets(): void { F.floor = []; F.home = []; F.hit = new Set(); F.cast = -1; F.P = null; O.cast = -1; O.m = null; O.on = false; ghosts.length = 0; }
