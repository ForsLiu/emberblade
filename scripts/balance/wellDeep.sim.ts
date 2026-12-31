// BACKLOG 157 (SPEC M5.5 9.), `npm run balance -- well` part two: 捞星 and 探底 from the 已通关 save at Lv40, in the two
// outfits of the farm sim (outfit.ts: 满装 and 稀有), each branch `WELL_RUNS` runs (default 20, well seeds 2001 …), every
// run from the same save (the well's 史诗保底 count carries on from run to run). The walking bot (HP guard off) leaves
// 捞星 by `well.bot.dig` and goes down 探底 to `well.bot.abyss.maxFloor` or a fall. Prints the per-run and per-floor
// tables for reports/15-balance.md “M5.5 百星井”. 满装 捞星 plays twice as many. Checks: wellTable.ts `deepChecks`
// (BACKLOG 158); the hours from Lv40 to 50 printed only.
import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { save, hooks } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { fixSeed } from '../../src/logic/rng';
import type { WellMode } from '../../src/logic/wellGen';
import { loadSave } from './playthrough';
import { dress, OUT_NAME, OUTFITS } from './outfit';
import { wellRun } from './wellRun';
import { deepChecks, floorTable, lateTable, rankTable, runTable, type WellCell } from './wellTable';
import { BRANCHES, CLS } from '../cls';

const { PART, PARTS } = process.env;
const RUNS = Number(process.env.WELL_RUNS || 20);
const MODES: { m: WellMode; name: string; seed: number }[] = [{ m: 'dig', name: '捞星', seed: 2001 }, { m: 'abyss', name: '探底', seed: 3001 }];

it('well: 捞星 and 探底 at Lv40 (SPEC M5.5 9.)', () => {
  hooks.writeSave = () => {};
  const t0 = Date.now(), out: string[] = [], by = {} as Record<WellMode, WellCell[]>;
  for (const { m, name, seed } of MODES) {
    const cells: WellCell[] = [];
    for (const o of OUTFITS) for (const b of BRANCHES) {
      const name = `${m}-${o}-${b}`; if (PART && path.basename(PART) !== name) continue; const rows = (c: WellCell): void => { if (process.env.ROWS) for (const x of c.outs) console.log(`ROW ${m} ${o} ${b} ${x.end} ${x.d} ${(x.secs / x.went).toFixed(1)} ${(x.hurt / x.maxHp / x.went).toFixed(3)} ${x.epics}`); }; // `--rows`: every run, while tuning
      if (PARTS) { cells.push(deserialize(fs.readFileSync(path.join(PARTS, name)))); rows(cells[cells.length - 1]); continue; } // (BACKLOG 309)
      dress(b, o);
      const kept = JSON.stringify(save), c: WellCell = { label: OUT_NAME[o], branch: b, outs: [] };
      let pity = save.pity.well;
      for (let k = 0; k < RUNS * (m === 'dig' && (o === 'full' || CLS === 'mage' || CLS === 'assassin') ? 2 : 1); k++) // (满装 捞星 twice as many, BACKLOG 170: its shares are checked closely; a 魔法师's 稀有 too, BACKLOG 276: “one lost at the least” out of 20 is luck)
        { loadSave(kept); setBranch(b); save.pity.well = pity; c.outs.push(wellRun(m, seed + k)); pity = save.pity.well; }
      cells.push(c); rows(c);
    }
    if (PART) { if (cells.length) fs.writeFileSync(PART, serialize(cells[0])); continue; }
    by[m] = cells;
    out.push(runTable(`${name}（Lv40）`, cells), floorTable(`${name}（Lv40）`, cells), lateTable(name, cells));
  }
  if (PART) { fixSeed(null); setBranch(null); return; }
  out.push(rankTable('捞星', by.dig));
  fixSeed(null); setBranch(null);
  console.log([`\n捞星、探底（Lv40 已通关的存档，满装 / 稀有，走位机器人，不保血，每格 ${RUNS} 趟；${((Date.now() - t0) / 1000).toFixed(0)} 秒）`, ...out].join('\n'));
  const bad = deepChecks(by.dig, by.abyss, OUT_NAME.full, OUT_NAME.rare);
  if (bad.length) console.log('\x1b[31m' + bad.join('\n') + '\x1b[0m');
  expect(bad).toEqual([]);
});
