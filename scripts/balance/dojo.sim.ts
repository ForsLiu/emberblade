// BACKLOG 53 / 98 (SPEC "M3.6 验收·平衡"): each branch runs its fixed sequence (data/dojo.json `seq`) for 60 s on the
// boss-size post in the 修炼场 at hero level `seqLv` (the same loop as `npm run dojo`, fixed seed, starting sword +0,
// every skill learned). Checks: the highest damage per second is at most 1.25 × the lowest; every skill in the sequence
// dealt damage (降灵 and 换剑 deal none: they are counted by their uses); the top three damage sources differ pairwise.
// BACKLOG 117 (SPEC "M4 验收·平衡"): each branch's `seqAwake` (open the 觉醒技, a round in its state, the 解放) at `seqAwakeLv`,
// next to its `seq` at the same level: the highest damage per second at most 1.35 × the lowest (QUESTIONS Q141 5; was 1.25), each at least 1.2 × its own
// `seq`, every skill of it (the 解放 too: `stats().awake.releases`) dealt damage or was counted.
// Run: npm run balance -- dojo
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { isSkillKey, setBranch, skillSpec } from '../../src/logic/branch';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, setHeroLv, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { moveName, runStats } from '../../src/logic/stats';
import { awakeStats } from '../../src/logic/awake';
import { BRANCHES, CLS } from '../cls';

/** The branch's sequence from data/dojo.json (BACKLOG 98). */
export const seqOf = (b: BranchId, awake = false): string[] => ((DEFAULT_DATA.dojo[awake ? 'seqAwake' : 'seq'] as Partial<Record<BranchId, string>>)[b] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const SECONDS = 60;
/** The skill ids a sequence names (`draw:1` → draw, `swap:tachi` → swap; moves like atk left out). */
const seqSkills = (seq: string[]): string[] => [...new Set(seq.map((s) => s.split(':')[0]).filter(isSkillKey))];

interface Out { b: BranchId; seq: string[]; dps: number; total: number; top: string[]; topText: string; moves: Record<string, { dmg: number }>; possess: number; swaps: number; ammo: number; opens: number; releases: number }

function run(b: BranchId, seq = seqOf(b), lv = DEFAULT_DATA.dojo.seqLv): Out {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(CLS), { started: true }); hooks.writeSave = () => {};
  fixSeed(1); startDojo('title', true); setLv(0); setHeroLv(lv); setBranch(b);
  let done = false;
  startRun({ seq, seconds: SECONDS, post: 'boss' }, () => { done = true; });
  for (let i = 0; i < SECONDS * 600 && !done; i++) tick(STEP);
  expect(done).toBe(true);
  const x = dojoExport(), br = runStats().branch, aw = awakeStats(); fixSeed(null); setBranch(null);
  const sorted = Object.entries(x.moves).sort((a, c) => c[1].dmg - a[1].dmg);
  const top = sorted.slice(0, 3).map(([k]) => k);
  const topText = sorted.slice(0, 3).map(([k, m]) => `${moveName(k)} ${(m.share * 100).toFixed(1)}%`).join('，');
  return { b, seq, opens: aw.opens, releases: aw.releases, dps: x.dps, total: x.total, top, topText, moves: x.moves, possess: br.possess.ice + br.possess.fire + br.possess.plague, swaps: br.swaps, ammo: br.ammoSwaps };
}

/** Every skill of the sequence dealt damage (降灵 and 换剑 counted by their uses; a 觉醒技 opened and let go: BACKLOG 117). */
function usedAll(r: Out): void {
  for (const k of seqSkills(r.seq)) {
    if (k === 'possess') expect.soft(r.possess, `${r.b}: 降灵 used`).toBeGreaterThan(0);
    else if (k === 'swap') expect.soft(r.swaps, `${r.b}: 换剑 used`).toBeGreaterThan(0);
    else if (k === 'ammo') expect.soft(r.ammo, `${r.b}: 换弹 used`).toBeGreaterThan(0);
    else expect.soft(r.moves[k]?.dmg ?? 0, `${r.b}: ${skillSpec(k)?.name} (${k}) dealt damage`).toBeGreaterThan(0);
    if (skillSpec(k)?.awaken) {
      expect.soft(r.opens, `${r.b}: ${skillSpec(k)?.name} opened`).toBeGreaterThan(0);
      expect.soft(r.releases, `${r.b}: ${skillSpec(k)?.name} let go (解放)`).toBeGreaterThan(0);
    }
  }
}

