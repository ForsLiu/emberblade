// BACKLOG 53 / SPEC "M3 验收·平衡": each branch runs one fixed sequence for 60 s on the boss-size post in the 修炼场
// (the same loop as `npm run dojo`, fixed seed, starting sword +0, every skill learned); the highest damage per second
// must be at most 1.25 × the lowest. Run: npm run balance -- dojo
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { BRANCH_IDS, clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { setBranch } from '../../src/logic/branch';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';

/** One sequence for every branch: the attack chain, both branch skills, then the four base skills (BACKLOG 83: by id). */
export const seqOf = (b: BranchId): string[] => ['atk', 'atk', 'atk', ...Object.keys(DEFAULT_DATA.skills).filter((k) => DEFAULT_DATA.skills[k].school === b), 'rise', 'arc', 'meteor', 'spin'];
const SECONDS = 60;

function dps(b: BranchId): { dps: number; total: number; top: string } {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); hooks.writeSave = () => {};
  fixSeed(1); startDojo('title', true); setLv(0); setBranch(b);
  let done = false;
  startRun({ seq: seqOf(b), seconds: SECONDS, post: 'boss' }, () => { done = true; });
  for (let i = 0; i < SECONDS * 600 && !done; i++) tick(STEP);
  expect(done).toBe(true);
  const x = dojoExport(); fixSeed(null); setBranch(null);
  const top = Object.entries(x.moves).sort((a, c) => c[1].dmg - a[1].dmg).slice(0, 3).map(([k, m]) => `${k} ${(m.share * 100).toFixed(1)}%`).join('，');
  return { dps: x.dps, total: x.total, top };
}

it('修炼场: the three branches within 1.25 ×', () => {
  const rows = BRANCH_IDS.map((b) => ({ b, ...dps(b) }));
  console.log(`\n序列 \`${seqOf('blood').join(',')}\`（分支技能换成各派的），首领体型木桩，${SECONDS} 秒，种子 1`);
  console.log('| 分支 | 总伤害 | 每秒伤害 | 最多的三招 |\n|---|---|---|---|');
  for (const r of rows) console.log(`| ${DEFAULT_DATA.branches[r.b].name} | ${r.total} | ${r.dps.toFixed(1)} | ${r.top} |`);
  const hi = Math.max(...rows.map((r) => r.dps)), lo = Math.min(...rows.map((r) => r.dps));
  console.log(`最高 / 最低 ${(hi / lo).toFixed(3)}`);
  expect(hi / lo).toBeLessThanOrEqual(1.25);
});
