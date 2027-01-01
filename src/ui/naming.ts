// The naming panel (BACKLOG 36: a new character's name; 325: 火花's). One panel, whoever opens it says what stands over the box and what comes of the name.
import { $ } from './dom';
import { ui } from './uiState';
import { cleanName } from '../logic/story';
import { TXT } from '../logic/text';

interface Asked { done: (name: string) => void; /** Esc: nothing is changed; null: there is no way back */ back: (() => void) | null; /** the panel has come up by itself, maybe in the middle of a fight: keys count for nothing until they have been let be for a moment (BACKLOG 326) */ calm?: true }
let asked: Asked | null = null;
/** Till when keys count for nothing, the latest that can be, ms; one of them is down still. */
const deaf = { till: 0, most: 0, held: false }, CALM = 400, MOST = 1200;
/** A key pressed for the fight, not for the name. */
function stray(e: KeyboardEvent): boolean {
  const t = performance.now(); if (t < deaf.till) { deaf.till = Math.min(deaf.most, t + CALM); deaf.held = true; return true; }
  return deaf.held && e.repeat;
}
/** The box with `value` in it, all of it marked: typing replaces it. `show` puts the panel on. */
export function askName(title: string, value: string, show: (id: string) => void, a: Asked): void {
  $('nmTitle').textContent = title; $('nmHint').textContent = TXT.nameHint; $('nmOk').textContent = TXT.nameOk; asked = a; const t = performance.now(); Object.assign(deaf, a.calm ? { till: t + CALM, most: t + MOST, held: true } : { till: 0, most: 0, held: false });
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
  $('nmInput').addEventListener('keydown', (e) => { if (stray(e)) { e.preventDefault(); e.stopPropagation(); return; } deaf.held = false; if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); nameChosen(); } else if (e.key === 'Escape' && !e.isComposing && nameBack()) { e.preventDefault(); e.stopPropagation(); } });
}
