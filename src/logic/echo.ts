// 慢半拍 (BACKLOG 165, SPEC M6 6., docs/ART.md 特效·慢半拍): once 你的影子 is in rage, a skill it copies comes a second time,
// `echo.gap` s after everything of the first one is over (the last circle gone off, what it threw gone), from the spot
// where the first one began and the same way, × `echo.mult`. A pale shadow stands there, arm raised, from the first frame
// of the first wind-up until the second is over, and so do the ground warnings. The pale shadow is a bare Mon run by the
// same executors (logic/boss.ts EXEC), not in W.ents: nothing can hit or interrupt it, and the boss itself moves on
// meanwhile. One at a time: while it is up the boss starts no other copied skill (nor its 夜潮).
import { W } from './state';
import { bossOf } from './rooms';
import { placeMarks } from './marks';
import { boxLane, chargeLane } from './zones';
import { bossWarning, EXEC, type BossWarning } from './boss';
import { moveTag, recordBossStart } from './stats';
import { burst } from './fx';
import type { BossAttack } from './data';
import type { Mon } from './types';

const INK = '#2b3050';
/** Moves that end when what they threw is gone. */
const THROWN: readonly BossAttack['do'][] = ['orb', 'roller', 'chain'];

/** The boss begins copied move `k` in rage: the pale shadow is up from this frame. The spots of a `marks` move are laid now, the same ones for both. */
export function startEcho(e: Mon, k: string, A: BossAttack): void {
  if (A.do === 'marks') { e.mk = placeMarks(e, A); e.hitDone = true; }
  const g: Mon = { ...e, ghost: true, echo: undefined, copies: undefined, tide: undefined, foe: undefined, state: 'wind', st: 0, mv: k, mk: e.mk.map((m) => ({ ...m })), hitDone: e.hitDone, cdir: e.face, vx: 0, vy: 0, z: 0, kb: 0, flash: 0, fx: {} };
  // weaker by its hit's own multiplier, so the one damage formula (logic/damage.ts) does the rest, thrown things too
  const weak: BossAttack = { ...A, hit: { ...A.hit, mult: (A.hit.mult ?? 1) * bossOf(e).echo!.mult } };
  e.echo = { k, g, A: weak, t: -1, on: false, shot: null, lane: A.do === 'dash' ? chargeLane(g, A) : A.do === 'box' ? boxLane(g, A.box!) : null };
}

/** The boss's own (first) `k` just ended (boss.ts recover): the beat starts now, or once what it threw is gone. */
export function firstOver(e: Mon, A: BossAttack): void {
  const E = e.echo; if (!E || E.t >= 0 || E.shot || E.k !== e.mv) return;
  if (THROWN.includes(A.do)) E.shot = W.projs[W.projs.length - 1] ?? null;
  if (!E.shot) E.t = 0;
}

/** Seconds before the move's first effect that its attack starts, so that effect comes `gap` s after the first one ended. */
const leadOf = (A: BossAttack): number => (A.do === 'box' ? A.hitAt ?? 0 : A.do === 'marks' ? A.delay ?? 0 : 0);

/** Seconds until the 慢半拍 lets go (Infinity: none up, the first one not over, already out). */
export const beatLeft = (e: Mon): number => (e.echo && e.echo.t >= 0 && !e.echo.on ? bossOf(e).echo!.gap - leadOf(e.echo.A) - e.echo.t : Infinity);

function gone(e: Mon): void { const g = e.echo!.g; burst(g.x, g.y, g.h * 0.5, 10, INK, 60, 0.4, 3); e.echo = undefined; }

/** One step of the pale shadow (boss.ts bossAI, on the boss's own clock). */
export function echoStep(e: Mon, dt: number): void {
  const E = e.echo; if (!E) return;
  const { g, A } = E, gap = bossOf(e).echo!.gap;
  g.anim += dt; g.st += dt;
  if (E.t < 0) {
    if (E.shot) { if (E.shot.dead) { E.shot = null; E.t = 0; } return; }
    if ((e.state !== 'wind' && e.state !== 'act') || e.mv !== E.k) gone(e); // the first was interrupted: no second
    return;
  }
  E.t += dt;
  if (E.shot) { if (E.shot.dead) gone(e); return; }
  const X = EXEC[A.do]!;
  if (!E.on) {
    const at = gap - leadOf(A); if (E.t < at - 1e-9) return;
    E.on = true; recordBossStart(moveTag(g));
    X.wind(g, A, -1, dt); // lets go at once: it has stood with its arm raised all along
    if (g.state !== 'act') { E.shot = W.projs[W.projs.length - 1] ?? null; if (!E.shot) gone(e); return; }
    g.st = E.t - at;
  }
  X.act!(g, A, dt); g.x += g.vx * dt;
  if (e.echo !== E) return; // its hit, shared back by 鲜血链接, just killed the boss
  if (g.state !== 'act') gone(e);
}

/** The pale shadow's ground warning, the same shapes as the first one's (`k` brighter through the beat), until the second is over; a swing's is the strip its box covers (behind the boss the raised arm alone is not seen, playtest 165); null for an orb. */
export function echoWarning(e: Mon): BossWarning | null {
  const E = e.echo; if (!E || e.dead) return null;
  const A = E.A, gap = bossOf(e).echo!.gap, t = Math.max(0, E.t), k = Math.min(1, t / gap);
  if (E.lane) return { lane: E.lane, k };
  const w = bossWarning(E.g); if (!w) return null;
  if ('lane' in w) return { ...w, k, t: E.g.st };
  if ('marks' in w) return { marks: E.g.mk.filter((m) => !m.done).map((m, i) => ({ z: w.marks[i].z, k: Math.min(1, t / (gap + m.at - (A.delay ?? 0))) })) };
  if ('pull' in w) return { pull: { ...w.pull, k } };
  return w;
}
/** Everything the boss warns of on the ground now: its own move and the pale shadow's. */
export const bossWarnings = (e: Mon): BossWarning[] => [echoWarning(e), bossWarning(e)].filter((w): w is BossWarning => !!w);
