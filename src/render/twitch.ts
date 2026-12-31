// An enemy's whole picture moved a little aside: never where it stands, what it strikes or what strikes it (BACKLOG 282). A boss struck by something too light to push him (docs/ART.md 首领受击的反馈：
// a 飞刀, a 魔法师's 飞弹: BACKLOG 306): a step back and home again. Whoever stares after a 刺客 gone past them sways.
import { game, W } from '../logic/state';
import { stares } from '../logic/back';
import { knife, landedOn } from '../logic/knives';
import { blowsOn } from './lightHits';
import { whiteOf } from './white';
import { twitches } from '../logic/venomArts';
import type { Actor, Mon } from '../logic/types';

const FRAME = 1 / 60;
/** Of each boss: the light blows counted so far, when the last jolt began. */
const S = new WeakMap<Mon, { n: number; at: number }>();
/** When each small one was last white. */
const lit = new WeakMap<Mon, number>();
/** A small one struck by the 匕首 in his face: out from behind him as long as it is white (BACKLOG 313b), or he covers it. */
function aside(e: Mon): number {
  const h = W.hero, d = h?.state === 'move' && knife() ? h.move : null; if (!d || !(d.hits?.length || d.multi) || e.dead || !(e.kind in W.D.monsters) || Math.abs(e.x - h!.x) > 60 || Math.abs(e.y - h!.y) > 24) return 0;
  if (whiteOf(e)) lit.set(e, game.atime); else { const ago = game.atime - (lit.get(e) ?? -Infinity); if (!d.multi || ago < 0 || ago > d.multi.every) return 0; } // (through a 乱刺 it stays there: to and fro twenty times a second it shook)
  return e.x >= h!.x ? W.D.view.jolt.mob : -W.D.view.jolt.mob;
}
/** px to the side in this frame, drawn once each. */
export function jolt(e: Actor): number {
  if (e.kind === 'hero') return 0; if (e.kind !== 'boss') return twitches(e) /* 麻痹 (BACKLOG 295) */ ? (Math.floor(game.atime * 40) % 2 ? 2 : -2) : aside(e) || (stares(e) ? Math.round(Math.sin(game.atime * 16)) : 0);
  const V = W.D.view.jolt, n = landedOn(e) + blowsOn(e), now = game.atime; let s = S.get(e); if (!s) S.set(e, (s = { n: 0, at: -Infinity }));
  if (n > s.n && (now - s.at >= V.gap || now < s.at)) s.at = now; s.n = n; // (those that land meanwhile add nothing)
  const px = (knife() ? V.knife : V.px)[Math.floor((now - s.at) / FRAME + 1e-6)] ?? 0; return px && W.hero ? px * (e.x >= W.hero.x ? 1 : -1) : 0;
}
