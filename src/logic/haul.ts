// 审讯锁链 and 龙突 before he is of a branch (BACKLOG 319, docs/CLASS.md 骑士): three chains flung out at once lock all they strike and haul them in, the small ones to right before him, one
// behind another, an elite half the way, a boss not at all; 龙突's last blow reaches back over everybody he has gone through. Who is held, and for how long, is the blow's `status`
// (logic/afflict.ts). 破甲斩, 龙息: only data, and their light and noise here. Numbers: data/skills.json `chains`, `dragonRush`. The drawing: render/drill.ts.
import { rushFx } from './sanctum'; import { sentenceSpec } from './sentence'; import { wingWake } from './wings'; import { mountWake } from './mount';
import { game, sfx, W } from './state';
import { DOOR_STOP, inert, ROOM } from './consts';
import { burst, dust, shake } from './fx';
import { roomX } from './physics';
import { has, tierOf } from './afflict';
import { statusOf } from './status';
import { crackEnd } from './maul';
import { rnd } from './util';
import type { MeleeHit, MoveSpec } from './data';
import type { Hero, Mon } from './types';

const FIRE = '#ff8a2a', LAMP = '#ffb347', CORE = '#fff6d8', RED = '#c8322a', IRON = '#9aa2b4', GOLD = '#b08d57';
/** One on a chain: from where to where. */
export interface Hauled { m: Mon; x0: number; x1: number; y0: number; y1: number }
/** The chains out now: whose cast, when they struck (game time), whom they have. */
const S = { cast: -1, at: -Infinity, t: 0, time: 1, on: [] as Hauled[] };
/** 龙突: whose cast, from where. */
const R = { cast: -1, x0: 0 };
/** A new run, another room: nobody on a chain. */
export function resetHaul(): void { Object.assign(S, { cast: -1, at: -Infinity, t: 0, on: [] }); R.cast = -1; }
/** Who is being hauled in, and since when (the drawing, the tests). */
export const haulNow = (): { cast: number; at: number; on: readonly Hauled[] } => S;

/** The blow `b` of `d` as it goes out: 审讯锁链's no farther than the shut door; 龙突's last as far back as he has come, and a little. */
export function reachOf<T extends MeleeHit>(h: Hero, d: MoveSpec, b: T): T {
  if (d.haul) return { ...b, box: [sentenceSpec()?.round ? -crackEnd({ ...h, face: -h.face } as Hero, b.box[1]) /* 宣判 (BACKLOG 336): all round him */ : b.box[0], crackEnd(h, b.box[1]), b.box[2], b.box[3], b.box[4]] };
  if (d.rush && R.cast === h.cast) return { ...b, box: [Math.max(b.box[0], -Math.max(0, (h.x - R.x0) * h.face) - h.w / 2), b.box[1], b.box[2], b.box[3], b.box[4]] };
  return b;
}
/** Where 龙突 began (the drawing). */
export const rushFrom = (h: Hero): number => (R.cast === h.cast ? R.x0 : h.x);
/** Each step of 龙突, before its blows: where it began. */
export function rushStep(h: Hero, d: MoveSpec): void { if (d.rush && R.cast !== h.cast) Object.assign(R, { cast: h.cast, x0: h.x }); }

