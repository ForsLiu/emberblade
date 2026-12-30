// BACKLOG 307 (SPEC M10 验收 三派玩法明显不同): the 刺客's three branches, for `npm run balance -- playthrough --cls assassin --branch all`: what each one's core has
// to show in every dungeon after 拜师, as playthroughM9.ts for the 魔法师. Apart from every other branch, the minutes next to the 剑士's: playthroughM8.ts `besideOthers`.
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { rowsOf, type M8Runs } from './playthroughM8';
import type { Row } from './playthrough';

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0), pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

/** Prints the table; returns what fails, one line each. */
export function m10Core(rs: M8Runs): string[] {
  const bad: string[] = [], out: string[] = ['\n刺客三派的核心（拜师以后到觉醒后那一趟，每座平均）', '| 派 | 核心 |', '|---|---|'];
  const need = (what: string, x: number, lo: number): void => { if (!(x >= lo)) bad.push(`${what} ${x.toFixed(2)}，要 ≥ ${lo}`); };
  for (const { branch: b, runs } of rs) {
    const l = rowsOf(runs), n = DEFAULT_DATA.branches[b as BranchId].name, S = (f: (r: Row) => number): number => sum(l.map(f)), m = (f: (r: Row) => number): number => S(f) / l.length, all = S((r) => r.dmgDealt), of = (k: string): number => S((r) => r.moves[k]?.dmg ?? 0);
    if (b === 'raven') {
      const hits = S((r) => r.branch.backHits) / S((r) => r.direct.hits), dmg = S((r) => r.branch.backDmg) / all, jumps = m((r) => r.branch.jumps);
      out.push(`| ${n} | 背刺占打中的 ${pct(hits)}，占伤害 ${pct(dmg)}，跳影印 ${jumps.toFixed(1)} |`);
      need(`${n} 背刺占打中的`, hits, 0.3); need(`${n} 背刺占伤害`, dmg, 0.6); need(`${n} 每座跳影印`, jumps, 8);
    }
    if (b === 'venom') {
      const share = (S((r) => r.branch.dotDmg) + of('detonate')) / all, has = (k: string): Row[] => l.filter((r) => r.moves[k]?.uses), three = has('acid') /* from the third sort on: before 王道关 there are two to be had */, five = has('rend') /* all five */, kinds = sum(three.map((r) => r.branch.kinds)) / sum(three.map((r) => r.branch.snapped)), fulls = sum(five.map((r) => r.branch.fulls)) / five.length;
      out.push(`| ${n} | 持续掉血加引爆占伤害 ${pct(share)}（引爆 ${pct(of('detonate') / all)}），引爆时 ${kinds.toFixed(2)} 种，凑满五种 ${fulls.toFixed(1)}，引爆 ${m((r) => r.branch.detonates).toFixed(1)} 次 |`);
      need(`${n} 持续掉血加引爆占伤害`, share, 0.45); need(`${n} 引爆时的种数`, kinds, 3); need(`${n} 每座凑满五种`, fulls, 4);
    }
    if (b === 'hunter') {
      const share = (S((r) => r.branch.trapDmg) + of('pin')) / all, traps = m((r) => r.branch.traps), prey = S((r) => r.branch.preyDmg) / all;
      out.push(`| ${n} | 陷阱加扎深占伤害 ${pct(share)}（扎深 ${pct(of('pin') / all)}），踩响 ${traps.toFixed(1)}，猎物吃到的伤害 ${pct(prey)} |`);
      need(`${n} 陷阱加扎深占伤害`, share, 0.3); need(`${n} 每座踩响`, traps, 14); need(`${n} 猎物吃到的伤害`, prey, 0.45);
    }
  }
  console.log(out.join('\n'));
  return bad;
}
