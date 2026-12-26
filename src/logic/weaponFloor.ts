// 首领补武器 (BACKLOG 244, SPEC M9 “2.”, docs/GROWTH.md 装备掉落): a boss's first piece is a weapon of the hero's own class
// while the best one they have is `drops.weaponFloor.below` levels or more under the lowest item level dropped here. Some
// saves met no weapon in twenty levels and could not get past 王道关. Level, grade and piece are rolled as usual.
import { W, save as liveSave, type Save } from './state';
import { gearLv, lvFits } from './heroStats';
import { ownPiece } from './sets';

/**
 * Whether the boss falling now owes a weapon. `tiers`: the item levels dropped here; `more`: ids carried but not in the
 * bag yet (捞星's run bag). Of the weapons had (in hand or not) the one that counts as the highest level (`gearLv`: a 神器
 * or 史诗 grows from Lv40) decides, those more than `ahead` levels above the hero left out. A 史诗 the hero can wear is
 * enough by itself: it hits like a piece some 15 levels up long before it starts to grow.
 */
export function weaponDue(tiers: readonly number[], more: readonly number[] = [], s: Save = liveSave): boolean {
  const F = W.D.drops.weaponFloor; let best = 0;
  for (const id of [...s.bag.map((b) => b.id), ...more]) {
    const q = W.D.equipment[id];
    if (!q || q.slot !== 'weapon' || !ownPiece(q, s.branch, s.cls) || q.lv > s.lv + F.ahead) continue;
    if (q.tier === 4 && lvFits(q, s.lv)) return false;
    best = Math.max(best, gearLv(q, s.lv));
  }
  return Math.min(...tiers) - best >= F.below;
}
