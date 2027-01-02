// What 火花 is now (BACKLOG 324, SPEC M11 9., docs/CLASS.md 龙骑士): 换形 makes her another; what he can do then is in the data of each: the 龙技's `forms` (data/skills.json), 举盾's numbers and what 盾砸 brings with it
// (`dragon.core.shapes` in data/branches.json), both laid over the skills' own in logic/branch.ts skillSpec. The panel is logic/swap.ts; what she does by herself when told is logic/pet.ts.
import { game, save, sfx, W } from './state';
import { inp } from './input';
import { knows, skillCast } from './absorb';
import { branchData, skillSpec } from './branch';
import { boxHit, hitTarget } from './combat';
import { mpCost } from './blood';
import { startMove } from './hero';
import { petBack, petTick, resetPet } from './pet';
import { breathFx } from './petFx';
import { resetBurrow } from './burrow'; import { resetWings } from './wings'; import { resetMount } from './mount'; import { mightTick, resetMight } from './might'; import { bodyDrops, bodySwap, resetBody } from './oneBody';
import { petName } from './story'; import { gearSwap, resetDragonGear } from './dragonGear';
import { shake } from './fx';
import { skillCd } from './sets';
import { branchTally, fighting, recordUse } from './stats';
import { trialFree } from './train';
import { SHAPES, type ShapeCore, type ShapeId } from './data';
import type { Hero } from './types';

/** `at`: when she last changed, and from what (the drawing); `spout`: s till the fire after a 完美举盾, null: none coming. */
const S = { now: 'free' as ShapeId, from: 'free' as ShapeId, at: -Infinity, spout: null as number | null, spoutAt: -Infinity };
export const shapeCore = (): ShapeCore | null => branchData()?.core?.shapes ?? null;
/** The data of shape `id`, whoever asks. */
export const shapeSpec = (id: ShapeId): ShapeCore[ShapeId] => W.D.branches.dragon.core!.shapes![id];
/** What she is called. */
export { petName };
/** What she is now; null for anybody but a 龙骑士. */
export const heroShape = (): ShapeId | null => (shapeCore() ? S.now : null);
/** s since she changed, and what she was. */
export const shapeAge = (): { t: number; from: ShapeId } => ({ t: game.atime - S.at, from: S.from });
/** s since the fire after a 完美举盾 (the drawing). */
export const sinceSpout = (): number => game.atime - S.spoutAt;
/** A new run, another branch, 一键复位: as she begins. */
export function resetShapes(): void { Object.assign(S, { now: W.D.branches.dragon.core?.shapes?.start ?? 'free', from: 'free', at: -Infinity, spout: null, spoutAt: -Infinity }); Object.assign(K, { bufT: -Infinity, way: null, ax: 0, axAt: -Infinity }); /* (the clock starts again) */ resetPet(); resetBurrow(); resetWings(); resetMount(); resetMight(); resetBody(); resetDragonGear(); }
/** Sets it and nothing else (the tests, the debug interface). */
export function setShape(id: ShapeId): void { S.now = id; S.at = -Infinity; }

/** He is off her back (logic/mount.ts): free there and then, and it is no 换形. */
export function setFree(h: Hero): void { Object.assign(S, { from: S.now, now: 'free', at: game.atime, spout: null }); petBack(h); bodyDrops(); }

/** He knows how to have her so. */
export function canShape(id: ShapeId): boolean { const s = shapeSpec(id); return !('needs' in s) || knows(s.needs); }
export const shapesKnown = (): ShapeId[] => SHAPES.filter(canShape);
type Way = 'left' | 'right' | 'up' | 'down';
const wayOf = (x: number, y: number): Way | null => (x ? (x < 0 ? 'left' : 'right') : y ? (y < 0 ? 'up' : 'down') : null), held = (): Way | null => wayOf(inp.ax, inp.ay);
/** What his fingers did (BACKLOG 325): the way held as 换形 was pressed, kept as long as the press waits for him to be free; which way is held along the row, since when, and how he faced as it went down. */
const K = { bufT: -Infinity, way: null as Way | null, ax: 0, axAt: -Infinity, looks: 1 as number };
/** A way so fresh, s, was pressed for 换形: it has turned him for nothing. */
const FRESH = 0.2;
function fingers(h: Hero): void {
  const ax = Math.sign(inp.ax); if (ax !== K.ax) { K.ax = ax; if (ax) { K.axAt = game.atime; K.looks = h.face; } }
  if (inp.buf === 'shape' && inp.bufT !== K.bufT) { K.bufT = inp.bufT; K.way = (inp.way && wayOf(inp.way.x, inp.way.y)) ?? held(); }
}
/** 换形 pressed waits a while longer, and the way that went with it (人龙一体, BACKLOG 337). */
export function keepPress(): void { if (inp.buf !== 'shape') return; inp.bufT = game.atime; K.bufT = inp.bufT; }
/** The shape of the way held now, or as 换形 was pressed, if he can have her so and she is not that already; else null: the panel opens. */
export function wayShape(): ShapeId | null {
  const d = held() ?? (inp.bufT === K.bufT ? K.way : null), id = d && SHAPES.find((q) => shapeSpec(q).dir === d); return id && id !== S.now && canShape(id) ? id : null;
}
/** How he faced before the way pressed for 换形 turned him; a way held for longer is the one he walks. */
export const faceBefore = (h: Hero): number => (game.atime - K.axAt < FRESH ? K.looks : h.face);
/** She turns into `id`: paid for now, and only now; the way he looks stays his. */
export function takeShape(h: Hero, id: ShapeId, f = h.face): void {
  const K = skillSpec('shape')!, was = S.now; Object.assign(S, { from: S.now, now: id, at: game.atime, spout: null });
  if (!trialFree('shape')) h.mp = Math.max(0, h.mp - mpCost('shape')); h.cds.shape = skillCd('shape', K.cd); recordUse('shape'); branchTally.swaps++; sfx('shape'); if (id === 'free') petBack(h);
  startMove(h, K, 'shape', true); h.face = f;
  bodySwap(h, was); gearSwap(h); /* 340 */ firstTime(id); // (人龙一体, BACKLOG 337)
}

/** The first time she is what a star core has taught her (BACKLOG 332): slow, as any new skill's first. */
function firstTime(id: ShapeId): void { const s = shapeSpec(id), k = 'needs' in s ? s.needs : null; if (!k || !save.fresh?.includes(k)) return; skillCast(k); if (game.trialSlow === k) game.trialSlow = 'shape'; }

/** A 完美举盾 (logic/guard.ts): with her for a shield, fire a moment later. */
export function shapePerfect(): void { if (heroShape() === 'ward') S.spout = shapeSpecWard().spout.after; }
const shapeSpecWard = (): ShapeCore['ward'] => shapeCore()!.ward;
/** Each step. */
export function shapesTick(h: Hero, dt: number): void {
  if (!shapeCore()) return; fingers(h); if (fighting()) branchTally.formT[S.now] += dt; petTick(h, dt); mightTick(h, dt);
  if (S.spout === null) return; if (h.dead) { S.spout = null; return; } if ((S.spout -= dt) > 1e-9) return;
  const K = shapeSpecWard().spout, cast = ++h.cast; S.spout = null; S.spoutAt = game.atime; sfx('breath'); shake(K.shake ?? 0); breathFx(h, K.box[1], 1.6);
  for (const m of W.ents) if (!m.dead && boxHit(h, K.box, m)) hitTarget(h, m, K, h.x, 'pet', cast);
}
