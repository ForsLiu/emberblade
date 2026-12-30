// 毒巢 (BACKLOG 298, SPEC M10 三个觉醒, docs/CLASS.md 毒牙的觉醒技): 毒牙's 觉醒技 on the shared frame (logic/awake.ts). While it is on every blow of his puts on whom it strikes one of the five 异常 it has
// not got yet (`order`; the same one once in `gap` s, 撕裂 with every cut); whoever falls with some on, or is gone off by 引爆, hands them on to those near by, a drop each: what was handed on is never handed on again.
// 引爆 takes all that is still to come and leaves it on, and is back in `cd` × its time. 蛇吻 leaves `coat` × the layers; 撒沙, 酸液瓶, 麻痹针 reach `wide` × as far; his fog goes with him (logic/smoke.ts); a 后跳 or
// a 前滚翻 leaves a little of it; a 完美格挡 puts all five on whoever struck. Pressed again: 瘟疫之潮, wave after wave from behind him over the whole picture, all five on everybody it goes over; behind the last one 引爆 is
// ready, and the next of them, once, deals `more` × as much for each sort. What it puts on is its own row (`nest`), and 五毒 counts for it as for his own. Numbers: data/skills.json `nest`.
import { game, sfx, W } from './state';
import { inert, VW } from './consts';
import { dust, shake } from './fx';
import { TIDE } from './numMerge';
import { afflict } from './afflict';
import { awakeNow, recordReact } from './awake';
import { skillSpec } from './branch';
import { hitTarget } from './combat';
import { strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { statusOf } from './status';
import { fogEvery, layer, ownSorts, SORTS, sortsOn, type Sort } from './venom';
import { inEllipse } from './zones';
import type { SkillKey, SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type NestSpec = NonNullable<NonNullable<SkillSpec['awaken']>['nest']>;
type Tide = NonNullable<NonNullable<SkillSpec['unleash']>['tide']>;
export const NEST = 'nest';
/** A drop on its way from one that had it to `m`, `t` s since it set off. */
export interface Drop { m: Mon; s: Sort; x: number; y: number; z: number; t: number; fly: number }
/** A little fog where he got out of the way, `t` s old; `n` layers it has left on whoever is in it. */
export interface Puff { x: number; y: number; r: number; ry: number; top: number; t: number; n: number; time: number }
/** One wave: since when it rolls, from where, which way; whom it has gone over. */
export interface Wave { t: number; x0: number; dir: number; i: number; on: Set<Mon> }
/** 瘟疫之潮 under way: `t` s since the first wave set off (below 0: not yet), `i` of them have. */
export interface TideRun { R: Tide; k: SkillKey; cast: number; i: number; t: number; dir: number; waves: Wave[]; /** the last is across: 引爆 is ready, it only falls in on itself */ done?: true }
const S = { drops: [] as Drop[], puffs: [] as Puff[], run: null as TideRun | null, /** the next 引爆 is so much harder */ more: null as number | null };
/** A new run, another room, another class. What the 潮 left for the next 引爆 goes with him from room to room till he snaps his fingers, the state on or not; */
export function resetNest(): void { S.drops = []; S.puffs = []; S.run = null; TIDE.on = false; }
/** … a new run, 一键复位, another branch, his fall: gone (logic/awake.ts). */
export function dropSnap(): void { S.more = null; }

/** The state's data while it is on, else null. */
export const nestSpec = (): NestSpec | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.nest ?? null : null; };
export const nestDrops = (): readonly Drop[] => S.drops;
export const nestPuffs = (): readonly Puff[] => S.puffs;
export const tideNow = (): Readonly<TideRun> | null => S.run;
/** How much harder the next 引爆 is; null: as ever. */
export const nextSnap = (): number | null => S.more;
/** A 引爆 has gone off at somebody: that was the one. */
export function takeSnap(): number { const k = S.more ?? 1; S.more = null; return k; }

/** Skill `k`'s cooldown (sets.ts skillCd), its reach (pace.ts rangeK), the layers it leaves are multiplied by this now. */
export const nestCd = (k: string): number => nestSpec()?.cd[k] ?? 1;
export const nestWide = (k: string): number => nestSpec()?.wide[k] ?? 1;
export const nestCoat = (k: string): number => nestSpec()?.coat[k] ?? 1;

const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);
const lacks = (m: Mon): Sort[] => { const l = sortsOn(m); return nestSpec()!.order.filter((s) => !l.includes(s)); };
const put = (m: Mon, s: Sort, n = 1, handed = false): void => { if (s === 'poison') layer(m, n, handed); else if (afflict(m, s, NEST) && handed) m.fx![s]!.handed = true; };
/** All five on `m`, those it has already for their full time again. */
function fill(m: Mon, n: number): void { for (const s of SORTS) if (s !== 'poison' || n) put(m, s, n); }

