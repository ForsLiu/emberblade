// 双弹舱 (BACKLOG 220, SPEC M8 三个觉醒的数, docs/CLASS.md 双枪客的觉醒技): 双枪客's 觉醒技 on the shared frame (logic/awake.ts). While it is on:
// - every bullet of his is two kinds at once, the one loaded and the one before it (logic/ammo.ts `kindsNow`): nothing is written for a pair, both
//   just do what they do; 换弹 pushes the new one in and the oldest out, and the first 枪术 after it goes on `quick` × its cooldown;
// - glue on fire: an enemy held fast (one that cannot be: slowed as far as it goes) and burning: the glue swells, `fuse` s later it goes off, once, and
//   is gone. A plain blast: it carries no bullet, so it never sets off the next one;
// - 后跳 and 前滚翻 fire a ring of bullets; a skill that is no 枪术 is followed by a few from the other hand at the nearest enemy; a 完美格挡 by some at whoever struck.
// Pressed again: 弹雨. Up into the air upside down, both guns on everyone in the picture, a round every `every` s, more rounds the more kinds have
// been in the guns this 觉醒. It keeps the two kinds it began with, whatever becomes of the state. Numbers: data/skills.json `twinChamber`.
import { game, W, sfx } from './state';
import { VW } from './consts';
import { fxRandom } from './rng';
import { dust, shake } from './fx';
import { mergedFrom } from './numMerge';
import { blast } from './blast';
import { has } from './afflict';
import { awakeNow, recordReact, type Awake } from './awake';
import { skillSpec, takesPassives } from './branch';
import { bigWave, rangeK } from './pace';
import { foe } from './machines';
import { strikeSpots } from './choice';
import { ammoCol, kindsNow, strikeWith, stuck, unglue, volleyOver } from './ammo';
import { flash, MUZZLE, SHELL } from './gunner';
import type { AmmoId, MoveSpec, SkillKey, SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type Chamber = NonNullable<NonNullable<SkillSpec['awaken']>['chamber']>;
type Rain = NonNullable<NonNullable<SkillSpec['unleash']>['rain']>;
/** A glued one whose glue has caught fire: where, how long to go. */
export interface Bubble { m: Mon; x: number; y: number; left: number }
/** A 弹雨: its kinds, rounds in all and fired, the hero's move number, and when each part of it is over (its own clock). */
export interface RainRun { R: Rain; k: SkillKey; l: readonly AmmoId[]; n: number; i: number; cast: number; end: number }
const S = { state: null as Awake | null, used: new Set<AmmoId>(), quick: false, bubbles: [] as Bubble[], shots: [] as { left: number; at: Mon | null; cast: number }[], rain: null as RainRun | null };
export function resetChamber(): void { Object.assign(S, { state: null, used: new Set(), quick: false, bubbles: [], shots: [], rain: null }); }

/** The state's data while it is on, else null. */
export const chamberNow = (): Chamber | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.chamber ?? null : null; };
const key = (): SkillKey => (awakeNow() ?? S.state)!.key;
/** The kinds that have been in the guns this 觉醒 (the bots, the tests). */
export const kindsUsed = (): ReadonlySet<AmmoId> => S.used;
export const bubblesNow = (): readonly Bubble[] => S.bubbles;
/** The 弹雨 coming down now (the picture), and how far into it. */
export const rainNow = (): RainRun | null => { const h = W.hero; return S.rain && h?.state === 'move' && h.cast === S.rain.cast && h.mkey === S.rain.k ? S.rain : null; };

