// BACKLOG 42: the 修炼场 sequence bot in Node, with the same logic as window.__game.dojo.run (logic/dojoRun.ts) and a
// fixed seed; prints a Markdown table (branch, gear, time, total, per second, then per move). Run through
// `npm run dojo -- …` (scripts/dojo/dojo.mjs turns the arguments into DOJO_* variables). Every skill is learned
// (学会全部技能), like `?dev&dojo&learn=all`. `--branch none|blood|rune|saint` (BACKLOG 44; a branch skill without its effect yet is skipped).
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { BRANCH_IDS, clone, DEFAULT_DATA, DOJO_SIZES, type DojoSize } from '../../src/logic/data';
import { isBranchId, isSkillKey, setBranch } from '../../src/logic/branch';
import { moveName } from '../../src/logic/stats';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';

const E = process.env;
const branch = E.DOJO_BRANCH || 'none', seq = (E.DOJO_SEQ || 'atk,atk,atk,A,F,S,D').split(',').map((s) => s.trim()).filter(Boolean);
const seconds = Number(E.DOJO_SECONDS || 60), post = (E.DOJO_POST || 'boss') as DojoSize, seed = Number(E.DOJO_SEED || 1), lv = Number(E.DOJO_LV || 0);

it('修炼场 sequence bot table', () => {
  if (branch !== 'none' && !isBranchId(branch)) throw new Error(`--branch ${branch}: none / ${BRANCH_IDS.join(' / ')}`);
  if (!DOJO_SIZES.includes(post)) throw new Error('--post must be one of ' + DOJO_SIZES.join(' / '));
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); hooks.writeSave = () => {};
  fixSeed(seed); startDojo('title', true); setLv(lv); setBranch(isBranchId(branch) ? branch : null);
  let done = false;
  startRun({ seq, seconds, post }, () => { done = true; });
  for (let i = 0; i < seconds * 600 && !done; i++) tick(STEP);
  expect(done).toBe(true);
  const x = dojoExport(), gear = Object.values(x.gear).map((g) => g?.name ?? '-').join(' / ');
  const name = (k: string): string => (isSkillKey(k) || k === 'ghost' ? moveName(k) : k);
  const lines = [
    `序列 \`${seq.join(',')}\`，木桩 ${post}，种子 ${seed}，跳过 ${x.skipped} 次`, '',
    '| 分支 | 装备 | 时长(秒) | 总伤害 | 每秒伤害 | 最长连段 | 最大一击 |', '|---|---|---|---|---|---|---|',
    `| ${isBranchId(branch) ? W.D.branches[branch].name : '没转职'} | ${gear} +${x.lv} | ${x.time} | ${x.total} | ${x.dps.toFixed(1)} | ${x.maxCombo} | ${x.maxHit} |`, '',
    '| 招式 | 命中次数 | 伤害 | 占比 |', '|---|---|---|---|',
    ...Object.entries(x.moves).sort((a, b) => b[1].dmg - a[1].dmg).map(([k, m]) => `| ${name(k)} (${k}) | ${m.hits} | ${m.dmg} | ${(m.share * 100).toFixed(1)}% |`),
  ];
  console.log('\n' + lines.join('\n') + '\n');
});
