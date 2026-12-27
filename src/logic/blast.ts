// A thing of the hero's own that goes off on the floor (手雷 BACKLOG 204; 加农炮's shell and the 发条兵 BACKLOG 205): everything
// within its ellipse is struck once, thrown outward. What it looks and sounds like is its owner's.
import { game, W } from './state';
import { dbgPush } from './fx';
import { hitTarget } from './combat';
import { inEllipse } from './zones';
import { strikeSpots } from './choice';
import { statusOf } from './status';
import type { BlastSpec, HitSpec } from './data';
import type { Mon } from './types';

/**
 * True if anyone took it. Goes off at `at`, its numbers × `k`, its size × `big`, counted as a hit of move `src`, number `cast`. `on`: the enemy it was
 * shot into, thrown on the way it flew (`from`) with `knock`. `own` false: not a blow of the hero's hand (天洞's three spots). `skip`: whom it leaves out (爆裂弹, BACKLOG 209). `by`: how it strikes each, if not plainly (its other kind, BACKLOG 220).
 */
export function blast(at: { x: number; y: number }, L: BlastSpec, o: { k?: number; big: number; src: string; cast: number; on?: Mon; from?: number; knock?: number; own?: boolean; skip?: Mon; by?: (m: Mon, h: HitSpec, srcX: number) => boolean }): boolean {
  const h = W.hero; if (!h) return false; let any = false;
  const r = L.r * o.big, ry = r * L.yScale, top = L.top * o.big, z = { x: at.x, y: at.y, rx: r, ry };
  dbgPush(at.x - r, at.x + r, at.y, ry, 0, top, 0, 0.25);
  const spec = { mult: (L.mult ?? 1) * (o.k ?? 1), knock: L.knock, lift: L.lift, stun: L.stun, stop: L.stop, heavy: L.heavy, ...(L.status ? { status: L.status } : {}) };
  /** `w`: its body's width counts, as for any blow. */
  const near = (x: number, y: number, w: number): boolean => inEllipse(z, at.x + Math.sign(x - at.x) * Math.max(0, Math.abs(x - at.x) - w / 2), y);
  for (const m of W.ents) if (m !== o.skip && !m.dead && !m.remove && m.state !== 'spawn' && statusOf(m) !== 'inv' && m.z < top && near(m.x, m.y, m.w) && (o.by ? o.by(m, spec, at.x) : hitTarget(h, m, m === o.on ? { ...spec, knock: o.knock } : spec, m === o.on ? o.from! : at.x, o.src, o.cast))) any = true;
  if (game.choice) strikeSpots((s) => s.z < top && near(s.x, s.y, s.w), { heavy: L.heavy, cast: o.cast, key: o.src, ...(o.own === false ? { own: false } : {}) });
  return any;
}
