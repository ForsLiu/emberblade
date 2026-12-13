// I and K (BACKLOG 82, logic/panels.ts): the equipment panel (ui/equip.ts) and the skill panel, from 落星镇, a fight or
// the pause menu. In a fight the game stays paused while one is open. The skill panel is the skill page (ui/skillPage.ts,
// BACKLOG 84).
import { game } from '../logic/state';
import { releaseAll } from '../logic/input';
import { closedMode, panelFrom, panelKey, panelMode, type PanelBack, type PanelId } from '../logic/panels';
import { ui } from './uiState';
import { hideOv, showOv } from './overlays';
import { showEquip } from './equip';
import { renderSkillPage } from './skillPage';


/** Opens panel `id`; `back` is where closing goes (a fight is paused meanwhile). */
export function openPanel(id: PanelId, back: PanelBack): void {
  if (back !== 'town') releaseAll();
  game.mode = panelMode(back); ui.panel = { id, back };
  if (id === 'equip') showEquip(); else { renderSkillPage(); showOv('ovSkills'); }
}
/** Opens panel `id` from wherever the game is now (the 落星镇 and pause menu buttons); false when it cannot open here. */
export function openPanelHere(id: PanelId): boolean {
  const back = ui.panel?.back ?? panelFrom(game.mode, ui.curOv);
  if (!back) return false;
  openPanel(id, back); return true;
}

/** Closes the open panel: back to the fight, the pause menu or 落星镇 (`toTown` refreshes its words). */
export function closePanel(toTown: () => void): void {
  const o = ui.panel; if (!o) return;
  ui.panel = null; game.mode = closedMode(o.back);
  if (o.back === 'town') toTown();
  else if (o.back === 'pause') showOv('ovPause');
  else hideOv(); // no overlay: the fight goes on
}

/** I, K and Esc while a panel is open or can open; true when the key was used. */
export function panelKeyDown(code: string, toTown: () => void): boolean {
  const a = panelKey(code, { mode: game.mode, ov: ui.curOv, open: ui.panel });
  if (!a) return false;
  if (a.do === 'close') closePanel(toTown); else openPanel(a.id, a.back);
  return true;
}
