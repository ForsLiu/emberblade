// 天降重装 (BACKLOG 217, 218, SPEC M8 13. and 三个觉醒的数, docs/CLASS.md 重炮手的觉醒技): 重炮手's 觉醒技 on the shared frame (logic/awake.ts).
// A box falls out of the sky, throws off whoever stands by and leaves an iron frame on the hero's back. While it is on:
// - he glides on its jets: walking and running are quicker (pace.ts heroSpeeds), 后跳 and 前滚翻 go farther, their 无敌 as ever;
// - its arms fire the four 重火器 of `arms`: the press costs no move of the hero's own. Each arm runs the skill's own move on a
//   clock of its own, from where the hero stands and the way he faces. No limit to how many at once, but each one more
//   makes them all heat faster; full, only the arms lock, and for less long (logic/heat.ts);
// - 普攻 is its two cannons, a shell from each a press, no 弹巢 (that is full as the frame comes and as it goes); up close the third is its fist, a 重击.
// An arm strikes through the same functions as the hero's own hand (logic/heavy.ts, gatling.ts, barrage.ts, combat.ts): for that
// step the hero's move is the arm's (`asHand`), so the damage, the range and the stats are the skill's, whoever fires it.
// The state over, the frame falls apart and the arms stop where they are. Numbers: data/skills.json `awaken.suit`.
// - what he does with his own hands is answered (BACKLOG 218): 排热冲击 goes wider and lifts him, 星光炮's light is deeper, any other skill has the
//   gun on the shoulder send a shell after the nearest enemy, a 完美格挡 two at whoever struck;
// - 地毯轰炸, its 解放: the heat is burnt up at once, the hotter the more bombs, and the arms' cooldowns are over; the frame stays on.
import { game, W, hooks, sfx } from './state';
import { inert, ROOM } from './consts';
import { statusOf } from './status';
import { burnHeat } from './heat';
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
import { againShare } from './cannonGear';
import type { GameData, MeleeHit, MoveSpec, SkillKey, SkillSpec } from './data';
import type { WeaponMove } from './saint';
import type { Attacker, Hero, Mon } from './types';

export type Suit = NonNullable<NonNullable<SkillSpec['awaken']>['suit']>;
/** What an arm is firing: the skill's move at the hero's range, its number, how far into it, what it has done. */
export interface ArmRun { k: SkillKey; d: MoveSpec; cast: number; t: number; hitDone: Set<number>; multiT: number; ticks: number; /** Its cooldown was cleared while it fired (地毯轰炸, BACKLOG 228): a 加特林 still sweeping does not fill it again. */ spared?: boolean }