/** 换弹 put another kind in: the next 枪术 comes back sooner. */
export function chamberSwap(): void { if (chamberNow()) { S.quick = true; recordReact('ammo'); } }
/** A 换弹 still to be spent on the next 枪术. */
export const quickOn = (): boolean => !!chamberNow() && S.quick;
/** The key of 枪术 `k` is lit: it would go on the short cooldown now (render/hud.ts). */
export const quickFor = (k: string): boolean => quickOn() && ownGun(k);
/** Skill `k`'s cooldown is multiplied by this now (the fight and the skill info, sets.ts skillCd). */
export const chamberCd = (k: string): number => { const C = chamberNow(); return C && S.quick && ownGun(k) ? C.quick : 1; };
const ownGun = (k: string): boolean => skillSpec(k)?.cat === 'gun' && takesPassives(k);
/** The hero used skill `k` (logic/hero.ts; its cooldown is set): 枪术 spends the quick one, any other calls the other hand's bullets, but for a 觉醒技. */
export function chamberReact(h: Hero, k: SkillKey): void {
  const C = chamberNow(), sk = skillSpec(k); if (!C || !sk || sk.awaken) return;
  recordReact(k); if (ownGun(k)) S.quick = false; else more(null, C.extra.n, h.cast);
}
/** `n` bullets to come, `gap` s apart, at `at`, else at whoever is nearest then; `cast`: the move that called them. */
function more(at: Mon | null, n: number, cast: number): void { const E = chamberNow()!.extra; for (let i = 0; i < n; i++) S.shots.push({ left: E.wait + i * E.gap, at, cast }); }
/** A 完美格挡 stopped a hit from `by` (combat.hitTarget): `guard` bullets at it. Nobody known (a bullet's): none. */
export function chamberGuard(by: Attacker): void {
  const C = chamberNow(), h = W.hero, m = by as Mon; if (!C || !h || !W.ents.includes(m) || !foe(m)) return;
  more(m, C.guard, h.cast); recordReact('guard');
}
/** 后跳 or 前滚翻 has begun: a ring of bullets all round. Getting out of the way is not striking: a boss that stops to talk does not mind (no move number). */
export function chamberRing(h: Hero): void {
  const C = chamberNow(); if (!C) return; recordReact(h.mkey ?? 'back');
  for (let i = 0; i < C.ring.n; i++) { const a = (i / C.ring.n) * Math.PI * 2; bullet(h, Math.cos(a), Math.sin(a), C, C.ring.mult, C.ring.range, -1); }
  W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 8, vr: 150, life: 0.14, max: 0.14, col: ammoCol(kindsNow()[0])! }); sfx('gun');
}
/** A bullet of both kinds off across the floor the way (`ux`, `uy`), as far as `range` px. */
function bullet(h: Hero, ux: number, uy: number, C: Chamber, mult: number, range: number, cast: number): void {
  const big = rangeK(key()), l = kindsNow(), s = bigWave({ ...C.shot, t: 0, range, mult, ...(l.includes('pierce') ? { pierce: true } : { pierce: false }) }, big);
  W.projs.push({ isProj: true, k: 'wave', x: h.x + ux * 12, y: h.y, z: h.z + MUZZLE.z, vx: ux * s.speed, vy: uy * s.speed, face: ux < 0 ? -1 : 1, life: s.range / s.speed, h: s, hit: new Set(), t: 0, src: key(), cast, big, look: 'bullet', from: h.x, extra: true, merge: 'chamber', ammo: l });
}

/** Each step, whatever the hero is at (logic/hero.ts). */
export function chamberTick(h: Hero, dt: number): void {
  const a = awakeNow(), C = chamberNow();
  if (!C || h.dead) { burnOn(dt); if (S.state) Object.assign(S, { quick: false, shots: [] }); if (!S.bubbles.length) S.state = null; return; }
  if (S.state !== a) { Object.assign(S, { state: a, used: new Set(), quick: false, shots: [], bubbles: [] }); open(h); }
  for (const k of kindsNow()) S.used.add(k);
  for (const q of S.shots) q.left -= dt;
  const due = S.shots.filter((q) => q.left <= 1e-9); S.shots = S.shots.filter((q) => q.left > 1e-9);
  for (const q of due) {
    const E = C.extra, far = (m: Mon): number => Math.hypot(m.x - h.x, m.y - h.y), m = q.at && foe(q.at) ? q.at : W.ents.filter((e) => foe(e) && far(e) <= E.range * rangeK(key())).sort((x, y) => far(x) - far(y))[0]; if (!m) continue;
    const d = far(m) || 1; bullet(h, d > 1 ? (m.x - h.x) / d : h.face, (m.y - h.y) / d, C, E.mult, E.range * 1.1, q.cast);
    flash({ ...h, face: m.x < h.x ? -1 : 1 }, 5); sfx('gun');
  }
  for (const m of W.ents) if (!m.dead && stuck(m) && has(m, 'burn') && !S.bubbles.some((b) => b.m === m)) { unglue(m); S.bubbles.push({ m, x: m.x, y: m.y, left: C.glue.fuse }); }
  burnOn(dt);
}
/** The glue on fire: up it swells, off it goes where its enemy is by then. */
function burnOn(dt: number): void {
  if (!S.bubbles.length) return; const k = key(), C = skillSpec(k)!.awaken!.chamber!, big = rangeK(k);
  for (const b of S.bubbles) { b.left -= dt; if (W.ents.includes(b.m)) { b.x = b.m.x; b.y = b.m.y; } }
  const due = S.bubbles.filter((b) => b.left <= 1e-9); S.bubbles = S.bubbles.filter((b) => b.left > 1e-9);
  for (const b of due) { popFx(b, C.glue.blast.r * big); mergedFrom('glue', () => blast(b, C.glue.blast, { big, src: k, cast: -1, own: false })); }
}

