// Who is drawn before whom, and over whose head the question mark goes, where a 刺客 is about (BACKLOG 305).
import { stares } from '../logic/back';
import { knife } from '../logic/knives';
import { loses } from '../logic/smoke';
import { game, W } from '../logic/state';
import type { Actor, Item, Mon, Proj } from '../logic/types';

/** Its row among everybody. A small one a hook has left staring in somebody big (鸦羽 5 件: the whole row comes along) stands before that one, or it is lost in it; the hero before those. */
export function rowOf(o: Actor | Item | Proj): number {
  if (!knife() || !('kind' in o) || o.kind === 'boss') return o.y; if (o.kind === 'hero') return o.y + 0.2; if (!stares(o)) return o.y;
  const big = W.ents.find((b) => b !== o && !b.dead && b.w > o.w * 1.5 && b.y >= o.y && b.y - o.y < 24 && Math.abs(b.x - o.x) < (b.w + o.w) / 2); return big ? big.y + 0.1 : o.y;
}
/** A mark over its head: it stares, or has lost him in the smoke. Not over a boss at a blow: he has not stopped. */
export const puzzled = (e: Mon): boolean => !e.dead && (stares(e) || loses(e)) && !(e.kind === 'boss' && !['idle', 'walk'].includes(e.state));
/** 艾薇's post in the 训练场 comes hopping, a hop every 14 px; it does not slide: how far off the floor, px. */
export const hop = (e: Actor): number => (game.train && e.kind === 'post' && e.state === 'walk' ? Math.abs(Math.sin(e.x * 0.22)) * 4 : 0);
