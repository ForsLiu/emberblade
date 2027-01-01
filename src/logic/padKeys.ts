// The key names written in the fight and on the panels follow what was used last (BACKLOG 175, SPEC M6 15.): a gamepad's own
// names after the gamepad, the keyboard's (logic/keys.ts) after anything else. The settings and the 操作说明 page name each
// device's keys themselves.
import { W } from './state';
import { fill, TXT } from './text';
import { fillKeys, slotLabel } from './keys';
import type { FixedAct } from './keysSchema';
import { PAD_ACTS } from './padSchema';

export type Device = 'key' | 'touch' | 'pad';
/** What was used last (state().input). */
export const device = { last: 'key' as Device };
export const onPad = (): boolean => device.last === 'pad';

/** The name of button `b` of the standard layout. */
export const padName = (b: number): string => TXT.pad.names[b] ?? '';
/** Slot `i` of the skill bar on the gamepad: the button held and the one pressed ('' when no group has it). */
export function padSlot(i: number): [string, string] | null {
  for (const g of W.D.pad.groups) { const n = g.slots.indexOf(i); if (n >= 0) return [padName(g.hold), padName(W.D.pad.faces[n])]; }
  return null;
}
/** The key written on slot `i` now. */
export function slotWord(i: number): string { const p = onPad() ? padSlot(i) : null; return p ? p.join('+') : slotLabel(i); }

/** "RB + X": the same in a sentence and on the settings page (docs/ART.md 手柄的键名（M6）). */
export const padTogether = (hold: string, then: string): string => fill(TXT.pad.and, { 键: hold, 再按: then });
export function slotSaid(i: number): string { const p = onPad() ? padSlot(i) : null; return p ? padTogether(...p) : slotLabel(i); }

/** `tpl` with its {动作} placeholders filled with the keys now, the keyboard's or the gamepad's. */
export function fillWords(tpl: string): string {
  if (!onPad()) return fillKeys(tpl);
  const v: Record<string, string> = { 移动: TXT.pad.stick, 左右: TXT.pad.stick, 上下: TXT.pad.stick, [TXT.settings.acts.up]: `${TXT.pad.stick} ${arrowWord('up')}`, [TXT.settings.acts.down]: `${TXT.pad.stick} ${arrowWord('down')}` };
  for (const a of PAD_ACTS) v[TXT.settings.acts[a as FixedAct]] = padName(W.D.pad.buttons[a]);
  return fill(tpl, v);
}
/** The arrow of a direction, written on the 换剑 panel's cells. */
export const arrowWord = (d: 'up' | 'left' | 'down' | 'right'): string => TXT.settings.keyNames[{ up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight' }[d]] ?? '';
