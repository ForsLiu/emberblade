// 人龙一体 (BACKLOG 337, SPEC M11 三个觉醒, docs/CLASS.md 龙骑士的觉醒技): 龙骑士's 觉醒技 on the shared frame (logic/awake.ts). While it is on 换形 is a blow: whatever 火花 was goes off as she leaves it (`leave`, one for each
// shape), the harder for each 龙技 he has used in it, and 换形 cools in a quarter of its time; a 龙技 once out can be left for another shape there and then; 盾砸, 盾击, 重锤, 横扫 and the other branches' blows burn; a 完美举盾
// has 换形 ready at once and the three 龙技 sooner. Only a 换形 paid for counts: getting off her back, thrown off it or not, is none. Pressed again: 真龙降临, a wall of fire from the left of the picture to the right, over
// everybody once, the harder for each 换形 of this state. Numbers: data/skills.json `oneBody`. The drawing: render/oneBody.ts.
import { game, sfx, W } from './state';
import { inert, VW } from './consts';
import { BUF_T, inp } from './input';
import { afflict } from './afflict';
import { awakeNow, recordReact } from './awake';
import { skillSpec } from './branch';
import { strikeSpots } from './choice';
import { boxHit, hitTarget } from './combat';
import { ENDINGS } from './endings';
import { burst, dbgPush, dust, shake } from './fx';
import { plantSooner } from './might';
import { rangeK } from './pace';
import { skillCd } from './sets'; import { turnsBack } from './dragonGear';
import { dismount } from './mount'; import { heroShape, keepPress } from './shapes';
import { statusOf } from './status';
import { inEllipse } from './zones';
import type { Box, MoveSpec, ShapeId, SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

export type BodySpec = NonNullable<NonNullable<SkillSpec['awaken']>['oneBody']>;
export type Leave = BodySpec['leave'][ShapeId];
export type Wall = NonNullable<NonNullable<SkillSpec['unleash']>['wall']>;
const KEY = 'oneBody';
/** The 龙技: what one of them does to a shape, and what a 完美举盾 does to them. */
export const ARTS: readonly SkillKey[] = ['dragonBreath', 'dragonRush', 'dragonMight'];
/** What she was goes off: which, from where, `n` 龙技 behind it; whom it has struck. */
export interface Going { id: ShapeId; /** a mouthful of fire after a 冲锋, a 坠盾 */ flare?: 'dash' | 'land'; K: Leave; x: number; y: number; z: number; face: number; at: number; n: number; cast: number; big: number; on: Set<Mon>; done: boolean }
/** 真龙降临 under way: `n` 换形 behind it; where the fire stands now (null: not yet, or gone by), who is before it still. */
export interface Dragon { R: Wall; /** the move it is: what he lets go meanwhile (盾形's fire after a 完美举盾) has numbers of its own */ move: MoveSpec | null; k: SkillKey; cast: number; n: number; at: number; face: number; x0: number; x: number | null; ahead: Map<Mon, boolean>; held: boolean; chose: boolean }
const S = { /** 龙技 used in the shape she has now */ n: 0, /** the move that has had its mouthful of fire */ flared: -1, goings: [] as Going[], run: null as Dragon | null, /** the last 完美举盾, 换形 (the drawing) */ guardAt: -Infinity, swapAt: -Infinity, openAt: -Infinity };
/** A new run, another room, another branch: nothing on its way. What has been used in a shape is kept from room to room (`all` false). */
export function resetBody(all = true): void { S.goings = []; S.run = null; if (all) Object.assign(S, { n: 0, flared: -1, guardAt: -Infinity, swapAt: -Infinity, openAt: -Infinity }); }

/** The state's data while it is on, else null. */
export const bodySpec = (): BodySpec | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.oneBody ?? null : null; };
/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const bodyCd = (k: string): number => (k === 'shape' ? bodySpec()?.cd ?? 1 : 1);
/** How many 换形 there have been in this state; how many 龙技 in the shape she has now. */
export const bodySwaps = (): number => (bodySpec() ? awakeNow()!.store : 0), bodyArts = (): number => (bodySpec() ? S.n : 0);
export const goingsNow = (): readonly Going[] => S.goings;
export const dragonNow = (): Readonly<Dragon> | null => S.run;
export const bodyTimes = (): { guard: number; swap: number; open: number } => ({ guard: game.atime - S.guardAt, swap: game.atime - S.swapAt, open: game.atime - S.openAt });

/** 人龙一体's goings-off, by shape: the names of their parts in the skill info. */
export const LEAVES = { free: 'leaveFree', ward: 'leaveWard', drill: 'leaveDrill', wing: 'leaveWing', mount: 'leaveMount' } as const;
/** What `L` deals with `n` 龙技 behind it; what the wall deals after `n` 换形; × his attack. */
export const leaveMult = (L: Leave, n: number, per = W.D.skills[KEY].awaken!.oneBody!.per): number => (L.hit.mult ?? 1) * (1 + per * n);
export const wallMult = (R: Wall, n = bodySwaps()): number => (R.hit.mult ?? 1) + R.per * n;

