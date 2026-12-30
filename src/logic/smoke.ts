// 烟雾弹 (BACKLOG 282, SPEC M10 5., docs/CLASS.md 通用技能): a cloud of smoke round where he threw it. In it small ones and elites have lost him (logic/back.ts): they do not turn, start nothing
// and stand, each for so long in one cloud, or until he strikes them; a boss sees the light on his chest. It is no 无敌: he can be struck in it. The first blow from it crits, once a cloud.
import { game, sfx, W } from './state';
import { rnd } from './util';
import { burst, dust, shake } from './fx';
import { blast } from './blast';
import { hitTarget } from './combat';
import { bigOf } from './pace';
import { inEllipse } from './zones';
import { inert } from './consts';
import { tierOf } from './afflict';
import { coat, fogEvery } from './venom';
import { roomX } from './physics';
import { TWIN, twinPlace } from './twinShade';
import { nestSpec } from './nest';
import { layBog } from './venomGear';
import type { KnifeMove } from './knifeSets';
import type { BlastSpec, MoveSpec } from './data';
import type { Hero, Mon } from './types';

/** `used`: its sure crit is gone. The three of 黄铜 5 件 (BACKLOG 291) are one cloud by `id`: one sure crit, lost in it once, one layer of a 毒牙's at a time. */
export interface Cloud { id: number; /** 黄铜 5 件's: bright filings in it */ brass?: true; x: number; y: number; r: number; ry: number; top: number; left: number; time: number; used: boolean; /** a 毒牙's (BACKLOG 288): s since it last left a layer on whoever is in it */ fog?: number; after: number; lose: { mob: number; elite: number } }
/** One 烟雾弹 rolling out (黄铜 5 件): from where to where, game time it set off and goes off. */
export interface Ball { x0: number; x: number; y: number; from: number; at: number; i: number; id: number; K: Smoke; big: number; src: string; cast: number }
type Smoke = NonNullable<MoveSpec['smoke']>;
const S = { all: [] as Cloud[], id: 0, /** the one he is in */ on: null as Cloud | null, /** the one he was in last, and when */ last: null as Cloud | null, at: -Infinity, rolls: [] as Ball[], /** where he was a step ago (毒巢) */ x: 0, y: 0 };
/** A new run, another room, another class: none. */
export function resetSmoke(): void { S.all = []; S.on = S.last = null; S.at = -Infinity; S.rolls = []; }
export const ballsNow = (): readonly Ball[] => S.rolls;
export const clouds = (): readonly Cloud[] => S.all;
/** The cloud he is hidden in, else null. */
export const hiddenIn = (): Cloud | null => S.on;