/** How many rounds 弹雨 comes to with `kinds` of them used (out of the state: the two it opens with). */
export const rainRounds = (R: Rain, kinds = chamberNow() ? Math.max(S.used.size, 2) : 2): number => R.rounds + R.per * kinds;
/** The 解放's move `m` as it is pressed now (logic/hero.ts): as long as its rounds take. Any other 觉醒技's: as it is. */
export function rainMove(k: SkillKey, m: MoveSpec): MoveSpec {
  const R = skillSpec(k)?.unleash?.rain; if (!R) return m;
  const n = rainRounds(R), dur = m.dur + (n - R.rounds) * R.every; S.rain = { R, k, l: [...kindsNow()], n, i: 0, cast: W.hero!.cast + 1, end: R.from + n * R.every };
  return { ...m, dur, cancel: dur, armor: [0, dur] };
}
const onScreen = (x: number): boolean => x >= game.camX && x <= game.camX + VW;
/** Each step of a move of his (logic/hero.ts moveStep): up, the rounds, down on one knee. */
export function chamberMove(h: Hero): void {
  const q = rainNow(); if (!q) return; const { R } = q, t = h.mt, up = Math.min(1, t / R.from), down = Math.max(0, Math.min(1, (t - q.end) / R.fall)), z = h.z;
  h.z = R.z * (1 - (1 - up) ** 2) * (1 - down * down); h.vz = 0; if (down >= 1 && z > 0) { h.z = 0; dust(h.x, h.y, 12); shake(3); sfx('shells'); }
  while (q.i < q.n && t >= R.from + q.i * R.every - 1e-9) round(h, q, q.i++);
}
/** One round: everyone in the picture is struck once; off one of them, each in turn, goes what a bullet does after it lands. */
function round(h: Hero, q: RainRun, i: number): void {
  const got: Mon[] = []; shake(1); sfx('gun'); if (i % 4 === 0) sfx('gunHeavy');
  mergedFrom('rain', () => {
    for (const m of [...W.ents]) if (foe(m) && onScreen(m.x) && strikeWith(q.l, m, i === q.n - 1 ? { ...q.R.hit, stop: q.R.last } : q.R.hit, h.x, q.k, h.cast)) got.push(m);
    if (got.length) volleyOver(q.l, [got[i % got.length]], q.R.hit.mult ?? 1, q.k, h.cast);
  });
  if (game.choice) strikeSpots((s) => onScreen(s.x), { cast: h.cast, key: q.k });
  W.parts.push({ ...SHELL, life: 1.1, max: 1.1, face: h.face, x: h.x + rnd(-10, 10), y: h.y, z: h.z + 30, vx: rnd(-70, 70), vz: rnd(20, 90), col: ammoCol(q.l[i % q.l.length]) ?? SHELL.col });
}

/** Looks only: the fx stream, so they never change a seeded run. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);
/** Both guns flung open: a turn of light in either colour. */
function open(h: Hero): void {
  const l = kindsNow(); sfx('chamber'); dust(h.x, h.y, 6);
  l.forEach((a, i) => { for (let j = 0; j < 10; j++) { const u = (j / 10) * Math.PI * 2; W.parts.push({ t: 'spark', x: h.x + (i ? -14 : 14) + Math.cos(u) * 4, y: h.y, z: h.z + 27 + Math.sin(u) * 4, vx: Math.cos(u) * 95, vz: Math.sin(u) * 95, life: 0.32, max: 0.32, size: j % 3 ? 2 : 3, col: ammoCol(a)!, g: 0 }); } });
}
/** The bubble bursts: glue-white drops and fire, a ring out over the floor to where it reaches. */
function popFx(b: Bubble, r: number): void {
  const fire = ammoCol('fire')!, glue = ammoCol('glue')!; shake(3); sfx('gluePop');
  W.parts.push({ t: 'ringfx', x: b.x, y: b.y, z: 0, r: r * 0.3, vr: (r * 0.7) / 0.2, life: 0.2, max: 0.2, col: fire });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; W.parts.push({ t: 'spark', x: b.x + Math.cos(a) * 8, y: b.y, z: 18 + Math.sin(a) * 10, vx: Math.cos(a) * rnd(110, 190), vz: Math.sin(a) * rnd(90, 160) + 40, life: 0.32, max: 0.32, size: i % 3 ? 3 : 4, col: i % 2 ? fire : glue, g: 260 }); }
}
