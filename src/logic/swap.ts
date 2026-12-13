// 换剑 (BACKLOG 92, SPEC M3.6 9.): 剑圣's signature skill. Pressed, it opens a four-way panel and game time runs at
// `panel.slow` (logic/flow.ts); W A S D, the arrow keys or a tap on a cell picks a weapon: it goes in hand, the panel shuts
// and the cooldown starts; it counts as a different skill for 连斩心得. Pressing 换剑 again, `panel.open` s of real time
// without a pick, or picking the weapon in hand: the panel shuts, nothing changes, no cooldown.
import { game, sfx, W } from './state';
import { skillSpec } from './branch';
import { cdOf } from './pace';
import { recordUse, branchTally } from './stats';
import { heroWeapon, saintCast, setWeapon, weaponSpec } from './saint';
import { trialCd } from './train';
import { WEAPONS, type WeaponId } from './data';
import type { Hero } from './types';

/** The panel: open, real seconds left before it shuts by itself, a weapon the bot asked for (picked as it opens), the game time of the last pick. */
const P = { open: false, left: 0, want: null as WeaponId | null, at: -Infinity };

/** The 换剑 panel is open. */
export const swapOpen = (): boolean => P.open;
/** Shuts the panel, nothing picked (pressing 换剑 again, the timeout, the hero hit). */
const shut = (): void => { P.open = false; P.left = 0; P.want = null; };
export { shut as closeSwap };
/** Game time runs this fast (1 while the panel is shut). */
export const swapScale = (): number => (P.open ? skillSpec('swap')?.panel?.slow ?? 1 : 1);
/** A new run, 一键复位, a new branch: the panel shut and no pick yet. */
export function resetSwap(): void { shut(); P.at = -Infinity; }
/** Seconds of game time since the last weapon was picked (the bot's `every`). */
export const sinceSwap = (): number => game.atime - P.at;

/** The weapon on panel cell `dir`, or the one key `code` picks (W A S D and the arrow keys), or null. */
export function weaponAt(code: string): WeaponId | null {
  const arrow: Record<string, string> = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' };
  return WEAPONS.find((id) => { const w = weaponSpec(id); return !!w && (w.key === code || w.dir === arrow[code]); }) ?? null;
}

/** 换剑 was cast (logic/hero.ts, already off cooldown): the panel opens; a weapon the bot asked for is picked at once. */
export function openSwap(h: Hero): void {
  const sp = skillSpec('swap')?.panel; if (!sp || !heroWeapon()) return;
  P.open = true; P.left = sp.open; h.vx = 0; h.vy = 0; sfx('skill');
  const want = P.want; P.want = null; if (want) pickWeapon(want);
}
/** Weapon `id` picked on the open panel: it goes in hand (true), or the panel just shuts (same weapon, or not open). */
export function pickWeapon(id: WeaponId): boolean {
  const h = W.hero, sk = skillSpec('swap'); if (!P.open || !h || !sk) return false;
  shut(); if (id === heroWeapon()) return false;
  setWeapon(id); P.at = game.atime; h.cds.swap = cdOf(sk.cd * trialCd('swap'));
  saintCast(h, 'swap'); recordUse('swap'); branchTally.swaps++; sfx('swing');
  return true;
}
/** Each frame of real time `dt`: the panel shuts after `panel.open` s with nothing picked. */
export function swapReal(dt: number): void { if (!P.open) P.want = null; else if ((P.left -= dt) <= 0) shut(); } // a bot pick not taken goes stale (the bots ask again every step)
/** The bot's pick for the next 换剑 (logic/branchBot.ts). */
export function aimSwap(id: WeaponId): void { P.want = id; }
