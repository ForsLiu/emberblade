// I and K (BACKLOG 82, logic/panels.ts): the equipment panel (ui/equip.ts) and the skill panel, from 落星镇, a fight or
// the pause menu. In a fight the game stays paused while one is open. The skill panel lists the skills the hero has now
// (key, name, Lv when the level is too low; the mouse on a name shows its info, ui/skillTip.ts) and the fixed-key moves.
import type { SkillKey } from '../logic/data';
import { game } from '../logic/state';
import { releaseAll } from '../logic/input';
import { closedMode, panelFrom, panelKey, panelMode, type PanelBack, type PanelId } from '../logic/panels';
import { knows, learnedSkills } from '../logic/absorb';
import { skillSpec } from '../logic/branch';
import { skillLv } from '../logic/level';
import { fill, TXT } from '../logic/text';
import { $ } from './dom';
import { ui } from './uiState';
import { hideOv, showOv } from './overlays';
import { showEquip } from './equip';

/** The panel open now and where it goes back to (null: none). Exposed for tests through __game. */
export const panel = { open: null as { id: PanelId; back: PanelBack } | null };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e;
}

/** One row: the key in a box, then the name (and a line under it saying what it does). */
function row(key: string, name: HTMLElement, note?: string): HTMLLIElement {
  const li = el('li', ''); li.append(el('kbd', key), name); if (note) li.append(el('span', note, 'ds')); return li;
}

function renderSkills(): void {
  const T = TXT.skillsPanel;
  $('skTitle').textContent = T.title;
  $('skLine').textContent = ui.touchMode ? T.lineTouch : T.line;
  $('skLearnedT').textContent = T.learned; $('skFixedT').textContent = T.fixed;
  const list = $('skList'); list.textContent = '';
  for (const k of learnedSkills() as SkillKey[]) {
    const sk = skillSpec(k); if (!sk) continue;
    const nm = el('span', String(sk.name), 'tipName'); nm.dataset.tip = k;
    const li = row(k, nm); list.append(li);
    if (!knows(k)) { li.classList.add('low'); li.append(el('span', fill(TXT.level.lv, { 等级: skillLv(k) }), 'lv')); } // greyed, like the key
  }
  const fixed = $('skFixed'); fixed.textContent = '';
  for (const m of T.moves) fixed.append(row(m.key, el('b', m.name), m.desc));
}

/** Opens panel `id`; `back` is where closing goes (a fight is paused meanwhile). */
export function openPanel(id: PanelId, back: PanelBack): void {
  if (back !== 'town') releaseAll();
  game.mode = panelMode(back); panel.open = { id, back };
  if (id === 'equip') showEquip(); else { renderSkills(); showOv('ovSkills'); }
}
/** Opens panel `id` from wherever the game is now (the 落星镇 and pause menu buttons); false when it cannot open here. */
export function openPanelHere(id: PanelId): boolean {
  const back = panel.open?.back ?? panelFrom(game.mode, ui.curOv);
  if (!back) return false;
  openPanel(id, back); return true;
}

/** Closes the open panel: back to the fight, the pause menu or 落星镇 (`toTown` refreshes its words). */
export function closePanel(toTown: () => void): void {
  const o = panel.open; if (!o) return;
  panel.open = null; game.mode = closedMode(o.back);
  if (o.back === 'town') toTown();
  else if (o.back === 'pause') showOv('ovPause');
  else hideOv(); // no overlay: the fight goes on
}

/** I, K and Esc while a panel is open or can open; true when the key was used. */
export function panelKeyDown(code: string, toTown: () => void): boolean {
  const a = panelKey(code, { mode: game.mode, ov: ui.curOv, open: panel.open });
  if (!a) return false;
  if (a.do === 'close') closePanel(toTown); else openPanel(a.id, a.back);
  return true;
}
