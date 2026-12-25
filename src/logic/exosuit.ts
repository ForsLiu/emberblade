// 天降重装 (BACKLOG 217, SPEC M8 13. and 三个觉醒的数, docs/CLASS.md 重炮手的觉醒技): 重炮手's 觉醒技 on the shared frame (logic/awake.ts).
// A box falls out of the sky, throws off whoever stands by and leaves an iron frame on the hero's back. While it is on:
// - he glides on its jets: walking and running are quicker (pace.ts heroSpeeds), 后跳 and 前滚翻 go farther, their 无敌 as ever;
// - its arms fire the four 重火器 of `arms`: the press costs no move of the hero's own. Each arm runs the skill's own move on a
//   clock of its own, from where the hero stands and the way he faces. No limit to how many at once, but each one more
//   makes them all heat faster; full, only the arms lock, and for less long (logic/heat.ts);
// - 普攻 is its two cannons, a shell from each a press, no 弹巢 (that is full as the frame comes and as it goes); up close the third is its fist, a 重击.
// An arm strikes through the same functions as the hero's own hand (logic/heavy.ts, gatling.ts, barrage.ts, combat.ts): for that
// step the hero's move is the arm's (`asHand`), so the damage, the range and the stats are the skill's, whoever fires it.
// The state over, the frame falls apart and the arms stop where they are. Numbers: data/skills.json `awaken.suit`.
// 地毯轰炸 and the other reactions are BACKLOG 218.
import { game, W, hooks, sfx } from './state';
import { BUF_T } from './input';
import { STEP } from './consts';
import { fxRandom } from './rng';
import { dust, shake } from './fx';
import { awakeNow, recordReact, type Awake } from './awake';
import { skillSpec } from './branch';
import { bigMove, clockRate, heroSpeeds, rangeK, topRate } from './pace';
import { meleeHits } from './combat';
import { blast } from './blast';
import { recordUse } from './stats';
import { setMove } from './setMoves';
import { epicDone } from './epics';
import { heroLocked } from './absorb';
import { fillMag, gunShots } from './gunner';
import { flameTick } from './heavy';
import { aimHold, goesOn, holdStep } from './gatling';
import { barrageMove } from './barrage';
import type { GameData, MoveSpec, SkillKey, SkillSpec } from './data';
import type { WeaponMove } from './saint';
import type { Hero } from './types';

export type Suit = NonNullable<NonNullable<SkillSpec['awaken']>['suit']>;
/** What an arm is firing: the skill's move at the hero's range, its number, how far into it, what it has done. */
export interface ArmRun { k: SkillKey; d: MoveSpec; cast: number; t: number; hitDone: Set<number>; multiT: number; ticks: number }

/** `state`: the 觉醒 the frame came with; `landed`: the box is down; `runs`: the arms firing now; `last`: the newest number given to one; `arm`: the one striking this very moment; `want`: presses waiting for their arm, and when. */
const S = { state: null as Awake | null, landed: false, runs: [] as ArmRun[], last: -1, arm: null as ArmRun | null, want: [] as { k: SkillKey; at: number }[] };
/** A new run, 一键复位, another branch: no frame, no arm firing. */
export function resetSuit(): void { Object.assign(S, { state: null, landed: false, runs: [], last: -1, arm: null, want: [] }); }

/** The data of the frame whose state is on, down or still falling; null in no state, or in another branch's. */
const worn = (): Suit | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.suit ?? null : null; };
/** The frame while it is on the hero: from the moment the box is down to the end of the state. */
export const suitNow = (): Suit | null => (S.landed && S.state === awakeNow() ? worn() : null);
/** The arms firing now, the first pressed first (the picture, the bots, the tests). */
export const armsNow = (): readonly ArmRun[] => S.runs;
export const armBusy = (k: string): boolean => S.runs.some((r) => r.k === k);
/** Skill `k` is one an arm fires now, not the hero's hand. */
export const isArm = (k: string): boolean => !!suitNow()?.arms.includes(k);
/** It is an arm that strikes at this moment, not the hero's hand (where its fire shows: `armAt`). */
export const armStrikes = (): boolean => !!S.arm;
/** The number of the hero's newest move, an arm's among them (a boss that stops to talk counts what comes after it, logic/bossPause.ts). */
export const newestCast = (h: Hero): number => Math.max(h.cast, S.last);

