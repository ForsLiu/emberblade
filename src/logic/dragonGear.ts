// 龙骑士's own gear (BACKLOG 340, SPEC M11 三派专属, docs/CLASS.md 龙骑士 专属装备):
// - 红鳞 (换形): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 her fire burns harder (logic/afflict.ts tickDmg); 5 件 a 完美举盾 has 换形 ready there and then, and the next 龙突 within so long goes there and back, each way twice as hard: as his 伙伴
//   she leaps through him and at him again; as his shield her head takes hold of whom he has run into and he backs off with them; as a drill, as his wings, on her back he turns round at the end of it and comes back the way he went. One press,
//   one cooldown, one 龙技.
// - 缰绳: 2 件 with wings and on her back he goes faster (logic/mount.ts rideK), 俯冲's ring and 践踏 reach farther; 3 件 the first 龙技 soon after a 换形 does not cool down, once in a while. With both sets on, one 龙突 uses both up.
// - 龙牙: each 换形 a burning tooth flies at whoever is nearest, through all in its way; the next only once he has used a 龙技. - 火种: a 龙技 that strikes one on fire has the fire on it go off.
// Only a 换形 paid for counts (logic/shapes.ts takeShape). 龙牙 and 火种 are 跟出来的伤害 (logic/extraHit.ts): no 龙技, so neither sets 火种 off. Numbers: data/sets.json, data/epics.json. The drawing: render/dragonGear.ts.
import { game, sfx, W } from './state';
import { ROOM } from './consts';
import { afflict, has, tierOf } from './afflict';
import { skillSpec } from './branch';
import { burst, dust, shake } from './fx';
import { extraBig, extraHit } from './extraHit';
import { startMove } from './hero';
import { inp } from './input';
import { strike, there, type Burst } from './paladinGear';
import { petFoe } from './pet';
import { roomX } from './physics';
import { epicName, setBonus } from './sets';
import { heroShape } from './shapes';
import { recordSetFx } from './stats';
import type { Box, DragonTooth, HitSpec, Kindling, MoveSpec, RushBack, ShapeId, SkillSpec } from './data';
import type { Hero, Mon } from './types';

const scales = (): { fire?: number; rushBack?: RushBack } => setBonus('redScales'), reins = (): { ride?: number; fall?: number; freeArt?: { within: number; every: number } } => setBonus('reins');
const tooth = (): DragonTooth | null => (epicName('dragonTooth') ? (W.D.epics.dragonTooth as DragonTooth) : null), kindling = (): Kindling | null => (epicName('kindling') ? (W.D.epics.kindling as Kindling) : null);
const ARTS = ['dragonBreath', 'dragonRush', 'dragonMight'];

/** A tick of what `src` has set on fire × this: her fire, by a 龙技, her teeth, 人龙一体, 龙牙. */
export function fireK(src: string | null): number { const k = scales().fire; return k !== undefined && src && (src === 'pet' || skillSpec(src)?.school === 'dragon' || src === epicName('dragonTooth')) ? k : 1; }
/** 红鳞 3 件 at work (the drawing). */
export const hotScales = (): boolean => scales().fire !== undefined;
/** 缰绳 2 件: how much faster, how much wider. */
export const reinK = (): number => reins().ride ?? 1;
export const fallK = (): number => reins().fall ?? 1;

/** A tooth on its way: where, which way (px/s), how far yet; whom it has gone through. */
export interface Tooth { x: number; y: number; z: number; vx: number; vy: number; vz: number; left: number; at: number; cast: number; hit: Set<Mon> }
const S = { /** the 完美举盾 that makes the next 龙突 go twice */ guardAt: -Infinity, /** the last 换形; whether its first 龙技 is still to come; the last that did not cool down */ swapAt: -Infinity, first: false, freeAt: -Infinity, rang: -Infinity, toothAt: -Infinity, /** a 龙技 has been used since the last tooth */ fed: true, teeth: [] as Tooth[], lit: new Map<Mon, number>(), due: [] as { m: Mon; at: number; cast: number }[], pops: [] as Burst[],
  /** the last 龙突 that goes there and back (the drawing) */ tripAt: -Infinity, /** whom the blow of this cast struck (her jaws have them) */ had: { cast: -1, on: new Set<Mon>() }, x: 0, halt: false };
