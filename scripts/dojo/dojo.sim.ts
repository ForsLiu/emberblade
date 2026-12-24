// BACKLOG 42: the 修炼场 sequence bot in Node, with the same logic as window.__game.dojo.run (logic/dojoRun.ts) and a
// fixed seed; prints a Markdown table (branch, gear, time, total, per second, then per move). Run through
// `npm run dojo -- …` (scripts/dojo/dojo.mjs turns the arguments into DOJO_* variables). Every skill is learned
// (学会全部技能), like `?dev&dojo&learn=all`. `--cls` (BACKLOG 201, scripts/cls.ts) and `--branch none|blood|rune|saint` (BACKLOG 44; a branch skill without its effect yet is skipped).
// `--level N`: the hero's level (BACKLOG 72, default 1); the table adds the four ways and each direct-hit term's average.
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, DOJO_SIZES, type DojoSize } from '../../src/logic/data';
import { isBranchId, isSkillKey, setBranch } from '../../src/logic/branch';
import { moveName } from '../../src/logic/stats';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, setHeroLv, setLv } from '../../src/logic/dojo';
import { TERM_KEYS } from '../../src/logic/dojoStats';
import { TXT } from '../../src/logic/text';
import { startRun } from '../../src/logic/dojoRun';
import { classOf, fixCls } from '../../src/logic/classes';
import { BRANCHES, CLS } from '../cls';

const E = process.env;
const branch = E.DOJO_BRANCH || 'none', seq = (E.DOJO_SEQ || 'atk,atk,atk,rise,arc,meteor,spin').split(',').map((s) => s.trim()).filter(Boolean);
const seconds = Number(E.DOJO_SECONDS || 60), post = (E.DOJO_POST || 'boss') as DojoSize, seed = Number(E.DOJO_SEED || 1), lv = Number(E.DOJO_LV || 0), level = Number(E.DOJO_LEVEL || 1);

it('修炼场 sequence bot table', () => {
  if (branch !== 'none' && !(BRANCHES as readonly string[]).includes(branch)) throw new Error(`--branch ${branch}: none / ${BRANCHES.join(' / ')}`);
  if (!DOJO_SIZES.includes(post)) throw new Error('--post must be one of ' + DOJO_SIZES.join(' / '));
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(CLS), { started: true }); hooks.writeSave = () => {};
  fixSeed(seed); startDojo('title', true); setLv(lv); setHeroLv(level); setBranch(isBranchId(branch) ? branch : null);
  let done = false;
  startRun({ seq, seconds, post }, () => { done = true; });
  for (let i = 0; i < seconds * 600 && !done; i++) tick(STEP);
  expect(done).toBe(true);
  const x = dojoExport(), gear = Object.values(x.gear).map((g) => g?.name ?? '-').join(' / ');
  const T = TXT.dojo, name = (k: string): string => (isSkillKey(k) ? moveName(k) : k);
  const lines = [
    `序列 \`${seq.join(',')}\`，木桩 ${post}，种子 ${seed}，跳过 ${x.skipped} 次`, '',
    '| 分支 | 等级 | 装备 | 时长(秒) | 总伤害 | 每秒伤害 | 最长连段 | 最大一击 |', '|---|---|---|---|---|---|---|---|',
    `| ${isBranchId(branch) ? W.D.branches[branch].name : CLS === fixCls(undefined) ? '没转职' : `${classOf(CLS).name}（没转职）`} | Lv${x.heroLv} | ${gear} +${x.lv} | ${x.time} | ${x.total} | ${x.dps.toFixed(1)} | ${x.maxCombo} | ${x.maxHit} |`, '',
    `| ${(['direct', 'dot', 'pct', 'other'] as const).map((w) => T.ways[w]).join(' | ')} |`, '|---|---|---|---|',
    `| ${(['direct', 'dot', 'pct', 'other'] as const).map((w) => `${x.ways[w].dmg} (${(x.ways[w].share * 100).toFixed(1)}%)`).join(' | ')} |`, '',
    `${T.avg}`, '',
    `| ${T.ways.direct}${T.hits} | ${TERM_KEYS.map((k) => T.terms[k]).join(' | ')} | ${T.crits} |`, '|---|---|---|---|---|---|---|---|',
    `| ${x.direct.hits} | ${TERM_KEYS.map((k) => x.direct.avg[k].toFixed(3)).join(' | ')} | ${x.direct.crits} |`, '',
    '| 招式 | 命中次数 | 伤害 | 占比 |', '|---|---|---|---|',
    ...Object.entries(x.moves).sort((a, b) => b[1].dmg - a[1].dmg).map(([k, m]) => `| ${name(k)} (${k}) | ${m.hits} | ${m.dmg} | ${(m.share * 100).toFixed(1)}% |`),
  ];
  console.log('\n' + lines.join('\n') + '\n');
});
