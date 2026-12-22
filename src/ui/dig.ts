// 捞星's panels (BACKLOG 155, docs/STORY.md 结算（百星井）, 陨落和被夜雾吞没, docs/ART.md 界面“结算（百星井，M5.5）”):
// the 陨落 panel's extra line and the 夜雾 one (夜雾漫上来了。 / 袋子留在了井里。 / 回落星镇), the result's loot column
// (the bag's small picture by its title when it came home; dimmed with 袋子丢在了第 {层数} 层。 when it was lost), and the
// pause menu's question before 回落星镇 (or 返回标题) leaves a bag that holds something in the well.
import { game } from '../logic/state';
import { TIER_COL } from '../logic/consts';
import { TXT, fill } from '../logic/text';
import { bagMatRows, bagSize, digging } from '../logic/dig';
import { bagCanvas } from '../render/digFx';
import type { WellRun } from '../logic/well';
import { $ } from './dom';

/** The 陨落 panel in the well: 捞星 adds 袋子留在了井里。; the 夜雾 one has its own title and no thing forgotten. Returns whether it is the 夜雾's. */
export function digOverPanel(): boolean {
  const w = game.well, fog = w?.end === 'fog', bag = $('oBag');
  bag.hidden = !digging(w); bag.textContent = TXT.well.bagLeft;
  $('oForgot').hidden = fog;
  if (fog) $('oTitle').textContent = TXT.well.fogTitle;
  return fog;
}

/** The result's loot column for a well run (call after the column is filled): 捞星's bag picture or the lost bag. */
export function digResult(r: WellRun | null): void {
  const box = $('rLoot'), title = $('rLootTitle'), lost = digging(r) && r.bagGone === 'lost';
  box.classList.toggle('lost', lost); title.classList.toggle('lost', lost);
  title.querySelector('canvas')?.remove();
  if (!digging(r)) return;
  // the bag's materials after the pieces (BACKLOG 161b): pieces and counts together are 带出来{件数}件
  const mats = bagMatRows(r); if (mats.length) box.querySelector('li.none')?.remove();
  for (const m of mats) { const row = document.createElement('li'); row.className = 'mat'; row.textContent = fill(TXT.mat, { 材料名: TXT.mats[m.grade], 数量: m.n }); row.style.color = TIER_COL[m.grade] ?? ''; box.append(row); }
  if (!lost) { title.prepend(bagCanvas()); return; }
  const li = document.createElement('li'); li.className = 'bagLost'; li.textContent = fill(TXT.well.digLost, { 层数: r.d });
  box.querySelector('li.none')?.remove();
  box.prepend(li);
}

/** Where the pause menu was going when it asked: 回落星镇 or 返回标题. */
let then: 'town' | 'title' = 'town';
/**
 * The pause menu's way out of a 捞星 run with something in the bag: asks first (袋子会留在井里。真走？ 走 / 留下) and
 * returns true; false when there is nothing to ask (any other run, an empty bag).
 */
export function askBag(to: 'town' | 'title', show: (id: string) => void): boolean {
  const w = game.well;
  if (game.mode !== 'pause' || !digging(w) || w.end || !bagSize(w)) return false;
  then = to;
  $('wqText').textContent = TXT.well.quitAsk; $('wqGo').textContent = TXT.well.quitGo; $('wqStay').textContent = TXT.well.quitStay;
  show('ovWellQuit');
  return true;
}
/** 走: where the pause menu was going. */
export const quitTo = (): 'town' | 'title' => then;