/** How long a fire that has gone off is seen, s. */
export const POP_SEEN = 0.4;
/** Another room: what was on its way stays behind. */
export function dragonGearLeaves(): void { Object.assign(S, { teeth: [], lit: new Map(), due: [], pops: [], had: { cast: -1, on: new Set() } }); }
/** A new run, another branch, 一键复位. */
export function resetDragonGear(): void { dragonGearLeaves(); Object.assign(S, { guardAt: -Infinity, swapAt: -Infinity, first: false, freeAt: -Infinity, rang: -Infinity, toothAt: -Infinity, fed: true, tripAt: -Infinity }); }
export const teethNow = (): readonly Tooth[] => S.teeth;
export const popsNow = (): readonly Burst[] => S.pops;
/** s left in which a 龙突 goes there and back; 0: it does not. */
export const rushReady = (): number => { const B = scales().rushBack; return B && heroShape() ? Math.max(0, S.guardAt + B.within - game.atime) : 0; };
/** s left in which a 龙技 does not cool down; 0: it does. */
export const bellLit = (): number => { const F = reins().freeArt; return F && heroShape() && S.first && game.atime - S.freeAt >= F.every - 1e-9 ? Math.max(0, S.swapAt + F.within - game.atime) : 0; };
/** s since the bell has rung. */
export const bellRang = (): number => game.atime - S.rang;
export const dragonGearNow = (): { ready: number; bell: number; teeth: number; pops: number; back: boolean } => ({ ready: rushReady(), bell: bellLit(), teeth: S.teeth.length, pops: S.pops.length, back: !!(W.hero?.move as Trip | null)?.home });

/** A 完美举盾 (logic/guard.ts). */
export function scalesGuard(h: Hero): void { if (!scales().rushBack || !heroShape()) return; h.cds.shape = 0; S.guardAt = game.atime; }
/** 换形, paid for (logic/shapes.ts). */
export function gearSwap(h: Hero): void {
  S.swapAt = game.atime; S.first = true; const E = tooth(); if (!E || !S.fed || game.atime - S.toothAt < E.every - 1e-9) return; S.toothAt = game.atime; S.fed = false; // (without a 龙技 in between 换形 and 普攻 alone, standing, would bring a boss down)
  const far = E.range * extraBig(), m = petFoe(h, { reach: far, deep: E.deep }), x = h.x + h.face * 10, z = h.z + E.high, dx = m ? m.x - x : h.face * far, dy = m ? m.y - h.y : 0, d = Math.max(1, Math.hypot(dx, dy)), t = d / E.speed;
  const vx = Math.abs(dx) < 1 ? h.face * E.speed : (dx / d) * E.speed; S.teeth.push({ x, y: h.y, z, vx, vy: (dy / d) * E.speed, vz: m ? Math.max(E.steep[0], Math.min(E.steep[1], (m.z + m.h * 0.5 - z) / Math.max(0.05, t))) : 0, left: far, at: game.atime, cast: h.cast, hit: new Set() }); sfx('petLeap');
}
/** 龙技 `k` is being paid for: it does not cool down. Asked once a press. */
export function reinsFree(k: string): boolean {
  if (!ARTS.includes(k)) return false; S.fed = true; const on = bellLit() > 0; S.first = false; if (!on) return false; S.freeAt = S.rang = game.atime; recordSetFx('reins', 3); sfx('ting'); return true;
}