/** `state`: the 觉醒 the frame came with; `landed`: the box is down; `runs`: the arms firing now; `last`: the newest number given to one; `arm`: the one striking this very moment; `want`: presses waiting for their arm, and when; `shells`: the shoulder gun's still to go, in how long; `shot`: when its last one went; `carpet`: the 解放 whose bombs are out (its cast). */
const S = { state: null as Awake | null, landed: false, runs: [] as ArmRun[], last: -1, arm: null as ArmRun | null, want: [] as { k: SkillKey; at: number }[], shells: [] as { left: number; at: Mon | null; cast: number }[], shot: -Infinity, carpet: -1 };
/** A new run, 一键复位, another branch: no frame, no arm firing. */
export function resetSuit(): void { Object.assign(S, { state: null, landed: false, runs: [], last: -1, arm: null, want: [], shells: [], shot: -Infinity, carpet: W.hero?.cast ?? -1 }); } // (a 解放 under way when the branch changes drops no second load)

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
/** 星光炮, the one 重火器 still in his own hands (`own`), is as quick to come back as the arms' (BACKLOG 242). */
const quick = (k: string): boolean => isArm(k) || !!suitNow()?.own.includes(k);
/** What a 重火器 `k` has its cooldown multiplied by (1: any other skill, or no frame). */
export const suitCd = (k: string): number => (quick(k) ? suitNow()!.cd : 1);
/** What the arm striking now heats him by, of what the skill does in his own hands: `share`, more with others firing (`more` of them besides those that are already). */
export const armHeat = (more = 0): number => { const U = suitNow(), n = S.runs.length + more; return U && (S.arm || more) ? U.share * U.heat ** Math.max(0, n - 1) : 1; };
/** The same for skill `k` alone, for the skill info. */
export const armShare = (k: string): number => (isArm(k) ? suitNow()!.share : 1);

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
  if (!S.want.length) return []; S.want = S.want.filter((q) => { if (armBusy(q.k) && againShare(q.k)) q.at = game.atime; return game.atime - q.at < BUF_T && isArm(q.k); }); // 炮匠's second waits for its arm (BACKLOG 221)
  if (!FREE.has(h.state)) return []; const wait = (k: string): boolean => armBusy(k) && (againShare(k) > 0 || (h.cds[k] ?? 0) <= 0), /* ready again after 地毯轰炸, its arm not done yet */ l = S.want.map((q) => q.k).filter((k) => !wait(k)); S.want = S.want.filter((q) => wait(q.k)); return l;
}
/** Skill `k`, paid for (logic/hero.ts useSkill), goes to its arm; `follow`: a set's second one (炮匠 2 件, BACKLOG 221), not another use. False: no arm's now, the hero does it himself. */
export function armFire(h: Hero, k: SkillKey, follow = false): boolean {
  const U = suitNow(), sk = skillSpec(k); if (!U || !sk || !isArm(k)) return false;
  S.last = newestCast(h) + 1e-4; // later than the hero's last move, earlier than the next: a number of its own
  S.runs.push({ k, d: bigMove(setMove(k, follow ? { ...sk, again: true } as MoveSpec : sk), rangeK(k)), cast: S.last, t: 0, hitDone: new Set(), multiT: 0, ticks: 0 });
  if (!follow) { recordUse(k); hooks.moveStarted(k); recordReact(k); } return true;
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
  const over = asHand(h, r, () => {
    for (let i = 0; i < n; i++) {
      const mdt = (dt / n) * clockRate(r.k, r.d, h.mt, sp); h.mt += mdt;
      gunShots(h, r.d, h.mt); holdStep(h, r.d, h.mt, mdt); barrageMove(h, r.d, h.mt);
      if (M && h.mt >= M.from && h.mt <= M.to) { h.multiT -= mdt; if (h.multiT <= 0) { h.multiT = M.every; r.ticks++; flameTick(h, r.d); meleeHits(h, M, true); } }
      if (h.mt >= r.d.dur && !goesOn(h, r.d)) return true;
    }
    return false;
  });
  if (r.spared) h.cds[r.k] = 0;
  return over;
}

/** Thrown off his feet, the arms hold their fire till he stands again: a mouth is where it is drawn only on a frame that is upright. */
export const armsHeld = (h: Hero): boolean => h.state === 'air' || h.state === 'down' || h.state === 'getup';

