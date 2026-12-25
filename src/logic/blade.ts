// 兵器精通 on 拔刀术 and 剑气斩 (BACKLOG 93, SPEC M3.6 9.): with 剑圣's weapon in hand their own 拔刀术 and 剑气斩 change
// (巨剑 heavy and wide, 太刀 quick and far, 双刀 many cuts and two crossing waves, 光剑 a beam and a wave to the room's edge),
// and every wave the hero's own skills send (剑光: 弧光斩, 剑气斩, 裂空波, 光剑's 拔刀术) carries 光剑's 百分比掉血. Another
// branch (and the hero before 转职) gets the basic look. Numbers from data/branches.json `saint.core.weapons`; the fight,
// the skill info and the bots all read these functions.
import { ROOM } from './consts';
import { W } from './state';
import { skillSpec, takesPassives } from './branch';
import { heroWeapon, weaponSpec } from './saint';
import { spawnWaveP } from './projectiles';
import { fanWaves } from './setForms';
import { skillBonus } from './sets';
import { thousandSplit, keptWeapon } from './saintGear';
import type { Burst, SkillSpec, WaveSpec, WeaponId, WeaponSpec } from './data';
import type { Facing, WaveLook } from './types';

type Charge = NonNullable<SkillSpec['charge']>;
type Cut = NonNullable<NonNullable<SkillSpec['release']>['cut']>;
export type DrawArt = NonNullable<WeaponSpec['draw']>;
export type SlashArt = NonNullable<WeaponSpec['slash']>;
/** The beam 光剑's 拔刀术 shoots instead of dashing: how far (by the charge), how fast, how deep, how hard. */
export interface Beam { range: number; speed: number; depth: number; mult: number }

/** The weapon in hand's entry `art` for skill `k` (the weapon data keys them by skill id): 剑圣's own skills only. `id` (here and below): with that weapon instead, whoever asks (the info of a choice, BACKLOG 235). */
function artOf<A extends 'draw' | 'slash'>(k: string, art: A, id?: WeaponId): WeaponSpec[A] | undefined {
  if (id) return k === art ? weaponSpec(id)?.[art] : undefined;
  const w = heroWeapon(); if (!w || k !== art || !takesPassives(k)) return undefined;
  return weaponSpec(w)?.[art];
}
/** How the weapon in hand changes 拔刀术 `k` (undefined: the basic look). */
export const drawArt = (k: string, id?: WeaponId): DrawArt | undefined => artOf(k, 'draw', id);
/** How the weapon in hand changes 剑气斩 `k` (undefined: the basic look). */
export const slashArt = (k: string, id?: WeaponId): SlashArt | undefined => artOf(k, 'slash', id);
/** The name of the weapon that changes skill `k` now (the info's "按手里的{兵器名}算。"), or null. */
export function artWeapon(k: string): string | null {
  const w = heroWeapon(); return w && (drawArt(k) || slashArt(k)) ? weaponSpec(w)?.name ?? null : null;
}

/**
 * Skill `k`'s charge with the weapon in hand: 太刀 fills it in `charge` × the time and dashes `dist` × as far; 剑术院 2 件
 * (BACKLOG 137) fills it in its `charge` × the time on top.
 */
export function chargeOf(k: string, id?: WeaponId): Charge | undefined {
  const C0 = skillSpec(k)?.charge, q = skillBonus(k).charge, a = drawArt(k, id);
  const C = C0 && typeof q === 'number' ? { ...C0, full: C0.full * q } : C0; if (!C || !a) return C;
  const d = a.dist ?? 1;
  return { ...C, full: C.full * (a.charge ?? 1), dist: [C.dist![0] * d, C.dist![1] * d] };
}
/** Linear from a to b by the charge `f` (0–1). */
export const lerp = (a: readonly [number, number], f: number): number => a[0] + (a[1] - a[0]) * f;