/** Off the floor: no chain holds or hauls it (as logic/afflict.ts has it with `bind`). */
const flies = (m: Mon): boolean => m.z > 0 || m.state === 'air';
/** No farther than the shut door, whoever is not past it already (宣判, BACKLOG 336). */
const shut = (m: Mon, x: number): number => (game.doorOpen ? x : Math.min(x, Math.max(m.x, DOOR_STOP)));
/** s the chains are still seen on them once they are in. */
const STAYS = 0.15;
/** 审讯锁链 has struck `all`: the near ones come first, each `gap` px behind the one before. */
export function haulOut(h: Hero, d: MoveSpec, all: Iterable<unknown>): void {
  const K = d.haul; if (!K) return; const off = (m: Mon): number => (m.x - h.x) * h.face;
  const on = [...all].filter((m): m is Mon => (m as Mon).kind !== undefined && !(m as Mon).dead && W.ents.includes(m as Mon) && !inert((m as Mon).kind) && !flies(m as Mon)), mob = on.filter((m) => tierOf(m) === 'mob' && m.km !== 0).sort((a, b) => off(a) - off(b));
  const to = new Map<Mon, number>(), round = !!sentenceSpec()?.round; let i = 0; // (宣判, BACKLOG 336: those behind him too, past him to where he strikes)
  if (round) mob.sort((a, b) => Math.abs(off(a)) - Math.abs(off(b))); for (const m of mob) { const want = K.to + K.gap * i, q = off(m); i++; to.set(m, round && q < 0 ? want : Math.min(q, want)); }
  for (const m of on) if (tierOf(m) === 'elite' && m.km !== 0 && statusOf(m) !== 'armor') { const q = off(m), near = K.to + m.w / 2; if (q > near || (round && q < 0)) to.set(m, q - (q - near) * K.elite); }
  const row = (m: Mon): number => { const dy = m.y - h.y, in_ = Math.max(-K.deep, Math.min(K.deep, dy)) - dy, t = tierOf(m); return m.km === 0 || t === 'boss' || (t === 'elite' && statusOf(m) === 'armor') ? 0 : t === 'elite' ? in_ * K.elite : in_; };
  Object.assign(S, { cast: h.cast, at: game.atime, t: 0, time: K.time, on: on.map((m) => ({ m, x0: m.x, x1: to.has(m) ? shut(m, roomX(h.x + h.face * to.get(m)!)) : m.x, y0: m.y, y1: m.y + row(m) })) });
  if (!on.length) return; shake(3); sfx('lockOn'); for (const m of on) burst(m.x, m.y, m.z + m.h * 0.5, 4, IRON, 70, 0.25, 2);
}
/** Each step of the game: they come in, fast and then slower; whoever has been thrown up or fell is off it. */
export function haulTick(dt: number): void {
  if (!S.on.length) return; const was = S.t; S.t += dt; const u = Math.min(1, S.t / S.time), k = 1 - (1 - u) * (1 - u);
  S.on = S.on.filter((q) => !q.m.dead && !q.m.remove && !flies(q.m)); if (was < S.time) for (const { m, x0, x1, y0, y1 } of S.on) if (x1 !== x0 || y1 !== y0) { m.x = x0 + (x1 - x0) * k; m.y = y0 + (y1 - y0) * k; m.vx = 0; if (u < 1 && S.t % 0.05 < dt) dust(m.x, m.y, 1); }
  if (S.t >= S.time + STAYS) S.on = [];
}
/** `m` is held by his chains now (the drawing). */
export const chained = (m: Mon): boolean => has(m, 'bind') && m.fx?.bind?.src === 'chains';

/** What 破甲斩, 审讯锁链 and 龙突's last look and sound like as they land. */
export function judgeFx(h: Hero, key: string | null): void {
  if (key === 'sunder') { sfx('sunder'); for (let i = 0; i < 10; i++) W.parts.push({ t: 'spark', x: h.x + h.face * rnd(30, 52), y: h.y, z: h.z + rnd(14, 34), vx: (i % 2 ? 1 : -1) * rnd(50, 130), vz: rnd(40, 150), life: 0.5, max: 0.5, size: i % 3 ? 3 : 4, col: i % 3 ? GOLD : IRON, g: 520 }); dust(h.x + h.face * 34, h.y, 4); } // (plates of armor, off to either side)
  else if (key === 'chains') sfx('chainsOut');
  else if (key === 'dragonRush') { sfx('rushEnd'); burst(h.x + h.face * 34, h.y, h.z + 22, 12, CORE, 150, 0.25, 2); burst(h.x + h.face * 30, h.y, h.z + 22, 10, FIRE, 110, 0.35, 3); dust(h.x, h.y, 7); }
}
/** A tick of 龙息 (fire out of the shield's face, widening) or of 龙突 (sparks off the turning point). */
export function dragonTick(h: Hero, d: MoveSpec): void {
  if (wingWake(h) || mountWake(h)) return; // BACKLOG 332, 333
  if (h.mkey === 'lightRush') { rushFx(h); return; } // BACKLOG 330
  if (h.mkey === 'dragonRush') { sfx('rushTurn'); for (let i = 0; i < 6; i++) W.parts.push({ t: 'ember', x: h.x + h.face * rnd(-6, 34), y: h.y + rnd(-4, 4), z: h.z + rnd(12, 34), vx: -h.face * rnd(40, 140), vz: rnd(-20, 60), life: 0.3, max: 0.3, size: i % 2 ? 2 : 3, col: [FIRE, LAMP, CORE][i % 3] }); dust(h.x - h.face * 10, h.y, 2); return; }
  if (!d.multi) return; sfx('breath'); const far = Math.min(d.multi.box[1], h.face > 0 ? ROOM.w - h.x : h.x), x0 = 18;
  for (let i = 0; i < 9; i++) { const q = rnd(0, 1); W.parts.push({ t: 'ember', x: h.x + h.face * (x0 + q * (far - x0)), y: h.y + rnd(-7, 7), z: h.z + 22 + rnd(-1, 1) * (4 + 14 * q), vx: h.face * rnd(60, 160), vz: rnd(5, 50), life: 0.3, max: 0.3, size: i % 3 ? 2 : 3, col: [RED, FIRE, LAMP, CORE][i % 4] }); }
  for (let i = 0; i < 2; i++) W.parts.push({ t: 'smoke', x: h.x + h.face * rnd(far * 0.6, far), y: h.y, z: h.z + rnd(30, 44), vx: h.face * rnd(5, 30), vz: rnd(14, 34), life: 0.5, max: 0.5, size: rnd(3, 5), col: '#4a3a3a' });
}