// ---- 红鳞 5 件
/** A 龙突 that goes there and back. `turnAt`: s of the move at which it turns, having set out from `x0`; `home`: on the way back, where to and how he faced; `drag`: her jaws hold whom they have. */
type Trip = MoveSpec & { turnAt?: number; x0?: number; plain?: MoveSpec; leapBack?: RushBack['leap']; home?: { face: number; at: number; done: boolean }; drag?: number; /** he has come to a stand there */ stood?: boolean };
/** `t` s into `d` he is not back yet: on the way there, or turned away from them, or backing off with them. */
export const turnsBack = (d: MoveSpec, t: number): boolean => { const T = d as Trip; return T.turnAt !== undefined || (!!T.home && !T.home.done) || (T.drag !== undefined && t < d.lunge![1]); };
export const leapsBack = (d: MoveSpec): RushBack['leap'] | undefined => (d as Trip).leapBack;
/** The fire goes with him on such a 龙突: +1 as he is carried the way he looks, -1 backwards (her jaws shut on them), 0 none; `her`: she has it, leaping (the drawing). */
export function carries(h: Hero): { way: number; her: boolean } { const T = h.state === 'move' ? (h.move as Trip | null) : null; return { way: !T ? 0 : T.drag !== undefined ? -1 : T.turnAt !== undefined || T.home ? 1 : 0, her: game.atime - S.tripAt < 0.9 }; }
/** All that `d` deals × `k`. */
function harder(d: SkillSpec, k: number): SkillSpec {
  const up = <T extends { mult?: number }>(b: T): T => ({ ...b, mult: (b.mult ?? 1) * k });
  return { ...d, ...(d.hits ? { hits: d.hits.map(up) } : {}), ...(d.multi ? { multi: up(d.multi) } : {}), ...(d.ram ? { ram: { ...d.ram, wall: up(d.ram.wall) } } : {}), ...(d.pet?.kind === 'pounce' ? { pet: { ...d.pet, hit: up(d.pet.hit) } } : {}) };
}
/** 龙技 `k`, `sk` as it is, as it goes out with what he has on; null: as it is. */
export function artMove(h: Hero, k: string, sk: SkillSpec): MoveSpec | null {
  const id = heroShape(); if (!id || !ARTS.includes(k)) return null;
  if (k === 'dragonMight' && id === 'mount' && fallK() !== 1) { const f = fallK(); return { ...sk, hits: sk.hits!.map((b) => ({ ...b, box: [b.box[0] * f, b.box[1] * f, b.box[2] * f, b.box[3], b.box[4]] as Box })) }; }
  const B = scales().rushBack; if (k !== 'dragonRush' || !B || rushReady() <= 0) return null; S.guardAt = -Infinity; S.tripAt = game.atime; recordSetFx('redScales', 5); const d = harder(sk, B.mult); if (id === 'free') return { ...d, leapBack: B.leap } as Trip;
  const turn = B.turn[id as Exclude<ShapeId, 'free'>]; return { ...d, ...(id === 'ward' ? { hits: d.hits!.map((b) => ({ ...b, knock: 0 })) } : {}) /* (they are to stay before her jaws) */, turnAt: turn, cancel: turn, dur: turn + 1, x0: h.x, plain: d } as Trip;
}
/** He slides no farther, in this very frame either (logic/hero.ts runMove keeps its own count of how fast he goes). */
function halt(h: Hero): void { h.vx = 0; S.halt = true; }
export function stopsDead(): boolean { const v = S.halt; S.halt = false; return v; }
/** Each step of a move of his, `t` s in (logic/hero.ts), after its blows: there it turns; on the way back he brings along whom she holds, and stands at last as he stood. */
export function backStep(h: Hero, d: MoveSpec, t: number): void {
  const T = d as Trip, B = scales().rushBack; if (T.turnAt !== undefined && t >= T.turnAt) {
    const f = h.face, from = T.x0!, D = T.plain!, lu = D.lunge!; if (!B) { h.mt = Infinity; return; } 
    if (D.ram) { const K = B.bite; startMove(h, { dur: K.dur, cancel: K.cancel, armor: K.armor, x0: from, lunge: K.lunge, hits: [{ ...K.hit, mult: (K.hit.mult ?? 1) * B.mult }], drag: K.elite } as unknown as MoveSpec, 'dragonRush', true); sfx('maw'); }
    else { const at = Math.max(D.cancel, lu[1] + 0.01); /* (not while he still goes; and nothing else before he faces them again) */ startMove(h, { ...D, cancel: at, x0: from, home: { face: f, at, done: false } } as Trip, 'dragonRush', true); }
    h.face = D.ram ? f : -f; halt(h); if (!D.ram) { dust(h.x, h.y, 6); burst(h.x, h.y, h.z + 20, 8, '#ff8a2a', 120, 0.3, 3); } S.x = h.x; return;
  }
  const back = T.turnAt === undefined && T.x0 !== undefined ? d.lunge! : null; if (back && t < back[0]) d.lunge = [back[0], back[1], Math.sign(back[2]) * Math.abs(h.x - T.x0!) / (back[1] - back[0])]; // (he may have slid on as he turned: as fast as it takes to be where he set out)
  if (back && t >= back[1] && !T.stood) { T.stood = true; halt(h); }
  if (T.home && !T.home.done && t >= T.home.at) { T.home.done = true; h.jvx = 0; h.face = inp.ax && inp.buf !== 'shape' /* (that way is for her) */ ? (inp.ax > 0 ? 1 : -1) : T.home.face; }
  if (T.drag === undefined) return; const go = h.x - S.x; S.x = h.x; if (!go || S.had.cast !== h.cast || t > d.lunge![1] + 0.06) return;
  for (const m of S.had.on) { if (m.dead || m.remove || m.km === 0 || tierOf(m) === 'boss' || m.z > 0 || has(m, 'bind') || m.state === 'air') continue; m.x = roomX(m.x + go * (tierOf(m) === 'elite' ? T.drag : 1)); m.vx = 0; }
}