/** Whom the shoulder gun can go for. */
const foe = (m: Mon): boolean => !m.dead && !m.remove && !(inert(m.kind) && m.kind !== 'dummy') && m.state !== 'spawn';
/** One more shell to go off the shoulder in `left` s, numbered now as an arm's move is: what a boss that stops to talk counts goes by when it was called for. */
function load(h: Hero, left: number, at: Mon | null): void { S.last = newestCast(h) + 1e-4; S.shells.push({ left, at, cast: S.last }); }
/** The hero used skill `k` with his own hands (logic/hero.ts): one of the shoulder gun's shells follows, but for those with an answer of their own (排热冲击, 星光炮) and the 觉醒技. */
export function suitReact(h: Hero, k: SkillKey): void {
  const U = suitNow(), sk = skillSpec(k); if (!U || !sk || sk.awaken || sk.charge) return;
  recordReact(k); if (!sk.ring) load(h, U.shoulder.wait, null);
}
/** A 完美格挡 stopped a hit from `by` (combat.hitTarget): `guard` shells at it. Nobody known (a bullet's): none. */
export function suitGuard(by: Attacker): void {
  const U = suitNow(), h = W.hero, m = by as Mon; if (!U || !h || !W.ents.includes(m) || !foe(m)) return;
  for (let i = 0; i < U.shoulder.guard; i++) load(h, i * U.shoulder.gap, m);
  recordReact('guard');
}
/** The shells whose time has come go off the shoulder: at `at`, else the nearest enemy within `range` px; nobody, none. No heat. */
function shoulderTick(h: Hero, U: Suit, dt: number): void {
  if (!S.shells.length) return; const G = U.shoulder, far = (m: Mon): number => Math.hypot(m.x - h.x, m.y - h.y);
  for (const q of S.shells) q.left -= dt;
  for (const q of S.shells.filter((s) => s.left <= 1e-9)) {
    const m = q.at && foe(q.at) ? q.at : W.ents.filter((e) => foe(e) && statusOf(e) !== 'inv' && far(e) <= G.range).sort((a, b) => far(a) - far(b))[0]; if (!m) continue;
    const [mx, z] = ARM_MOUTH.bigShot, x = h.x + h.face * mx; S.shot = game.atime;
    W.projs.push({ isProj: true, k: 'mortar', x: m.x, y: m.y, x0: x, y0: h.y, z0: h.z + z, face: m.x >= x ? 1 : -1, i: 0, t: 0, T: G.fly, B: G.blast, cast: q.cast, src: S.state!.key, big: rangeK(S.state!.key), at: m });
    W.parts.push({ t: 'muzzle', x, y: h.y, z: h.z + z, face: h.face, vx: 0, vz: 0, life: 0.05, max: 0.05, size: 11, col: FIRE }); sfx('cannon');
  }
  S.shells = S.shells.filter((s) => s.left > 1e-9);
}
/** s since the shoulder gun last went off (the picture). */
export const sinceShoulder = (): number => game.atime - S.shot;
/** 排热冲击 blown down out of the jets: up he goes, a little. */
export function suitHop(h: Hero): void { const U = suitNow(); if (U && h.z <= 0) h.vz = U.hop; }
/** 星光炮's light in the frame: deeper. */
export function suitBeam<T extends MeleeHit>(b: T): T { const U = suitNow(); if (!U) return b; recordReact('starCannon'); return { ...b, box: [b.box[0], b.box[1], b.box[2] * U.beam, b.box[3], b.box[4]] }; }

type Carpet = NonNullable<NonNullable<SkillSpec['unleash']>['carpet']>;
/** How many bombs 地毯轰炸 drops at heat `v`. */
export const bombsAt = (C: Carpet, v: number): number => C.base + Math.floor(v / C.per + 1e-9);
/** He is at 地毯轰炸 now: the four arms point ahead. */
export const bombing = (h: Hero): boolean => h.state === 'move' && h.move?.name === skillSpec(h.mkey ?? '')?.unleash?.name && !!skillSpec(h.mkey ?? '')?.unleash?.carpet;
/** Each step of a move of his (logic/hero.ts moveStep): the 解放 has begun: the heat goes, and every bomb is on its way, near to far and back. */
export function suitMove(h: Hero): void {
  if (!bombing(h) || S.carpet === h.cast) return;
  const k = h.mkey as SkillKey, C = skillSpec(k)!.unleash!.carpet!, n = bombsAt(C, burnHeat()), big = rangeK(k); S.carpet = h.cast;
  { const U = suitNow(); if (U) for (const a of [...U.arms, ...U.own]) h.cds[a] = 0; } for (const r of S.runs) r.spared = true; // and all of them are ready to heat it up again, one still sweeping too (BACKLOG 228)
  const wall = Math.max(0, h.face > 0 ? ROOM.w - 12 - h.x : h.x - 12), far = Math.min(C.far, wall), near = Math.min(C.near, wall); // out to the wall and back, never a heap on one spot of it
  for (let i = 0; i < n; i++) {
    const end = i === n - 1, u = 1 - Math.abs(1 - (2 * i) / (n - 1)), x = h.x + h.face * (near + (far - near) * u);
    W.projs.push({ isProj: true, k: 'mortar', x, y: h.y, x0: x, y0: h.y, face: h.face, i, t: 0, T: C.t + i * C.every, B: end ? C.last : C.blast, cast: h.cast, src: k, big, drop: end ? 'big' : 'small' });
  }
  shake(4); sfx('suitFall'); sfx('steam');
}