/** 火箭推进: added to the movement speed; and 后跳 or 前滚翻 `d` as it carries the hero farther (its 无敌 and its time stay). */
export const suitMs = (): number => suitNow()?.ms ?? 0;
export function suitEvade(d: MoveSpec): MoveSpec { const U = suitNow(); return U && d.lunge ? { ...d, lunge: [d.lunge[0], d.lunge[1], d.lunge[2] * U.evade] } : d; }
/** What an arm's skill `k` has its cooldown multiplied by (1: any other, or no frame). */
export const suitCd = (k: string): number => (isArm(k) ? suitNow()!.cd : 1);
/** How much faster the arm striking now heats with `more` others beside those firing already. */
export const armHeat = (more = 0): number => { const U = suitNow(), n = S.runs.length + more; return U && (S.arm || more) ? U.heat ** Math.max(0, n - 1) : 1; };

/** 普攻 in the frame, for the gun's own `d`: a shell from each cannon, `gap` s apart, nothing out of the 弹巢; the 枪托 is its fist. Any other time: `d`. */
export function suitAttack(d: MoveSpec, G: GameData['moves']['gunner']): MoveSpec {
  const U = suitNow(); if (!U) return d;
  if (d === G.butt) return { ...d, name: U.fist.name, hits: d.hits!.map((h) => ({ ...h, mult: U.fist.mult })) };
  const s = d.shots?.[0]; if (!s) return d;
  return { ...d, ammo: undefined, shots: [0, 1].map((i) => ({ ...s, t: s.t + i * U.guns.gap, mult: U.guns.mult, range: U.guns.range, stop: U.guns.stop })), walk: U.guns.walk * W.D.hero.walk } as WeaponMove;
}

/** Where the hero may be told to fire an arm: whatever his own hands are at, but not knocked about. */
const FREE = new Set(['idle', 'walk', 'run', 'jump', 'move', 'charge', 'guard']);
/** A press of an arm's skill is kept here, not in the one place there is for the hero's own (logic/input.ts). False: no arm's. */
export function armPress(k: string): boolean { if (!isArm(k)) return false; S.want = [...S.want.filter((q) => q.k !== k), { k, at: game.atime }]; return true; }
/** The arms called for that may go now, in the order pressed; a press goes stale as any other does. */
export function armPresses(h: Hero): SkillKey[] {
  if (!S.want.length) return []; S.want = S.want.filter((q) => game.atime - q.at < BUF_T && isArm(q.k));
  if (!FREE.has(h.state)) return []; const l = S.want.map((q) => q.k); S.want = []; return l;
}
/** Skill `k`, paid for (logic/hero.ts useSkill), goes to its arm. False: no arm's now, the hero does it himself. */
export function armFire(h: Hero, k: SkillKey): boolean {
  const U = suitNow(), sk = skillSpec(k); if (!U || !sk || !isArm(k)) return false;
  S.last = newestCast(h) + 1e-4; // later than the hero's last move, earlier than the next: a number of its own
  S.runs.push({ k, d: bigMove(setMove(k, sk), rangeK(k)), cast: S.last, t: 0, hitDone: new Set(), multiT: 0, ticks: 0 });
  recordUse(k); hooks.moveStarted(k); recordReact(k); return true;
}

/** Runs `f` with the hero's move being arm `r`'s: every blow in it is that skill's. */
function asHand<T>(h: Hero, r: ArmRun, f: () => T): T {
  const { move, mkey, mt, cast, hitDone, multiT } = h;
  Object.assign(h, { move: r.d, mkey: r.k, mt: r.t, cast: r.cast, hitDone: r.hitDone, multiT: r.multiT }); S.arm = r;
  try { return f(); } finally { r.t = h.mt; r.multiT = h.multiT; Object.assign(h, { move, mkey, mt, cast, hitDone, multiT }); S.arm = null; }
}
/** One step `dt` of arm `r`, on the skill's own clock (as logic/hero.ts runMove has it: no moment skipped). True: it is done. */
function armStep(h: Hero, r: ArmRun, dt: number): boolean {
  const sp = heroSpeeds(r.k), n = Math.max(1, Math.ceil(topRate(r.k, r.d, sp) - 1e-9)), M = r.d.multi;
  if (r.t === 0 && r.d.hold) aimHold(suitNow()!.hold); // 加特林: no key to hold, it goes on for that long
  return asHand(h, r, () => {
    for (let i = 0; i < n; i++) {
      const mdt = (dt / n) * clockRate(r.k, r.d, h.mt, sp); h.mt += mdt;
      gunShots(h, r.d, h.mt); holdStep(h, r.d, h.mt, mdt); barrageMove(h, r.d, h.mt);
      if (M && h.mt >= M.from && h.mt <= M.to) { h.multiT -= mdt; if (h.multiT <= 0) { h.multiT = M.every; r.ticks++; flameTick(h, r.d); meleeHits(h, M, true); } }
      if (h.mt >= r.d.dur && !goesOn(h, r.d)) return true;
    }
    return false;
  });
}