/** A blow of his own, move `key`, has landed on `m` (logic/combat.ts), what it leaves on it still to come. */
export function artStrikes(m: Mon, key: string, cast: number): void {
  if (!ARTS.includes(key) || !heroShape()) return; if (key === 'dragonRush') { if (S.had.cast !== cast) S.had = { cast, on: new Set() }; S.had.on.add(m); }
  const E = kindling(); if (!E || !has(m, 'burn') || game.atime - (S.lit.get(m) ?? -Infinity) < E.every - 1e-9) return; S.lit.set(m, game.atime); S.due.push({ m, at: game.atime + E.after, cast });
}

function toothFlies(q: Tooth, E: DragonTooth, name: string, dt: number): void {
  const big = extraBig(), x0 = q.x, go = Math.min(1, q.left / Math.max(1, Math.hypot(q.vx, q.vy) * dt)); q.x += q.vx * dt * go; q.y += q.vy * dt * go; q.z = Math.max(8, q.z + q.vz * dt * go); q.left -= Math.hypot(q.vx, q.vy) * dt;
  const a = Math.min(x0, q.x) - E.wide, b = Math.max(x0, q.x) + E.wide; if (q.x < 0 || q.x > ROOM.w) q.left = 0;
  for (const m of [...W.ents]) {
    if (!there(m) || q.hit.has(m) || m.x + m.w / 2 < a || m.x - m.w / 2 > b || Math.abs(m.y - q.y) > E.row * big + (m.kind === 'boss' ? 8 : 0) || m.z > q.z + E.tall || m.z + m.h < q.z - E.tall) continue;
    q.hit.add(m); if (extraHit(m, { ...E.hit, trails: true, ...(m.kind === 'boss' ? { light: true } : {}) } as HitSpec, q.x - q.vx, name, q.cast) && !m.dead) afflict(m, 'burn', name); burst(m.x, m.y, q.z, 6, '#ff8a2a', 110, 0.3, 3); sfx('petBite');
  }
}
/** Each step (game time), whatever he is at (logic/hero.ts). */
export function dragonGearTick(h: Hero, dt: number): void {
  S.halt = false; const now = game.atime; if (S.pops.length) S.pops = S.pops.filter((q) => now - q.at < POP_SEEN);
  if (S.teeth.length) { const E = tooth(), name = epicName('dragonTooth'); if (!E || !name || h.dead) S.teeth = []; for (const q of S.teeth) toothFlies(q, E!, name!, dt); S.teeth = S.teeth.filter((q) => q.left > 0); }
  if (!S.due.length) return; const E = kindling(), name = epicName('kindling'); if (!E || !name || h.dead) { S.due = []; return; }
  const ripe = S.due.filter((q) => q.at <= now + 1e-9); if (!ripe.length) return; S.due = S.due.filter((q) => !ripe.includes(q)); for (const q of ripe) S.pops.push(strike(h, q.m.x, q.m.y, E, { ...E.hit, trails: true } as HitSpec, name)); sfx('pop'); shake(1); for (const m of S.lit.keys()) if (m.remove) S.lit.delete(m);
}
