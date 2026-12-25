// 旋翼蜂 (BACKLOG 215, SPEC M8 枪手技能总表, docs/CLASS.md 发条师): two little fliers round the hero. They do nothing by themselves:
// each of the hero's own hits sends a shot from every one of them after it, one each `every` s at most. In 齐射 they dive on
// the one pointed at. Each is a machine of its own (logic/machines.ts). Numbers: data/skills.json `bees`.
import { game, W, sfx } from './state';
import { hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { firstBlow, foe, machinesOut, pick, striking, type Machine } from './machines';
import type { MachineSpec } from './data';
import type { Hero, Mon } from './types';

type Bee = Extract<MachineSpec, { kind: 'bee' }>;
/** The ring they fly is seen from the side: this deep for its width. */
const FLAT = 0.35;
/** How quickly one gets back to its place on the ring, a share a second. */
const HOME = 12;

/** Where on the ring round the hero it belongs now: all of them out the same way apart. */
function place(q: Machine, M: Bee, h: Hero): { x: number; y: number; z: number } {
  const all = machinesOut().filter((o) => o.M.kind === 'bee'), a = game.atime * M.spin + (all.indexOf(q) / Math.max(1, all.length)) * Math.PI * 2;
  return { x: h.x + Math.cos(a) * M.r, y: h.y + Math.sin(a) * M.r * FLAT, z: h.z + M.z + Math.sin(game.atime * 7 + q.i * 2) * 2 };
}
/** 齐射: off it goes. */
export function dive(q: Machine): void { q.dive = 0; }

/** Each step; `hit`: whom the hero's own hand has struck since the last one. `dt`: its own clock, faster just after it was wound; `real`: the game's. */
export function beeStep(q: Machine, M: Bee, h: Hero, hit: Mon | null, dt: number, real: number): void {
  q.next = Math.max(0, q.next - dt);
  if (q.dive !== null) { swoop(q, h, real); return; }
  const to = place(q, M, h), k = Math.min(1, HOME * real); q.x += (to.x - q.x) * k; q.y += (to.y - q.y) * k; q.z += (to.z - q.z) * k;
  q.target = hit && !h.dead && foe(hit) && W.ents.includes(hit) ? hit : null;
  const tg = q.target; q.face = tg && Math.abs(tg.x - q.x) > 1 ? Math.sign(tg.x - q.x) : h.face;
  if (!tg || q.next > 1e-9) return;
  q.next = M.every; q.shot = { at: game.atime, x: tg.x - q.face * tg.w / 4, y: tg.y, z: tg.z + Math.min(tg.h * 0.6, 30) }; sfx('bee');
  striking(() => mergedFrom(q.src, () => hitTarget(h, tg, { mult: M.mult, knock: M.knock, stun: M.stun, stop: M.stop }, q.x, q.src, q.cast)));
}
/** Down on 齐射's target (gone: whoever is near) in `after` s, its one blow, and home again. */
function swoop(q: Machine, h: Hero, dt: number): void {
  const V = q.volley, B = V?.R.bee; if (!V || !B || h.dead) { q.dive = null; return; }
  if (!q.target || !foe(q.target) || !W.ents.includes(q.target)) q.target = pick(q, V.R.sight * q.big);
  const tg = q.target; if (!tg) { q.dive = null; return; }
  const left = B.after - q.dive!, k = left > dt ? dt / left : 1; q.dive! += dt;
  if (Math.abs(tg.x - q.x) > 1) q.face = Math.sign(tg.x - q.x);
  q.x += (tg.x - q.x) * k; q.y += (tg.y - q.y) * k; q.z += (tg.z + Math.min(tg.h * 0.6, 30) - q.z) * k;
  if (k < 1) return;
  q.dive = null; sfx('bee');
  if (striking(() => mergedFrom('rally', () => hitTarget(h, tg, firstBlow(V, { mult: B.mult, knock: B.knock, stun: B.stun, stop: B.stop }), h.x, 'rally', V.cast)))) V.heavy = false;
}
