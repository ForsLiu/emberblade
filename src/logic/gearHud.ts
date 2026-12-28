// BACKLOG 141 (SPEC M5.5 1a, docs/ART.md 界面·战斗里的装备一排): the HUD's gear row in a fight — at most three cells (armor
// set, accessory set, 史诗 weapon) — and the name tag over the hero when one of them goes off. The pieces counted and the
// counts lit come from the same set functions as the equipment info's set block (logic/sets.ts setCounts, tierOf); a
// "going off" is exactly what stats().gear records (logic/stats.ts recordGear), so 2- and 3-piece conveniences
// (cooldowns, reach) never light a cell. Pure logic: the drawing is render/gearHud.ts.
import { W, game, save } from './state';
import { wornGear } from './heroStats';
import { epicNow, ownPiece, setCounts, setOn, tierOf } from './sets';
import { fill, TXT } from './text';
import { SET_TIERS } from './data';

/** One cell: a set (`id` its sets.json id) or the 史诗 weapon (`id` 'epic'). */
export interface GearCell {
  id: string; kind: 'armor' | 'acc' | 'epic'; name: string;
  /** Pieces that count (the equipment info's number) and the set's whole count; 0 / 0 for the 史诗. */
  n: number; total: number;
  /** The set's piece counts (2, 3, 5 / 2, 3) and the ones working now. */
  tiers: number[]; lit: number[];
  /** Another branch's own, of a higher level or otherwise not working: the whole cell dimmed. */
  dim: boolean;
  /** Why it does not work: another branch's own, or the level it takes (BACKLOG 271). */
  why?: { branch: string } | { lv: number };
  /** The set's mark colour (`ring`: an accessory set's hollow mark). */
  mark?: string; ring?: boolean;
  /** Game time (game.atime) of its last going off, -1 if not this run; `flashAt` of its last flash (at most one per view.chipGap s). */
  at: number; flashAt: number;
}
/** A name tag over the hero (docs/STORY.md 战斗里的套装和史诗): its text, the mark or star before it, when it came. */
export interface GearTag { text: string; mark?: string; ring?: boolean; pip?: string; star?: boolean; at: number }

const fx = { at: new Map<string, number>(), flashAt: new Map<string, number>(), tagAt: new Map<string, number>(), tags: [] as GearTag[] };
/** A new run (flow.ts startRun): no cell has gone off, no tag is up. */
export function resetGearHud(): void { fx.at.clear(); fx.flashAt.clear(); fx.tagAt.clear(); fx.tags.length = 0; }

/** Worn pieces of each set, whatever their level or branch: a set with only 1 is not drawn. */
function wornOf(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of wornGear()) { const q = W.D.equipment[g.id]; if (q?.set) out[q.set] = (out[q.set] ?? 0) + 1; }
  return out;
}

/** Why pieces `ids` do not work, `need` of them being enough: the branch they are for, else the level at which that many count. */
function whyOff(ids: number[], need: number): GearCell['why'] {
  const l = ids.map((i) => W.D.equipment[i]), own = l.filter((q) => ownPiece(q)), other = l.find((q) => !ownPiece(q) && q.branch);
  if (own.length < need && other) return { branch: W.D.branches[other.branch!]?.name ?? '' };
  return { lv: own.map((q) => q.lv).sort((a, b) => a - b)[need - 1] ?? 0 };
}

/** The gear row, left to right: the armor set, the accessory set, the 史诗 weapon (each only when there is one). */
export function gearCells(): GearCell[] {
  const worn = wornOf(), counts = setCounts(), out: GearCell[] = [];
  for (const kind of ['armor', 'acc'] as const) {
    // the set of this kind with the most pieces worn (then the most counting); 2 + 3 of two armor sets shows the 3
    let best: string | null = null;
    for (const [id, w] of Object.entries(worn)) {
      const s = W.D.sets[id]; if (!s || s.kind !== kind || w < 2) continue;
      if (!best || w > worn[best] || (w === worn[best] && (counts[id] ?? 0) > (counts[best] ?? 0))) best = id;
    }
    if (!best) continue;
    const s = W.D.sets[best], n = counts[best] ?? 0, on = tierOf(best, n), tiers = [...SET_TIERS[kind]];
    out.push({ id: best, kind, name: s.name, n, total: tiers.at(-1) ?? 0, tiers, lit: tiers.filter((t) => t <= on), dim: on === 0, ...(on ? {} : { why: whyOff(wornGear().filter((g) => W.D.equipment[g.id]?.set === best).map((g) => g.id), tiers[0]) }), mark: s.mark, ...(kind === 'acc' ? { ring: true } : {}), at: fx.at.get(best) ?? -1, flashAt: fx.flashAt.get(best) ?? -1 });
  }
  const b = save.bag[save.worn.weapon], q = b && W.D.equipment[b.id];
  if (q && q.slot === 'weapon' && q.tier === 4) out.push({ id: 'epic', kind: 'epic', name: q.name, n: 0, total: 0, tiers: [], lit: [], dim: !epicNow(), ...(epicNow() ? {} : { why: whyOff([b.id], 1) }), at: fx.at.get('epic') ?? -1, flashAt: fx.flashAt.get('epic') ?? -1 });
  return out;
}

