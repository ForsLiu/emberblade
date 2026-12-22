// 剑圣's own gear (BACKLOG 137, SPEC M5 10. and 套装总表 / 史诗总表, docs/CLASS.md 剑圣 专属装备) besides 剑术院 (logic/draw.ts):
// - 换剑's next move: the first move after a weapon is picked (an attack or a skill; not 后跳, 前滚翻, 格挡 or 换剑). 白冠 2 件
//   gives it attack and cast speed + `first` (logic/pace.ts heroSpeeds); 剑匣 sends a flying sword at the first enemy it
//   strikes (`n`, `awake` in 剑域: they count in its store), as the weapon in hand (剑域's sword table), its damage under 剑匣.
// - 白冠 3 件: the weapon put away keeps its mark `keep` s on top of the one in hand (only the last one): 巨剑 every hit heavy,
//   太刀 a crit bleeds (saint.weaponCrit), 双刀 each hit a second cut `dual.delay` s later × `dual.mult` (the move's own), 光剑
//   the 剑光 carry its 百分比掉血 (blade.weaponPct). 剑域's swords keep their own weapon's mark.
// - 千刃: a wave of its `skills` goes out as `split` waves, the outer ones drifting `drift` px off the row per px flown, each
//   × `mult` (logic/blade.ts slashWaves: the fight and the skill info read the same).
// Every number comes from data/sets.json (the sets whose skill is 换剑) and data/epics.json.
import { game, W } from './state';
import { recordEpicFx, recordSetFx } from './stats';
import { skillBonus, epicNow } from './sets';
import { skillSpec } from './branch';
import { heroWeapon } from './saint';
import { hitTarget } from './combat';
import { caseSwords, fieldNow } from './swordField';
import type { HitSpec, SwordCase, Thousand, WeaponId } from './data';
import type { Hero, Mon } from './types';

/** What the sets on 换剑 give now (白冠). */
type Crown = { first?: number; keep?: number; dual?: { delay: number; mult: number } };
const crown = (): Crown => skillBonus('swap') as Crown;

/**
 * A weapon was picked and its next move has not started (`pending`); that move's cast (-1: none yet) and whether 剑匣 has
 * struck from it; the weapon put away and until when (game time) it keeps its mark.
 */
const S = { pending: false, charging: false, cast: -1, cased: false, prev: null as WeaponId | null, until: -Infinity, at: -Infinity };
/** 双刀's second cuts waiting: on whom, the hit, from where, the move's key and cast, seconds left. */
const E: { m: Mon; h: HitSpec; x: number; k: string; cast: number; left: number }[] = [];
let echoing = false;

/** A new run, the 修炼场's 一键复位, a branch change: no next move waiting, no mark kept, no second cuts. */
export function resetSaintGear(): void { Object.assign(S, { pending: false, charging: false, cast: -1, cased: false, prev: null, until: -Infinity, at: -Infinity }); E.length = 0; }

/** 换剑 put weapon `to` in hand in place of `from` (logic/swap.ts pickWeapon). */
export function gearSwap(from: WeaponId | null, to: WeaponId): void {
  Object.assign(S, { pending: true, charging: false, cast: -1, cased: false });
  const c = crown(); if (c.keep && from && from !== to) { Object.assign(S, { prev: from, until: game.atime + c.keep, at: game.atime }); recordSetFx('whiteCrown', 3); }
}
/** The hero started move `key` (logic/hero.ts startMove, not a set's follow-up): the first after a swap is the next move. */
export function gearMoveStart(h: Hero, key: string): void {
  if (key === 'back' || key === 'roll') return; // 后跳, 前滚翻 are no move of this kind (a broken charge's next move waits too)
  if (S.charging) { S.charging = false; S.cast = h.cast; return; } // the release of the charge that was the next move
  if (!S.pending) return;
  S.pending = false; S.cast = h.cast;
}
/** A charge skill (拔刀术) began as the next move after a swap (logic/hero.ts trySkill): its charge and its release are that move. */
export function gearChargeStart(): void { if (S.pending) { S.pending = false; S.charging = true; } }
/** Whether the hero is in the next move after a swap now (its charge included). */
const inFirst = (): boolean => { const h = W.hero; return !!h && ((S.charging && h.state === 'charge') || (S.cast >= 0 && h.cast === S.cast && h.state === 'move')); };
/** 白冠 2 件 works (the bots swap as often as in 剑域, SPEC M5 11.). */
export const crownFast = (): boolean => crown().first !== undefined;
/** 白冠 2 件: the attack and cast speed the next move after a swap gets (0 otherwise; logic/pace.ts heroSpeeds). */
export const firstSpd = (): number => { const f = crown().first; return f && inFirst() ? f : 0; };

