// BACKLOG 213 (SPEC M8 验收 平衡 · 第一章): chapter 1 of one seed, once for the class (nothing before 拜师 knows the branch), then
// 发条矿场 and 黄铜大厅 again with each master from a copy of the save, as `playthrough` does for one branch. What the checks read of it.
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { bot } from '../../src/logic/bot';
import { inp } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { fixSeed } from '../../src/logic/rng';
import { trainData } from '../../src/logic/train';
import { bestGear, CH1, firstClear, loadSave, MAX_GRIND, play, REPLAY, type Row } from './playthrough';
import { CLS } from '../cls';

/** `rows`: the first clears; `extra`: the replays for a level; `after`: per branch, the two after 拜师; `picked`: the save right after 拜师 (no branch in it yet). */
export interface Ch1 { seed: number; rows: Row[]; extra: Row[]; pickLv: number; after: Partial<Record<BranchId, Row[]>>; picked: string }

export function chapterOne(seed: number, branches: readonly BranchId[]): Ch1 {
  hooks.writeSave = () => {};
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(CLS)); for (const k in inp.held) inp.held[k] = false;
  bot.guard = false; setBranch(null);
  const out: Ch1 = { seed, rows: [], extra: [], pickLv: NaN, after: {}, picked: '' };
  for (const d of CH1) { const r = firstClear(seed, d, out.extra); out.rows.push(r); if (!r.ok) return out; bestGear(); }
  for (let k = 1; save.lv < trainData().pick.lv && k <= MAX_GRIND; k++) { out.extra.push(play(seed, CH1[CH1.length - 1], 40 + k)); bestGear(); }
  if (save.lv < trainData().pick.lv) return out;
  out.pickLv = save.lv; save.uses = {}; out.picked = JSON.stringify(save);
  for (const b of branches) {
    loadSave(out.picked); setBranch(b); save.uses = {};
    out.after[b] = REPLAY.map((d) => { const r = play(seed, d, 50); bestGear(); return r; });
  }
  bot.guard = true; fixSeed(null); setBranch(null);
  return out;
}
