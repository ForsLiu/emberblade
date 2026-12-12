// Auto-fight rules for branch skills (SPEC M3 10., BACKLOG 46–48): both bots ask `branchPick` each step and press what it
// returns; the numbers are in data/branches.json `bot`. A skill is only picked when it is learned, ready and paid for.
import { inert } from './consts';
import { save, W } from './state';
import { knownSkills, knows } from './absorb';
import { branchData, branchSkill, isBranchKey, isSkillKey, skillSpec } from './branch';
import { circles, filledCircles } from './rune';
import { lastSkill } from './saint';
import type { BranchKey, SkillKey } from './data';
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
  if (save.branch === 'rune') {
    const C = branchData()?.core?.circle;
    // 镇魂斩 when enough circles hold enemies, or there are many circles anyway
    if (circles.length && ready(h, 'W') && (filledCircles() >= (B.detonateFilled ?? Infinity) || circles.length >= (B.detonateAny ?? Infinity))) return 'W';
    // a circle at the target: when there is room for one more, or the oldest is running out (the circle skills take turns)
    if (C && B.reach !== undefined && (circles.length < (B.circles ?? Infinity) || circles[0].life < (B.refresh ?? 0)) && inFront(h, 0, B.reach, 24).length) {
      const ks = CIRCLE_KEYS.filter((k) => branchSkill(k)?.circle && ready(h, k));
      const last = CIRCLE_KEYS.indexOf(circles[circles.length - 1]?.src ?? 'T');
      if (ks.length) return ks.find((x) => CIRCLE_KEYS.indexOf(x) > last) ?? ks[0];
    }
  }
  if (save.branch === 'saint') {
    // 连斩心得: not the same branch skill twice running while another skill is ready
    const ok = (k: BranchKey) => ready(h, k) && (k !== lastSkill() || !knownSkills().some((o) => o !== k && skillOk(h, o)));
    const near = inFront(h, 0, Infinity, 24).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0], d = near ? Math.abs(near.x - h.x) : Infinity;
    const W2 = skillSpec('W')?.wave;
    // 裂空波 at a far target, or into a row of enemies in its line
    if (W2 && near && ok('W') && ((B.waveFar !== undefined && d > B.waveFar && d <= W2.range) || inFront(h, 0, W2.range, W2.depth ?? 18).length >= (B.waveCrowd ?? Infinity))) return 'W';
    // 瞬刃 at a target in dash reach
    if (near && ok('Q') && B.dashFrom !== undefined && B.dashTo !== undefined && d >= B.dashFrom && d <= B.dashTo) return 'Q';
  }
  return null;
}
/**
 * A branch skill to cast from a distance, while the bots are still closing in (剑圣's 裂空波 and 瞬刃 are ranged by rule;
 * the other branches' rules want the hero next to the target, so they only ask `branchPick` up close).
 */
export const rangedPick = (h: Hero): BranchKey | null => (save.branch === 'saint' ? branchPick(h) : null);
/** Any skill key `k` can be cast now: learned, off cooldown, enough mana. */
function skillOk(h: Hero, k: string): boolean {
  const sk = isSkillKey(k) ? skillSpec(k) : undefined; return !!sk && knows(k as SkillKey) && h.cds[k as SkillKey] <= 0 && h.mp >= sk.mp;
}
/** The circle skills in turn order: the next one after the newest circle's, when it is ready. */
const CIRCLE_KEYS: BranchKey[] = ['Q', 'E', 'T'];

/** Skills the bots may also press at random: every learned one, minus the branch keys when the branch has its own rules. */
export function randomSkills(): string[] {
  const ks = knownSkills(); return branchData()?.bot ? ks.filter((k) => !isBranchKey(k)) : ks;
}