/** A blow of his, move `key`, has landed on `m` and left its own on it (combat.hitTarget, 撕裂: venomArts.ts): one more it has not got. */
export function nestHit(m: Mon, key: string, each = false): void {
  const C = nestSpec(); if (!C || key === NEST || C.not.includes(key) || (!each && !!W.D.skills[key]?.rend) /* (with each cut, by itself) */ || !there(m)) return; if (!each && game.atime - (m.nested ?? -Infinity) < C.gap - 1e-9) return;
  const s = lacks(m)[0]; if (!s) return; if (!each) m.nested = game.atime; put(m, s); sfx('drip');
}
/** `m` has fallen, or been gone off by a 引爆: what it had of its own (`sorts`) to those near by that have not got it, a drop each. */
export function handOn(m: Mon, sorts: readonly Sort[] = ownSorts(m)): void {
  const C = nestSpec(); if (!C || !sorts.length || inert(m.kind)) return; const z = { x: m.x, y: m.y, rx: C.near, ry: C.near * C.yScale };
  for (const o of W.ents) {
    if (o === m || !there(o) || !inEllipse(z, o.x, o.y)) continue; const has = sortsOn(o);
    for (const s of sorts) if (!has.includes(s) && !S.drops.some((d) => d.m === o && d.s === s)) S.drops.push({ m: o, s, x: m.x, y: m.y, z: m.z + m.h * 0.6, t: 0, fly: C.fly });
  }
}
/** A 完美格挡 stopped a blow from `by` (combat.hitTarget). Nobody known (a bullet's): nothing. */
export function nestGuard(by: Attacker): void { const m = by as Mon; if (!nestSpec() || !W.ents.includes(m) || !there(m)) return; fill(m, 1); sfx('drip'); recordReact('guard'); }
/** 后跳, 前滚翻: a little fog where he was. */
export function nestLeft(h: Hero): void { const P = nestSpec()?.puff; if (!P || h.z > 0) return; S.puffs.push({ x: h.x, y: h.y, r: P.r, ry: P.r * P.yScale, top: P.top, t: 0, n: 0, time: P.time }); recordReact('puff'); }
/** The hero used skill `k` (logic/hero.ts): it takes part. */
export function nestReact(k: string): void { if (nestSpec() && !skillSpec(k)?.awaken) recordReact(k); }

/** The 解放 is pressed, its move `cast` has begun (logic/hero.ts). */
export function tideCall(h: Hero, k: SkillKey): void { const R = skillSpec(k)?.unleash?.tide; if (R) S.run = { R, k, cast: h.cast, i: 0, t: -1, dir: h.face, waves: [] }; }
/** How far wave `w` has come: its front, room px. */
export const front = (R: Tide, w: Wave): number => w.x0 + w.dir * (VW + 2 * R.edge) * Math.min(1, w.t / R.cross);
function rolls(h: Hero, q: TideRun): void {
  const { R, dir } = q, first = q.i === 0; q.waves.push({ t: 0, x0: dir > 0 ? game.camX - R.edge : game.camX + VW + R.edge, dir, i: q.i, on: new Set() }); q.i++;
  if (game.choice) strikeSpots((s) => Math.abs(s.x - h.x) - s.w / 2 <= ENDINGS.choice.near /* from close by, as 影葬 */, { heavy: first, cast: q.cast, key: q.k }); shake(first ? 5 : 3); sfx('tideWave', { step: Math.min(q.i - 1, 2) });
}
/** Wave `w` over all it has come to. */
function washes(h: Hero, q: TideRun, w: Wave): void {
  const x = front(q.R, w), H = q.R.hit;
  for (const m of [...W.ents]) {
    if (w.on.has(m) || !there(m) || statusOf(m) === 'inv' || (x - m.x) * w.dir < 0 || m.x < game.camX || m.x > game.camX + VW) continue; const lead = w.i === 0; w.on.add(m);
    if (hitTarget(h, m, { ...H, ...(lead ? { heavy: true, stop: w.on.size === 1 ? q.R.stop : 0 } : { quick: true as const, stop: 0 }) }, m.x - w.dir * 20, q.k, q.cast) && !m.dead) fill(m, q.R.coat);
  }
}
function tideTick(h: Hero, dt: number): void {
  const q = S.run; TIDE.on = !!q && q.t >= 0; if (!q) return; const { R } = q; if (q.t < 0) { if (h.cast !== q.cast || h.state !== 'move') { S.run = null; return; } if (h.mt < R.t) return; q.t = 0; rolls(h, q); } else q.t += dt;
  while (q.i < R.waves && q.t >= q.i * R.every - 1e-9) rolls(h, q); // (by themselves, whatever becomes of him)
  for (const w of q.waves) { const was = w.t; w.t += dt; if (was < R.cross) washes(h, q, w); }
  const last = q.waves.at(-1)!.t; if (q.i < R.waves || last < R.cross) return; if (last >= R.cross + R.fall) S.run = null; if (!q.done) { q.done = true; S.more = R.more; h.cds.detonate = 0; sfx('snapReady'); }
}
/** Each step (game time), whatever he is at (logic/hero.ts). */
export function nestTick(h: Hero, dt: number): void {
  if (h.dead) { TIDE.on = false; S.drops = []; S.run = null; S.more = null; return; }
  const l = S.drops; S.drops = l.filter((d) => (d.t += dt) < d.fly && there(d.m)); for (const d of l) if (d.t >= d.fly && there(d.m) && !sortsOn(d.m).includes(d.s)) { put(d.m, d.s, 1, true); sfx('drip'); }
  const every = fogEvery(); for (const p of S.puffs) { p.t += dt; if (!every || p.t < (p.n + 1) * every - 1e-9) continue; p.n++; for (const m of W.ents) if (there(m) && m.z < p.top && inEllipse({ x: p.x, y: p.y, rx: p.r + m.w / 2, ry: p.ry }, m.x, m.y)) layer(m, 1); }
  S.puffs = S.puffs.filter((p) => p.t < p.time - 1e-9); tideTick(h, dt);
}
/** The state has just been opened: the vials broken at his feet. */
export function nestOpen(h: Hero): void { if (nestSpec()) { dust(h.x, h.y, 6); sfx('vials'); } }
