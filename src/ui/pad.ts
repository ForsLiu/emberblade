// The gamepad (BACKLOG 175, SPEC M6 15.): the browser's Gamepad API, read once a frame before the game steps. In a fight it
// goes to logic/pad.ts, on a menu it moves the focus (ui/padFocus.ts). Only pads with the standard layout count: on any other
// the button numbers mean nothing. Pulled out in the middle of a fight, the game pauses.
import { game, W } from '../logic/state';
import { fighting, navRest, navStep, padFight, pressed, REST, touched, type PadNow } from '../logic/pad';
import { device, onPad, padName, type Device } from '../logic/padKeys';
import { keyName, mainKey } from '../logic/keys';
import { Sfx } from '../audio';
import { refreshStoryHint, toTown } from './scenes';
import { panelKeyDown } from './panels';
import { togglePause } from './overlays';
import { pauseOrBack } from './controls';
import { backFocus, moveFocus, pageFocus, pressFocus, updateFocus } from './padFocus';
import { padDrop, renderSkillPage } from './skillPage';
import { syncPadPage } from './padPage';
import { refreshEquipWords } from './equip';
import { ui } from './uiState';

/** The pad in use (its place in the browser's list, null: none), its last reading and when it was. */
const P = { at: null as number | null, was: REST, t: 0 };
export const padOn = (): boolean => P.at !== null;

/** The skill page still to be written anew with the other names: not while a finger or the mouse is down, it may be dragging one of its skills. */
const words = { stale: false, down: false };
export const pointer = (down: boolean): void => { words.down = down; };

/** What was used last changes the key names written everywhere. */
export function used(d: Device): void {
  if (device.last === d) return;
  device.last = d;
  document.querySelectorAll<HTMLElement>('#btns [data-key]').forEach((e) => { const a = e.dataset.key as 'atk' | 'jump' | 'back' | 'roll'; e.textContent = d === 'pad' ? padName(W.D.pad.buttons[a]) : keyName(mainKey(a)); });
  if (d !== 'pad') padDrop(undefined); // what it carried goes back
  words.stale = true; if (ui.curOv === 'ovEquip') refreshEquipWords(); if (ui.curOv === 'ovStory') refreshStoryHint();
}

function pads(): Map<number, PadNow> {
  const m = new Map<number, PadNow>(); let l: readonly (Gamepad | null)[] = [];
  try { l = [...(navigator.getGamepads?.() ?? [])]; } catch { /* not allowed in this frame */ }
  for (const g of l) if (g?.connected && g.mapping === 'standard') m.set(g.index, { x: g.axes[0] ?? 0, y: g.axes[1] ?? 0, down: g.buttons.map((b) => b.pressed || b.value > 0.5) });
  return m;
}

/** Each frame, before the game's steps. */
export function readPad(ms: number): void {
  const all = pads(), dt = Math.min(0.1, Math.max(0, (ms - P.t) / 1000)); P.t = ms;
  if (P.at !== null && !all.has(P.at)) { // pulled out
    padFight(P.was, REST, false, ms); P.at = null; P.was = REST; padDrop(undefined);
    if (game.mode === 'play' && !ui.curOv) togglePause();
  }
  // the browser shows a pad once a button is pressed: that press only says it is there
  const first = P.at === null ? [...all].find(([, p]) => p.down.some(Boolean)) ?? [...all][0] : undefined;
  if (first) { [P.at, P.was] = first; navRest(P.was); if (touched(P.was)) used('pad'); }
  for (const [i, p] of all) if (P.at !== null && i !== P.at && p.down.some(Boolean) && !touched(all.get(P.at)!)) { P.at = i; P.was = REST; }
  const now = P.at === null ? null : all.get(P.at)!;
  if (now) { step(P.was, now, dt, ms); P.was = now; }
  if (words.stale && !words.down) { words.stale = false; if (ui.curOv === 'ovSkills') renderSkillPage(); }
  updateFocus(); syncPadPage();
}

function step(was: PadNow, now: PadNow, dt: number, ms: number): void {
  const hidden = !onPad(); if (touched(now)) used('pad');
  const hit = pressed(was, now), D = W.D.pad; if (hit.length) Sfx.init();
  const play = fighting(ui.curOv !== null);
  if (hit.includes(D.buttons.pause)) { padFight(was, now, false, ms); pauseOrBack(); return; }
  if (hit.includes(D.buttons.skills) && panelKeyDown(mainKey('skills'), toTown)) { padFight(was, now, false, ms); return; }
  padFight(was, now, play, ms);
  if (play || !ui.curOv) { navRest(now); return; }
  const d = navStep(now, dt);
  updateFocus(); // the panel may be new since the last frame
  if (d) moveFocus(d);
  if (hit.includes(D.menu.ok)) { if (!hidden) pressFocus(); } // (the frame was not showing: now it does)
  else if (hit.includes(D.menu.no)) backFocus();
  else if (!hidden) for (const s of [-1, 1] as const) if (hit.includes(D.menu.page[s < 0 ? 0 : 1])) pageFocus(s);
}
