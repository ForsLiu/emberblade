// How the bots dress (SPEC M5 11., BACKLOG 138): the balance simulation and the walking bot wear what a player who knows
// the sets would. Weapon: of the 史诗 the hero can wear, the highest item level (a tie: this branch's own first); with none,
// as before. 防具 (five) and 首饰 (three): of the 神器 the hero can wear, the set with the most pieces (at least 2) goes on
// whole; every other slot as before — the highest item level, then the highest grade, then the most enhanced.
import { W, save } from './state';
import { SET_SLOTS, SLOTS, type Equip, type Slot } from './data';
import { lvFits } from './heroStats';
import { ownPiece } from './sets';
import { wear } from './gear';
import { EPIC as EPIC_TIER, SET_PIECE as ARTIFACT } from './shop';

const fits = (q: Equip): boolean => lvFits(q) && ownPiece(q);
/** The plain score (SPEC M3.5 15.): item level, then grade, then enhance level. */
const score = (q: Equip, lv: number): number => q.lv * 100 + q.tier * 20 + lv;

/** The bag index to wear in each slot by the rule above (a slot with nothing wearable left out). */
export function botPicks(): Partial<Record<Slot, number>> {
  const out: Partial<Record<Slot, number>> = {}, bag = save.bag;
  // the 史诗 for the weapon
  let epic = -1, eKey = -1;
  bag.forEach((b, i) => {
    const q = W.D.equipment[b.id]; if (!q || q.slot !== 'weapon' || q.tier !== EPIC_TIER || !fits(q)) return;
    const k = q.lv * 10 + (q.branch ? 1 : 0); if (k > eKey) { eKey = k; epic = i; }
  });
  if (epic >= 0) out.weapon = epic;
  // the sets: per kind, the set with the most distinct slots of wearable 神器 (at least 2), the best piece per slot
  for (const kind of ['armor', 'acc'] as const) {
    const slots = SET_SLOTS[kind] as readonly Slot[], bySet = new Map<string, Map<Slot, number>>();
    bag.forEach((b, i) => {
      const q = W.D.equipment[b.id]; if (!q?.set || q.tier !== ARTIFACT || !fits(q) || !slots.includes(q.slot)) return;
      const m = bySet.get(q.set) ?? new Map<Slot, number>(); bySet.set(q.set, m);
      const j = m.get(q.slot); if (j === undefined || b.lv > bag[j].lv) m.set(q.slot, i);
    });
    let best: Map<Slot, number> | null = null, bestLv = -1;
    for (const [id, m] of bySet) {
      const lv = W.D.sets[id]?.lv ?? 0;
      if (m.size >= 2 && (!best || m.size > best.size || (m.size === best.size && lv > bestLv))) { best = m; bestLv = lv; }
    }
    if (best) for (const [slot, i] of best) out[slot] = i;
  }
  // the rest as before
  for (const slot of SLOTS) {
    if (out[slot] !== undefined) continue;
    let pick = -1, top = -1;
    bag.forEach((b, i) => { const q = W.D.equipment[b.id]; if (!q || q.slot !== slot || !fits(q)) return; const s = score(q, b.lv); if (s > top) { top = s; pick = i; } });
    if (pick >= 0) out[slot] = pick;
  }
  return out;
}
/** Puts on what botPicks chose (through the real `wear`). */
export function botWear(): void {
  for (const [slot, i] of Object.entries(botPicks()) as [Slot, number][]) if (save.worn[slot] !== i) wear(i);
}
