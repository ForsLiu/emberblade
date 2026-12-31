// BACKLOG 157 (SPEC M5.5 9.), `npm run balance -- well` part one: 巡井. For each branch, one first playthrough (seeds
// `SNAP_SEEDS`: the 剑士 1 to 5, BACKLOG 314: one save alone says more of its gear than of the branch; the others 1; playthrough.ts) gives the saves of three moments — right after 拜师, after 星塔's first clear,
// after 星阶's — and from each a copy of the save goes down 巡井 `WELL_RUNS` times (default 20, well seeds 1001 …): the
// walking bot with the HP guard off, 残光 by its likes (`well.bot.boons`). Prints the per-floor and per-run tables and the
// 残光 for reports/15-balance.md “M5.5 百星井”. Checks: wellTable.ts `rogueChecks`
// (BACKLOG 158).
import fs from 'node:fs';
import path from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { expect, it } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, save, hooks } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { fixSeed } from '../../src/logic/rng';
import { loadSave, playthrough } from './playthrough';
import { wellRun } from './wellRun';
import { boonTable, floorTable, rogueChecks, runTable, type WellCell } from './wellTable';
import { BRANCHES, CLS } from '../cls';

const RUNS = Number(process.env.WELL_RUNS || 20), SNAP_SEEDS = (process.env.SNAP_SEEDS || (CLS === 'swordsman' ? '1,2,3,4,5' : '1')).split(',').map(Number);
const at = (name: string): number => DEFAULT_DATA.dungeons.findIndex((d) => d.name === name);
const MOMENTS = [{ key: 'pick', name: '拜完师', d: -1 }, { key: 'tower', name: '打完星塔', d: at('星塔') }, { key: 'steps', name: '打完星阶', d: at('星阶') }];

it('well: 巡井 from three moments (SPEC M5.5 9.)', () => {
  hooks.writeSave = () => {};
  const t0 = Date.now(), cells: WellCell[] = [], lvs: string[] = [];
  for (const b of BRANCHES) for (const s of SNAP_SEEDS) {
    const { PART, PARTS } = process.env, name = `${b}-${s}`; if (PART && path.basename(PART) !== name) continue;
    if (PARTS) { const p = deserialize(fs.readFileSync(path.join(PARTS, name))) as { cells: WellCell[]; lvs: string[] }; cells.push(...p.cells); lvs.push(...p.lvs); continue; }
    const snaps: Record<string, string> = {};
    const p = playthrough(s, b, { snap: (d) => { for (const m of MOMENTS) if (m.d === d) snaps[m.key] = JSON.stringify(save); } });
    snaps.pick = p.ch2Save;
    for (const m of MOMENTS) {
      if (!snaps[m.key]) { lvs.push(`${DEFAULT_DATA.branches[b].name} ${m.name}：种子 ${s} 的整章没走到这一刻`); continue; }
      const c: WellCell = { label: SNAP_SEEDS.length > 1 ? `${m.name}（存档 ${s}）` : m.name, branch: b, outs: [] };
      for (let k = 0; k < RUNS; k++) { W.D = clone(DEFAULT_DATA); loadSave(snaps[m.key]); setBranch(b); c.outs.push(wellRun('rogue', 1001 + k)); }
      lvs.push(`${DEFAULT_DATA.branches[b].name} ${c.label}：Lv${c.outs[0]?.lv0.toFixed(2)}`);
      cells.push(c);
    }
    if (PART) { fixSeed(null); setBranch(null); fs.writeFileSync(PART, serialize({ cells, lvs })); return; }
  }
  fixSeed(null); setBranch(null);
  console.log([`\n巡井（走位机器人，不保血；整章种子 ${SNAP_SEEDS.join('、')} 的三个时刻的存档副本，每格 ${RUNS} 趟，井的种子 1001 起；${((Date.now() - t0) / 1000).toFixed(0)} 秒）`, lvs.join('；'),
    runTable('巡井', cells), floorTable('巡井', cells), boonTable(cells)].join('\n'));
  expect(cells.length, lvs.join('；')).toBe(BRANCHES.length * SNAP_SEEDS.length * MOMENTS.length); // every branch at every moment (BACKLOG 159)
  const bad = rogueChecks(cells);
  if (bad.length) console.log('\x1b[31m' + bad.join('\n') + '\x1b[0m');
  expect(bad).toEqual([]);
});