/** 白冠 3 件: the weapon whose mark is kept now, or null. */
export const keptWeapon = (): WeaponId | null => (heroWeapon() && game.atime < S.until ? S.prev : null);
/** For the HUD and the drawing: the kept weapon, seconds left of how many, when it began. */
export function keptNow(): { w: WeaponId; left: number; keep: number; at: number } | null {
  const w = keptWeapon(), k = crown().keep; return w && k ? { w, left: S.until - game.atime, keep: k, at: S.at } : null;
}
/** A hit of the hero's own that takes a kept mark: not a set's or 史诗's (callers check), not 剑域's swords. */
const takesMark = (key: string): boolean => !skillSpec(key)?.awaken?.field;
/** 白冠 3 件 with 巨剑 kept: the hero's hit `h` from move `key` is heavy (logic/combat.ts hitTarget, before it lands). */
export function keptHit(h: HitSpec, key: string): HitSpec { return keptWeapon() === 'great' && takesMark(key) && !h.heavy ? { ...h, heavy: true } : h; }
/** 白冠 3 件 with 太刀 kept: the bleed a crit brings (saint.weaponCrit), else undefined. */
export const keptCrit = (key: string): 'bleed' | undefined => (keptWeapon() === 'tachi' && takesMark(key) ? W.D.branches.saint.core?.weapons?.tachi?.critStatus as 'bleed' | undefined : undefined);

/**
 * A hit of the hero's own from move `key` landed on `m` (logic/combat.ts hitTarget): 白冠 3 件 with 双刀 kept queues the
 * second cut; 剑匣 strikes from the next move's first hit.
 */
export function gearHit(h: Hero, m: Mon, hit: HitSpec, srcX: number, key: string, cast: number): void {
  const d = crown().dual;
  if (d && !echoing && keptWeapon() === 'dual' && takesMark(key)) E.push({ m, h: { ...hit, mult: (hit.mult ?? 1) * d.mult, pct: undefined }, x: srcX, k: key, cast, left: d.delay });
  if (epicNow() === 'swordCase' && !S.cased && S.cast >= 0 && cast === S.cast && takesMark(key)) {
    const e = W.D.epics.swordCase as SwordCase, name = W.D.equipment.find((q) => q.fx === 'swordCase')?.name ?? 'swordCase';
    S.cased = true; caseSwords(h, m, heroWeapon() ?? 'great', fieldNow() ? e.awake : e.n, name);
  }
}
/** Each step: 双刀's second cuts land when due (on whom is still there). */
export function saintGearTick(dt: number): void {
  const h = W.hero; if (!h || h.dead) { E.length = 0; return; }
  for (const q of E.slice()) {
    if ((q.left -= dt) > 1e-9) continue;
    E.splice(E.indexOf(q), 1);
    if (q.m.dead || !W.ents.includes(q.m)) continue;
    echoing = true; try { hitTarget(h, q.m, q.h, q.x, q.k, q.cast); } finally { echoing = false; }
  }
}

/** 千刃's data while it works for skill `k`, else null. */
export function thousandOf(k: string): Thousand | null {
  const e = W.D.epics.thousand as Thousand | undefined; return e && epicNow() === 'thousand' && e.skills.includes(k) ? e : null;
}
type Out = { w: { mult?: number; speed: number }; vy?: number; extra?: true };
/** 千刃: a single wave of skill `k` split in `split` (else the waves as they are: none, a fan, 双刀's two). `fired`: really sent (stats().gear counts it). */
export function thousandSplit<O extends Out>(k: string, outs: O[], fired = false): O[] {
  const e = thousandOf(k); if (!e || outs.length !== 1) return outs;
  if (fired) recordEpicFx(W.D.equipment.find((q) => q.fx === 'thousand')?.name ?? 'thousand');
  const o = outs[0];
  return Array.from({ length: e.split }, (_, i) => { const off = i - (e.split - 1) / 2; return { ...o, w: { ...o.w, mult: (o.w.mult ?? 1) * e.mult }, vy: (o.vy ?? 0) + off * e.drift * o.w.speed, ...(i === Math.floor((e.split - 1) / 2) ? {} : { extra: true as const }) }; });
}

/** state().saint: the next move after a swap, the kept mark, second cuts waiting. */
export function saintGearNow(): { pending: boolean; first: boolean; cased: boolean; kept: string | null; keptLeft: number; echoes: number } {
  const k = keptNow(); return { pending: S.pending, first: inFirst(), cased: S.cased, kept: k?.w ?? null, keptLeft: k ? k.left : 0, echoes: E.length };
}
