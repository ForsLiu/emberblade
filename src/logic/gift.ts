// 还礼 and what goes back off the shield (BACKLOG 316, SPEC M11 5., docs/CLASS.md 举盾和还礼). 举盾 is everyone's 格挡 (logic/guard.ts) as the 骑士 has it from the start: a blow it
// holds off stays on the shield, its own multiplier whole when it was 完美, a share of it when held; the next 盾砸 or 盾击 that strikes somebody gives all of it back, to each it
// strikes. What flew at him in the 完美 moment turns round there and then: a bullet or an orb along its row, a thrown one in its arc to the feet of whoever threw it. Numbers:
// `guard.byCls.knight.guard` in data/skills.json; no other class has any of it.
import { game, sfx, W } from './state';
import { G } from './consts';
import { burst, dbgPush, dust, shake, stop } from './fx';
import { hitTarget } from './combat';
import { skillSpec } from './branch';
import { guardInv } from './status';
import { branchTally, recordGift } from './stats';
import { strikable } from './props';
import { striking } from './machines';
import { blastZone, inEllipse } from './zones';
import type { AttackData, MeleeHit } from './data';
import type { Attacker, BackProj, BombProj, Hero, Mon, OrbProj, ShotProj } from './types';

const STAR = '#fff6d8', GOLD = '#ffd36b', LAMP = '#ffb347';
/** `v`: what the shield has taken, in multipliers; `until`: when it goes cold (game time); `landed`: the blow under way has given it back to somebody. */
const S = { v: 0, until: -Infinity, landed: false, /** the last it gave, and when (the drawing) */ gaveAt: -Infinity, /** when something was last sent back: all that comes down in that same step goes with it */ metAt: -Infinity };
/** A new run, branch or 一键复位: nothing on the shield. */
export function resetGift(): void { Object.assign(S, { v: 0, until: -Infinity, landed: false, gaveAt: -Infinity, metAt: -Infinity }); }

const shield = (): NonNullable<NonNullable<ReturnType<typeof skillSpec>>['guard']> | undefined => skillSpec('guard')?.guard;
const giftSpec = () => shield()?.gift;
/** What is on the shield: how much harder the next blow is (`more`, on top of its own multiplier), s left, how high the lantern burns (1 to 3), whether it is about to go out. Null: no 骑士. */
export function giftNow(): { v: number; more: number; left: number; time: number; tier: 0 | 1 | 2 | 3; blink: boolean; sinceGave: number } | null {
  const K = giftSpec(); if (!K) return null; const left = S.v > 0 ? Math.max(0, S.until - game.atime) : 0, v = left > 0 ? S.v : 0;
  return { v, more: v * K.k, left, time: K.time, tier: v <= 0 ? 0 : v < K.tiers[0] ? 1 : v < K.tiers[1] ? 2 : 3, blink: v > 0 && left <= K.blink, sinceGave: game.atime - S.gaveAt };
}
/** A blow of multiplier `mult` was held off (logic/combat.ts): on top of what is there still, the time from the start. */
export function giftStore(mult: number, perfect: boolean): void {
  const K = giftSpec(), h = W.hero; if (!K || !h) return; branchTally[perfect ? 'perfects' : 'blocks']++;
  S.v = (giftNow()?.v ?? 0) + mult * (perfect ? 1 : K.keep); S.until = game.atime + K.time; burst(h.x + h.face * 13, h.y, h.z + 22, 5, LAMP, 50, 0.35, 2);
}
/** Hit `h` as it goes out: one marked `gift` with all that is on the shield in it. */
export function gifted<T extends MeleeHit>(h: T): T & { gave?: number } {
  const more = h.gift ? giftNow()?.more ?? 0 : 0; if (!more) return h; const mult = (h.mult ?? 1) + more; return { ...h, mult, gave: more / mult };
}
/** How much harder than by itself the blow of `d` marked `gift` is now, as a share (the words on the HUD and in the skill info). */
export const giftUp = (d: { hits?: MeleeHit[] }): number => { const b = d.hits?.find((h) => h.gift)?.mult ?? 1; return (giftNow()?.more ?? 0) / b; };
/** … it has landed on `m` for `hp`: so much of that is 还礼's. */
export function giftLands(m: Mon, key: string, share: number, hp: number): void {
  S.landed = true; recordGift(key, Math.round(hp * share)); const n = W.nums.at(-1); if (n && n.ref === m) n.big = true; burst(m.x, m.y, m.z + m.h * 0.55, 8, GOLD, 130, 0.3, 2);
}
/** … and struck everybody it reaches: what was on the shield is given, if it met anybody. */
export function giftGone(e: Hero): void {
  if (!S.landed) return; const n = giftNow()?.tier ?? 1; Object.assign(S, { v: 0, until: -Infinity, landed: false, gaveAt: game.atime }); branchTally.gifts++;
  for (let i = 0; i < 14 * n; i++) { const q = (i / (14 * n - 1)) * 2 - 1; W.parts.push({ t: 'spark', x: e.x + e.face * 20, y: e.y, z: e.z + 24 + q * (6 + 3 * n), vx: e.face * (260 - 120 * q * q), vz: q * 40 * n + 30, life: 0.2 + 0.05 * n, max: 0.35, size: i % 3 ? 2 : 1 + n, col: i % 3 === 0 ? STAR : i % 3 === 1 ? GOLD : LAMP, g: 260 }); } // (like a ladle of water off the shield)
  shake(2 + n); stop(giftSpec()?.stop[n - 1] ?? 0); sfx('giftOut', { step: n - 1 });
}

