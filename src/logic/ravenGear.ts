// 影舞者's own gear (BACKLOG 300, SPEC M10 刺客的套装和史诗, docs/CLASS.md 影舞者 专属装备):
// - 鸦羽 (锁链钩): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 a 背刺 deals more; 5 件 the hook goes through a whole row: the small ones come to him turned round, their backs to him, and stare
//   `row.stare` s; whoever will not be hauled he goes to, and comes down behind (logic/shade.ts rowStep).
// - 断链 (缚链): 2 件 more goes down the chain (logic/chain.ts); 3 件 two 影印 at once, the jump goes to the one farther from him (logic/shade.ts).
// - 影之牙: a moment after each 背刺 his shadow stabs once more from the same place. 跟出来的伤害: no 背刺 itself, so it never brings on another.
// - 无灯巷: 影杀 has felled somebody: it is back at once, and an 影印 lies where that one fell.
// Numbers: data/sets.json, data/epics.json.
import { game, sfx, W } from './state';
import { DOOR_STOP, ROOM } from './consts';
import { roomX } from './physics';
import { extraHit } from './extraHit';
import { epicName, setBonus } from './sets';
import { leaveMark } from './shade';
import { recordEpicFx, recordSetFx } from './stats';
import type { Stab } from './decoy';
import type { DarkAlley, HookRow, ShadowFang } from './data';
import type { Hero, Mon } from './types';

const coat = (): { stab?: number; row?: HookRow } => setBonus('ravenCoat'), chain = (): { pass?: number; marks?: number } => setBonus('brokenChain');
/** How much more a 背刺 deals, `up` without the set. */
export const stabUp = (up: number): number => coat().stab ?? up;
/** 鸦羽 3 件 (the drawing). */
export const plumed = (): boolean => coat().stab !== undefined;
/** 鸦羽 5 件: 锁链钩 through a whole row, else null. */
export const rowOf = (): HookRow | null => coat().row ?? null;
export const rowDone = (): void => recordSetFx('ravenCoat', 5);
/** The share that goes down 缚链, `share` without the set. */
export const passShare = (share: number): number => chain().pass ?? share;
/** 断链 2 件 (the drawing). */
export const chainThick = (): boolean => chain().pass !== undefined;
/** How many 影印 may lie about at once. */
export const markCap = (): number => chain().marks ?? 1;
export const farDone = (): void => recordSetFx('brokenChain', 3);

// ---- 影之牙
/** A stab of the shadow's: on whom, which way it goes, when (game time); `hit`: it has landed (the drawing). */
export interface Fang { m: Mon; face: number; at: number; hit: boolean; /** the move the 背刺 was of: one from before a boss stopped to speak is none he has struck him with since */ cast: number }
/** A feather off a 背刺 of 鸦羽's (the drawing): where, which way it drifts, when. */
export interface Plume { m: Mon; x: number; y: number; z: number; way: number; at: number }
const S = { fangs: [] as Fang[], plumes: [] as Plume[], last: new WeakMap<Mon, number>(), lamp: -Infinity };
/** How long a feather takes to come down, s; at most so many at once. */
export const PLUME_SEEN = 0.8;
const PLUMES = 8;
/** How long one is seen after it lands, s. */
export const FANG_SEEN = 0.2;
const fang = (): ShadowFang | null => (epicName('shadowFang') ? (W.D.epics.shadowFang as ShadowFang) : null);
/** A new run, another room, another branch: none on its way. */
export function resetRavenGear(): void { S.fangs = []; S.plumes = []; S.last = new WeakMap(); S.lamp = -Infinity; }
/** A 背刺 has landed on `m`, whoever's hand it was (combat.hitTarget): 鸦羽's feather, 影之牙's stab to come. */
export function fangNotes(m: Mon, cast: number): void {
  if (plumed() && !S.plumes.some((q) => q.m === m && game.atime - q.at < 0.25)) { S.plumes.push({ m, x: m.x, y: m.y, z: m.z + Math.min(m.h, 60) * 0.6, way: -m.face /* at its back: clear of the numbers */, at: game.atime }); if (S.plumes.length > PLUMES) S.plumes.shift(); }
  const F = fang(); if (!F || game.atime - (S.last.get(m) ?? -Infinity) < F.gap - 1e-9) return;
  S.last.set(m, game.atime); S.fangs.push({ m, face: m.face, at: game.atime + F.after, hit: false, cast });
}
/** Each step (game time). */
export function fangTick(h: Hero): void {
  if (S.plumes.length) S.plumes = S.plumes.filter((q) => game.atime - q.at < PLUME_SEEN);
  if (!S.fangs.length) return; const F = fang(), name = epicName('shadowFang'); if (!F || !name || h.dead) { S.fangs = []; return; }
  for (const q of S.fangs) {
    if (q.hit || game.atime < q.at - 1e-9) continue; q.hit = true; q.at = game.atime;
    if (q.m.dead || q.m.remove) q.at = -Infinity; else { extraHit(q.m, { ...F.hit, quick: true, trails: true }, q.m.x - q.face * 20, name, q.cast); sfx('slip'); }
  }
  S.fangs = S.fangs.filter((q) => !q.hit || game.atime - q.at < FANG_SEEN);
}
export const plumesNow = (): readonly Plume[] => S.plumes;
export const fangsNow = (): readonly Fang[] => S.fangs;

// ---- 无灯巷
/** 影杀 (`key`) has struck `on`: whom of them it felled. Several at once: the 影印 lies where the one farthest from him fell, the jump that takes him farthest. */
export function alleyKill(e: Hero, key: string, on: readonly Stab[]): void {
  const name = epicName('darkAlley'); if (!name || !(W.D.epics.darkAlley as DarkAlley).skills.includes(key)) return;
  const q = on.filter(({ m }) => m.dead || m.hp <= 0).sort((a, b) => Math.hypot(b.x - e.x, b.y - e.y) - Math.hypot(a.x - e.x, a.y - e.y))[0]; if (!q) return;
  e.cds[key] = 0; S.lamp = game.atime; leaveMark(Math.min(roomX(q.x), game.doorOpen ? ROOM.w : DOOR_STOP), Math.max(ROOM.top, Math.min(ROOM.bot, q.y)), e.face); recordEpicFx(name);
}
/** s since the little lamp on the grip last lit up (the drawing). */
export const lampAge = (): number => game.atime - S.lamp;