/** The tests, the debug interface. */
export function setArts(n: number): void { S.n = n; }
/** The hero used skill `k` (logic/hero.ts), paid for. */
export function bodyReact(k: string): void { if (!bodySpec() || skillSpec(k)?.awaken) return; if ((ARTS as readonly string[]).includes(k)) S.n++; recordReact(k); }
/** 换形 from `from`, paid for (logic/shapes.ts): she goes off as what she was. */
export function bodySwap(h: Hero, from: ShapeId): void {
  const C = bodySpec(), a = awakeNow(); if (!C || !a) return; const K = C.leave[from], n = S.n; S.n = 0; a.store++; S.swapAt = game.atime; recordReact('swap');
  S.goings.push({ id: from, K, x: h.x, y: h.y, z: h.z, face: h.face, at: game.atime, n, cast: h.cast, big: rangeK(KEY), on: new Set(), done: false }); sfx('bodyOut', { step: Math.min(3, n) }); if (from === 'wing' && h.z > 0) Object.assign(h, { vx: 0, vy: 0, jvx: 0, jvy: 0, vz: -C.drop }); // (straight down, onto where it strikes)
}
/** She has left him without a 换形 (logic/shapes.ts setFree): what was used in that shape is gone with it. */
export function bodyDrops(): void { S.n = 0; }
/** A 完美举盾 (logic/guard.ts). */
export function bodyGuard(h: Hero): void {
  const C = bodySpec(); if (!C) return; h.cds.shape = 0; for (const k of ARTS) if ((h.cds[k] ?? 0) > 0) h.cds[k] = Math.max(0, h.cds[k]! - C.sooner); plantSooner(C.sooner); S.guardAt = game.atime; recordReact('guard');
}
/** A blow of his own by move `key` has landed on `m` and left its own on it (logic/combat.ts). */
export function bodyBurns(m: Mon, key: string): void { const C = bodySpec(); if (C && C.burns.includes(key) && afflict(m, 'burn', KEY)) recordReact('burns'); }

/** Each step of a move of his, `t` s in: 冲锋's last blow is out, a 坠盾 down, and a mouthful of fire goes along the floor, once a press. */
export function bodyStep(h: Hero, d: MoveSpec, t: number): void {
  const C = bodySpec(), id = heroShape(); if (!C || !id || (h.mkey !== 'dash' && h.mkey !== 'air') || S.flared === h.cast) return; const F = C.flare, kind = h.mkey === 'dash' ? 'dash' as const : 'land' as const, far = F[kind][id]; if (!far) return;
  if (d.plunge ? !h.slammed : t < (d.hits?.at(-1)?.t ?? d.multi?.to ?? Infinity)) return; S.flared = h.cast;
  S.goings.push({ id, flare: kind, K: { t: F.t, over: F.over, area: { box: [kind === 'dash' ? -8 : -far, far, F.deep, 0, F.top] }, hit: F.hit }, x: h.x, y: h.y, z: 0, face: h.face, at: game.atime, n: 0, cast: h.cast, big: rangeK(KEY), on: new Set(), done: false }); recordReact(kind);
}
/** s into move `d` of a 龙技 at which it is out, and can be left for another shape; null: no 龙技, or not before its time. */
export function outAt(k: string | null, d: MoveSpec): number | null {
  if (!k || !(ARTS as readonly string[]).includes(k)) return null; const s = d as SkillSpec;
  return s.pet?.t ?? s.orbit?.t ?? s.burrow?.up ?? s.swoop?.to ?? s.gust?.at.at(-1) ?? s.suck?.from ?? s.hits?.at(-1)?.t ?? s.multi?.to ?? null;
}
/** 换形 is the fresh press, and the 龙技 he is at is out: he can leave it now. */
export function bodyFree(h: Hero, d: MoveSpec, t: number): boolean {
  if (!bodySpec() || inp.buf !== 'shape' || game.atime - inp.bufT >= BUF_T || (h.cds.shape ?? 0) > 0) return false; if (turnsBack(d, t)) { keepPress(); return false; } /* 红鳞 5 件 (BACKLOG 340): she is to come back yet */ const at = outAt(h.mkey, d); if (at !== null && t < at) { keepPress(); return false; } /* pressed early: it waits till the 龙技 is out */ return at !== null && t >= at /* (not a hair before: the blow goes out at `t >= at` too, and would be lost) */ && (!(d as SkillSpec).swoop || h.slammed);
}

/** He opens it, or is at the 解放: nothing of hers in his hands, she is elsewhere (the drawing). */
export const bodyBusy = (h: Hero | null = W.hero): boolean => !!h && h.state === 'move' && h.mkey === KEY;