/** What is about to touch `h` would go back. */
export const sendsBack = (h: Hero): boolean => (guardInv(h) || S.metAt === game.atime) && !!shield()?.throwBack;
/** It is 完美举盾, once for all that come in one step. */
function met(h: Hero, by: Attacker, A: AttackData, srcX: number): void { branchTally.thrownBack++; if (S.metAt === game.atime) return; S.metAt = game.atime; branchTally.perfects++; hitTarget({ ...by, flies: true }, h, A.hit, srcX); }
/** … and how hard. */
const backHit = (A: AttackData): BackProj['B']['hit'] => ({ ...A.hit, mult: (A.hit.mult ?? 1) * shield()!.throwBack!.k });
/** A bullet or an orb, as fast, the other way: whom it meets first is struck. */
export function flungBack(h: Hero, p: ShotProj | OrbProj, z: number, look: 'shot' | 'orb', by: Attacker): void {
  const s = Math.sign(p.vx) || 1, deep = Math.max(12, p.k === 'shot' ? p.lane.depth : p.A.radius ?? 0), B = { speed: Math.abs(p.vx), range: shield()!.throwBack!.range, deep, top: Math.max(40, p.A.top ?? 0), r: p.k === 'orb' ? p.A.radius ?? 6 : 6, hit: backHit(p.A) };
  met(h, by, p.A, p.x - s * 40);
  W.projs.push({ isProj: true, k: 'back', x: h.x - s * 8, y: p.y, z, x0: h.x, face: -s, vx: -p.vx, look, B, cast: h.cast, t: 0, shield: true });
}
/** A thrown one that came down on him: back the way it came, for as long, to the feet of whoever threw it. */
export function lobbedBack(h: Hero, p: BombProj): void {
  const T = p.T, z = h.z + 24, x1 = p.by && !p.by.dead ? p.by.x : p.x - p.vx * T, s = Math.sign(x1 - h.x) || -Math.sign(p.vx) || 1;
  met(h, { team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag, tag: p.tag }, p.A, p.x);
  const q: BackProj = { isProj: true, k: 'back', x: h.x + s * 8, y: h.y, z, x0: x1, face: s, vx: 0, look: 'orb', B: { speed: 1, range: 1, deep: 1, top: p.A.top ?? 40, r: 1, hit: backHit(p.A) }, cast: h.cast, t: 0, shield: true,
    bomb: { T, ty: p.by && !p.by.dead ? p.by.y : p.y - p.vy * T, vz: (0.5 * G * T * T - z) / T, zone: p.A, ...(p.keg ? { keg: true } : {}), ...(p.rock ? { rock: true } : {}), ...(p.ball ? { ball: true } : {}) } };
  goers.set(q, p.by); W.projs.push(q);
}
/** Whom each of them goes for: it comes down at their feet wherever they have gone. */
const goers = new WeakMap<BackProj, Mon | undefined>();
/** One step of it. */
export function lobStep(p: BackProj, dt: number): void {
  const b = p.bomb!, h = W.hero!, m = goers.get(p), on = m && !m.dead && !m.remove ? m : null, left = Math.max(dt, b.T - p.t + dt);
  const tx = on ? (p.x0 = on.x) : p.x0, ty = on ? (b.ty = on.y) : b.ty, k = Math.min(1, dt / left); p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; b.vz -= G * dt; p.z += b.vz * dt;
  if (p.t < b.T && p.z > 0) return;
  p.dead = true; const z = blastZone(p.x, p.y, b.zone); shake(3); sfx('boom'); dust(p.x, p.y, 8); dbgPush(z.x - z.rx, z.x + z.rx, z.y, z.ry, 0, p.B.top, 0, 0.25);
  W.parts.push({ t: 'ringfx', x: p.x, y: p.y, z: 0, r: 4, vr: 170, life: 0.22, max: 0.22, col: GOLD }); burst(p.x, p.y, 6, 16, LAMP, 150, 0.4, 3); burst(p.x, p.y, 6, 8, STAR, 110, 0.3, 2);
  for (const e of W.ents) if (!e.dead && !e.remove && e.state !== 'spawn' && strikable(e) && (inEllipse(z, e.x, e.y) || e === on) && e.z < p.B.top) striking(() => hitTarget(h, e, p.B.hit, p.x, 'guard', p.cast));
}
