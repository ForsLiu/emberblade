// 首领补武器 (BACKLOG 244, SPEC M9 2., docs/GROWTH.md 装备掉落): a hero whose best weapon is far below what this place drops gets a
// weapon as the boss's first piece (its item level and grade rolled as ever). Numbers: data/drops.json `weaponFloor`, `weaponSoon`.
import { save, W, type Save } from './state';
import { gearLv, lvFits } from './heroStats';
import { heroLv } from './level';
import { ownPiece } from './sets';

const EPIC = 4;
/**
 * Whether the boss falling now owes the hero a weapon, where the lowest item level dropped is `min`: the best weapon of their
 * class in hand or in the bag (and `more`: 捞星's own bag, ids), by the level it counts as, is `weaponFloor` or more below it. One too high for the
 * hero by more than `weaponSoon` levels is not counted; a 史诗 weapon they can wear means never.
 */
export function owesWeapon(min: number, more: readonly number[] = [], s: Save = save): boolean {
  const D = W.D.drops, lv = heroLv(); let best = 0;
  for (const id of [...s.bag.map((b) => b.id), ...more]) {
    const q = W.D.equipment[id]; if (q?.slot !== 'weapon' || !ownPiece(q, s.branch, s.cls) || q.lv > lv + D.weaponSoon) continue;
    if (q.tier === EPIC && lvFits(q, lv)) return false;
    best = Math.max(best, gearLv(q, lv));
  }
  return min - best >= D.weaponFloor;
}