/** Which cell stats().gear's entry `name` belongs to: a set's name, "{set name}（n 件）", or a 史诗's name. */
export function gearSource(name: string): string | null {
  for (const [id, s] of Object.entries(W.D.sets)) if (name === s.name || name.startsWith(s.name + '（')) return id;
  return W.D.equipment.some((q) => q.fx && q.name === name) ? 'epic' : null;
}

/**
 * stats().gear recorded `name` going off (logic/stats.ts recordGear): its cell lights `view.chipFlash` s (once per `view.chipGap` s), and when the
 * source's last tag is `view.fxTag.gap` s back or more (or none this run), a name tag comes over the hero.
 */
export function gearWentOff(name: string): void {
  const src = gearSource(name); if (!src) return;
  const now = game.atime, last = fx.tagAt.get(src);
  fx.at.set(src, now);
  const fl = fx.flashAt.get(src); if (fl === undefined || now < fl || now - fl >= W.D.view.chipGap) fx.flashAt.set(src, now);
  if (last !== undefined && now >= last && now - last < W.D.view.fxTag.gap) return;
  fx.tagAt.set(src, now);
  while (fx.tags.length >= W.D.view.fxTag.max) fx.tags.shift(); // at most fxTag.max up at once: the newest pushes the oldest out
  if (src === 'epic') {
    const b = save.bag[save.worn.weapon], q = b && W.D.equipment[b.id];
    fx.tags.push({ text: fill(TXT.gear.tagEpic, { 装备名: q && q.name === name ? q.name : name }), star: true, at: now });
  } else {
    const s = W.D.sets[src];
    fx.tags.push({ text: fill(TXT.gear.tagSet, { 套装名: s.name, 件数: setOn(src) || (setCounts()[src] ?? 0) }), mark: s.mark, ...(s.kind === 'acc' ? { ring: true } : {}), ...(s.pip ? { pip: s.pip } : {}), at: now });
  }
}

/** The name tags still up (younger than view.fxTag.life), oldest first. */
export function gearTags(): GearTag[] {
  const now = game.atime, life = W.D.view.fxTag.life;
  while (fx.tags.length && (now - fx.tags[0].at > life || now < fx.tags[0].at)) fx.tags.shift();
  return fx.tags;
}
/** How lit cell `c` is now: 1 right when it went off, down to 0 over view.chipFlash s. */
export function cellFlash(c: GearCell): number {
  if (c.flashAt < 0 || game.atime < c.flashAt) return 0;
  return Math.max(0, 1 - (game.atime - c.flashAt) / W.D.view.chipFlash);
}
/** state().gearHud: each cell's id, pieces counted, counts lit, dimmed, last going off and last flash (null if not this run). */
export function gearHudNow(): { id: string; n: number; lit: number[]; dim: boolean; at: number | null; flashAt: number | null }[] {
  return gearCells().map((c) => ({ id: c.id, n: c.n, lit: c.lit, dim: c.dim, at: c.at < 0 ? null : c.at, flashAt: c.flashAt < 0 ? null : c.flashAt }));
}
/**
 * The text of cell `c` (docs/STORY.md 战斗里的套装和史诗): "{套装名} {件数}/{总件数}" or the 史诗's name; on a `narrow`
 * view (docs/ART.md: portrait) only the counts of a set and nothing for the 史诗 (its star alone).
 */
export function cellLabel(c: GearCell, narrow: boolean): string {
  if (c.kind === 'epic') return narrow ? '' : fill(TXT.gear.hudEpic, { 装备名: c.name });
  return narrow ? `${c.n}/${c.total}` /* numbers only: portrait drops the name (docs/ART.md) */ : fill(TXT.gear.hudSet, { 套装名: c.name, 件数: c.n, 总件数: c.total });
}
