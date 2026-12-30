// 营火 and 蓄力射击 (BACKLOG 296, SPEC M10 总表, docs/CLASS.md 猎人): a fire at his feet for a while: he who stands by it mends, whoever comes against it burns, and a trap near it that has gone off is laid
// again there a little later (logic/traps.ts asks), as long as it still burns; an arrow drawn for as long as the key is down (logic/draw.ts), and let go into the 猎物 all that sticks in it goes in deep.
// Left behind with the room. Any other branch's hand: the fire is the same, there is no 猎物.
import { game, sfx, W } from './state';
import { rnd } from './util';
import { addNum, dust } from './fx';
import { afflict } from './afflict';
import { DOOR_STOP, inert } from './consts';
import { chaseAll } from './chase';
import { isPrey } from './hunt';
import { pinDeep } from './knives';
import { bigOf } from './pace';
import { roomX } from './physics';
import { statusOf } from './status';
import { inEllipse } from './zones';
import type { MoveSpec } from './data';
import type { Hero, Mon } from './types';

type FireSpec = NonNullable<MoveSpec['fire']>;
/** One burning, `t` s since it was lit; how often it has burnt somebody; `big`: as his skills reach. */
export interface Fire { K: FireSpec; x: number; y: number; t: number; burnt: number; big: number; src: string }
const S = { fires: [] as Fire[], /** s he has stood by one since it last mended him: one clock, however many burn */ by: 0, /** the 猎物 a 蓄力射击 has just struck */ deep: null as Mon | null };
export const firesNow = (): readonly Fire[] => S.fires;
/** A new run, another room, another class: none. */
export function resetHunterArts(): void { S.fires = []; S.by = 0; S.deep = null; }

/** The moment of a move with `fire`: it is lit where he crouches. */
export function fireStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.fire; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  const x = roomX(e.x + e.face * K.ahead); S.fires.push({ K, x: game.doorOpen ? x : Math.min(x, DOOR_STOP), y: e.y, t: 0, burnt: 0, big: bigOf(e), src: e.mkey ?? 'other' }); dust(e.x, e.y, 4); sfx('fireLit');
}
/** (`x`, `y`) is within `r` px of the fire along the floor, `w` its own width. */
const by = (f: Fire, r: number, x: number, y: number, w = 0): boolean => inEllipse({ x: f.x, y: f.y, rx: r * f.big + w / 2, ry: r * f.big * f.K.yScale }, x, y);
/** The one he stands by, the longest still to burn; null: none. */
export const fireSide = (h: Hero | null): Fire | null => (h ? [...S.fires].reverse().find((f) => by(f, f.K.r, h.x, h.y)) ?? null : null);
/** One is burning near enough to a trap at (`x`, `y`) to set it again; its data. */
export const fireBy = (x: number, y: number): FireSpec | null => S.fires.find((f) => Math.hypot(f.x - x, f.y - y) <= f.K.traps)?.K ?? null;
/** Each step: whoever is against it burns, every `every` s; he by it gets back a share of his HP every second (by two of them no more). */
export function fireTick(h: Hero, dt: number): void {
  if (!S.fires.length) { S.by = 0; return; }
  for (const f of S.fires) {
    f.t += dt;
    if (f.t >= f.burnt * f.K.every - 1e-9) { f.burnt++; for (const m of W.ents) if (!m.dead && !m.remove && !inert(m.kind) && m.state !== 'spawn' && m.z <= 0 && statusOf(m) !== 'inv' && by(f, f.K.burn, m.x, m.y, m.w)) afflict(m, 'burn', f.src); }
  }
  const side = h.dead ? null : fireSide(h); if (side && (S.by += dt) >= 1 - 1e-9) { S.by -= 1; const v = Math.min(h.maxHp - h.hp, Math.max(1, Math.round(h.maxHp * side.K.heal))); if (v > 0) { h.hp += v; if (!game.choice) addNum(h, '+' + Math.ceil(v), 'heal'); } }
  for (const f of S.fires) if (f.t >= f.K.time - 1e-9) for (let i = 0; i < 6; i++) W.parts.push({ t: 'dust', x: f.x + rnd(-8, 8), y: f.y, z: rnd(2, 10), vx: rnd(-12, 12), vz: rnd(14, 34), life: 0.7, max: 0.7, size: rnd(2, 4), col: '#5a5560' });
  S.fires = S.fires.filter((f) => f.t < f.K.time - 1e-9);
}

/** A blow that drives the rest in has landed on `m` (combat.hitTarget). */
export function deepOn(m: Mon): void { if (isPrey(m)) S.deep = m; }
/** What it struck is all counted: into the 猎物 among them goes whatever sticks in it. */
export function deepOut(e: Hero): void { const m = S.deep; S.deep = null; if (m) driveIn(e, m, e.cast); }
/** … and at once, by one of 追星's arrows (BACKLOG 302). True: it was the 猎物. */
export function driveIn(e: Hero, m: Mon, cast: number): boolean { if (!isPrey(m)) return false; pinDeep(e, m, cast); chaseAll(m); /* 围猎 (BACKLOG 299) */ return true; }
