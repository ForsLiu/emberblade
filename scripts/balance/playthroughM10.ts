// BACKLOG 307 (SPEC M10 验收 平衡 · 全程 and 三派玩法明显不同): the 刺客's three branches, for `npm run balance -- playthrough
// --cls assassin --branch all`: what each one's core has to show in every dungeon after 拜师. The lines shared with the 枪手 and the
// 魔法师 are playthroughM8.ts `besideOthers`.
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { rowsOf, type M8Runs } from './playthroughM8';
import type { Row } from './playthrough';

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0), pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

/** Prints the table; returns what fails, one line each. */
export function m10Core(rs: M8Runs): string[] {
  const bad: string[] = [], out: string[] = ['\n刺客三派的核心（拜师以后到觉醒后那一趟，每座平均）', '| 派 | 核心 |', '|---|---|'];
  const need = (what: string, x: number, lo: number): void => { if (!(x >= lo)) bad.push(`${what} ${x.toFixed(2)}，要 ≥ ${lo}`); };
  for (const { branch: b, runs } of rs) {
    const l = rowsOf(runs), n = DEFAULT_DATA.branches[b as BranchId].name, S = (f: (r: Row) => number): number => sum(l.map(f)), m = (f: (r: Row) => number): number => S(f) / l.length, all = S((r) => r.dmgDealt);
    if (b === 'raven') {
      const hits = S((r) => r.branch.backHits) / S((r) => r.direct.hits), dmg = S((r) => r.branch.backDmg) / all, jumps = m((r) => r.branch.jumps);
      out.push(`| ${n} | 背刺占打中的 ${pct(hits)}，占伤害 ${pct(dmg)}，跳影印 ${jumps.toFixed(1)} |`);
      need(`${n} 背刺占打中的`, hits, 0.45); need(`${n} 背刺占伤害`, dmg, 0.6); need(`${n} 每座跳影印`, jumps, 8);
    }
    if (b === 'venom') {
      const slow = S((r) => r.branch.dotDmg + r.branch.settleDmg) / all, kinds = S((r) => r.branch.kinds) / S((r) => r.branch.snapped), fulls = m((r) => r.branch.fulls);
      out.push(`| ${n} | 持续掉血加引爆占伤害 ${pct(slow)}（引爆 ${pct(S((r) => r.branch.settleDmg) / all)}），引爆 ${m((r) => r.branch.detonates).toFixed(1)} 次、平均 ${kinds.toFixed(2)} 种，凑满五种 ${fulls.toFixed(1)} |`);
      need(`${n} 持续掉血加引爆占伤害`, slow, 0.45); need(`${n} 引爆时平均几种`, kinds, 3); need(`${n} 每座凑满五种`, fulls, 4);
    }
    if (b === 'hunter') {
      const traps = S((r) => r.branch.trapDmg + (r.moves.pin?.dmg ?? 0)) / all, trod = m((r) => r.branch.traps), prey = S((r) => r.branch.preyDmg) / all;
      out.push(`| ${n} | 陷阱加扎深占伤害 ${pct(traps)}（扎深 ${pct(S((r) => r.moves.pin?.dmg ?? 0) / all)}），踩响 ${trod.toFixed(1)}，猎物吃到 ${pct(prey)} |`);
      need(`${n} 陷阱加扎深占伤害`, traps, 0.3); need(`${n} 每座踩响`, trod, 14); need(`${n} 猎物吃到的伤害`, prey, 0.45);
    }
  }
  console.log(out.join('\n'));
  return bad;
}
