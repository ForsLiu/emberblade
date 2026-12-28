// BACKLOG 274 (SPEC M9 验收 平衡 · 全程 and 三派玩法明显不同): the 魔法师's three branches, for `npm run balance -- playthrough
// --cls mage --branch all`: what each one's core has to show in every dungeon after 拜师. The lines shared with the 枪手 (apart from
// every other branch, the minutes next to the 剑士's, no boss falls at once) are playthroughM8.ts `besideOthers`.
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { rowsOf, type M8Runs } from './playthroughM8';
import type { Row } from './playthrough';

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0), pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const KINDS = ['steam', 'shatter', 'overload'] as const, KIND = { steam: '蒸汽', shatter: '冻裂', overload: '过载' };

/** Prints the table; returns what fails, one line each. */
export function m9Core(rs: M8Runs): string[] {
  const bad: string[] = [], out: string[] = ['\n魔法师三派的核心（拜师以后到觉醒后那一趟，每座平均）', '| 派 | 核心 |', '|---|---|'];
  const need = (what: string, x: number, lo: number): void => { if (!(x >= lo)) bad.push(`${what} ${x.toFixed(2)}，要 ≥ ${lo}`); };
  for (const { branch: b, runs } of rs) {
    const l = rowsOf(runs), n = DEFAULT_DATA.branches[b as BranchId].name, S = (f: (r: Row) => number): number => sum(l.map(f)), m = (f: (r: Row) => number): number => S(f) / l.length, all = S((r) => r.dmgDealt);
    if (b === 'element') {
      const each = KINDS.map((k) => S((r) => r.branch.reacts[k])), reacts = sum(each) / l.length, chains = m((r) => r.branch.chains);
      out.push(`| ${n} | 反应 ${reacts.toFixed(1)}（${KINDS.map((k, i) => `${KIND[k]} ${pct(each[i] / sum(each))}`).join('，')}），连锁 ${chains.toFixed(1)} |`);
      need(`${n} 每座反应`, reacts, 25); need(`${n} 每座连锁`, chains, 6); KINDS.forEach((k, i) => need(`${n} ${KIND[k]}占反应`, each[i] / sum(each), 0.15));
    }
    if (b === 'summon') {
      // (of what the lines took off, the share of the sweeping blows, each × `sweep`: as near as the counts tell, as ch1Report.mjs)
      const k = DEFAULT_DATA.branches.summon.core!.bond!.sweep, a = S((r) => r.branch.sweepHits), h = S((r) => r.branch.lineHits), swept = (a * k) / (a * k + h - a);
      const spirits = S((r) => r.branch.spiritT) / S((r) => r.branch.fightT), line = (S((r) => r.branch.lineDmg) + S((r) => (r.moves.trade?.dmg ?? 0) + (r.moves.chord?.dmg ?? 0))) / all /* 绷紧 is 替身's line and 共鸣爆发 (docs/CLASS.md) */, trades = m((r) => r.branch.trades);
      out.push(`| ${n} | 精灵 ${spirits.toFixed(2)} 只，线和绷紧占伤害 ${pct(line)}（替身 ${pct(S((r) => r.moves.trade?.dmg ?? 0) / all)}，共鸣爆发 ${pct(S((r) => r.moves.chord?.dmg ?? 0) / all)}），扫过去占线伤 ${pct(swept)}，替身 ${trades.toFixed(1)} |`);
      need(`${n} 精灵(只)`, spirits, 3); need(`${n} 线和绷紧占伤害`, line, 0.25); need(`${n} 扫过去占线伤`, swept, 0.4); need(`${n} 每座替身`, trades, 8);
    }
    if (b === 'chrono') {
      const past = S((r) => r.branch.echoDmg) / all, books = m((r) => r.branch.settles), owed = S((r) => r.branch.settleDmg) / all;
      out.push(`| ${n} | 旧我占伤害 ${pct(past)}，结账 ${books.toFixed(1)}，账上的占伤害 ${pct(owed)}，旧我放出 ${m((r) => r.branch.echoes).toFixed(1)} |`);
      need(`${n} 旧我占伤害`, past, 0.2); need(`${n} 每座结账`, books, 8); need(`${n} 账上占伤害`, owed, 0.25);
    }
  }
  console.log(out.join('\n'));
  return bad;
}
