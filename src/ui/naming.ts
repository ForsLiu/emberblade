// The naming panel (BACKLOG 36: a new character's name; 325: 火花's). One panel, whoever opens it says what stands over the box and what comes of the name.
import { $ } from './dom';
import { ui } from './uiState';
import { cleanName } from '../logic/story';
import { TXT } from '../logic/text';

interface Asked { done: (name: string) => void; /** Esc: nothing is changed; null: there is no way back */ back: (() => void) | null }
let asked: Asked | null = null;
/** The box with `value` in it, all of it marked: typing replaces it. `show` puts the panel on. */
export function askName(title: string, value: string, show: (id: string) => void, a: Asked): void {
  $('nmTitle').textContent = title; $('nmHint').textContent = TXT.nameHint; $('nmOk').textContent = TXT.nameOk; asked = a;
  const box = $<HTMLInputElement>('nmInput'); box.value = value; show('ovName');
  try { box.focus({ preventScroll: true }); box.select(); } catch { /* focus not allowed */ }
}
/** 就这个名字: trimmed, cut to six characters, '' when there is none. */
export function nameChosen(): void {
  if (ui.curOv !== 'ovName' || !asked) return; const box = $<HTMLInputElement>('nmInput'), a = asked; box.blur(); asked = null; a.done(cleanName(box.value));
}
/** Esc; false: here it does nothing. */
export function nameBack(): boolean { if (ui.curOv !== 'ovName' || !asked?.back) return false; const a = asked; $<HTMLInputElement>('nmInput').blur(); asked = null; a.back!(); return true; }
export function installNaming(): void {
  $('nmInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); nameChosen(); } else if (e.key === 'Escape' && !e.isComposing && nameBack()) { e.preventDefault(); e.stopPropagation(); } });
}
