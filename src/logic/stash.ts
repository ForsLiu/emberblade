// 公会仓库 (BACKLOG 226, SPEC M8 16., docs/CLASS.md 公会仓库): one cupboard for every character of this machine. Pieces only, as
// they are (enhance level and failures with them); no fee, no limit. It is stored with the characters under one key, so a
// piece is written as gone from one place and there in the other at once. The panel: ui/stash.ts.
import { W, save, sfx, type BagEntry } from './state';
import { dropBag } from './gear';
import { ofClass } from './heroClass';
import { filled, roster } from './roster';
import { canLet } from './shop';

/** 仓库 in 落星镇: with two characters, or with something in it. */
export const stashShown = (): boolean => roster.data.stash.length > 0 || roster.data.slots.filter((_, i) => filled(roster.data, i)).length > 1;

/** Whether this character can take piece `k` out: not another class's weapon ({职业}用的，拿不起来。). The level does not matter here. */
export function canTake(k: number): boolean {
  const b = roster.data.stash[k], q = b && W.D.equipment[b.id]; return !!q && (q.slot !== 'weapon' || ofClass(q));
}

/** Does `move`, then `store` writes everything down; when either fails, bag, cupboard and stored characters are as before. */
function moved(move: () => void, store: () => boolean): boolean {
  const r = roster.data, was = { bag: [...save.bag], worn: { ...save.worn } }, all = { ...r, slots: [...r.slots], at: [...r.at], stash: [...r.stash] };
  let ok = false;
  try { move(); ok = store(); } catch { /* as before */ }
  if (ok) sfx('equip'); else { Object.assign(save, was); Object.assign(r, all); }
  return ok;
}

/** 放进去: bag entry `i` into the cupboard. False for a worn, locked or missing piece, or when it cannot be stored. */
export function stashPut(i: number, store: () => boolean): boolean {
  return canLet(i) && moved(() => { roster.data.stash.push(dropBag(i) as BagEntry); }, store);
}
/** 拿出来: piece `k` of the cupboard into the bag, at its end. */
export function stashTake(k: number, store: () => boolean): boolean {
  return canTake(k) && moved(() => { save.bag.push(...roster.data.stash.splice(k, 1)); }, store);
}
