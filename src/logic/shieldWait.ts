// What a 骑士's walking bot does about a blow from afar (BACKLOG 329): a keg or a rock coming down on him, a bullet, an orb, a ring, a cart, a charge, a beam, a circle on the floor.
// Each is taken on the shield in time, or too soon (held off), as often as `guard.bot` says of the close ones (logic/guardBot.ts), and he is out of the way of the rest as any bot.
// Drawn once for each, from the seeded stream, and only for him.
import { W } from './state';
import { inp, press } from './input';
import { random } from './rng';
import { bossMove, windLeft } from './boss';
import { markZone } from './marks';
import { ringDist } from './tide';
import { beamLane, blastZone, chargeLane, inEllipse, inLane } from './zones';
import { skillSpec } from './branch';
import { mustBreak } from './walkBot';
import { look, shieldStand } from './guardBot';
import type { Hero, Mon } from './types';

/** One that reaches him where he stands: `left` s from now, from the side of `x`; `key` lasts as long as it does. */
interface Due { key: object; left: number; x: number }
type Way = 'perfect' | 'block' | 'out';
let ways = new WeakMap<object, Way>();
const S = { foe: null as Mon | null, st: 0, mv: '', key: {} as object, /** the one the shield is up for */ on: null as object | null, held: 0 };
export function resetShieldWait(): void { ways = new WeakMap(); Object.assign(S, { foe: null, st: 0, mv: '', key: {}, on: null, held: 0 }); }

/** All of them, the soonest first. */
function dues(h: Hero, boss: Mon | undefined): Due[] {
  const out: Due[] = [], add = (key: object, left: number, x: number): void => { if (left > -0.05) out.push({ key, left, x }); };
  for (const p of W.projs) {
    if (p.dead) continue;
    if (p.k === 'bomb') { if (inEllipse(blastZone(p.tx, p.ty, p.A), h.x, h.y)) add(p, p.T - p.t, p.fuse ? p.tx : h.x - Math.sign(p.vx) * 40); }
    else if (p.k === 'shot') { if (!p.hitHero && inLane(p.lane, h.x, h.y) && (h.x - p.x) * p.vx > 0) add(p, (h.x - p.x) / p.vx, p.x); }
    else if (p.k === 'orb') { if (Math.abs(h.y - p.y) < (p.A.radius ?? 0) && (h.x - p.x) * p.vx > 0) add(p, (Math.abs(h.x - p.x) - (p.A.radius ?? 0)) / Math.abs(p.vx), p.x); }
    else if (p.k === 'cart') { const b = p.A.box ?? [0, 0, 0, 0, 0]; if (!p.hitHero && inLane(p.lane, h.x, h.y) && (h.x - p.x) * p.vx > 0) add(p, (Math.abs(h.x - p.x) - Math.max(-b[0], b[1])) / Math.abs(p.vx), p.x); }
    else if (p.k === 'ring' && !p.hitHero && !p.owner?.tide) { const d = ringDist(p, h), band = p.A.band ?? 0; if (d < (p.A.radius ?? 0) + band && d > p.r - band) add(p, (d - band - p.r) / (p.A.speed || 1), p.x); }
  }
  const A = boss && bossMove(boss); if (!boss || !A || mustBreak(boss)) return out.sort((a, b) => a.left - b.left);
  if (S.foe !== boss || S.mv !== boss.mv || (boss.state === 'wind' && boss.st < S.st)) S.key = {}; Object.assign(S, { foe: boss, mv: boss.mv, st: boss.state === 'wind' ? boss.st : Infinity });
  const wind = boss.state === 'wind' ? windLeft(boss) : 0, up = boss.state === 'wind' || boss.state === 'act';
  if (up && A.do === 'dash' && !(boss.state === 'act' && boss.hitDone) && inLane(chargeLane(boss, A), h.x, h.y)) add(S.key, wind + Math.max(0, Math.abs(h.x - boss.x) - (A.box?.[1] ?? 0) - h.w / 2) / (A.speed || 1), boss.x);
  if (A.do === 'beam' && up && !(boss.state === 'act' && boss.hitDone) /* (it strikes a step after the wind-up is over: the shield still up) */ && inLane(beamLane(boss, A), h.x, h.y)) add(S.key, wind, boss.x);
  if (A.do === 'marks' && !A.safeBack && up) for (const m of boss.mk) { const z = markZone(m, A); if (!m.done && inEllipse(z, h.x, h.y)) add(m, wind + m.at - (boss.state === 'act' ? boss.st : 0), z.x); }
  return out.sort((a, b) => a.left - b.left);
}

/** One step: 'busy', the shield is up for one or he stands for it; 'stay', he goes on with what he does and does not walk out of its way; null, as any bot. */
export function shieldWait(h: Hero, boss: Mon | undefined): 'busy' | 'stay' | null {
  const B = skillSpec('guard')?.bot; if (!B || shieldStand() === null) return null;
  const all = dues(h, boss);
  if (h.state === 'guard') {
    if (!S.on) return null; S.held += 1 / 60; const on = all.some((q) => q.key === S.on); inp.held.guard = on && S.held < B.hold; if (!on) S.on = null; return 'busy';
  }
  S.on = null; const next = all[0]; if (!next || (h.cds.guard ?? 0) > next.left) return null;
  let way = ways.get(next.key); if (!way) { const r = random(); way = r < B.perfect ? 'perfect' : r < B.perfect + B.block ? 'block' : 'out'; ways.set(next.key, way); }
  if (way === 'out') return null; if (next.left > B.calm) return 'stay'; if (!['idle', 'walk', 'run'].includes(h.state)) return 'stay';
  inp.held.atk = false; inp.ay = 0; inp.run = false; inp.ax = 0; const side = next.x >= h.x ? 1 : -1;
  if (next.left <= (way === 'perfect' ? B.lead : B.early)) { inp.ax = side; press('guard'); inp.held.guard = true; S.on = next.key; S.held = 0; } else look(h, next);
  return 'busy';
}