/** Each step (logic/hero.ts, whatever the hero is at): the box comes down; the arms fire on; the state over, the frame falls apart. */
export function suitTick(h: Hero, dt: number): void {
  const a = awakeNow(), U = worn();
  if (S.state && S.state !== a) { if (S.landed) { fallApart(h); fillMag(); } S.runs = []; Object.assign(S, { state: null, landed: false }); }
  if (!a || !U || h.dead) { S.runs = []; return; }
  if (S.state !== a) { S.state = a; sfx('suitFall'); }
  if (!S.landed && a.time - a.left >= U.land.t - STEP / 2) { S.landed = true; fillMag(); land(h, U, a.key); }
  if (heroLocked()) return;
  for (const r of [...S.runs]) if (S.runs.includes(r) && armStep(h, r, dt)) { S.runs = S.runs.filter((o) => o !== r); epicDone(r.k); }
}
function land(h: Hero, U: Suit, k: SkillKey): void {
  const big = rangeK(k), r = U.land.blast.r * big;
  blast(h, U.land.blast, { big, src: k, cast: h.cast });
  shake(8); sfx('suitLand'); dust(h.x, h.y, 14);
  W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: r * 0.3, vr: (r * 0.7) / 0.25, life: 0.25, max: 0.25, col: STONE }, { t: 'ringfx', x: h.x, y: h.y, z: 2, r: r * 0.2, vr: (r * 0.6) / 0.25, life: 0.25, max: 0.25, col: FIRE });
  for (let i = 0; i < 26; i++) W.parts.push({ t: 'spark', x: h.x + rnd(-14, 14), y: h.y, z: rnd(4, 40), vx: rnd(-190, 190), vz: rnd(40, 230), life: 0.6, max: 0.6, size: rnd(2, 4), col: [IRON, STONE, BRASS, FIRE][i % 4], g: 520 });
  for (let i = 0; i < 10; i++) { const q = (i / 10) * Math.PI * 2; W.parts.push({ t: 'smoke', x: h.x + Math.cos(q) * r * 0.3, y: h.y + Math.sin(q) * r * 0.1, z: 4, vx: Math.cos(q) * 130, vy: Math.sin(q) * 40, vz: rnd(6, 20), life: 0.5, max: 0.5, size: rnd(4, 7), col: SMOKE }); }
}
/** Joint by joint it lets go and clatters to the floor, gone in half a second. */
function fallApart(h: Hero): void {
  for (let i = 0; i < 26; i++) W.parts.push({ t: 'spark', x: h.x + rnd(-22, 22), y: h.y, z: h.z + rnd(8, 52), vx: rnd(-50, 50), vz: rnd(-10, 60), life: 0.5, max: 0.5, size: rnd(3, 5), col: [IRON, STONE, IRON, BRASS][i % 4], g: 460 });
  dust(h.x, h.y, 8); sfx('scrap');
}
const FIRE = '#ff8a2a', STONE = '#8a8a9c', IRON = '#565668', BRASS = '#b08d57', SMOKE = '#5a5a68';
/** Looks only: the fx stream, so they never change a seeded run. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** Where each arm holds its weapon's mouth, px in front of the hero and up (render/exosuit.ts draws them there; the fire at the mouth shows there). */
export const ARM_MOUTH: Record<string, readonly [number, number]> = { bigShot: [36, 42], gatling: [42, 15], flamer: [34, 7], mortar: [-17, 60] };
/** A mouth at (`x`, `z`) in the hero's own hands: where it is now, an arm's while an arm strikes. */
export const mouthAt = (at: { x: number; z: number }): { x: number; z: number } => { const m = S.arm && ARM_MOUTH[S.arm.k]; return m ? { x: m[0], z: m[1] } : at; };
/** For the picture and state(): is the box still falling (0 to 1 of the way), how long the frame has been on (s), what the arms are at. */
export function suitLook(): { fall: number | null; age: number; arms: { k: string; t: number }[] } | null {
  const a = awakeNow(), U = worn(); if (!a || !U || S.state !== a) return null;
  const t = a.time - a.left; return { fall: S.landed ? null : Math.min(1, t / U.land.t), age: S.landed ? t - U.land.t : 0, arms: S.runs.map((r) => ({ k: r.k, t: r.t })) };
}
