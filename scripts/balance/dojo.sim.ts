// BACKLOG 53 / 98 (SPEC "M3.6 验收·平衡"): each branch runs its fixed sequence (data/dojo.json `seq`) for 60 s on the
// boss-size post in the 修炼场 at hero level `seqLv` (the same loop as `npm run dojo`, fixed seed, starting sword +0,
// every skill learned). Checks: the highest damage per second is at most 1.25 × the lowest; every skill in the sequence
// dealt damage (降灵 and 换剑 deal none: they are counted by their uses); the top three damage sources differ pairwise.
// Run: npm run balance -- dojo
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { BRANCH_IDS, clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { isSkillKey, setBranch, skillSpec } from '../../src/logic/branch';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, setHeroLv, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { moveName, runStats } from '../../src/logic/stats';

/** The branch's sequence from data/dojo.json (BACKLOG 98). */
export const seqOf = (b: BranchId): string[] => DEFAULT_DATA.dojo.seq[b].split(',').map((s) => s.trim()).filter(Boolean);
const SECONDS = 60;
/** The skill ids a sequence names (`draw:1` → draw, `swap:tachi` → swap; moves like atk left out). */
const seqSkills = (seq: string[]): string[] => [...new Set(seq.map((s) => s.split(':')[0]).filter(isSkillKey))];

interface Out { b: BranchId; dps: number; total: number; top: string[]; topText: string; moves: Record<string, { dmg: number }>; possess: number; swaps: number }

function run(b: BranchId): Out {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); hooks.writeSave = () => {};
  fixSeed(1); startDojo('title', true); setLv(0); setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch(b);
  let done = false;
  startRun({ seq: seqOf(b), seconds: SECONDS, post: 'boss' }, () => { done = true; });
  for (let i = 0; i < SECONDS * 600 && !done; i++) tick(STEP);
  expect(done).toBe(true);
  const x = dojoExport(), br = runStats().branch; fixSeed(null); setBranch(null);
  const sorted = Object.entries(x.moves).sort((a, c) => c[1].dmg - a[1].dmg);
  const top = sorted.slice(0, 3).map(([k]) => k);
  const topText = sorted.slice(0, 3).map(([k, m]) => `${moveName(k)} ${(m.share * 100).toFixed(1)}%`).join('，');
  return { b, dps: x.dps, total: x.total, top, topText, moves: x.moves, possess: br.possess.ice + br.possess.fire + br.possess.plague, swaps: br.swaps };
}

it('修炼场: the three branches within 1.25 ×, every skill of the sequence used, top three differ', () => {
  const rows = BRANCH_IDS.map(run);
  console.log(`\n修炼场：三派各用 data/dojo.json 的 \`seq\`，Lv${DEFAULT_DATA.dojo.seqLv}，学会全部技能，首领体型木桩，${SECONDS} 秒，种子 1`);
  console.log('| 分支 | 序列 | 总伤害 | 每秒伤害 | 最多的三招 | 降灵 / 换剑次数 |\n|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${DEFAULT_DATA.branches[r.b].name} | \`${seqOf(r.b).join(',')}\` | ${r.total} | ${r.dps.toFixed(1)} | ${r.topText} | ${r.possess} / ${r.swaps} |`);
  const hi = Math.max(...rows.map((r) => r.dps)), lo = Math.min(...rows.map((r) => r.dps));
  console.log(`最高 / 最低 ${(hi / lo).toFixed(3)}`);
  for (const r of rows) {
    for (const k of seqSkills(seqOf(r.b))) {
      if (k === 'possess') expect.soft(r.possess, `${r.b}: 降灵 used`).toBeGreaterThan(0);
      else if (k === 'swap') expect.soft(r.swaps, `${r.b}: 换剑 used`).toBeGreaterThan(0);
      else expect.soft(r.moves[k]?.dmg ?? 0, `${r.b}: ${skillSpec(k)?.name} (${k}) dealt damage`).toBeGreaterThan(0);
    }
  }
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = new Set(rows[i].top), same = rows[j].top.every((k) => a.has(k)) && a.size === rows[j].top.length;
    expect.soft(same, `top three damage sources of ${rows[i].b} and ${rows[j].b} differ`).toBe(false);
  }
  expect(hi / lo).toBeLessThanOrEqual(1.25);
});
