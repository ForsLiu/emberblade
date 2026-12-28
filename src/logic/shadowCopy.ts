// The skills 你的影子 takes from the hero (BACKLOG 165, SPEC M6 6.): the save counts every skill cast in a dungeon or down
// 百星井 (`save.uses`); when the shadow comes into its room it takes the three used most among those it can do
// (bosses.json `copies`), the later learned first when tied; too few counted, the branch's own fill up (`copyDefault`). Of a
// 枪手's or 魔法师's three at least two are the branch's own (`copyOwn`, BACKLOG 225, 270).
import { game, save, W } from './state';
import { skillIds, skillSpec } from './branch';
import { classSkill, myBranches } from './heroClass';
import type { BossAttack, BossData, SkillKey } from './data';
import { bentLeft, lampsLeft } from './tide';
import type { Mon } from './types';

/** The hero cast skill `k` (logic/hero.ts, logic/draw.ts). The 修炼场, the 训练场, 玛格's yard, the 镜湖 and the gate scene do not count. */
export function countUse(k: SkillKey): void {
  if (game.dojo || game.train || game.yard || game.lake || game.gate) return;
  save.uses[k] = (save.uses[k] ?? 0) + 1;
}

/** How late skill `k` is learned: its level, then the dungeon whose star core teaches it, then its place in the data. */
function lateness(k: string): number[] {
  const f = skillSpec(k)?.from;
  return [skillSpec(k)?.lv ?? 0, f && 'core' in f ? 1 + W.D.dungeons.findIndex((d) => d.boss === f.core) : 0, skillIds().indexOf(k)];
}
/** Learned later first. */
function later(a: string, b: string): number {
  const p = lateness(a), q = lateness(b); for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return q[i] - p[i];
  return 0;
}

/** The three skills boss `B` takes from this save now ([] for a boss that copies nothing); fewer when too few were counted and it has no `copyDefault` for the branch: it fights with its own moves. */
export function pickCopies(B: BossData): string[] {
  const C = B.copies, D = B.copyDefault; if (!C || !D) return [];
  const all = Object.keys(C).filter((k) => classSkill(k) && (save.uses[k] ?? 0) > 0).sort((a, b) => save.uses[b] - save.uses[a] || later(a, b)), used = all.slice(0, 3);
  // the least used that is not the branch's own makes room for the next of its own (none left that was used: the branch's own by `copyDefault`)
  const own = (k: string): boolean => skillSpec(k)?.school === save.branch, want = B.copyOwn?.[save.cls] ?? 0;
  for (const k of [...all.slice(3), ...((want && save.branch && D[save.branch]) || [])].filter((q) => own(q) && !used.includes(q))) { const at = used.lastIndexOf(used.filter((u) => !own(u)).at(-1) ?? ''); if (used.length > 2 && used.filter(own).length < want && at >= 0) { used.splice(at, 1); used.push(k); } }
  const br = save.branch ?? myBranches()[0]; // no master yet: the class's first branch's
  for (const k of (br && D[br]) || []) if (used.length < 3 && !used.includes(k)) used.push(k);
  return used;
}
/** The shadows standing now take their three again (tests and the 修炼场, `__game.uses`). */
export function relearn(): void { for (const e of W.ents) if (e.copies && !e.dead) e.copies = pickCopies(W.D.bosses[e.bid]); }

/** `move`'s data on the boss made as `e`: its own, or a skill it copies. */
export const moveOf = (e: Mon, k: string): BossAttack | undefined => { const B = W.D.bosses[e.bid]; return B?.attacks[k] ?? B?.copies?.[k]; };
/** Move `k` of `e` is a skill of the hero's. */
export const isCopy = (e: Mon, k: string): boolean => !!W.D.bosses[e.bid]?.copies?.[k];

/** `state().shadow`: the three skills it took and the pale shadow of its 慢半拍 (null when none is up), the lamps not spent yet, seconds to the next 夜潮 and left bent over (BACKLOG 166); null with no such boss in the room. */
export function shadowInfo(): { copies: string[]; echo: { k: string; x: number; y: number; first: boolean; on: boolean } | null; lamps: number; tide: number; open: number } | null {
  const e = W.ents.find((m) => m.copies && !m.remove); if (!e) return null;
  const E = e.echo; return { copies: [...e.copies!], echo: E ? { k: E.k, x: E.g.x, y: E.g.y, first: E.t < 0, on: E.on } : null, lamps: lampsLeft(e), tide: Math.max(0, e.tide?.t ?? 0), open: bentLeft(e) };
}
