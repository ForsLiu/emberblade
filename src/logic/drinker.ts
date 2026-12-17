// 饮血者 (BACKLOG 135, SPEC M5 史诗总表, docs/CLASS.md 血刃的专属装备): 血刃's own 史诗. Every third time a hit brings HP
// back (饮血, each of 夺血's mouthfuls, 饮血突进, 断头台's kill, 血星坠's sips and its burst: logic/blood.ts healHero with
// `hit`; not potions, not 狼牙's sips, not a level up), a ring of blood bursts out from the hero's feet: every enemy inside
// an ellipse of radius `r` and depth `depth` (× 技能范围) takes one 跟出来的 hit under the 史诗's name, knocked outward.
// The count starts over in each dungeon run (and in the 修炼场's 一键复位). Every number comes from data/epics.json.
import { game, W, sfx } from './state';
import { epicNow } from './sets';
import { extraBig, extraHit } from './extraHit';
import { inRing } from './setMoves';
import { shake } from './fx';
import { fxRandom } from './rng';
import type { Drinker } from './data';
import type { Hero } from './types';

/** Heals counted since the reset, and the last ring (where, how wide, when in game time) for render/bloodGear.ts. */
const D = { n: 0, bursts: 0 };
const ring = { x: 0, y: 0, r: 0, depth: 0, at: -Infinity };

/** A new run, the 修炼场's 一键复位, a branch change: the count starts over. */
export function resetDrinker(): void { D.n = 0; D.bursts = 0; ring.at = -Infinity; }

/** The worn 饮血者's data and name, or null when another weapon (or one whose effect does not work) is in hand. */
function drinker(): { e: Drinker; name: string } | null {
  if (epicNow() !== 'bloodDrinker') return null;
  const e: Drinker | undefined = W.D.epics.bloodDrinker, name = W.D.equipment.find((q) => q.fx === 'bloodDrinker')?.name;
  return e && name ? { e, name } : null;
}

/** A hit brought HP back (logic/blood.ts healHero): counts it; every `every`-th one bursts. */
export function drinkerHeal(h: Hero): void {
  const d = drinker(); if (!d || h.dead) return;
  D.n++; if (D.n % d.e.every !== 0) return;
  D.bursts++;
  const big = extraBig(), r = d.e.r * big, depth = d.e.depth * big;
  Object.assign(ring, { x: h.x, y: h.y, r, depth, at: game.atime });
  for (const m of [...W.ents]) {
    if (m.dead || m.kind === 'prop' || !inRing(h.x, h.y, r, depth, m.x, m.y)) continue;
    extraHit(m, { mult: d.e.mult, knock: d.e.knock, stun: d.e.stun }, h.x, d.name);
  }
  // blood drops splash off the ring's edge (looks only: the fx stream)
  for (let i = 0; i < 14; i++) {
    const a = fxRandom() * Math.PI * 2;
    W.parts.push({ t: 'ember', x: h.x + Math.cos(a) * r * 0.8, y: h.y + Math.sin(a) * depth * 0.8, z: 2 + fxRandom() * 6, vx: Math.cos(a) * 60, vy: Math.sin(a) * 20, vz: 30 + fxRandom() * 40, life: 0.4, max: 0.4, size: 2, col: '#b3202a' });
  }
  sfx('heavy'); shake(2);
}

/** state().epics.drinker and the tests: heals counted, rings burst, the last ring's age. */
export const drinkerNow = (): { n: number; bursts: number; age: number } => ({ ...D, age: game.atime - ring.at }); // `age`: s since the last ring
/** The last ring for render/bloodGear.ts (its age in s of game time). */
export const drinkerRing = (): typeof ring & { age: number } => ({ ...ring, age: game.atime - ring.at });
