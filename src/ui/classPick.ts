// 选一个职业 (BACKLOG 43): the class panel between naming and the opening lines. Five cards; only open classes can be
// picked (closed ones are dimmed silhouettes marked 后续版本 and clicking them does nothing). Left / Right move along the
// cards, Enter presses the button.
import { save, writeSave } from '../logic/state';
import { TXT } from '../logic/text';
import { canPick, CLASSES } from '../logic/classes';
import { drawClassCard, CW, CH } from '../render/classCards';
import { $ } from './dom';
import { isKey } from '../logic/keys';
import { ui } from './uiState';

/** Card under the keyboard highlight, the class the button confirms, and what runs after confirming. */
const pick = { focus: 0, sel: '', done: (): void => {} };

function sync(): void {
  const sel = CLASSES.find((c) => c.id === pick.sel);
  document.querySelectorAll<HTMLElement>('#clsCards [data-cls]').forEach((b, i) => {
    b.classList.toggle('on', b.dataset.cls === pick.sel);
    b.classList.toggle('focus', i === pick.focus);
  });
  $('clsOk').textContent = TXT.classOk.replace(/\{职业\}/g, sel?.name ?? ''); // fmt's \w does not match Chinese placeholders
  $<HTMLButtonElement>('clsOk').disabled = !sel;
}

/** Builds the cards (first time) and shows the panel through `show`; `done` runs once a class is confirmed. */
export function showClassPick(show: (id: string) => void, done: () => void): void {
  $('clsTitle').textContent = TXT.classTitle;
  const box = $('clsCards'); box.textContent = '';
  for (const c of CLASSES) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.dataset.cls = c.id;
    if (!c.open) { b.classList.add('shut'); b.setAttribute('aria-disabled', 'true'); }
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const ctx = cv.getContext('2d'); if (ctx) drawClassCard(ctx, c.id);
    const nm = document.createElement('b'); nm.textContent = c.name;
    const ln = document.createElement('span'); ln.className = 'ln'; ln.textContent = c.line;
    b.append(cv, nm, ln);
    if (!c.open) { const lk = document.createElement('span'); lk.className = 'lk'; lk.textContent = TXT.classLocked; b.append(lk); }
    box.append(b);
  }
  const first = Math.max(0, CLASSES.findIndex((c) => c.open));
  Object.assign(pick, { focus: first, sel: CLASSES[first].id, done });
  sync(); show('ovClass');
}

/** A card was clicked: open classes become the pick, closed ones are ignored. */
function clickCard(id: string): void {
  if (!canPick(id)) return;
  pick.sel = id; pick.focus = CLASSES.findIndex((c) => c.id === id); sync();
}

/** 就选…: saves the class and moves on. */
export function classChosen(): void {
  if (ui.curOv !== 'ovClass' || !canPick(pick.sel)) return;
  save.cls = pick.sel; writeSave();
  pick.done();
}

/** Left / Right on the class panel: moves the highlight; an open card under it becomes the pick. True when handled. */
export function classKey(code: string): boolean {
  if (ui.curOv !== 'ovClass' || (code !== 'ArrowLeft' && code !== 'ArrowRight' && !isKey(code, 'left') && !isKey(code, 'right'))) return false;
  pick.focus = (pick.focus + (code === 'ArrowLeft' || isKey(code, 'left') ? -1 : 1) + CLASSES.length) % CLASSES.length;
  const c = CLASSES[pick.focus]; if (c.open) pick.sel = c.id;
  sync(); return true;
}

export function installClassPick(): void {
  $('clsCards').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-cls]');
    if (b?.dataset.cls) clickCard(b.dataset.cls);
  });
}
