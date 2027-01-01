// 选一个职业 (BACKLOG 43): the class panel between naming and the opening lines. Five cards; only open classes can be
// picked (with ?dev the ones marked `"dev"` too; closed ones are dimmed silhouettes marked 后续版本 and clicking them does nothing). Left / Right move along the
// cards, Enter presses the button.
import { dbg, W, writeSave } from '../logic/state';
import { pickClass } from '../logic/roster';
import { fill, TXT } from '../logic/text';
import { canPick, CLASSES, type ClassInfo, isShut } from '../logic/classes';
import { drawClassCard, CW, CH } from '../render/classCards';
import { $ } from './dom';
import { isKey } from '../logic/keys';
import { ui } from './uiState';

/** This page can confirm class `id`: with ?dev the ones only it opens too (BACKLOG 203). */
const can = (id: string): boolean => canPick(id, !!dbg.dev);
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

/** Under an open class (BACKLOG 235): the skills it begins with, the branches it can take. */
function classFx(c: ClassInfo): string[] {
  const start = Object.values(W.D.skills).map((s) => ({ cls: s.cls, name: s.name, from: s.from, ...s.byCls?.[c.id] })).filter((s) => 'start' in s.from && (s.cls === undefined || s.cls === c.id)).map((s) => s.name);
  const own = fill(TXT.classStart, { 技能: start.join('、') });
  return !c.branches.length || isShut(c.id, 'train') /* no 拜师 there yet (BACKLOG 252) */ ? [own] : [own, fill(TXT.classMasters, { 分支: c.branches.map((b) => W.D.branches[b].name).join('、') })];
}

/** Builds the cards (first time) and shows the panel through `show`; `done` runs once a class is confirmed. */
export function showClassPick(show: (id: string) => void, done: () => void): void {
  $('clsTitle').textContent = TXT.classTitle;
  const box = $('clsCards'); box.textContent = '';
  for (const c of CLASSES) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.dataset.cls = c.id;
    if (!can(c.id)) { b.classList.add('shut'); b.setAttribute('aria-disabled', 'true'); }
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const ctx = cv.getContext('2d'); if (ctx) drawClassCard(ctx, c.id);
    const nm = document.createElement('b'); nm.textContent = c.name;
    const ln = document.createElement('span'); ln.className = 'ln'; ln.textContent = c.line;
    b.append(cv, nm, ln);
    if (can(c.id)) for (const t of classFx(c)) { const s = document.createElement('span'); s.className = 'ln fx'; s.textContent = t; b.append(s); }
    if (!can(c.id)) { const lk = document.createElement('span'); lk.className = 'lk'; lk.textContent = TXT.classLocked; b.append(lk); }
    box.append(b);
  }
  const first = Math.max(0, CLASSES.findIndex((c) => can(c.id)));
  Object.assign(pick, { focus: first, sel: CLASSES[first].id, done });
  sync(); show('ovClass');
}

/** A card was clicked: open classes become the pick, closed ones are ignored. */
function clickCard(id: string): void {
  if (!can(id)) return;
  pick.sel = id; pick.focus = CLASSES.findIndex((c) => c.id === id); sync();
}

/** 就选…: saves the class (with its own first weapon) and moves on. */
export function classChosen(): void {
  if (ui.curOv !== 'ovClass' || !can(pick.sel)) return;
  pickClass(pick.sel); writeSave();
  pick.done();
}

/** Left / Right on the class panel: moves the highlight; an open card under it becomes the pick. True when handled. */
export function classKey(code: string): boolean {
  if (ui.curOv !== 'ovClass' || (code !== 'ArrowLeft' && code !== 'ArrowRight' && !isKey(code, 'left') && !isKey(code, 'right'))) return false;
  pick.focus = (pick.focus + (code === 'ArrowLeft' || isKey(code, 'left') ? -1 : 1) + CLASSES.length) % CLASSES.length;
  const c = CLASSES[pick.focus]; if (can(c.id)) pick.sel = c.id;
  sync(); return true;
}

export function installClassPick(): void {
  $('clsCards').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-cls]');
    if (b?.dataset.cls) clickCard(b.dataset.cls);
  });
}