/** The moment of a move with `smoke`. */
export function smokeOut(e: Hero, d: MoveSpec, t: number): void {
  const K = d.smoke; if (!K || t < K.t || e.hitDone.has(0)) return; e.hitDone.add(0);
  const big = bigOf(e), O = (d as KnifeMove).rolls, src = e.mkey ?? 'other', id = ++S.id; const T = twinPlace(); if (T) puff(T, { ...K, blast: { ...K.blast, mult: K.blast.mult! * T.k } }, { big, src: TWIN, cast: e.cast, id, shade: true }); /* 影缚 (BACKLOG 297): where his shadow stands too, of the same smoke */ if (!O) { puff(e, K, { big, src, cast: e.cast, id }); return; }
  for (let i = 0; i < O.n; i++) S.rolls.push({ x0: e.x, x: roomX(e.x + e.face * O.step * i), y: e.y, from: game.atime, at: game.atime + i * O.every, i, id, K, big, src, cast: e.cast }); smokeRolls();
}
/** 黄铜 5 件 (BACKLOG 291), each step (logic/setMoves.ts setTick): those whose time has come go off, whatever he is at. */
export function smokeRolls(): void {
  const due = S.rolls.filter((q) => game.atime >= q.at - 1e-9); if (!due.length) return; S.rolls = S.rolls.filter((q) => !due.includes(q));
  for (const q of due) { puff(q, q.K, q, true); burst(q.x, q.y, 14, 10, BRASS, 130, 0.35, 3); burst(q.x, q.y, 18, 6, '#ffd36b', 90, 0.3, 2); }
}
const BRASS = '#c9a24a';
/** One goes off at `e`: its burst, and the cloud. */
function puff(e: { x: number; y: number }, K: Smoke, o: { big: number; src: string; cast: number; id: number; /** his shadow's (BACKLOG 297): not his own hand's */ shade?: true }, brass = false): void {
  const B: BlastSpec = K.blast, { big, id } = o, kept = W.ents.flatMap((m) => (m.lost?.id === id ? [[m.lost, m.lost.left] as const] : [])); blast(e, B, { big, src: o.src, cast: o.cast, ...(o.shade ? { own: false, by: (m, s, x) => hitTarget({ team: 0 }, m, { ...s, shade: true, quick: true }, x, o.src, o.cast) } : {}) });
  for (const [l, left] of kept) l.left = left; // (the next of 黄铜 5 件's three does not give him away)
  S.all.push({ id, ...(brass ? { brass: true as const } : {}), x: e.x, y: e.y, r: B.r * big, ry: B.r * big * B.yScale, top: B.top * big, left: K.time, time: K.time, used: !!S.last && S.last.id === id && S.last.used, after: K.after, lose: K.lose, ...(fogEvery() ? { fog: 0 } : {}) });
  if (!o.shade && fogEvery()) layBog(e, big); // 蛇医 5 件 (BACKLOG 301)
  for (let i = 0; i < 12; i++) W.parts.push({ t: 'smoke', x: e.x + rnd(-20, 20), y: e.y + rnd(-4, 4), z: rnd(2, 20), vx: rnd(-90, 90), vz: rnd(10, 50), life: 0.5, max: 0.5, size: rnd(5, 9), col: '#8a8a9c' });
  dust(e.x, e.y, 8); shake(2); sfx('smoke');
}
/** 毒雾 (BACKLOG 288): one more layer at a time on everybody in it, a boss too. */
function fogs(c: Cloud, dt: number): void {
  const every = c.fog === undefined ? null : fogEvery(); if (!every || (c.fog! += dt) < every - 1e-9) return; c.fog! -= every;
  const over = (q: Cloud, e: Mon): boolean => e.z < q.top && inEllipse({ x: q.x, y: q.y, rx: q.r + e.w / 2, ry: q.ry }, e.x, e.y);
  for (const e of W.ents) if (!e.dead && !e.remove && e.state !== 'spawn' && over(c, e) && !S.all.some((q) => q.id === c.id && q !== c && S.all.indexOf(q) < S.all.indexOf(c) && q.left > 0 && over(q, e))) coat(e, 1, 'smoke');
}
/** One step: which he is in, and who has lost him. */
export function smokeTick(h: Hero, dt: number): void {
  const dx = h.x - S.x, dy = h.y - S.y; S.x = h.x; S.y = h.y; if (!S.all.length) { S.on = null; return; }
  if (nestSpec() && S.on && !h.dead) { const id = S.on.id; for (const c of S.all) if (c.id === id) { c.x += dx; c.y += dy; } } // 毒巢 (BACKLOG 298): the one he is in goes with him
  for (const c of S.all) { c.left -= dt; fogs(c, dt); } S.all = S.all.filter((c) => c.left > 0);
  S.on = h.dead ? null : S.all.filter((c) => h.z < c.top && inEllipse({ x: c.x, y: c.y, rx: c.r, ry: c.ry }, h.x, h.y)).at(-1) ?? null; // (of several the newest)
  const c = S.on; if (!c) return; S.last = c; S.at = game.atime;
  for (const e of W.ents) {
    const tier = tierOf(e); if (e.dead || inert(e.kind) || e.state === 'spawn' || tier === 'boss') continue;
    if (e.lost?.id !== c.id) e.lost = { id: c.id, left: c.lose[tier] }; else e.lost.left = Math.max(0, e.lost.left - dt);
  }
}
/** `e` is looking for him in vain. */
export const loses = (e: Mon): boolean => !!S.on && e.lost?.id === S.on.id && e.lost.left > 0;
/** He struck it: it knows where he is. */
export function found(e: Mon): void { if (e.lost) e.lost.left = 0; }
/** His own blow `key` is about to land: whether it is the one that crits for the smoke (taken once a cloud; not the 烟雾弹's own burst). */
export function fromSmoke(key: string): boolean {
  const c = S.last; if (!c || c.used || key === 'smoke' || (S.on !== c && game.atime - S.at > c.after)) return false;
  for (const q of S.all) if (q.id === c.id) q.used = true; return (c.used = true);
}
/** The next blow crits for it (the HUD). */
export const smokeCrit = (): boolean => !!S.last && !S.last.used && (S.on === S.last || game.atime - S.at <= S.last.after);
