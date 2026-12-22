// 夜潮 and 举灯的人 (BACKLOG 166, SPEC M6 7., docs/STORY.md 举灯的人): 你的影子's one `timed` move keeps its own time (bosses.json
// `tide`): the first `first` s into the fight, then every `every` s, once the move before it is over. A wind-up a heavy hit can
// interrupt (then no tide, no lamp spent); then one ring along the ground over the whole floor (logic/projectiles.ts, `do: ring`),
// the shadow standing still until it is past the hero. While someone lit has not held up their lamp yet, the ring `guard` px
// from the hero meets the next one's light: it misses the hero, and the shadow is bent over `open` s, where a heavy hit always
// interrupts it. One lamp stops one tide; a new fight has them all again. They are in 落星镇, not here: a lamp strikes nobody
// and gives nothing else. 百星井 has none; in the 修炼场 the number is set.
import { ROOM } from './consts';
import { game, save, sfx, W } from './state';
import { ENDINGS } from './endings';
import { go } from './combat';
import { sayLow } from './bubbles';
import { bossOf } from './rooms';
import { rnd } from './util';
import { recordLamp } from './stats';
import type { BossData } from './data';
import type { Mon, RingProj, Tide } from './types';

/** The people lit in this save, in the order they hold up their lamps. */
export const litOnes = (): string[] => ENDINGS.lamps.filter((id) => save.flags.rescued[id]);
const lampsHere = (): string[] => (game.well ? [] : game.dojo ? ENDINGS.lamps.slice(0, game.dojo.lamps) : litOnes());

/** A fresh fight's clock and lamps (combat.ts makeMon); undefined for a boss with no 夜潮. */
export const newTide = (B: BossData): Tide | undefined => (B.tide ? { t: B.tide.first, lamps: lampsHere(), used: 0, ring: null, lit: null } : undefined);

/** Test and 修炼场: the shadows standing now, and those put down later in the 修炼场, have the first `n` lamps, none spent. */
export function setLamps(n: number): void {
  const k = Math.max(0, Math.min(ENDINGS.lamps.length, Math.floor(n) || 0)); if (game.dojo) game.dojo.lamps = k;
  for (const e of W.ents) if (e.tide && !e.dead) Object.assign(e.tide, { lamps: ENDINGS.lamps.slice(0, k), used: 0 });
}
/** Lamps not spent yet. */
export const lampsLeft = (e: Mon): number => (e.tide ? e.tide.lamps.length - e.tide.used : 0);

/** The clock runs through everything it does; the 修炼场's 行动 off holds it. */
export function tideClock(e: Mon, dt: number): void { if (e.tide && (!e.foe || e.foe.act)) e.tide.t -= dt; }
/** The move to start now because its time has come, else null: not while a 慢半拍 is up, nor with 反复放 on. */
export function tideDue(e: Mon): string | null {
  if (!e.tide || e.tide.t > 0 || e.echo || e.foe?.repeat) return null;
  return Object.entries(bossOf(e).attacks).find(([, A]) => A.timed)?.[0] ?? null;
}
/** It begins (interrupted or not, the next one is counted from here). */
export function tideBegins(e: Mon): void { const T = bossOf(e).tide; if (e.tide && T) e.tide.t = rnd(T.every[0], T.every[1]); }

/** How far the hero is from the ring's middle, as its hit check measures it. */
export const ringDist = (p: RingProj, h: { x: number; y: number }): number => Math.hypot(h.x - p.x, (h.y - p.y) * (p.A.yScale ?? 1));
/** The tide it sent out is past the hero (or gone): until then it does nothing else. */
export function tidePast(e: Mon): boolean {
  const p = e.tide?.ring, h = W.hero; if (!p || p.dead || !h) return true;
  return ringDist(p, h) < p.r - (p.A.band ?? 0);
}

/** The next lamp meets ring `p` when it is near enough to the hero (projectiles.ts, before its hit check): it is spent, whatever the hero was doing. */
export function lampMeets(p: RingProj): void {
  const e = p.owner, L = e?.tide, D = e && bossOf(e).tide, h = W.hero;
  if (!e || !L || !D || p.hitHero || e.dead || !h || h.dead || L.used >= L.lamps.length) return;
  const gap = ringDist(p, h) - p.r; if (gap > D.guard || gap < -(p.A.band ?? 0)) return;
  const who = L.lamps[L.used++];
  p.hitHero = true; L.lit = { who, x: h.x, y: h.y, at: game.atime }; // spent on the hero: it can touch them no more
  recordLamp(who); sfx('bell');
  if (!game.dojo && !save.over) sayLow('lamp.' + who);
  go(e, 'bent'); e.mv = ''; e.vx = 0; e.vy = 0;
}
/** Seconds it stays bent over still (0 when it is not). */
export const bentLeft = (e: Mon): number => (e.state === 'bent' ? Math.max(0, (bossOf(e).tide?.open ?? 0) - e.st) : 0);

/** Seconds since the lamp on the floor came up, and it; null when none did in the last `keep` s. */
export function lampNow(keep: number): { e: Mon; who: string; x: number; y: number; t: number } | null {
  for (const e of W.ents) { const l = e.tide?.lit, t = l ? game.atime - l.at : Infinity; if (l && t < keep) return { e, who: l.who, x: l.x, y: l.y, t }; }
  return null;
}
/** The ring's reach covers every spot of the room from anywhere in it. */
export const coversRoom = (radius: number): boolean => radius >= ROOM.w;