// (the 枪手's 觉醒技: BACKLOG 217–220)
it.skipIf(!BRANCHES.length || BRANCHES.some((b) => !seqOf(b, true).length))('修炼场 after the 镜湖: seqAwake within 1.35 ×, each ≥ 1.2 × its seq at the same level, every skill used (BACKLOG 117)', () => {
  const lv = DEFAULT_DATA.dojo.seqAwakeLv, awake = BRANCHES.map((b) => run(b, seqOf(b, true), lv)), plain = BRANCHES.map((b) => run(b, seqOf(b), lv));
  console.log(`\n修炼场（觉醒）：三派各用 data/dojo.json 的 \`seqAwake\`，对照同等级的 \`seq\`，Lv${lv}，学会全部技能，首领体型木桩，${SECONDS} 秒，种子 1`);
  console.log('| 分支 | 总伤害 | 每秒伤害 | 同等级 `seq` 每秒伤害 | 倍数 | 最多的三招 | 开启 / 解放 |\n|---|---|---|---|---|---|---|');
  awake.forEach((r, i) => console.log(`| ${DEFAULT_DATA.branches[r.b].name} | ${r.total} | ${r.dps.toFixed(1)} | ${plain[i].dps.toFixed(1)} | ${(r.dps / plain[i].dps).toFixed(3)} | ${r.topText} | ${r.opens} / ${r.releases} |`));
  const hi = Math.max(...awake.map((r) => r.dps)), lo = Math.min(...awake.map((r) => r.dps));
  console.log(`最高 / 最低 ${(hi / lo).toFixed(3)}`);
  awake.forEach((r, i) => { usedAll(r); expect.soft(r.dps / plain[i].dps, `${r.b}: seqAwake ≥ 1.2 × seq at Lv${lv}`).toBeGreaterThanOrEqual(1.2); });
  // QUESTIONS Q141 5: without gear only a guard against drift (1.35); fairness is the own-gear table's 1.25 (dojoGear.sim.ts)
  expect.soft(hi / lo, 'seqAwake: highest ≤ 1.35 × lowest').toBeLessThanOrEqual(1.35);
});

it.skipIf(!BRANCHES.length)('修炼场: the three branches within 1.25 ×, every skill of the sequence used, top three differ', () => {
  const rows = BRANCHES.map((b) => run(b));
  console.log(`\n修炼场：三派各用 data/dojo.json 的 \`seq\`，Lv${DEFAULT_DATA.dojo.seqLv}，学会全部技能，首领体型木桩，${SECONDS} 秒，种子 1`);
  console.log('| 分支 | 序列 | 总伤害 | 每秒伤害 | 最多的三招 | 降灵 / 换剑次数 |\n|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${DEFAULT_DATA.branches[r.b].name} | \`${seqOf(r.b).join(',')}\` | ${r.total} | ${r.dps.toFixed(1)} | ${r.topText} | ${r.possess} / ${r.swaps} |`);
  const hi = Math.max(...rows.map((r) => r.dps)), lo = Math.min(...rows.map((r) => r.dps));
  console.log(`最高 / 最低 ${(hi / lo).toFixed(3)}`);
  for (const r of rows) usedAll(r);
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = new Set(rows[i].top), same = rows[j].top.every((k) => a.has(k)) && a.size === rows[j].top.length;
    expect.soft(same, `top three damage sources of ${rows[i].b} and ${rows[j].b} differ`).toBe(false);
  }
  expect(hi / lo).toBeLessThanOrEqual(1.25);
});
