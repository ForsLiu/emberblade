// BACKLOG 157 (SPEC M5.5 9.): the tables of `npm run balance -- well` (wellRogue.sim.ts, wellDeep.sim.ts), one string each
// (the sim files run side by side, so a table is printed in one piece). Printed only: the checks come with BACKLOG 158.
// - per floor (每层): runs that reached it, of those the share that went home there (撤离率), fell (陨落率), were engulfed
//   (被吞没率); seconds on it (the floors cleared), HP taken ÷ max HP (挨打), equipment by grade, 史诗 and materials per run;
// - per run (每趟): floors reached and cleared, how runs ended, why 捞星 went home, the bot's minutes and the estimate
//   (SPEC M5.5 百星井每层的数: × 1.3 and half a minute a floor), EXP, 史诗; 探底's record against the floors cleared;
// - 残光 (巡井): offered, taken, times they went off and their damage, by branch.
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { tierName } from '../../src/logic/text';
import type { WellOut } from './wellRun';

export interface WellCell { label: string; branch: BranchId; outs: WellOut[] }
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const pct = (x: number): string => (Number.isFinite(x) ? `${(x * 100).toFixed(0)}%` : '—');
const f = (x: number, k = 1): string => (Number.isFinite(x) ? x.toFixed(k) : '—');
const BR = (b: BranchId): string => DEFAULT_DATA.branches[b].name;
const GRADES = [0, 1, 2, 3, 4].map((t) => tierName(t));
/** SPEC M5.5 百星井每层的数 (估算): the bot's time × 1.3 and half a minute per floor. */
export const FLOOR_MIN = 0.5;
export const estimate = (o: WellOut): number => (o.time * 1.3) / 60 + FLOOR_MIN * (o.d - o.start + 1);

/** Per floor, per branch: one row for each floor any run reached. */
export function floorTable(title: string, cells: WellCell[]): string {
  const out = [`\n${title}（按层；挨打 = 这一层受到的伤害 ÷ 最大生命；各品级掉落、材料是到过这一层的每趟平均）`, `| 派 | 存档 | 层 | 到过的趟数 | 撤离率 | 陨落率 | 被吞没率 | 用时(秒，打完的) | 挨打 | ${GRADES.join(' | ')} | 材料 |`, '|---|---|---|---|---|---|---|---|---|' + GRADES.map(() => '---|').join('') + '---|'];
  for (const c of cells) {
    const top = Math.max(0, ...c.outs.map((o) => o.d));
    for (let d = 1; d <= top; d++) {
      const at = c.outs.map((o) => ({ o, row: o.floors.find((x) => x.d === d) })).filter((x) => !!x.row) as { o: WellOut; row: WellOut['floors'][number] }[];
      if (!at.length) continue;
      const n = at.length, share = (how: string): number => at.filter((x) => x.row.end === how).length / n;
      const done = at.filter((x) => x.row.end === 'down' || x.row.end === 'home');
      const drops = GRADES.map((g) => f(mean(at.map((x) => x.row.drops[g] ?? 0)), 2));
      out.push(`| ${BR(c.branch)} | ${c.label} | ${d} | ${n} | ${pct(share('home'))} | ${pct(share('fall'))} | ${pct(share('fog'))} | ${f(mean(done.map((x) => x.row.time)))} | ${pct(mean(at.map((x) => x.row.hurt / x.o.maxHp)))} | ${drops.join(' | ')} | ${f(mean(at.map((x) => x.row.mats)), 2)} |`);
    }
  }
  return out.join('\n');
}

/** Per cell: how the runs went. `dig`: why the bot went home; `abyss`: the record against the floors cleared. */
export function runTable(title: string, cells: WellCell[]): string {
  const out = [`\n${title}（每趟）`, '| 派 | 存档 | 趟数 | 到第几层（平均 / 最深） | 打完几层 | 回镇 | 陨落 | 被吞没 | 超时 | 捞星撤的原因（层数 / 生命 / 夜雾） | 机器人(分钟) | 估算一趟(分钟) | 经验/趟 | 史诗/趟 | 探底记录 = 打完的最深层 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const c of cells) {
    const o = c.outs, n = o.length, cnt = (how: string | null): number => o.filter((x) => x.end === how).length, why = (w: string): number => o.filter((x) => x.why === w).length;
    const dig = o.some((x) => x.mode === 'dig'), abyss = o.some((x) => x.mode === 'abyss');
    out.push(`| ${BR(c.branch)} | ${c.label} | ${n} | ${f(mean(o.map((x) => x.d)), 2)} / ${Math.max(0, ...o.map((x) => x.d))} | ${f(mean(o.map((x) => x.cleared)), 2)} | ${cnt('home')} | ${cnt('fall')} | ${cnt('fog')} | ${cnt(null)} | ${dig ? `${why('floor')} / ${why('hp')} / ${why('fog')}` : '—'} | ${f(mean(o.map((x) => x.time / 60)))} | ${f(mean(o.map(estimate)))} | ${f(mean(o.map((x) => x.exp)), 0)} | ${f(mean(o.map((x) => x.epics)), 2)} | ${abyss ? `${o.filter((x) => x.best === x.cleared).length} / ${n}` : '—'} |`);
  }
  return out.join('\n');
}

/** 巡井's 残光 by branch over every run: offered (times among the three), taken, times they went off, their damage. */
export function boonTable(cells: WellCell[]): string {
  const out = ['\n巡井的残光（三个时刻合起来）', '| 派 | 残光 | 抽到 | 吸了 | 吸了的趟里平均触发 | 吸了的趟里平均伤害 |', '|---|---|---|---|---|---|'];
  const brs = [...new Set(cells.map((c) => c.branch))];
  for (const b of brs) {
    const o = cells.filter((c) => c.branch === b).flatMap((c) => c.outs);
    for (const id of Object.keys(DEFAULT_DATA.well.boons)) {
      const offered = o.reduce((a, x) => a + x.offered.filter((ids) => ids.includes(id)).length, 0), took = o.filter((x) => x.boons.includes(id));
      if (!offered && !took.length) continue;
      out.push(`| ${BR(b)} | ${DEFAULT_DATA.well.boons[id].name} | ${offered} | ${took.length} | ${f(mean(took.map((x) => x.tally[id]?.n ?? 0)))} | ${f(mean(took.map((x) => x.tally[id]?.dmg ?? 0)), 0)} |`);
    }
  }
  return out.join('\n');
}