/** The state has just been opened: she is in him. */
export function bodyOpen(h: Hero): void { if (!bodySpec()) return; S.n = 0; S.openAt = game.atime; h.cds.shape = Math.min(h.cds.shape ?? 0, skillCd('shape', W.D.skills.shape.cd)); sfx('bodyIn'); }
/** The 解放 is pressed, its move has begun (logic/hero.ts): off her back, she is to be larger than that. */
export function wallCall(h: Hero, k: SkillKey): void {
  const R = skillSpec(k)?.unleash?.wall; if (!R) return; const n = bodySwaps(); dismount(h, true); S.run = { R, k, move: h.move, cast: h.cast, n, at: game.atime, face: h.face, x0: 0, x: null, ahead: new Map(), held: false, chose: false };
}

const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);
/** How far of the way from its first to its last, 0 to 1, `o` is struck; null: not in it. */
function share(q: Going, o: Mon): number | null {
  const { K, big } = q, dx = Math.max(0, Math.abs(o.x - q.x) - o.w / 2), A = K.area;
  if ('r' in A) { const r = A.r * big; return o.z < A.top * big && inEllipse({ x: q.x, y: q.y, rx: r, ry: r * A.yScale }, q.x + Math.sign(o.x - q.x) * dx, o.y) ? Math.min(1, Math.hypot(dx, (o.y - q.y) / A.yScale) / r) : null; }
  const b = A.box.map((v, i) => (i < 3 ? v * big : v)) as unknown as Box; if (!boxHit({ x: q.x, y: q.y, z: 0, face: q.face } as Hero, b, o)) return null; const u = Math.min(1, dx / Math.max(1, b[1])); return K.back ? 1 - u : u;
}
/** Each step of one of them. */
function goes(h: Hero, q: Going): void {
  const { K, big } = q, t = game.atime - q.at, u = K.over > 0 ? (t - K.t) / K.over : 1; if (t < K.t - 1e-9) return;
  if (!q.done) { q.done = true; const A = K.area, far = ('r' in A ? A.r : A.box[1]) * big; dbgPush(q.x - far, q.x + far, q.y, ('r' in A ? A.r * A.yScale : A.box[2]) * big, 0, 60, 0, 0.25); sfx(q.flare ? 'petFire' : NOTE[q.id]); if (!q.flare) shake(3); if (q.id !== 'free') dust(q.x, q.y, 8); const own = { heavy: K.hit.heavy, cast: q.cast, key: KEY }; if (game.choice) strikeSpots((s) => Math.abs(s.x - q.x) - s.w / 2 <= far && Math.abs(s.y - q.y) < 40, own); }
  for (const o of [...W.ents]) {
    if (!there(o) || q.on.has(o) || statusOf(o) === 'inv') continue; const v = share(q, o); if (v === null || v > u + 1e-9) continue; q.on.add(o);
    hitTarget(h, o, { ...K.hit, mult: leaveMult(K, q.n) }, K.back ? q.x + q.face * 400 : q.x, KEY, q.cast);
  }
}
const NOTE = { free: 'petLeap', ward: 'breath', drill: 'digOut', wing: 'slam', mount: 'beastRoar' } as const;

/** One step of the wall: everybody it has come to since the last. */
function sweeps(h: Hero, q: Dragon): void {
  const { R } = q, u = (h.mt - R.from) / (R.to - R.from); if (u < 0) return; const first = q.x === null, x = game.camX + VW * Math.min(1, u); if (first) { q.x0 = game.camX; sfx('dragonFire'); shake(6); }
  if (game.choice && !q.chose && x >= h.x) { q.chose = true; strikeSpots((s) => Math.abs(s.x - h.x) - s.w / 2 <= ENDINGS.choice.near, { heavy: true, cast: q.cast, key: q.k }); }
  q.x = x; for (const m of [...W.ents]) {
    if (!there(m)) continue; const was = q.ahead.get(m), before = m.x > x; if (was === undefined && !first) { q.ahead.set(m, before); continue; } // (come in since: struck only if the fire gets to it)
    if (before || was === false || m.x < game.camX) { if (was !== false) q.ahead.set(m, before); continue; } q.ahead.set(m, false); if (statusOf(m) === 'inv') continue;
    if (hitTarget(h, m, { ...R.hit, mult: wallMult(R, q.n), heavy: true, stop: q.held ? 0 : R.stop }, m.x - 1, q.k, q.cast)) { q.held = true; burst(m.x, m.y, m.z + m.h * 0.6, 8, '#ff8a2a', 150, 0.4, 3); }
  }
  if (u >= 1) S.run = null;
}
/** Each step (game time), whatever he is at (logic/hero.ts). */
export function bodyTick(h: Hero): void {
  if (h.dead) { S.goings = []; S.run = null; return; }
  if (S.goings.length) { for (const q of S.goings) goes(h, q); S.goings = S.goings.filter((q) => game.atime - q.at < q.K.t + q.K.over + 0.02); }
  const q = S.run; if (q) { if (h.move !== q.move || h.state !== 'move') S.run = null; else sweeps(h, q); }
}
