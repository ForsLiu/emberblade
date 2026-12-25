// BACKLOG 157 (SPEC M5.5 9., `npm run balance -- playthrough --branch all --rogue`): the 巡井 route through chapter 2,
// printed next to the replay route. From the save chapter 2 starts with (right after 拜师), every replay for a level (an
// entry level, or the 镜湖's) is one 巡井 instead (the walking bot down the well, 残光 by its likes); the replay it stands
// for is played on a copy of the save and thrown away, so the EXP of the two can be compared. `rogueRouteChecks`
// (BACKLOG 158): the lines of SPEC M5.5 验收“平衡”（巡井路线）.
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { lakeData } from '../../src/logic/lake';
import { FLOOR_MIN } from './wellTable';
import { CH2, fellOut, LAKE_AFTER, LAKE_MIN, TOWN_MIN, type Playthrough, type Row } from './playthrough';

const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const range = (xs: number[]): string => { const f = xs.filter(Number.isFinite); return f.length ? `${mean(f).toFixed(2)}（${Math.min(...f).toFixed(2)}–${Math.max(...f).toFixed(2)}）` : '—'; };
/** SPEC M5.5 百星井每层的数 (估算): a 巡井 is its bot time × 1.3 and half a minute per floor. */
const LAST2 = CH2[CH2.length - 1];
const isWell = (r: Row): boolean => r.d < 0;
const all2 = (p: Playthrough): Row[] => [...p.rows2, ...p.grind2, ...p.lakeGrind, ...p.after];
/** Estimated chapter 2 (minutes): dungeon runs × 1.3 + 1 minute each (SPEC M4), 巡井 × 1.3 + half a minute a floor, the town and the 镜湖. */
export const rogueEstimate = (p: Playthrough): number =>
  all2(p).reduce((a, r) => a + (r.time * 1.3) / 60 + (isWell(r) ? FLOOR_MIN * r.floor : 1), 0) + TOWN_MIN + LAKE_MIN;

export function rogueTable(rs: { branch: BranchId; runs: Playthrough[] }[], seeds: number[]): void {
  const out: string[] = ['\n第二章（巡井路线，`--rogue`：等级不够时跑一趟巡井、不重打；门槛见 SPEC M5.5 验收“平衡”）'];
  out.push('| 派 | 每座因等级跑巡井（平均 / 最多） | 合计巡井/趟（平均 / 最多） | 巡井一趟(秒) | 巡井陨落/趟 | 巡井到第几层 | 觉醒等级 | 打完观星台等级 | 估算第二章(分钟) | 巡井经验 ÷ 同时重打（平均 / 总和之比） | 没打完第二章 |');
  out.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const { branch, runs } of rs) {
    const per = runs.map((p) => p.grind2.length + p.lakeGrind.length), wells = runs.flatMap((p) => [...p.grind2, ...p.lakeGrind]);
    // per dungeon: the 巡井 run before its first clear for its entry level (and before the 镜湖 for 审判庭地牢)
    const perD = runs.flatMap((p) => p.rows2.map((r) => r.lvReplays + (r.d === LAKE_AFTER ? p.lakeGrind.length : 0)));
    const cmp = runs.flatMap((p) => p.cmp), ratio = mean(cmp.map((c) => c.well.exp / Math.max(1, c.replay.exp)));
    const sumRatio = cmp.reduce((a, c) => a + c.well.exp, 0) / Math.max(1, cmp.reduce((a, c) => a + c.replay.exp, 0));
    const ends = runs.map((p) => p.rows2.find((r) => r.d === LAST2 && r.ok)?.lv ?? NaN);
    out.push(`| ${DEFAULT_DATA.branches[branch].name} | ${mean(perD).toFixed(2)} / ${Math.max(0, ...perD)} | ${mean(per).toFixed(2)} / ${Math.max(0, ...per)} | ${mean(wells.map((r) => r.time)).toFixed(0)} | ${mean(wells.map((r) => r.falls)).toFixed(2)} | ${mean(wells.map((r) => r.floor)).toFixed(2)} | ${range(runs.map((p) => p.lakeLv))} | ${range(ends)} | ${range(runs.map(rogueEstimate))} | ${cmp.length ? `${ratio.toFixed(2)} / ${sumRatio.toFixed(2)}` : '—'} | ${runs.filter((_, i) => !Number.isFinite(ends[i])).length} / ${seeds.length} |`);
  }
  out.push(`（估算：地下城每趟 × 1.3 + 1 分钟，巡井每趟 × 1.3 + 每层 ${FLOOR_MIN} 分钟，落星镇和剧情 ${TOWN_MIN} 分钟、镜湖 ${LAKE_MIN} 分钟；觉醒要 Lv${lakeData().lv}。）`);
  out.push('\n巡井路线每一趟巡井（照打的顺序）\n| 派 | 种子 | 为了 | 之前等级 | 之后等级 | 用时(秒) | 到第几层 | 陨落 | 经验 | 同时重打那一座的经验 |\n|---|---|---|---|---|---|---|---|---|---|');
  for (const { branch, runs } of rs) runs.forEach((p, i) => {
    for (const c of p.cmp) {
      const why = c.goal < 0 ? `镜湖 Lv${lakeData().lv}` : `${DEFAULT_DATA.dungeons[c.goal].name} Lv${DEFAULT_DATA.dungeons[c.goal].lv}`;
      out.push(`| ${DEFAULT_DATA.branches[branch].name} | ${seeds[i]} | ${why} | ${c.well.lv0.toFixed(2)} | ${c.well.lv.toFixed(2)} | ${c.well.time.toFixed(0)} | ${c.well.floor} | ${c.well.falls} | ${c.well.exp} | ${c.replay.exp}（${c.replay.dungeon}） |`);
    }
  });
  console.log(out.join('\n'));
}

