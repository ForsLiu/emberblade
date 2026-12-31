// 酸液瓶, 麻痹 and 撕裂 (BACKLOG 295, SPEC M10 总表, docs/CLASS.md 毒牙): a flask thrown where most of them stand, and the pool it leaves; the twitch of whoever is numb; one cut after another along the wound,
// more of them the more of the five 异常 somebody has on, each putting all of those back to their full time. Only the time: what a tick deals stays as it was fixed (logic/afflict.ts refill, logic/venom.ts refillCoat).
import { game, sfx, W } from './state';
import { rnd } from './util';
import { burst, dust, shake } from './fx';
import { afflict, has, held, refill, tierOf, type FxEntry } from './afflict';
import { crowdSpot } from './arcane';
import { blast } from './blast';
import { boxHit, hitTarget, meleeHits } from './combat';
import { inert } from './consts';
import { bigBox, bigOf } from './pace';
import { statusOf } from './status';
import { refillCoat, SORTS, sortsOn, type Sort } from './venom';
import { nestHit, nestSpec } from './nest';
import { inEllipse } from './zones';
import type { MoveSpec } from './data';
import type { Actor, Hero, Mon } from './types';

type Acid = NonNullable<MoveSpec['acid']>;
type Rend = NonNullable<MoveSpec['rend']>;
interface Thrown { K: Acid; big: number; src: string; cast: number }
/** One in the air: from where to where, `t` s since it left his hand. */
export interface Flask extends Thrown { x0: number; y0: number; x: number; y: number; t: number; face: number }
/** One on the floor, `t` s old; `n` times it has burnt whoever stood in it. */
export interface Pool extends Thrown { x: number; y: number; r: number; ry: number; t: number; n: number; /** when it broke (game time: the drawing) */ at: number }
const A = { fly: [] as Flask[], pools: [] as Pool[] };
export const flasks = (): readonly Flask[] => A.fly;
export const acidPools = (): readonly Pool[] => A.pools;

/** The moment of a move with `acid`: the flask is off, to where it takes in most of them. */
export function acidStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.acid; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  const big = bigOf(e), r = K.r * big, { x, y } = crowdSpot(e, K, r, r * K.yScale); A.fly.push({ K, big, src: e.mkey ?? 'other', cast: e.cast, x0: e.x + e.face * 10, y0: e.y, x, y, t: 0, face: e.face }); sfx('swing');
}
/** Down: glass everywhere, whoever is there burns and has his armour eaten; the pool stays. */
function breaks(f: Flask): void {
  const h = W.hero, { K, big, src, cast } = f, r = K.r * big; if (!h) return;
  blast(f, K, { big, src, cast, by: (m, s, x) => { const got = hitTarget(h, m, s, x, src, cast); if (got && !m.dead && afflict(m, 'break', src)) for (let i = 0; i < 3; i++) W.parts.push({ t: 'spark', x: m.x + rnd(-6, 6), y: m.y, z: m.z + m.h * 0.6, vx: rnd(-50, 50), vz: rnd(20, 90) + (i ? 0 : 60), life: i ? 0.6 : 0.95, max: i ? 0.6 : 0.95, size: i ? 3 : 7, col: i ? '#8a6d43' : '#b08d57', g: 420 }); return got; /* (a plate of its armour comes off, high and long enough to outlast the white of the blow: BACKLOG 305b) */ } });
  A.pools.push({ K, big, src, cast, x: f.x, y: f.y, r, ry: r * K.yScale, t: 0, n: 0, at: game.atime });
  burst(f.x, f.y, 6, 12, '#dfe9ee', 150, 0.4, 2); burst(f.x, f.y, 4, 16, '#ff9a3a', 130, 0.45, 3); burst(f.x, f.y, 4, 10, '#c8c24a', 90, 0.5, 3); dust(f.x, f.y, 5); shake(2); sfx('acid');
}
/** One step: those in the air, those on the floor. */
export function acidTick(h: Hero, dt: number): void {
  if (h.dead) { A.fly = []; return; }
  for (const f of A.fly) if ((f.t += dt) >= f.K.fly - 1e-9) breaks(f); A.fly = A.fly.filter((f) => f.t < f.K.fly - 1e-9);
  for (const p of A.pools) {
    p.t += dt; if (p.t < (p.n + 1) * p.K.every - 1e-9) continue; p.n++;
    for (const m of W.ents) if (!m.dead && !m.remove && !inert(m.kind) && m.state !== 'spawn' && m.z <= 0 && statusOf(m) !== 'inv' && inEllipse({ x: p.x, y: p.y, rx: p.r + m.w / 2, ry: p.ry }, m.x, m.y)) { afflict(m, 'burn', p.src); if (!has(m, 'break')) afflict(m, 'break', p.src); }
  }
  A.pools = A.pools.filter((p) => p.t < p.K.time - 1e-9);
}

