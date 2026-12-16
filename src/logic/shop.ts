// 蒂莉的糖摊 and the forge's 分解 tab (BACKLOG 70, SPEC M3.5 11., docs/GROWTH.md 出售、分解、回购和材料): selling for
// gold, breaking down into materials of the piece's grade, and 回购, which puts the very same piece back for exactly
// what it fetched (no profit either way). Pure save logic; the panels are ui/shop.ts.
import { W, save, sfx, writeSave, type BagEntry, type Sold } from './state';
import { dropBag } from './gear';
import { isWorn } from './bag';
import { SLOTS, type Slot } from './data';

/** The grades of 神器 and 史诗 (breaking one asks first; 一键出售 and 一键分解 leave them, SPEC M5 3.). */
export const SET_PIECE = 3, EPIC = 4;
/** Which pieces 一键出售 / 一键分解 look at: one grade or all (-1), one slot or all. */
export interface ShopFilter { tier: number; slot: Slot | 'all' }
export const ALL: ShopFilter = { tier: -1, slot: 'all' };

/** Whether 蒂莉 has been lit (props.json `shop`): until then the stall is closed. */
export const shopOpen = (): boolean => !!save.flags.rescued[W.D.props.shop];

/** 1 + ⌊item level ÷ shop.step⌋: how many shares a piece of this 档位 is worth. */
const shares = (lv: number): number => 1 + Math.floor(lv / W.D.growth.shop.step);
const equipOf = (i: number) => { const b = save.bag[i]; return b ? W.D.equipment[b.id] : undefined; };

/** Gold for selling bag entry `i`: sell[grade] × shares (an enhanced weapon sells for the same). */
export function sellPrice(i: number): number { const q = equipOf(i); return q ? W.D.growth.sell[q.tier] * shares(q.lv) : 0; }
/** What breaking down bag entry `i` gives: `n` materials of grade `mat`. */
export function breakYield(i: number): { mat: number; n: number } { const q = equipOf(i); return q ? { mat: q.tier, n: shares(q.lv) } : { mat: 0, n: 0 }; }

/** A piece that may leave the bag: it exists, it is not worn (so never the last weapon) and not locked. */
export const canLet = (i: number): boolean => !!save.bag[i] && !isWorn(i) && !save.bag[i].lock;
/** Whether breaking bag entry `i` needs the confirm: a 神器 or a 史诗 (`askOf` says which words). */
export const needsAsk = (i: number): boolean => (equipOf(i)?.tier ?? 0) >= SET_PIECE;

/** Bag indices `f` picks for a bulk sale or break: never worn, locked, enhanced weapons, 神器 or 史诗. */
export function bulkPick(f: ShopFilter): number[] {
  return save.bag.map((_, i) => i).filter((i) => {
    const b = save.bag[i], q = W.D.equipment[b.id];
    if (!q || !canLet(i) || (f.tier >= 0 && q.tier !== f.tier) || (f.slot !== 'all' && q.slot !== f.slot)) return false;
    if (q.slot === 'weapon' && b.lv > 0) return false;
    // 神器 and 史诗 never go in a bulk sell or break (BACKLOG 70, 99, 128); one at a time they still can
    return q.tier < SET_PIECE;
  });
}

/** Adds a sold or broken piece to the top of 回购; the oldest past shop.keep falls off. */
function remember(s: Sold): void {
  save.buyback.unshift(s);
  if (save.buyback.length > W.D.growth.shop.keep) save.buyback.length = W.D.growth.shop.keep;
}

/** Sells bag entry `i` (no save write: the callers write once). */
function sellNow(i: number): boolean {
  if (!canLet(i)) return false;
  const gold = sellPrice(i), e = dropBag(i); if (!e) return false;
  save.gold += gold; remember({ e, at: i, gold, mat: 0, n: 0 });
  return true;
}
/** Breaks down bag entry `i` (no save write). */
function breakNow(i: number): boolean {
  if (!canLet(i)) return false;
  const y = breakYield(i), e = dropBag(i); if (!e) return false;
  save.mats[y.mat] += y.n; remember({ e, at: i, gold: 0, mat: y.mat, n: y.n });
  return true;
}

/** Sells bag entry `i` for gold. False for a worn, locked or missing piece. */
export function sellOne(i: number): boolean {
  if (!sellNow(i)) return false;
  sfx('coin'); writeSave(); return true;
}
/**
 * Breaks bag entry `i` down into materials. A 神器 or 史诗 only with `sure` (这是神器。/ 这是史诗。真拆？): without it,
 * 'ask' and nothing happens. False for a worn, locked or missing piece.
 */
export function breakOne(i: number, sure = false): boolean | 'ask' {
  if (!canLet(i)) return false;
  if (needsAsk(i) && !sure) return 'ask';
  if (!breakNow(i)) return false;
  sfx('brk'); writeSave(); return true;
}
/** 一键出售 / 一键分解 of what `f` picks (bulkPick). Returns how many went. */
export function bulk(f: ShopFilter, smash: boolean): number {
  // from the back, so the indices still to go do not move
  const ix = bulkPick(f).reverse();
  let n = 0; for (const i of ix) if (smash ? breakNow(i) : sellNow(i)) n++;
  if (n) { sfx(smash ? 'brk' : 'coin'); writeSave(); }
  return n;
}

/** Whether 回购 entry `k` can be paid for: the gold it sold for, or the materials it broke into. */
export function canBuy(k: number): boolean {
  const s = save.buyback[k]; if (!s) return false;
  return s.n > 0 ? save.mats[s.mat] >= s.n : save.gold >= s.gold;
}
/** Puts `e` back at bag index `at` (or the end, if the bag is shorter now); worn indices from there move up one. */
function putBack(e: BagEntry, at: number): number {
  const i = Math.max(0, Math.min(at, save.bag.length));
  save.bag.splice(i, 0, e);
  for (const s of SLOTS) if (save.worn[s] >= i) save.worn[s]++;
  return i;
}
/** Buys 回购 entry `k` back: pays what it fetched and gets the very same piece. Returns its bag index, or -1. */
export function buyBack(k: number): number {
  if (!canBuy(k)) return -1;
  const [s] = save.buyback.splice(k, 1);
  if (s.n > 0) save.mats[s.mat] -= s.n; else save.gold -= s.gold;
  const i = putBack(s.e, s.at); sfx('coin'); writeSave();
  return i;
}

const nat = (v: unknown): number => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
/** Repairs `mats` and `buyback` of a loaded save (older saves have neither: no materials, nothing to buy back). */
export function fixShop(): void {
  const m: unknown[] = Array.isArray(save.mats) ? save.mats : [];
  save.mats = [0, 1, 2, 3, 4].map((t) => nat(m[t]));
  const raw: unknown[] = Array.isArray(save.buyback) ? save.buyback : [], n = W.D.equipment.length, max = W.D.enhance.max;
  save.buyback = raw.flatMap((v): Sold[] => {
    const s = v as Partial<Sold> | null, e = s?.e;
    if (!e || !Number.isInteger(e.id) || e.id < 0 || e.id >= n) return [];
    const cnt = nat(s.n), mat = Math.min(4, nat(s.mat));
    return [{ e: { id: e.id, lv: Math.min(max, nat(e.lv)), fails: nat(e.fails), new: e.new === true, lock: e.lock === true }, at: nat(s.at), gold: cnt > 0 ? 0 : nat(s.gold), mat: cnt > 0 ? mat : 0, n: cnt }];
  }).slice(0, W.D.growth.shop.keep);
}
