// 狩猎标记 (BACKLOG 289, SPEC M10 9., docs/CLASS.md 猎人): one 猎物 at a time, whoever a 标记箭 struck last. Arrows hurt it more, a trap it treads on twice as much, and whatever sticks in it is driven in
// (logic/traps.ts shuts, logic/knives.ts pinDeep); roused, it walks faster, its blows as they are; a boss's weak spot is lit a moment before its next wind-up. Fallen, 标记箭 is back at once; left behind
// with the room. Any other branch: no 猎物 and nothing of it. The numbers are the branch's `core.hunt`; the bow itself is `moves.assassin.bow1` to `bow3` and `quiver`.
import { save, sfx, W } from './state';
import { inert } from './consts';
import { tierOf } from './afflict';
import { branchData, takesPassives } from './branch';
import { chaseLeft } from './chase'; import { boonFell } from './boonKnife';
import { preyArrow, preyBite } from './hunterGear';
import { branchTally } from './stats';
import type { BranchData, MoveSpec } from './data';
import type { Hero, KnifeProj, Mon } from './types';

type Core = NonNullable<NonNullable<BranchData['core']>['hunt']>;
/** What a 猎人 has; null for anybody else. */
export const huntCore = (): Core | null => branchData()?.core?.hunt ?? null;
const S = { m: null as Mon | null, /** s since it was marked (the drawing) */ t: 0 };
/** A new run, another room, 一键复位, another class: none. */
export function resetHunt(): void { S.m = null; S.t = 0; }
/** The 猎物 there is, and for how long it has been. */
export const preyNow = (): { m: Mon; t: number } | null => (S.m && !S.m.dead && huntCore() ? { m: S.m, t: S.t } : null);
export const isPrey = (e: Mon): boolean => S.m === e && !!huntCore();

/** The moment of a move with `brand`: the arrow with the red string on its way. */
export function brandStep(e: Hero, d: MoveSpec, t: number, hand: { x: number; z: number }, big: number): void {
  const K = d.brand; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  const x = e.x + e.face * hand.x, p: KnifeProj = { isProj: true, k: 'knife', x, y: e.y, z: e.z + hand.z, face: e.face, from: e.x, thrown: e.x, to: e.x + e.face * K.range * big, t: 0, h: K, src: e.mkey ?? 'other', cast: e.cast, out: { left: 0, on: null, own: false } };
  W.projs.push(p); sfx('bowBig'); sfx('callOver');
}
/** A 标记箭 has struck `m`: it is the 猎物 now, whoever was before; dead of it, it was for this moment (the cooldown is back). */
export function mark(m: Mon): void {
  if (!huntCore() || inert(m.kind)) return; const was = S.m; S.m = m; S.t = 0; if (was !== m && m.dead) boonFell(m, 'brand'); /* 散箭 (BACKLOG 303): it was the 猎物 for this moment */ if (was && was !== m) { chaseLeft(was); /* 围猎 (BACKLOG 299) */ if (was.dead && W.hero) W.hero.cds.brand = 0; }
  W.parts.push({ t: 'ringfx', x: m.x, y: m.y, z: m.z + m.h * 0.75, r: 4, vr: 90, life: 0.2, max: 0.2, col: '#e0423a' });
}
/** Each step. */
export function huntTick(h: Hero, dt: number): void {
  if (!S.m) return; if (!huntCore()) { resetHunt(); return; } S.t += dt;
  if (S.m.dead || S.m.remove) { if (S.m.dead) h.cds.brand = 0; resetHunt(); }
}

/** How much more an arrow of move `key` deals `t`, added to every other "deal more". */
export function arrowUp(t: Mon, key: string): number { const C = isPrey(t) ? huntCore() : null; return C && takesPassives(key) ? preyArrow(C.arrow) : 0; }
/** How many times as hard a trap of move `key` bites `t`. */
export function trapK(t: Mon, key: string): number { const C = isPrey(t) ? huntCore() : null; return C && takesPassives(key) ? preyBite(C.trap) : 1; }
/** Its walking only (docs/PILLARS.md: never a wind-up): how many times as fast. */
export function roused(e: Mon): number { const C = isPrey(e) ? huntCore() : null; return C ? 1 + (tierOf(e) === 'boss' ? C.bossWalk : C.walk) : 1; }
/** The marked boss is about to start something (the last of its idling): its weak spot is lit already, and a 重击 there counts as an interrupt, once its cooldown lets it. */
export function litEarly(e: Mon): boolean {
  if (e.kind !== 'boss' || !isPrey(e) || e.dead || e.ghost || e.brkCd > 0 || (e.state !== 'idle' && e.state !== 'walk') || (e.foe && !e.foe.act)) return false;
  return e.cd > 0 && e.cd <= huntCore()!.early;
}
/** HP a blow took off `t` (logic/combat.ts; `trap`: a trap's own; how many have gone off is counted there: logic/traps.ts). */
export function huntCount(t: Mon, took: number, trap: boolean): void { if (save.cls !== 'assassin') return; if (trap) branchTally.trapDmg += took; if (isPrey(t)) branchTally.preyDmg += took; }