/** States in which whoever is numb has nothing in hand to drop. */
const OUT = new Set(['spawn', 'air', 'down', 'getup', 'dead', 'fallen', 'interrupted', 'seated', 'pause']);
/** 麻痹: every so often a small one or an elite twitches and drops what it is about; not while its 霸体 holds, a boss never. `f` counts them. */
export function numbTick(e: Mon, f: FxEntry): void {
  const C = W.D.status.numb, tier = tierOf(e); if (tier === 'boss') return; const n = Math.floor((f.age + 1e-6) / C[tier]); if (n <= f.n) return; f.n = n;
  if (inert(e.kind) || e.z > 0 || OUT.has(e.state) || held(e) || statusOf(e)) return;
  const left = e.state === 'hurt' ? e.stun : 0; Object.assign(e, { state: 'hurt', st: 0, stun: Math.max(left, C.stun), move: null, mkey: null, vx: left > 0 ? e.vx : 0, vy: 0 }); f.last = game.atime; sfx('twitch');
}
/** How long the twitch shows, s; whether `e` is in one. */
export const JERK = 0.22;
export const twitches = (e: Mon): boolean => { const l = e.fx?.numb?.last; return l !== undefined && game.atime >= l && game.atime - l < JERK; };

/** 撕裂 under way: how many cuts have been made, how many each is due and has had, when the last landed and on whom. */
interface Run { cast: number; i: number; of: Map<Mon, { want: number; got: number }>; cuts: { at: number; n: number; on: { m: Mon; sorts: Sort[] }[] }[] }
const none = (): Run => ({ cast: -1, i: 0, of: new Map(), cuts: [] });
let R = none();
/** So many cuts this 撕裂 makes in all: as many as whoever is due most. */
const cutsOf = (K: Rend): number => Math.max(K.n, ...[...R.of.values()].map((q) => q.want));
/** Each step of a move with `rend`: `n` cuts, one more on somebody for each of the five it had on when the first reached it. */
export function rendStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.rend; if (!K) return; if (R.cast !== e.cast) R = { ...none(), cast: e.cast };
  while (R.i < cutsOf(K) && t >= K.from + R.i * K.every - 1e-9) {
    const box = bigBox(K.box, bigOf(e)), key = e.mkey ?? 'other', i = R.i++;
    for (const m of W.ents) if (!m.dead && !m.remove && !R.of.has(m) && statusOf(m) !== 'inv' && boxHit(e, box, m)) R.of.set(m, { want: K.n + sortsOn(m).length, got: 0 });
    const done = [...R.of].filter(([, q]) => q.got >= q.want).map(([m]) => m), hit = new Set<Actor>(done), c: Run['cuts'][number] = { at: game.atime, n: i, on: [] }; meleeHits(e, { ...K, box }, true, hit);
    for (const m of hit as Set<Mon>) { const q = R.of.get(m); if (!q || done.includes(m)) continue; q.got++; if (!m.dead) { if (q.got === 1) afflict(m, 'bleed', key); nestHit(m, key, true); if (nestSpec()) q.want = Math.max(q.want, K.n + sortsOn(m).length); /* 毒巢 (BACKLOG 298): one more with each cut, and each of those a cut more */ refill(m, SORTS); refillCoat(m); } c.on.push({ m, sorts: sortsOn(m) }); }
    R.cuts.push(c); sfx(c.on.length ? 'rip' : 'swing'); for (const { m } of c.on) for (let k = 0; k < 4; k++) W.parts.push({ t: 'spark', x: m.x, y: m.y, z: m.z + m.h * 0.5, vx: (i % 2 ? -1 : 1) * rnd(60, 190), vz: rnd(20, 130), life: 0.35, max: 0.35, size: 2, col: '#d8323e', g: 480 });
  }
}
/** The first `n` cuts are made, those to come are more than its due: 后跳 and 前滚翻 may break them off (BACKLOG 308). */
export const rendLoose = (h: Hero, d: MoveSpec): boolean => !!d.rend && R.cast === h.cast && R.i >= d.rend.n;
/** The 撕裂 of the hero's move now, for the drawing: every moment it cuts at, as far as is known; the cuts made. Null: none. */
export function rendNow(h: Hero): { beats: number[]; cuts: Run['cuts'] } | null {
  const K = h.state === 'move' ? h.move?.rend : undefined; if (!K) return null; const mine = R.cast === h.cast; return { beats: Array.from({ length: mine ? cutsOf(K) : K.n }, (_, i) => K.from + i * K.every), cuts: mine ? R.cuts : [] };
}
/** A new run, another room, another class: none of it. */
export function resetVenomArts(): void { A.fly = []; A.pools = []; R = none(); }