/** The released cut at multiplier `mult` with the weapon in hand: 巨剑 deeper, harder and heavy; 双刀 `n` cuts `every` s apart, each a share. */
export type ArtCut = Cut & { mult: number; n: number; every: number; heavy?: boolean };
export function cutOf(k: string, cut: Cut, mult: number, id?: WeaponId): ArtCut {
  const a = drawArt(k, id), base = { ...cut, mult, n: 1, every: 0 };
  if (!a) return base;
  return { ...base, depth: cut.depth * (a.depth ?? 1), mult: mult * (a.mult ?? 1) * (a.each ?? 1), n: a.cuts ?? 1, every: a.every ?? 0, ...(a.heavy ? { heavy: true } : {}) };
}
/** 光剑's 拔刀术 at charge `f`: the beam it shoots (null: it dashes). */
export function beamOf(k: string, f: number, mult: number): Beam | null {
  const b = drawArt(k)?.beam; return b ? { range: lerp(b.range, f), speed: b.speed, depth: b.depth, mult } : null;
}

/** 光剑 in hand: the 百分比掉血 share on the waves of skill `key` (0 for another branch's skill or another weapon). */
export function weaponPct(key: string | null | undefined): number {
  const w = heroWeapon(); if (!w || !key || !takesPassives(key)) return 0;
  // 白冠 3 件 (BACKLOG 137): 光剑 put away a moment ago still gives the 剑光 its 百分比掉血
  return weaponSpec(w)?.pct || (keptWeapon() === 'light' ? weaponSpec('light')?.pct ?? 0 : 0);
}

/** One wave to send: its numbers, its look, and how it moves off its row (双刀's two crossing waves) and carries enemies (巨剑). */
/** `burst` (黄铜 5 件, BACKLOG 132): it bursts at the first enemy it hits and ends there. */
export interface WaveOut { w: WaveSpec; look?: WaveLook; dy?: number; vy?: number; push?: SlashArt['push']; burst?: Burst; extra?: true }
/**
 * The waves 剑气斩 `k` sends with the weapon in hand (the basic one when none changes it); 黄铜 5 件's fan for 弧光斩; 千刃
 * (BACKLOG 137) splits a single wave in three (not a fan, not 双刀's crossing two: one move splits once).
 */
export function slashWaves(k: string, w0: WaveSpec, fired = false, bare = false, id?: WeaponId): WaveOut[] {
  const a = slashArt(k, id), split = <O extends WaveOut>(o: O[]): O[] => (bare ? o : thousandSplit(k, o, fired)); // `bare` (剑鸣, BACKLOG 154): the weapon's own, no fan or split
  if (!a) return (bare ? null : fanWaves(k, w0)) ?? split([{ w: w0 }]);
  const w: WaveSpec = { ...w0, mult: a.mult, speed: a.speed ?? w0.speed, range: a.edge ? ROOM.w : a.range ?? w0.range, depth: a.depth ?? w0.depth, top: a.top ?? w0.top,
    pierce: a.pierce ?? w0.pierce, ...(a.heavy ? { heavy: true } : {}) };
  if (a.twin && a.cross) {
    // 双刀: two waves `twin` px apart on the ground, meeting `cross` px ahead and parting again
    const half = a.twin / 2, vy = half / (a.cross / w.speed);
    return [{ w, look: 'line', dy: -half, vy }, { w, look: 'line', dy: half, vy: -vy }];
  }
  return split([{ w, look: a.push ? 'wide' : a.edge ? 'beam' : 'needle', ...(a.push ? { push: a.push } : {}) }]);
}

/** Hero `e` sends skill `k`'s wave `w0` (as skill `src` when it is not the move running: the sheath's slashes). */
export function fireWave(e: Facing, k: string, w0: WaveSpec, look?: WaveLook, src?: string): void {
  if (e !== W.hero) { spawnWaveP(e, w0, look, src); return; }
  const pct = weaponPct(src ?? k);
  for (const o of slashWaves(k, w0, true)) {
    const w = pct && !o.w.pct ? { ...o.w, pct } : o.w;
    spawnWaveP(e, w, o.look ?? look, src, { dy: o.dy, vy: o.vy, push: o.push, burst: o.burst, extra: o.extra });
  }
}
