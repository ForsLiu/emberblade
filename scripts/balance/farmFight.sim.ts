// BACKLOG 139 (SPEC M5 11., 验收“平衡” farm), `npm run balance -- farm` part two: the real fight. From the 已通关 save
// (tests/fixtures/ch2end.json: Lv40, the Lv40 rares worn, weapon +8) each branch gets its own two sets (防具 5 + 首饰 3) and
// both of its own 史诗 (at the fixture weapon's +), dresses by the bots' rule (logic/botGear: the higher 史诗, the sets), and
// the walking bot with the HP guard OFF (real falls; a fall means 再来, counted) plays 星阶 and 观星台 on 冒险 and 王者,
// FARM_TRIPS times each (default 20, fixed seeds). Nothing it picks up is worn: the bag goes back after every trip; the
// 保底 count carries on from trip to trip (save.pity, per 难度).
// Checks: 王者 ≤ 300 s per trip on average (falls included), 冒险 ≤ 240 s, falls ≤ 1.0 per trip on average. Recorded:
// 史诗 and 神器 per trip, how often the 保底 gave the 史诗. Prints the table for reports/15-balance.md "M5（整章和刷图）".
import { expect, it } from 'vitest';
import fs from 'node:fs';
import { BRANCH_IDS, clone, DEFAULT_DATA, type BranchId, type DiffId, type Equip } from '../../src/logic/data';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { bot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { play, type Row } from './playthrough';

const TRIPS = Number(process.env.FARM_TRIPS || 20);
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const EQ = DEFAULT_DATA.equipment as Equip[];
const DUNGEONS = ['星阶', '观星台'].map((n) => DEFAULT_DATA.dungeons.findIndex((d) => d.name === n));
const DIFFS: DiffId[] = ['adventure', 'king'];
/** SPEC M5 验收·平衡: the mean seconds per trip, falls included. */
const MAX_TIME: Partial<Record<DiffId, number>> = { adventure: 240, king: 300 };
const MAX_FALLS = 1;
const BR: Record<BranchId, string> = { blood: '血刃', rune: '灵阵师', saint: '剑圣' };
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** The 已通关 save as branch `b`, its own sets and 史诗 in the bag and dressed by the bots' rule; returns what is worn. */
function dress(b: BranchId): string {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(FIXTURE));
  fixSave(); setBranch(b);
  const plus = save.bag[save.worn.weapon]?.lv ?? 0;
  const own = EQ.map((q, i) => ((q.tier === 4 && q.branch === b) || (q.set && DEFAULT_DATA.sets[q.set]?.branch === b) ? i : -1)).filter((i) => i >= 0);
  for (const id of own) save.bag.push({ id, lv: EQ[id].slot === 'weapon' ? plus : 0, fails: 0, new: false, lock: false });
  botWear();
  return Object.values(save.worn).filter((i) => i >= 0).map((i) => EQ[save.bag[i].id]).filter((q) => q.tier >= 3).map((q) => q.name).join('、');
}

interface Cell { b: BranchId; d: number; diff: DiffId; rows: Row[] }

it('farm: Lv40 trips on 冒险 and 王者 (SPEC M5 验收·平衡)', () => {
  hooks.writeSave = () => {};
  const cells: Cell[] = [], worn: Record<string, string> = {};
  for (const b of BRANCH_IDS) {
    worn[b] = dress(b);
    for (const k in inp.held) inp.held[k] = false;
    bot.guard = false;
    const n0 = save.bag.length;
    for (const d of DUNGEONS) for (const diff of DIFFS) {
      const c: Cell = { b, d, diff, rows: [] };
      for (let t = 0; t < TRIPS; t++) {
        c.rows.push(play(t + 1, d, 80 + DIFFS.indexOf(diff), { diff, regear: false }));
        save.bag.length = n0; // nothing picked up is kept (the worn pieces sit below n0)
      }
      cells.push(c);
    }
    bot.guard = true; fixSeed(null); setBranch(null);
  }
  console.log(`\n刷图（Lv40，走位机器人，不保血；同档稀有 + 本派专属两套 + 专属史诗；每格 ${TRIPS} 趟，固定种子）`);
  for (const b of BRANCH_IDS) console.log(`${BR[b]}穿着：${worn[b]}`);
  console.log('| 派 | 地下城 | 难度 | 每趟(秒，含陨落) | 单次通关(秒) | 陨落/趟 | 没打通 | 史诗/趟 | 其中保底给的 | 神器/趟 | 保底触发（趟） |\n|---|---|---|---|---|---|---|---|---|---|---|');
  const bad: string[] = [];
  for (const c of cells) {
    const name = DEFAULT_DATA.dungeons[c.d].name, dn = DEFAULT_DATA.difficulty[c.diff].name, r = c.rows, won = r.filter((x) => x.ok);
    const time = mean(r.map((x) => x.time)), falls = mean(r.map((x) => x.falls)), epics = mean(r.map((x) => x.loot.epics)), pity = r.filter((x) => x.loot.pity > 0).length;
    console.log(`| ${BR[c.b]} | ${name} | ${dn} | ${time.toFixed(1)} | ${mean(won.map((x) => x.clearTime)).toFixed(1)} | ${falls.toFixed(2)} | ${r.length - won.length} | ${epics.toFixed(2)} | ${mean(r.map((x) => x.loot.pity)).toFixed(2)} | ${mean(r.map((x) => x.loot.artifacts)).toFixed(2)} | ${pity} / ${r.length} |`);
    const tag = `${BR[c.b]} ${name} ${dn}`;
    if (won.length !== r.length) bad.push(`${tag}: ${r.length - won.length} 趟没打通`);
    if (time > MAX_TIME[c.diff]!) bad.push(`${tag}: 每趟 ${time.toFixed(1)} 秒 > ${MAX_TIME[c.diff]}`);
    if (falls > MAX_FALLS) bad.push(`${tag}: 陨落 ${falls.toFixed(2)} > ${MAX_FALLS}`);
  }
  if (bad.length) console.log('\x1b[31m' + bad.join('\n') + '\x1b[0m');
  expect(bad).toEqual([]);
});