/** The jets' wake (looks only): embers and smoke off the back, dust off the floor, the quicker he goes the more. */
function jetFx(h: Hero): void {
  const v = Math.abs(h.vx); if (h.z > 0 || v < 60 || armsHeld(h) || h.state === 'hurt' || fxRandom() > v / 260) return; const b = -Math.sign(h.vx), q = fxRandom();
  W.parts.push({ t: 'ember', x: h.x + b * rnd(12, 22), y: h.y, z: rnd(1, 26), vx: b * rnd(40, 110), vz: rnd(-6, 14), life: 0.3, max: 0.3, size: 2, col: q < 0.5 ? FIRE : '#ffb347' });
  if (q < 0.45) W.parts.push({ t: 'smoke', x: h.x + b * rnd(14, 24), y: h.y, z: rnd(2, 6), vx: b * rnd(20, 60), vz: rnd(6, 18), life: 0.4, max: 0.4, size: rnd(3, 5), col: q < 0.2 ? STONE : '#5d4e57' });
}

/** Each step (logic/hero.ts, whatever the hero is at): the box comes down; the arms fire on; the state over, the frame falls apart. */
export function suitTick(h: Hero, dt: number): void {
  const a = awakeNow(), U = worn();
  if (S.state && S.state !== a) { if (S.landed) { fallApart(h); fillMag(); } S.runs = []; Object.assign(S, { state: null, landed: false }); }
  if (!a || !U || h.dead) { S.runs = []; S.shells = []; return; }
  if (S.state !== a) { S.state = a; sfx('suitFall'); }
  if (!S.landed && a.time - a.left >= U.land.t - STEP / 2) { S.landed = true; fillMag(); land(h, U, a.key); }
  if (heroLocked()) return;
  shoulderTick(h, U, dt); jetFx(h);
  if (armsHeld(h)) return;
  if (S.runs.length > 1) shake(S.runs.length - 1); // the more of them at once, the more the floor shakes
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
/** 迫击炮's while all four point ahead (地毯轰炸, BACKLOG 218). */
const AHEAD = [22, 57] as const;
export const mouthOf = (k: string): readonly [number, number] => (k === 'mortar' && W.hero && bombing(W.hero) ? AHEAD : ARM_MOUTH[k]);
/** A mouth at (`x`, `z`) in the hero's own hands: where it is now, an arm's while an arm strikes. */
export const mouthAt = (at: { x: number; z: number }): { x: number; z: number } => { const m = S.arm && mouthOf(S.arm.k); return m ? { x: m[0], z: m[1] } : at; };
/** For the picture and state(): is the box still falling (0 to 1 of the way), how long the frame has been on (s), what the arms are at. */
export function suitLook(): { fall: number | null; age: number; arms: { k: string; t: number }[] } | null {
  const a = awakeNow(), U = worn(); if (!a || !U || S.state !== a) return null;
  const t = a.time - a.left; return { fall: S.landed ? null : Math.min(1, t / U.land.t), age: S.landed ? t - U.land.t : 0, arms: S.runs.map((r) => ({ k: r.k, t: r.t })) };
}
