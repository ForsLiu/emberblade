// What a 刺客 is given to try beside each master of the 训练场 (BACKLOG 290, SPEC M10 10., docs/STORY.md 转职「三位师父」（刺客）): 渡鸦夫人's two posts turn round to the hero, slowly, or there would be
// no back to get at; 多萝西's two have three of the five 异常 on already, or there would be nothing to snap at; 艾薇 has two 捕兽夹 out and one post that comes walking over from the other side, falls or
// gets where it is going, and comes again. All of it put away on walking off. logic/train.ts says who is being tried.
import { W } from './state';
import { STORY } from './story';
import { dust } from './fx';
import { afflict, has } from './afflict';
import { branchData } from './branch';
import { stares } from './back';
import { standUp } from './dojo';
import { turnTo } from './face';
import { knivesLeave } from './knives';
import { armed, lendTrap, trapsNow } from './traps';
import type { Hero, Mon } from './types';

/** `t`: s the hero has been on the side it does not face; `open`: s since it came round (the drawing). */
interface Turn { t: number; open: number }
const S = { turns: new WeakMap<Mon, Turn>(), prey: null as { e: Mon; from: number; to: number; coming: boolean; wait: number } | null };

/** 艾薇's post: at home far off to her right; `x`: where she stands. */
export function setPrey(e: Mon | null, x = 0): void { S.prey = e && { e, from: e.x, to: x + STORY.train.prey.to, coming: false, wait: 0 }; }
const home = (): void => { const p = S.prey; if (!p) return; p.e.post!.hx = p.from; standUp(p.e); p.e.stare = undefined; p.coming = false; p.wait = STORY.train.prey.rest; };
/** The two 捕兽夹 out, where there is none open any more. */
function lay(h: Hero, x: number, y: number): void { for (const [dx, dy] of STORY.train.prey.traps) if (!trapsNow().some((q) => armed(q) && q.x === x + dx && q.y === y + dy)) lendTrap(h, x + dx, y + dy); }

/** How often a marked one has just trodden on a trap (they are gone a moment later). */
export const preyBit = (): number => trapsNow().filter((q) => q.bit?.prey).length;

/** The hero walks up to `m`, whose posts are `posts`: his own belt full, nothing left lying about. */
export function knifeTry(h: Hero, m: Mon): void { knivesLeave(); h.hp = h.maxHp; if (branchData()?.core?.hunt) { home(); lay(h, m.x, m.y); } }
/** He walks off (the branch is still the master's): everything as it was. */
export function knifeOff(posts: Mon[]): void { knivesLeave(); home(); for (const e of posts) { standUp(e); e.stare = undefined; S.turns.delete(e); } }

/** One step beside `m`. `cold`: s until 多萝西's are ill again after a 引爆. */
export function knifeTrial(h: Hero, m: Mon, posts: Mon[], cold: number, dt: number): void {
  const C = branchData()?.core;
  if (C?.back) for (const e of posts) turnSlow(h, e, dt);
  if (C?.venom && cold <= 0) for (const e of posts) if (!e.dead) for (const k of STORY.train.sick) if (!has(e, k)) { if (k === 'burn') e.burns = 0; afflict(e, k, 'detonate'); } // (never so much fire that it comes to 破甲)
  const p = S.prey; if (!C?.hunt || !p || p.e.dead || p.e.state !== 'idle' || Math.abs(p.e.x - p.e.post!.hx) > 1) return;
  if (p.coming) { p.coming = false; p.wait = STORY.train.prey.rest; p.e.post!.hx = p.from; return; } // got where it was going: back, and again
  p.e.hp = p.e.maxHp; if ((p.wait -= dt) > 0) return;
  lay(h, m.x, m.y); p.coming = true; p.e.post!.hx = p.to;
}
/** 艾薇's post fallen gets up again at home, whoever is about. */
export function preyTick(): void { const p = S.prey; if (p?.e.dead && p.e.st >= STORY.train.prey.up) { home(); dust(p.e.x, p.e.y, 8); } }

function turnSlow(h: Hero, e: Mon, dt: number): void {
  const T = S.turns.get(e) ?? { t: 0, open: 9 }, dir = h.x >= e.x ? 1 : -1; S.turns.set(e, T); T.open += dt;
  if (dir === e.face || e.state !== 'idle' || stares(e)) { T.t = 0; return; }
  if ((T.t += dt) < STORY.train.turn.lag) return; turnTo(e, dir, 'look'); if (e.face === dir) { T.t = 0; T.open = 0; }
}
/** How wide a post turning round is seen, 0 (edge on) to 1. */
export function turnWide(e: Mon): number {
  const T = S.turns.get(e), s = STORY.train.turn.swing; return !W.hero || !T ? 1 : T.t > 0 ? Math.min(1, (STORY.train.turn.lag - T.t) / s) : Math.min(1, T.open / s);
}
