// Panel keys (BACKLOG 82, docs/CLASS.md 技能栏·面板键): I opens the equipment panel, K the skill panel, in 落星镇, a
// dungeon, the 训练场 and the 修炼场. The same key again or Esc closes it. Opened in a fight it pauses the game and closing
// resumes it; opened from the pause menu it goes back to the pause menu; opened from 落星镇 it goes back to 落星镇.
import type { Mode } from './state';
import { isKey } from './keys';

export type PanelId = 'equip' | 'skills';
/** Where a panel goes back to when it closes. */
export type PanelBack = 'play' | 'pause' | 'town';
/** What the screen is showing now: the game mode, the overlay shown (null: none) and the panel open (null: none). */
export interface PanelCtx { mode: Mode; ov: string | null; open: { id: PanelId; back: PanelBack } | null }
export type PanelAct = { do: 'open'; id: PanelId; back: PanelBack } | { do: 'close'; back: PanelBack } | null;

const panelOf = (code: string): PanelId | null => (isKey(code, 'gear') ? 'equip' : isKey(code, 'skills') ? 'skills' : null);

/** Where a panel opened now would go back to, or null when no panel can open here (menus, results, story lines…). */
export function panelFrom(mode: Mode, ov: string | null): PanelBack | null {
  if (mode === 'play' && !ov) return 'play';
  if (mode === 'pause' && ov === 'ovPause') return 'pause';
  if (mode === 'title' && ov === 'ovTown') return 'town';
  return null;
}

/** What key `code` does (null: nothing here). With a panel open, its own key or Esc closes it and the other key switches. */
export function panelKey(code: string, c: PanelCtx): PanelAct {
  const id = panelOf(code);
  if (c.open) {
    if (code === 'Escape' || id === c.open.id) return { do: 'close', back: c.open.back };
    return id ? { do: 'open', id, back: c.open.back } : null;
  }
  if (!id) return null;
  const back = panelFrom(c.mode, c.ov);
  return back ? { do: 'open', id, back } : null;
}

/** The game mode while a panel that goes back to `back` is open: a fight stays paused, 落星镇 stays a menu. */
export const panelMode = (back: PanelBack): Mode => (back === 'town' ? 'title' : 'pause');
/** The game mode after closing it. */
export const closedMode = (back: PanelBack): Mode => (back === 'play' ? 'play' : back === 'pause' ? 'pause' : 'title');
