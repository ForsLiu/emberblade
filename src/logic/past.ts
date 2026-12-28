// 旧我 (BACKLOG 254, SPEC M9 9., docs/CLASS.md 奇术师): whatever an 奇术师's skill does that hurts is done once more `after` s later, from the same place, the same
// way, × `mult`, by the self he was then, who stands there meanwhile. No actor: nothing strikes him, he blocks nobody, he has no
// outline, and he strikes a place, not somebody. He leaves none himself, lights no 水晶, stops and shakes nothing. How many there are has no
// limit. A new room, a fall, another branch: gone. Which skills leave one: `past` in data/skills.json; the numbers: `past` in data/branches.json.
import { game, save, sfx, W } from './state';
import { dbgPush } from './fx';
import { boxHit, hitTarget } from './combat';
import { boonTally } from './boons';
import { mergedFrom } from './numMerge';
import { striking } from './machines';
import { skillSpec } from './branch';
import { branchTally } from './stats';
import { driftOn } from './drift';
import type { Box, HitSpec, MoveSpec, PastCore } from './data';
import { corridorNow } from './corridor';
import { early, earlyK } from './boonMage';
import { doorLine, selfK, shellCast, shellDone, shellK, shellLeaves } from './chronoGear';
import type { MageMove } from './mageSets';
import type { BallProj, DartProj, Hero, PitProj, SlitProj, StarProj } from './types';

type Thrown = StarProj | PitProj | SlitProj | BallProj | DartProj;
/** One who was: move `key` of cast `cast` from (`x`, `y`); `fire`: game time he does the first of it, `mt0` s into the move then; `last`: the last of it; `deeds`: what is still to do. */
export interface Past { /** how hard his blows are, × the hero's own */ k: number; /** 回音 has him twice as hard (BACKLOG 268; the drawing) */ loud?: true; /** 早到 (BACKLOG 269; the drawing) */ soon?: true; /** He came of no skill: he throws a 大飞弹 (时空回廊, BACKLOG 265) */ lone?: true; /** he has begun */ begun?: true; key: string; move: MoveSpec; cast: number; x: number; y: number; z: number; face: number; born: number; /** s from his skill to his turn: sooner in a 时差 (BACKLOG 261) */ wait: number; fire: number; mt0: number; last: number; deeds: { at: number; y: number; run: (q: Past) => void }[] }
const S = { all: [] as Past[] };
/** How long he is still seen after the last of it, s (the drawing). */
export const FADE = 0.45;

export const pastCore = (): PastCore | null => (save.branch ? W.D.branches[save.branch]?.core?.past ?? null : null);
/** What his blows are counted under. */
export const pastName = (): string => W.D.branches.chrono.passives[0];
/** A blow of his: on a boss it is no more than its number (and a 重击 a 重击), or he would never let it begin a move. */
export const byPast = (key: string): boolean => key === pastName() && !!pastCore();
/** Skill `k` leaves one behind now. */
export const leavesPast = (k: string | null | undefined): boolean => !!k && !!pastCore() && (!!skillSpec(k as never)?.past || !!corridorNow()?.also.includes(k) || shellLeaves(k));
/** How much sooner he comes in a 时差 (BACKLOG 261), ×. */
export const pastSooner = (): number => { const C = pastCore(), D = driftOn(); return C && D ? Math.min(1, D.past / C.after) : 1; };
/** How hard the blows of those of cast `cast` are, or would be, × the hero's own. */
export const pastK = (cast: number): number => S.all.find((q) => !q.lone && q.cast === cast)?.k ?? pastBase() * shellK(cast);
/** How hard any of them strikes now, × the hero's own: 时空回廊's or the branch's, or 钟楼 3 件's (the passive's info too). */
export const pastBase = (): number => { const N = corridorNow(), C = pastCore(); return N ? selfK(N.mult, true) : C ? selfK(C.mult, false) : 1; };
/** A new run or room, 一键复位, a fall, another branch or class. */
export function resetPast(): void { S.all = []; }
export const pastsNow = (): readonly Past[] => S.all;
/** Those who have not begun yet, the soonest first: s left, of how many. */
export const pastsWait = (): { left: number; of: number }[] => { const C = pastCore(); return C ? S.all.filter((q) => q.fire > game.atime).map((q) => ({ left: q.fire - game.atime, of: q.wait })).sort((a, b) => a.left - b.left) : []; };

