// 换剑 (BACKLOG 92, SPEC M3.6 9.): 剑圣's signature skill. Pressed, it opens a four-way panel and game time runs at
// `panel.slow` (logic/flow.ts); W A S D, the arrow keys or a tap on a cell picks a weapon: it goes in hand, the panel shuts
// and the cooldown starts; it counts as a different skill for 连斩心得. Pressing 换剑 again, `panel.open` s of real time
// without a pick, or picking the weapon in hand: the panel shuts, nothing changes, no cooldown.
import { game, sfx, W } from './state';
import { BUF_T, inp } from './input';
import { isSkillKey, skillSpec } from './branch';
import { skillCd } from './sets';
import { recordUse, branchTally } from './stats';
import { heroWeapon, saintCast, setWeapon, weaponSpec } from './saint';
import { fieldSwap } from './swordField';
import { gearSwap } from './saintGear';
import { boonSwordCall } from './boonBranch';
import { WEAPONS, type WeaponId } from './data';
import { actOf, isKey, keyName, mainKey, ownKeys } from './keys';
import { arrowWord, onPad } from './padKeys';
import type { Hero } from './types';

/**
 * The panel: open, real seconds left before it shuts by itself, a weapon the bot asked for (picked as it opens), the game
 * time of the last pick, and a weapon a select key chose while 换剑 still waited in the input buffer (BACKLOG 101).
 */
const P = { open: false, left: 0, want: null as WeaponId | null, at: -Infinity, queued: null as WeaponId | null };

/** The 换剑 panel is open. */
export const swapOpen = (): boolean => P.open;
/** Shuts the panel, nothing picked (pressing 换剑 again, the timeout, the hero hit). */
const shut = (): void => { P.open = false; P.left = 0; P.want = null; };
export { shut as closeSwap };
/** Game time runs this fast (1 while the panel is shut). */
export const swapScale = (): number => (P.open ? skillSpec('swap')?.panel?.slow ?? 1 : 1);
/** A new run, 一键复位, a new branch: the panel shut and no pick yet. */
export function resetSwap(): void { shut(); P.at = -Infinity; P.queued = null; }
/** Seconds of game time since the last weapon was picked (the bot's `every`). */
export const sinceSwap = (): number => game.atime - P.at;

/** The weapon key `code` picks: the move key of its cell's direction first, else its own key (W A S D, unless that now opens a panel, pauses or mutes; BACKLOG 174), or null. */
export function weaponAt(code: string): WeaponId | null {
  const by = (f: (w: NonNullable<ReturnType<typeof weaponSpec>>) => boolean): WeaponId | null => WEAPONS.find((id) => { const w = weaponSpec(id); return !!w && f(w); }) ?? null;
  const a = actOf(code), busy = a === 'gear' || a === 'skills' || a === 'pause' || a === 'mute';
  return by((w) => isKey(code, w.dir)) ?? (busy ? null : by((w) => w.key === code));
}
/** The key written on the cell of weapon `id`: its own, or the move key of its direction once that was changed (or its own picks another now). */
export function pickKey(id: WeaponId): string {
  const w = weaponSpec(id); if (!w) return ''; if (onPad()) return arrowWord(w.dir);
  return keyName(ownKeys()[w.dir] || weaponAt(w.key) !== id ? mainKey(w.dir) : w.key);
}

/** 换剑 is the fresh press in the input buffer: the hero is busy and the panel opens when the move lets it (logic/hero.ts). */
function swapBuffered(): boolean {
  const b = inp.buf; return !!b && isSkillKey(b) && !!skillSpec(b)?.panel && !!heroWeapon() && game.atime - inp.bufT < BUF_T;
}
/**
 * A select key (W A S D or an arrow, ui/controls.ts) went down. With the panel open it picks; with 换剑 waiting in the input
 * buffer (pressed during a move's recovery) it is kept as the pick, not pressed as a skill, so it does not push 换剑 out of the
 * buffer (BACKLOG 101, SPEC M4 1.). False: no panel and no 换剑 waiting, the key is an ordinary key.
 */
export function selectKey(code: string): boolean { return select(weaponAt(code)); }
export type Dir = 'up' | 'left' | 'down' | 'right';
/** The same for a gamepad's stick or cross pushed `d` (BACKLOG 175). */
export const selectDir = (d: Dir): boolean => select(WEAPONS.find((id) => weaponSpec(id)?.dir === d) ?? null);
function select(id: WeaponId | null): boolean {
  if (!id) return false;
  if (P.open) { pickWeapon(id); return true; }
  if (swapBuffered()) { P.queued = id; return true; }
  return false;
}

/** 换剑 was cast (logic/hero.ts, already off cooldown): the panel opens; a weapon the bot asked for is picked at once. */
export function openSwap(h: Hero): void {
  const sp = skillSpec('swap')?.panel; if (!sp || !heroWeapon()) return;
  P.open = true; P.left = sp.open; h.vx = 0; h.vy = 0; sfx('skill');
  const want = P.want ?? P.queued; P.want = null; P.queued = null; if (want) pickWeapon(want);
}
/** Weapon `id` picked on the open panel: it goes in hand (true), or the panel just shuts (same weapon, or not open). */
export function pickWeapon(id: WeaponId): boolean {
  const h = W.hero, sk = skillSpec('swap'); if (!P.open || !h || !sk) return false;
  shut(); const from = heroWeapon(); if (id === from) return false;
  setWeapon(id); gearSwap(from, id); P.at = game.atime; h.cds.swap = skillCd('swap', sk.cd); // 白冠, 剑匣 (BACKLOG 137): the next move, the weapon put away
  saintCast(h, 'swap'); recordUse('swap'); branchTally.swaps++; sfx('swing');
  fieldSwap(h, id); // 剑域 (BACKLOG 116): swords of the new weapon
  boonSwordCall(h, id); // 剑鸣 (BACKLOG 154): the new weapon's light
  return true;
}
/** Each frame of real time `dt`: the panel shuts after `panel.open` s with nothing picked. */
export function swapReal(dt: number): void {
  if (P.open) { if ((P.left -= dt) <= 0) shut(); return; }
  P.want = null; // a bot pick not taken goes stale (the bots ask again every step)
  if (!swapBuffered()) P.queued = null; // a kept pick goes with the 换剑 it waited for (stale, replaced or turned down)
}
/** The bot's pick for the next 换剑 (logic/branchBot.ts). */
export function aimSwap(id: WeaponId): void { P.want = id; }
