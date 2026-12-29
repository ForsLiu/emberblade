// BACKLOG 157 (SPEC M5.5 9.): the tables of `npm run balance -- well` (wellRogue.sim.ts, wellDeep.sim.ts), one string each
// (the sim files run side by side, so a table is printed in one piece). The checks
// (SPEC M5.5 验收“平衡” well, BACKLOG 158) are `rogueChecks` and `deepChecks` at the end: what fails, one line each.
// - per floor (每层): runs that reached it, of those the share that went home there (撤离率), fell (陨落率), were engulfed
//   (被吞没率); seconds on it (the floors cleared), HP taken ÷ max HP (挨打), equipment by grade, 史诗 and materials per run;
// - per run (每趟): floors reached and cleared, how runs ended, why 捞星 went home, the bot's minutes and the estimate
//   (SPEC M5.5 百星井每层的数: × 1.3 and half a minute a floor), EXP, 史诗; 探底's record against the floors cleared;
// - 残光 (巡井): offered, taken, times they went off and their damage, by branch.
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { need } from '../../src/logic/level';
import { tierName } from '../../src/logic/text';
import type { WellOut } from './wellRun';
import { CLS } from '../cls';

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

/** Runs that never ended (the time limit, BACKLOG 159). */
function stuck(bad: string[], outs: WellOut[]): void { for (const x of outs) if (!x.end) bad.push(`种子 ${x.seed}：第 ${x.d} 层没走完`); }
const inside = (bad: string[], what: string, x: number, lo: number, hi: number): void => { if (!(x >= lo && x <= hi)) bad.push(`${what} ${f(x, 2)}，要 ${lo}–${hi}`); };
/** BACKLOG 229 (Q206): the 枪手 clears every room sooner than the 剑士: nine minutes at the least, by this estimate; ROADMAP's ten to twenty stay for people. */
const ROGUE_MIN = CLS === 'swordsman' ? 10 : 9;
/** 巡井: a finished run (all floors, home by the lamp) 10 (a 枪手's 9) to 20 estimated minutes per branch (its three moments together), at most half the runs fall; every 残光 offered, every one taken did something. */
export function rogueChecks(cells: WellCell[]): string[] {
  const bad: string[] = [], all = cells.flatMap((c) => c.outs);
  stuck(bad, all);
  for (const b of new Set(cells.map((c) => c.branch))) {
    const o = cells.filter((c) => c.branch === b).flatMap((c) => c.outs);
    inside(bad, `${BR(b)} 巡完的一趟估算（分钟）`, mean(o.filter((x) => x.end === 'home').map(estimate)), ROGUE_MIN, 20);
    inside(bad, `${BR(b)} 巡井陨落率`, o.filter((x) => x.end === 'fall').length / o.length, 0, 0.5); // a fall ends the run: at most one each
  }
  for (const [id, B] of Object.entries(DEFAULT_DATA.well.boons)) {
    if (B.branch && !cells.some((c) => c.branch === B.branch)) continue; // another class's (BACKLOG 224's six for the 枪手)
    if (!all.some((x) => x.offered.some((ids) => ids.includes(id)))) bad.push(`${B.name}：一次也没抽到`);
    if (all.some((x) => x.boons.includes(id)) && !all.some((x) => (x.tally[id]?.n ?? 0) > 0 || (x.tally[id]?.dmg ?? 0) > 0)) bad.push(`${B.name}：吸过，从没触发`);
  }
  return bad;
}
/** The 枪手's bots go on to floor 12 (BACKLOG 229, Q206; well.json `bot.dig.maxFloor`). */
const DIG_MAX = CLS === 'swordsman' ? 9 : 12;
/** And even so few of its 满装 runs are lost (Q206; 5 % until BACKLOG 230, Q208: no more than "not never"). Whether 捞星 is a risk at all is asked of 稀有, every class; a 魔法师's 10 % since BACKLOG 276, Q215. */
const LOST_MIN = CLS === 'swordsman' ? 0.1 : 0.025, LOST_RARE = CLS === 'mage' ? 0.1 : 0.15;
/** BACKLOG 280 (Q221): the 史诗 a run of a 魔法师's branch that never lost the bag may bring, of the other branches' mean. */
const SAFE_EPICS = 0.9;
/** BACKLOG 245: 2 of 发条师's 40 满装 runs; how many times deeper the deepest branch may go. */
const CLOCK_LOST = 0.05, DEEP_MAX = 1.6;
/** 捞星 (满装 over the three branches: home from floor 5–9, ≥ 60 % home, 吞没 + 陨落 ≥ 10 %, a run that got out 10–20 min; 稀有 reaches floor 3 on average, over the three too) and 探底 (floors 1–5 quicker than 11–15; the record = the floors cleared). `full`, `rare`: the cells' labels. */
export function deepChecks(dig: WellCell[], abyss: WellCell[], full: string, rare: string): string[] {
  const bad: string[] = [], o = dig.filter((c) => c.label === full).flatMap((c) => c.outs), home = o.filter((x) => x.end === 'home');
  stuck(bad, [...dig, ...abyss].flatMap((c) => c.outs));
  inside(bad, '捞星满装撤出层数', mean(home.map((x) => x.d)), 5, DIG_MAX);
  inside(bad, '捞星满装撤离率', home.length / o.length, 0.6, 1);
  inside(bad, '捞星满装被吞没加陨落', o.filter((x) => x.end === 'fall' || x.end === 'fog').length / o.length, LOST_MIN, 1);
  // BACKLOG 230 (Q208): who has just finished the story (稀有) does lose the bag now and then, on every branch
  const lost = (os: WellOut[]): number => os.filter((x) => x.end === 'fall' || x.end === 'fog').length, poor = dig.filter((c) => c.label === rare), po = poor.flatMap((c) => c.outs);
  inside(bad, '捞星稀有被吞没加陨落', lost(po) / po.length, LOST_RARE, 1);
  // BACKLOG 280 (Q221): 奇术师 loses about one in twenty, none in 40 is luck; a 魔法师's branch that lost none may just not be safe and rich too: driven out every time, with fewer 史诗 than the others
  for (const c of poor) if (!lost(c.outs)) {
    const far = c.outs.filter((x) => x.why === 'floor' || x.end === null).length, got = mean(c.outs.map((x) => x.epics)), rest = mean(poor.filter((x) => x !== c).map((x) => mean(x.outs.map((y) => y.epics))));
    if (CLS !== 'mage') bad.push(`捞星稀有（${BR(c.branch)}）：一趟也没被吞没或陨落`);
    else if (far || got > SAFE_EPICS * rest) bad.push(`捞星稀有（${BR(c.branch)}）：一趟也没被吞没或陨落，${far} 趟下到头，每趟史诗 ${f(got, 2)}，另两派 ${f(rest, 2)}`);
  }
  inside(bad, '捞星满装撤出来的一趟估算（分钟）', mean(home.map(estimate)), 10, 20);
  // BACKLOG 170: no branch leaves much earlier than the others; 稀有 and 满装 together the letters say something again (well.json `rank`)
  for (const c of dig.filter((x) => x.label === full)) inside(bad, `捞星满装撤出层数（${BR(c.branch)}）`, mean(c.outs.filter((x) => x.end === 'home').map((x) => x.d)), 4.5, DIG_MAX);
  const got = dig.flatMap((c) => c.outs).filter((x) => x.end === 'home').map((x) => x.rank);
  inside(bad, '捞星回镇的评级里 SSS 的份', got.filter((x) => x === 'SSS').length / got.length, 0, 0.4);
  inside(bad, '捞星回镇出现过几种评级', new Set(got).size, 4, 6); if (!got.includes('C')) bad.push('捞星回镇：最低一档 C 没有人拿');
  inside(bad, '捞星稀有到第几层', mean(dig.filter((x) => x.label === rare).flatMap((c) => c.outs).map((x) => x.d)), 3, Infinity);
  // BACKLOG 245 (SPEC M9 3.): 发条师 in full gear does lose the bag now and then; none of the 枪手's branches goes far deeper than another
  const clock = dig.find((c) => c.label === full && c.branch === 'clock'); if (clock && lost(clock.outs) < (clock.outs.length * CLOCK_LOST)) bad.push(`捞星满装（发条师）：丢袋子 ${lost(clock.outs)} / ${clock.outs.length} 趟，不到 ${pct(CLOCK_LOST)}`);
  if (CLS === 'gunner') { const deep = abyss.filter((c) => c.label === full).map((c) => mean(c.outs.map((x) => x.d))); inside(bad, '探底满装最深一派 ÷ 最浅一派', Math.max(...deep) / Math.min(...deep), 1, DEEP_MAX); }
  const a = abyss.flatMap((c) => c.outs), secs = (lo: number, hi: number): number => mean(a.flatMap((x) => x.floors.filter((y) => y.d >= lo && y.d <= hi && (y.end === 'down' || y.end === 'home')).map((y) => y.time)));
  // BACKLOG 170: floor 7 no cliff after floor 5; a 满装 run brings a 史诗 nearly every time
  const pain = (d: number): number => mean(a.flatMap((x) => x.floors.filter((y) => y.d === d).map((y) => y.hurt / x.maxHp))), p5 = pain(5), p7 = pain(7);
  if (!(p7 <= p5 * 2)) bad.push(`探底第 7 层挨打 ${f(p7, 2)}，超过第 5 层 ${f(p5, 2)} 的 2 倍`);
  inside(bad, '探底满装每趟史诗', mean(abyss.filter((c) => c.label === full).flatMap((c) => c.outs).map((x) => x.epics)), 0.9, Infinity);
  const near = secs(1, 5), far = secs(11, 15);
  if (Number.isFinite(far) && !(near < far)) bad.push(`探底前 5 层每层 ${f(near)} 秒，不比第 11–15 层的 ${f(far)} 秒短`);
  for (const x of a) if (x.best !== x.cleared) bad.push(`探底种子 ${x.seed}：记录 ${x.best} ≠ 打完的 ${x.cleared}`);
  return bad;
}
/** BACKLOG 170: the result's letters of the runs that came home, and what they go by (seconds and HP taken ÷ max HP a floor). */
export function rankTable(title: string, cells: WellCell[]): string {
  const L = ['SSS', 'SS', 'S', 'A', 'B', 'C'], out = [`\n${title}从井灯回镇的评级（\`well.json\` 的 \`rank\`：每层平均用时和挨打，取差的那个）`, `| 派 | 存档 | 回镇 | ${L.join(' | ')} | 每层用时(秒) | 每层挨打 |`, '|---|---|---|' + L.map(() => '---|').join('') + '---|---|'];
  const row = (b: string, l: string, o: WellOut[]): string => `| ${b} | ${l} | ${o.length} | ${L.map((g) => o.filter((x) => x.rank === g).length).join(' | ')} | ${f(mean(o.map((x) => x.secs / x.went)))} | ${pct(mean(o.map((x) => x.hurt / x.maxHp / x.went)))} |`;
  const home = (c: WellCell): WellOut[] => c.outs.filter((x) => x.end === 'home');
  for (const c of cells) out.push(row(BR(c.branch), c.label, home(c)));
  out.push(row('合计', '—', cells.flatMap(home)));
  return out.join('\n');
}
/** Printed only: a person's hours from Lv40 to the cap at each cell's EXP per estimated minute (as the save is at Lv40, runs that fell included). */
export function lateTable(title: string, cells: WellCell[]): string {
  let sum = 0; for (let l = DEFAULT_DATA.growth.exp.late.from; l < DEFAULT_DATA.growth.maxLv; l++) sum += need(l);
  const out = [`\n${title}：Lv${DEFAULT_DATA.growth.exp.late.from} 练到 Lv${DEFAULT_DATA.growth.maxLv} 的估算（共 ${sum} 经验；目标真人约 3 小时，不卡门槛）`, '| 派 | 存档 | 经验/估算的每分钟 | 小时 |', '|---|---|---|---|'];
  for (const c of cells) { const per = c.outs.reduce((a, x) => a + x.exp, 0) / c.outs.reduce((a, x) => a + estimate(x), 0); out.push(`| ${BR(c.branch)} | ${c.label} | ${f(per, 0)} | ${f(sum / per / 60)} |`); }
  return out.join('\n');
}