/**
 * SPEC M5.5 验收“平衡” 巡井路线 (BACKLOG 158): per seed at most 2 巡井 for one dungeon's level (or the 镜湖's), one that got home
 * from the last floor is always enough, ≤ 1.3 a dungeon and ≤ 2.5 a chapter on average (per branch); 觉醒 at its level, 观星台
 * done at Lv39–41 (every seed), the chapter 45–100 min, a 巡井's EXP 0.8–1.3 × the replay it stands for (averages). What fails, one line each.
 */
export function rogueRouteChecks(rs: { branch: BranchId; runs: Playthrough[] }[], seeds: number[]): string[] {
  let all3 = 0; const bad: string[] = [], floors = DEFAULT_DATA.well.rogue.floors;
  for (const { branch, runs } of rs) {
    const B = DEFAULT_DATA.branches[branch].name, need: number[][] = runs.map((p) => [...p.rows2.map((r) => r.lvReplays), p.lakeGrind.length].filter((n) => n > 0));
    runs.forEach((p, i) => {
      if (fellOut(p.rows2)) return; // counted below (BACKLOG 232)
      const tag = `${B} 种子 ${seeds[i]}`, end = p.rows2.find((r) => r.d === LAST2 && r.ok)?.lv ?? NaN;
      if (Math.max(0, ...need[i]) > 2) bad.push(`${tag}：同一座前跑了 ${Math.max(...need[i])} 趟巡井`);
      for (const c of p.cmp) { const want = c.goal < 0 ? lakeData().lv : DEFAULT_DATA.dungeons[c.goal].lv; if (c.well.floor === floors && !c.well.falls && c.well.lv < want) bad.push(`${tag}：巡完一趟还不够 Lv${want}（${c.well.lv.toFixed(2)}）`); }
      if (!(p.lakeLv >= lakeData().lv)) bad.push(`${tag}：觉醒时 ${p.lakeLv}`);
      if (!(end >= 39 && end <= 41)) bad.push(`${tag}：打完观星台 ${end}`);
    });
    const lost = runs.filter((p) => fellOut(p.rows2)).length; all3 += lost; if (lost > Math.floor(seeds.length / 20)) bad.push(`${B}：${lost} 个种子倒满 8 次没打通第二章`);
    // per dungeon that needed one at all
    const each = mean(need.flat()), all = mean(runs.map((p) => p.cmp.length)), est = mean(runs.map(rogueEstimate)), ratio = mean(runs.flatMap((p) => p.cmp.map((c) => c.well.exp / Math.max(1, c.replay.exp))));
    console.log(`${B}：要跑的那几座平均 ${each.toFixed(2)} 趟`);
    if (each > 1.3) bad.push(`${B}：每座平均 ${each.toFixed(2)} 趟 > 1.3`);
    if (all > 2.5) bad.push(`${B}：合计平均 ${all.toFixed(2)} 趟 > 2.5`);
    if (!(est >= 45 && est <= 100)) bad.push(`${B}：估算第二章 ${est.toFixed(1)} 分钟，要 45–100`);
    if (!(ratio >= 0.8 && ratio <= 1.3)) bad.push(`${B}：巡井经验 ÷ 同时重打 ${ratio.toFixed(2)}，要 0.8–1.3`);
  }
  if (all3 > 2) bad.push(`三派合计 ${all3} 个种子没打通第二章，最多 2 个`);
  return bad;
}
