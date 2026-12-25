// BACKLOG 213: one part of `npm run balance:ch1` (ch1.mjs splits the work over the processor's cores): chapter 1 for the
// seeds SEEDS, or (WELL=branch) 巡井 from the save right after 拜师 of seed 1; what came out goes to OUT as JSON.
import { it } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { W } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { chapterOne } from './ch1Rows';
import { loadSave } from './playthrough';
import { wellRun } from './wellRun';
import { BRANCHES } from '../cls';

const E = process.env;
it.skipIf(!E.OUT)('chapter 1, one part', () => {
  const seeds = E.SEEDS!.split(',').map(Number);
  if (!E.WELL) { fs.writeFileSync(E.OUT!, JSON.stringify(seeds.map((s) => chapterOne(s, BRANCHES)))); return; }
  const b = E.WELL as BranchId, from = chapterOne(1, []).picked;
  fs.writeFileSync(E.OUT!, JSON.stringify(seeds.map((k) => { W.D = clone(DEFAULT_DATA); loadSave(from); setBranch(b); const { trace: _, ...o } = wellRun('rogue', 1000 + k); return o; })));
});
