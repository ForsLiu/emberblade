// BACKLOG 139 (SPEC M5 验收·平衡, playthrough): the M5 lines on top of M4's, for `npm run balance -- playthrough --branch all`.
// - every seed has seen at least one 史诗 drop by the time 观星台's boss falls (the runs of the main line: the replays after
//   拜师 run on a copy of the save and are left out);
// - the three trips after the 觉醒 (审判庭地牢 once more, 星阶, 观星台): 完美格挡 ≥ 1.5 per trip, averaged over the three branches,
//   and ≥ 0.8 of the times 格挡 is pressed (BACKLOG 232: small monsters getting up are hit at once, fewer blows come);
// - 剑圣's 剑域 opens in that trip ≥ 0.7 × the other two branches' average.
import { expect } from 'vitest';
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { fellOut, LAKE_AFTER, type Row } from './playthrough';

/** The rows of one branch's playthroughs the M5 lines read (the shape playthrough.sim.ts keeps). */
export interface M5Result { branch: BranchId | null; all: Row[]; grind: Row[]; pickGrind: Row[]; rows2: Row[]; grind2: Row[]; lakeGrind: Row[]; after: Row[] }

const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
/** Every run of the main line for seed `s`, up to and including 观星台's first clear (the trip after the 觉醒 comes before it). */
const mainRows = (r: M5Result, s: number): Row[] => [r.all, r.grind, r.pickGrind, r.rows2, r.grind2, r.lakeGrind, r.after].flat().filter((x) => x.seed === s);
const name = (b: BranchId): string => DEFAULT_DATA.branches[b].name;

export function m5Table(rs: M5Result[], seeds: number[]): void {
  console.log('\nM5（普通整章：史诗、神器、保底；觉醒后那一趟的完美格挡和觉醒技开启）：');
  console.log('| 分支 | 到观星台为止史诗（平均 / 最少） | 其中保底给的 | 神器 | 第一把史诗在第几趟 | 完美格挡 / 趟 | 觉醒技开启 / 趟 |\n|---|---|---|---|---|---|---|');
  for (const r of rs) {
    if (!r.branch) continue;
    const ep = seeds.map((s) => mainRows(r, s).reduce((a, x) => a + x.loot.epics, 0));
    const pity = seeds.map((s) => mainRows(r, s).reduce((a, x) => a + x.loot.pity, 0)), art = seeds.map((s) => mainRows(r, s).reduce((a, x) => a + x.loot.artifacts, 0));
    // the order the runs were played in: the level before each run rises (ties keep their order in the list)
    const first = seeds.map((s) => { const xs = mainRows(r, s).sort((a, b) => a.lv0 - b.lv0); const i = xs.findIndex((x) => x.loot.epics > 0); return i < 0 ? NaN : i + 1; });
    console.log(`| ${name(r.branch)} | ${mean(ep).toFixed(2)} / ${Math.min(...ep)} | ${mean(pity).toFixed(2)} | ${mean(art).toFixed(2)} | ${mean(first.filter(Number.isFinite)).toFixed(1)} | ${mean(r.after.map((x) => x.guard.perfect)).toFixed(2)} | ${mean(r.after.map((x) => x.awake.opens)).toFixed(2)} |`);
  }
}

/** `guards`: the 完美格挡 lines too. */
export function checkM5(rs: M5Result[], seeds: number[], guards = true): void {
  const br = rs.filter((r) => r.branch);
  for (const r of br) {
    const tag = name(r.branch!) + ' ';
    for (const s of seeds) if (!fellOut(r.rows2.filter((x) => x.seed === s))) expect.soft(mainRows(r, s).reduce((a, x) => a + x.loot.epics, 0), `${tag}seed ${s}: ≥ 1 史诗 by 观星台's boss`).toBeGreaterThanOrEqual(1);
  }
  if (guards && br.length === 3) {
    const woke = (r: M5Result): Row[] => [...r.after, ...r.rows2.filter((x) => x.d > LAKE_AFTER)], sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
    const per = br.map((r) => mean(woke(r).map((x) => x.guard.perfect))), all = br.flatMap(woke), rate = sum(all.map((x) => x.guard.perfect)) / sum(all.map((x) => x.moves.guard?.uses ?? 0));
    console.log(`觉醒后三趟（重打审判庭地牢、星阶、观星台）的完美格挡，每趟：${br.map((r, i) => `${name(r.branch!)} ${per[i].toFixed(2)}`).join('，')}；三派平均 ${mean(per).toFixed(2)}；按下格挡的 ${(rate * 100).toFixed(0)}% 是完美格挡`);
    expect.soft(mean(per), '完美格挡 ≥ 1.5 per trip after the 觉醒, three-branch average').toBeGreaterThanOrEqual(1.5);
    expect.soft(rate, '格挡 pressed is a 完美格挡 ≥ 80% of the time').toBeGreaterThanOrEqual(0.8);
  }
  const saint = br.find((r) => r.branch === 'saint'), others = br.filter((r) => r.branch !== 'saint');
  if (!saint || !others.length) return;
  const opens = (r: M5Result): number => mean(r.after.map((x) => x.awake.opens)), o = mean(others.map(opens));
  console.log(`觉醒后那一趟的觉醒技开启：${br.map((r) => `${name(r.branch!)} ${opens(r).toFixed(2)}`).join('，')}；剑圣 / 另外两派平均 ${(opens(saint) / o).toFixed(2)}`);
  expect.soft(opens(saint), '剑圣 剑域 opens ≥ 0.7 × the other two branches’ average').toBeGreaterThanOrEqual(0.7 * o);
}
