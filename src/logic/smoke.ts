// 烟雾弹 (BACKLOG 282, SPEC M10 5., docs/CLASS.md 通用技能): a cloud of smoke round where he threw it. In it small ones and elites have lost him (logic/back.ts): they do not turn, start nothing
// and stand, each for so long in one cloud, or until he strikes them; a boss sees the light on his chest. It is no 无敌: he can be struck in it. The first blow from it crits, once a cloud.
import { game, sfx, W } from './state';
import { rnd } from './util';
import { dust, shake } from './fx';
import { blast } from './blast';
import { bigOf } from './pace';
import { inEllipse } from './zones';
import { inert } from './consts';
import { tierOf } from './afflict';
import { coat, fogEvery } from './venom';
import type { MoveSpec } from './data';
import type { Hero, Mon } from './types';

/** `used`: its sure crit is gone. */
export interface Cloud { id: number; x: number; y: number; r: number; ry: number; top: number; left: number; time: number; used: boolean; /** a 毒牙's (BACKLOG 288): s since it last left a layer on whoever is in it */ fog?: number; after: number; lose: { mob: number; elite: number } }
const S = { all: [] as Cloud[], id: 0, /** the one he is in */ on: null as Cloud | null, /** the one he was in last, and when */ last: null as Cloud | null, at: -Infinity };
/** A new run, another room, another class: none. */
export function resetSmoke(): void { S.all = []; S.on = S.last = null; S.at = -Infinity; }
export const clouds = (): readonly Cloud[] => S.all;
/** The cloud he is hidden in, else null. */
export const hiddenIn = (): Cloud | null => S.on;

/** The moment of a move with `smoke`. */
export function smokeOut(e: Hero, d: MoveSpec, t: number): void {
  const K = d.smoke; if (!K || t < K.t || e.hitDone.has(0)) return; e.hitDone.add(0);
  const big = bigOf(e), B = K.blast; blast(e, B, { big, src: e.mkey ?? 'other', cast: e.cast });
  S.all.push({ id: ++S.id, x: e.x, y: e.y, r: B.r * big, ry: B.r * big * B.yScale, top: B.top * big, left: K.time, time: K.time, used: false, after: K.after, lose: K.lose, ...(fogEvery() ? { fog: 0 } : {}) });
  for (let i = 0; i < 12; i++) W.parts.push({ t: 'smoke', x: e.x + rnd(-20, 20), y: e.y + rnd(-4, 4), z: rnd(2, 20), vx: rnd(-90, 90), vz: rnd(10, 50), life: 0.5, max: 0.5, size: rnd(5, 9), col: '#8a8a9c' });
  dust(e.x, e.y, 8); shake(2); sfx('smoke');
}
/** 毒雾 (BACKLOG 288): one more layer at a time on everybody in it, a boss too. */
function fogs(c: Cloud, dt: number): void {
  const every = c.fog === undefined ? null : fogEvery(); if (!every || (c.fog! += dt) < every - 1e-9) return; c.fog! -= every;
  for (const e of W.ents) if (!e.dead && !e.remove && e.state !== 'spawn' && e.z < c.top && inEllipse({ x: c.x, y: c.y, rx: c.r + e.w / 2, ry: c.ry }, e.x, e.y)) coat(e, 1, 'smoke');
}
/** One step: which he is in, and who has lost him. */
export function smokeTick(h: Hero, dt: number): void {
  if (!S.all.length) { S.on = null; return; }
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
  return (c.used = true);
}
/** The next blow crits for it (the HUD). */
export const smokeCrit = (): boolean => !!S.last && !S.last.used && (S.on === S.last || game.atime - S.at <= S.last.after);
