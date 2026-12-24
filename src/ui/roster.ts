// 选择角色 (BACKLOG 60): six cards, one per character slot. A character's card plays it (to 落星镇); an empty one starts a
// new character there (the old 新游戏 flow); 删除 asks first, naming the character. Texts: docs/STORY.md M3·选择角色.
import { save, W } from '../logic/state';
import { fill, TXT } from '../logic/text';
import { cardLines, filled, removeSlot, roster } from '../logic/roster';
import { fixBranch } from '../logic/branch';
import { fixCls } from '../logic/classes';
import { drawClassCard, CW, CH } from '../render/classCards';
import { $ } from './dom';
import { ui } from './uiState';
import { storeRoster } from './persist';
import { carryAct, carryNote, installCarry, syncCarry } from './carry';

/** What the panel does with a pick: play a character / start a new one in a slot; how to show a panel. */
const hooks = { play: (_i: number): void => {}, create: (_i: number): void => {}, show: (_id: string): void => {} };
/** The slot the delete confirm is asking about. */
let asking = -1;

/** The hero as character `i` looks (class and branch), drawn standing on a card canvas. */
function portrait(cv: HTMLCanvasElement, i: number): void {
  const s = roster.data.slots[i], ctx = cv.getContext('2d'); if (!s || !ctx) return;
  const b = save.branch, c = save.cls;
  save.cls = fixCls(s.cls); save.branch = fixBranch(s.branch, s.cls); // (M1's saves name no class)
  try { drawClassCard(ctx, save.cls); } finally { save.branch = b; save.cls = c; }
}

/** Shows the panel (fresh cards each time). */
export function showRoster(): void {
  const R = TXT.roster, r = roster.data;
  $('rsTitle').textContent = R.title;
  const box = $('rsCards'); box.textContent = '';
  let empty = 0;
  r.slots.forEach((s, i) => {
    if (!s || !filled(r, i)) {
      // the first empty card is the highlighted one, so Enter on the panel starts a new character (BACKLOG 60)
      const b = document.createElement('button'); b.type = 'button'; b.className = empty++ ? 'card empty' : 'card empty pri'; b.dataset.new = String(i); b.textContent = R.empty;
      box.append(b); return;
    }
    const L = cardLines(s, r.at[i]), d = document.createElement('div'); d.className = 'card'; d.dataset.slot = String(i); d.setAttribute('role', 'button');
    // a changed class shows as a thin line in the branch colour, as on the 拜师 panel (docs/ART.md)
    const b = fixBranch(s.branch, s.cls), col = b ? W.D.branches[b]?.col : undefined; if (col) d.style.boxShadow = `inset 3px 0 0 ${col}`;
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; portrait(cv, i);
    const tx = document.createElement('div'); tx.className = 'tx';
    const nm = document.createElement('b'); nm.textContent = L.name;
    tx.append(nm, ...[L.cls, L.progress, L.played].map((t) => { const e = document.createElement('span'); e.textContent = t; return e; }));
    const del = document.createElement('button'); del.type = 'button'; del.className = 'del'; del.dataset.del = String(i); del.textContent = R.del;
    d.append(cv, tx, del); box.append(d);
  });
  // with no slot left, no 新建角色: an empty card never shows, and a note says to delete one first
  carryNote(); syncCarry();
  hooks.show('ovRoster');
}

/** 删除 on a card: the confirm with the character's name. */
function askDelete(i: number): void {
  const s = roster.data.slots[i]; if (!s) return;
  asking = i;
  $('cfText').textContent = fill(TXT.roster.delAsk, { 名字: cardLines(s, 0).name });
  $('cfYes').textContent = TXT.roster.delYes; $('cfNo').textContent = TXT.roster.delNo;
  hooks.show('ovConfirm');
}
/** 删除 confirmed: only that slot goes; the other characters stay as they were (their 上次 times too). */
function confirmDelete(): void {
  if (ui.curOv !== 'ovConfirm' || asking < 0) return;
  removeSlot(asking); asking = -1;
  storeRoster();
  showRoster();
}

/** Roster actions for `data-act` buttons; false for others. */
export function rosterAct(a: string): boolean {
  if (a === 'delYes') { confirmDelete(); return true; }
  if (a === 'delNo') { asking = -1; showRoster(); return true; }
  return carryAct(a);
}

export function installRoster(play: (i: number) => void, create: (i: number) => void, show: (id: string) => void): void {
  Object.assign(hooks, { play, create, show }); installCarry(showRoster);
  $('rsCards').addEventListener('click', (e) => {
    if (ui.curOv !== 'ovRoster') return;
    const t = e.target as Element, del = t.closest<HTMLElement>('[data-del]'), nw = t.closest<HTMLElement>('[data-new]'), card = t.closest<HTMLElement>('[data-slot]');
    if (del) askDelete(Number(del.dataset.del));
    else if (nw) hooks.create(Number(nw.dataset.new));
    else if (card) hooks.play(Number(card.dataset.slot));
  });
}
