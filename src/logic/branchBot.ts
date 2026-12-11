// Auto-fight rules for branch skills (SPEC M3 10., BACKLOG 46–48): both bots ask `branchPick` each step and press what it
// returns; the numbers are in data/branches.json `bot`. A skill is only picked when it is learned, ready and paid for.
import { inert } from './consts';
import { save, W } from './state';
import { knownSkills, knows } from './absorb';
import { branchData, isBranchKey, skillSpec } from './branch';
import type { BranchKey } from './data';
import type { Hero, Mon } from './types';

const FREE = ['idle', 'walk', 'run', 'move'];

/** Branch key `k` can be cast now: learned, off cooldown, enough mana (an HP cost never stops a cast). */
function ready(h: Hero, k: BranchKey): boolean {
  const sk = skillSpec(k); return !!sk && knows(k) && h.cds[k] <= 0 && h.mp >= sk.mp;
}
/** Living, fighting enemies from `lo` to `hi` px in front of the hero, within `depth` px of its row. */
function inFront(h: Hero, lo: number, hi: number, depth: number): Mon[] {
  return W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.y - h.y) <= depth && (e.x - h.x) * h.face >= lo && (e.x - h.x) * h.face <= hi);
}

/** The branch skill the bot should cast now, or null (also null while the hero cannot act). */
export function branchPick(h: Hero): BranchKey | null {
  const B = branchData()?.bot; if (!B || h.dead || !FREE.includes(h.state)) return null;
  const f = h.hp / h.maxHp;
  if (save.branch === 'blood') {
    // 裂骨斩 while HP is high (it pushes the hero into 血怒), when something stands in reach
    if (B.cleaveAbove !== undefined && f > B.cleaveAbove && ready(h, 'Q') && inFront(h, -4, 70, 18).length) return 'Q';
    // 饮血突进 when low, or into a crowd in front
    if (B.dashReach !== undefined && ready(h, 'W')) {
      const n = inFront(h, 0, B.dashReach, 18).length;
      if (n && ((B.dashBelow !== undefined && f < B.dashBelow) || n >= (B.dashCrowd ?? Infinity))) return 'W';
    }
  }
  return null;
}

/** Skills the bots may also press at random: every learned one, minus the branch keys when the branch has its own rules. */
export function randomSkills(): string[] {
  const ks = knownSkills(); return branchData()?.bot ? ks.filter((k) => !isBranchKey(k)) : ks;
}