/** The hero's skill has just done something: the one of that cast (in 时空回廊 three, one after another: BACKLOG 265) will do `run` when his time comes. */
function later(h: Hero, run: (q: Past) => void): void {
  const C = pastCore(); if (!C || !leavesPast(h.mkey) || !h.move) return; let l = S.all.filter((o) => !o.lone && o.cast === h.cast); const move = h.move;
  if (!l.length) { const k = pastK(h.cast), soon = Math.min(pastSooner(), earlyK(h.cast, C.after)), loud = shellCast(h.cast) ? { loud: true as const } : {}; l = (corridorNow()?.after ?? [C.after]).map((s): Past => ({ k, key: h.mkey!, move, cast: h.cast, x: h.x, y: h.y, z: h.z, face: h.face, born: game.atime, wait: s * soon, fire: game.atime + s * soon, mt0: h.mt, last: 0, deeds: [], ...loud, ...(early(h.cast) ? { soon: true as const } : {}) })); if (early(h.cast)) boonTally('early'); S.all.push(...l); if (loud.loud) shellDone(); }
  for (const q of l) { q.last = game.atime + q.wait; q.deeds.push({ at: q.last, y: h.y, run }); }
}
/** One who came of no skill stands at (`x`, `y`): `wait` s from now he does move `move`, from `mt0` s into it on, `run` at that moment. */
export function pastStands(h: Hero, at: { x: number; y: number }, wait: number, move: MoveSpec, key: string, mt0: number, run: (q: Past) => void): void {
  if (!pastCore()) return; const fire = game.atime + wait; S.all.push({ k: 1, lone: true, key, move, cast: h.cast, x: at.x, y: at.y, z: 0, face: h.face, born: game.atime, wait, fire, mt0, last: fire, deeds: [{ at: fire, y: at.y, run }] });
}
/** The hero's skill has just done something of its own making (a set's, BACKLOG 256): the 旧我 of that cast does `run` in his turn. */
export const pastDoes = later;
const weaker = <T extends HitSpec>(s: T, k: number): T => ({ ...s, mult: (s.mult ?? 1) * k, stop: 0 });
/** 气浪 or one strike of 扫光 went out (logic/hero.ts moveStep). */
export function pastHit(h: Hero, hit: HitSpec & { box: Box }): void {
  if (!leavesPast(h.mkey)) return; const spec = weaker(hit, pastK(h.cast)), b = hit.box, ray = !!h.move?.moveY && !!h.move.multi && !(h.move as MageMove).sweep;
  later(h, (q) => {
    const now = W.hero; if (!now) return; if (ray) doorLine(q, b, spec, (m, s, from) => byHim(() => hitTarget(now, m, s, from, pastName(), q.cast))); /* 钟楼 5 件 (BACKLOG 268) */ const lo = q.x + (q.face > 0 ? b[0] : -b[1]); dbgPush(lo, lo + b[1] - b[0], q.y, b[2], q.z + b[3], q.z + b[4], 0, 0.1);
    for (const m of W.ents) if (!m.dead && !m.remove && boxHit(q, b, m)) byHim(() => hitTarget(now, m, spec, q.x, pastName(), q.cast));
  });
}
/** 引星, 引力井 or 空间切割 `p` is out (logic/arcane.ts), in 时空回廊 a 火球 or a 冰锥 too (logic/element.ts): his goes to the same place. */
export function pastThrow(h: Hero, p: Thrown): void {
  if (!leavesPast(h.mkey)) return; const k = pastK(h.cast), own = { ...p, t: 0, past: true as const, src: pastName() };
  if (own.k === 'star') own.S = weaker(own.S, k); else if (own.k === 'slit') own.L = weaker(own.L, k); else if (own.k === 'pit') own.P = { ...own.P, hit: weaker(own.P.hit, k), blast: weaker(own.P.blast, k) }; else if (own.k === 'ball') own.B = { ...own.B, blast: weaker(own.B.blast, k) }; else own.D = weaker(own.D, k);
  later(h, () => { W.projs.push(own.k === 'dart' ? { ...own, hit: new Set() } : { ...own }); });
}
/** The hero's own of cast `cast` came to nothing (空间切割, struck before it split): so does his. */
export function pastBroken(cast: number): void { S.all = S.all.filter((q) => q.cast !== cast); }
/** 逆转 (BACKLOG 261): everyone still waiting begins now, each as he would have, only at once. */
export function hurryPasts(): void { for (const q of S.all) { const by = q.fire - game.atime; if (by <= 0) continue; q.fire -= by; q.last -= by; for (const d of q.deeds) d.at -= by; } }
/** `f` is a blow of his: not of the hero's own hand (whom he fights, whom the 精灵 go for, stay as they are), its numbers run into one. */
export const byHim = <T>(f: () => T): T => striking(() => mergedFrom(pastName(), f));

/** Each step (game time; logic/hero.ts). */
export function pastTick(h: Hero): void {
  if (!S.all.length) return; if (h.dead) { resetPast(); return; }
  for (const q of S.all) while (q.deeds.length && game.atime >= q.deeds[0].at - 1e-9) { const d = q.deeds.shift()!; if (!q.begun) { q.begun = true; branchTally.echoes++; sfx('past'); } q.y = d.y; d.run(q); }
  S.all = S.all.filter((q) => q.deeds.length || game.atime < q.last + FADE);
}
