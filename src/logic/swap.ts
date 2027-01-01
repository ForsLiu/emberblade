// 换剑 (BACKLOG 92, SPEC M3.6 9.): 剑圣's signature skill. Pressed, it opens a four-way panel and game time runs at
// `panel.slow` (logic/flow.ts); W A S D, the arrow keys or a tap on a cell picks a weapon: it goes in hand, the panel shuts
// and the cooldown starts; it counts as a different skill for 连斩心得. Pressing 换剑 again, `panel.open` s of real time
// without a pick, or picking the weapon in hand: the panel shuts, nothing changes, no cooldown.
// Pointing (BACKLOG 235): with the panel open a direction key held down (a stick pushed) points at its cell and picks it once let go; a
// mouse over a cell points too, a click picks. The info box tells what the cell pointed at does; meanwhile the panel does not time out.
// 换弹 (BACKLOG 209, SPEC M8 8.): 双枪客's opens the same panel with five cells, the kinds of bullet; the middle one is picked by
// pressing 换弹 again. The kind goes in (logic/ammo.ts) and both 弹巢 are full.
// 换形 (BACKLOG 324, SPEC M11 9.): a 龙骑士's, five cells too, what 火花 can be; one not learned yet is grey and nothing comes of it. With a way held as 换形 is pressed the panel never opens (logic/hero.ts).
import { game, sfx, W } from './state';
import { BUF_T, inp } from './input';
import { isSkillKey, skillSpec } from './branch';
import { skillCd } from './sets';
import { recordUse, branchTally } from './stats';
import { heroWeapon, saintCast, setWeapon, weaponSpec } from './saint';
import { fieldSwap } from './swordField';
import { gearSwap } from './saintGear';
import { boonSwordCall } from './boonBranch';
import { AMMO, SHAPES, WEAPONS, type AmmoId, type ShapeId, type WeaponId } from './data';
import { ammoSpec, heroAmmo, loadAmmo, swapFx } from './ammo';
import { fillMag } from './gunner';
import { canShape, heroShape, shapeSpec, takeShape } from './shapes';
import { wildSwap } from './pistolGear';
import { boonLoad } from './boonGun';
import { barNow, slotSkill } from './skillbar';
import { actOf, isKey, keyName, mainKey, ownKeys, slotOfCode } from './keys';
import { arrowWord, onPad, slotWord } from './padKeys';
import type { Hero } from './types';

/**
 * The panel: open, real seconds left before it shuts by itself, a weapon the bot asked for (picked as it opens), the game
 * time of the last pick, and a weapon a select key chose while 换剑 still waited in the input buffer (BACKLOG 101).
 */
const P = { open: false, left: 0, want: null as PickId | null, at: -Infinity, queued: null as PickId | null, point: null as { id: PickId; by: string } | null };

/** What a cell of the panel gives: a weapon of 剑圣's, a kind of bullet of 双枪客's (BACKLOG 209) or a shape of 火花's (324). */
export type PickId = WeaponId | AmmoId | ShapeId;
export type Dir = 'up' | 'left' | 'down' | 'right';
export interface PickCell { id: PickId; name: string; dir: Dir | 'mid'; key?: string; /** not learned yet */ off?: true }
/** The skill whose panel the hero has. */
export const panelSkill = (): 'swap' | 'ammo' | 'shape' => (heroAmmo() ? 'ammo' : heroShape() ? 'shape' : 'swap');
/** The panel's cells: 双枪客's five, a 龙骑士's five, else the four weapons. */
export const pickCells = (): PickCell[] => ({ ammo: AMMO, shape: SHAPES, swap: WEAPONS } as Record<string, readonly PickId[]>)[panelSkill()].flatMap((id): PickCell[] => { const c = specOf(id); return c ? [{ id, name: c.name, dir: c.dir, ...('key' in c ? { key: c.key } : {}), ...(isShape(id) && !canShape(id) ? { off: true as const } : {}) }] : []; });
const isAmmo = (id: PickId): id is AmmoId => (AMMO as readonly string[]).includes(id);
export const isShape = (id: PickId): id is ShapeId => (SHAPES as readonly string[]).includes(id);
const specOf = (id: PickId) => (isAmmo(id) ? ammoSpec(id) : isShape(id) ? shapeSpec(id) : weaponSpec(id));
/** What is in hand now of what the panel gives; null for a branch with no panel. */
export const pickNow = (): PickId | null => heroWeapon() ?? heroAmmo() ?? heroShape();

/** The 换剑 panel is open. */
export const swapOpen = (): boolean => P.open;
/** Shuts the panel, nothing picked (pressing 换剑 again, the timeout, the hero hit). */
const shut = (): void => { P.open = false; P.left = 0; P.want = null; P.point = null; };
export { shut as closeSwap };
/** Game time runs this fast (1 while the panel is shut). */
export const swapScale = (): number => (P.open ? skillSpec(panelSkill())?.panel?.slow ?? 1 : 1);
/** A new run, 一键复位, a new branch: the panel shut and no pick yet. */
export function resetSwap(): void { shut(); P.at = -Infinity; P.queued = null; }
/** Seconds of game time since the last weapon was picked (the bot's `every`). */
export const sinceSwap = (): number => game.atime - P.at;

/** The weapon key `code` picks: the move key of its cell's direction first, else its own key (W A S D, unless that now opens a panel, pauses or mutes; BACKLOG 174), or null. */
export function weaponAt(code: string): PickId | null {
  const by = (f: (w: PickCell) => boolean): PickId | null => pickCells().find(f)?.id ?? null;
  const mid = by((w) => w.dir === 'mid'); if (mid && slotSkill(slotOfCode(code)) === panelSkill()) return mid; // 换弹's own key, before the letter of a cell
  const a = actOf(code), busy = a === 'gear' || a === 'skills' || a === 'pause' || a === 'mute';
  return by((w) => w.dir !== 'mid' && isKey(code, w.dir)) ?? (busy ? null : by((w) => w.key === code));
}
/** The key written on the cell of weapon `id`: its own, or the move key of its direction once that was changed (or its own picks another now). */
export function pickKey(id: PickId): string {
  const w = specOf(id); if (!w) return '';
  if (w.dir === 'mid') { const i = barNow().indexOf(panelSkill()); return i < 0 ? '' : slotWord(i); }
  if (onPad()) return arrowWord(w.dir);
  return keyName(ownKeys()[w.dir] || weaponAt(w.key) !== id ? mainKey(w.dir) : w.key);
}

/** 换剑 is the fresh press in the input buffer: the hero is busy and the panel opens when the move lets it (logic/hero.ts). */
function swapBuffered(): boolean {
  const b = inp.buf; return !!b && isSkillKey(b) && !!skillSpec(b)?.panel && !!pickNow() && game.atime - inp.bufT < BUF_T;
}
/**
 * A select key (W A S D or an arrow, ui/controls.ts) went down. With the panel open it picks; with 换剑 waiting in the input
 * buffer (pressed during a move's recovery) it is kept as the pick, not pressed as a skill, so it does not push 换剑 out of the
 * buffer (BACKLOG 101, SPEC M4 1.). False: no panel and no 换剑 waiting, the key is an ordinary key.
 */
export function selectKey(code: string): boolean { return select(weaponAt(code)); }
/** The cell pointed at (its key held, a stick pushed, the mouse over it), or null. */
export const pointed = (): PickId | null => (P.open ? P.point?.id ?? null : null);
/** Points at cell `id` for whoever `by` is: a key's code, 'pad', 'mouse'. */
function point(id: PickId | null, by: string): boolean { if (!id || !P.open) return false; P.point = { id, by }; return true; }
/** A key went down (ui/controls.ts): the panel open, a select key points at its cell until let go; else as selectKey. */
export const pointKey = (code: string): boolean => (slotSkill(slotOfCode(code)) === panelSkill() && takePointed()) || point(weaponAt(code), code) || selectKey(code);
/** 换形 pressed again with a cell pointed at (BACKLOG 329): that one, not the middle; grey, the panel stays. */
function takePointed(): boolean { if (panelSkill() !== 'shape' || !P.open || !P.point) return false; pickWeapon(P.point.id); return true; }
/** The same for a gamepad's stick or cross. */
export const pointDir = (d: Dir): boolean => point(pickCells().find((c) => c.dir === d)?.id ?? null, 'pad') || selectDir(d);
/** The mouse moved over cell `id`, or off them all (null). */
export function pointMouse(id: PickId | null): void {
  if (id) { point(id, 'mouse'); return; }
  if (P.point?.by === 'mouse') P.left = skillSpec(panelSkill())?.panel?.open ?? 0; // on to the next cell: the time to pick starts again
  unpoint('mouse');
}
/** What `by` pointed at is let go of: picked, if it is what is pointed at still. */
export function letGo(by: string): void { if (P.open && P.point?.by === by) { pickWeapon(P.point.id); unpoint(by); } }
/** `by` (anyone, if left out) points no more; nothing is picked. */
export function unpoint(by?: string): void { if (!by || P.point?.by === by) P.point = null; }
/** The same for a gamepad's stick or cross pushed `d` (BACKLOG 175). */
export const selectDir = (d: Dir): boolean => select(pickCells().find((c) => c.dir === d)?.id ?? null);
/** 换弹 pressed again (a touch button, a gamepad's; a key goes through selectKey): the middle cell (BACKLOG 209). False: an ordinary press, 换剑's too. */
export const selectAgain = (a: string | null): boolean => !!a && a === panelSkill() && (takePointed() || select(pickCells().find((c) => c.dir === 'mid')?.id ?? null));
/** The panel's skill was pressed with it open (logic/hero.ts): 换弹 takes the middle cell, 换剑 shuts it. */
export function panelAgain(): void { if (!selectAgain(panelSkill())) shut(); }
function select(id: PickId | null): boolean {
  if (!id) return false;
  if (P.open) { pickWeapon(id); return true; }
  if (swapBuffered()) { P.queued = id; return true; }
  return false;
}

/** 换剑 was cast (logic/hero.ts, already off cooldown): the panel opens; a weapon the bot asked for is picked at once. */
export function openSwap(h: Hero): void {
  const sp = skillSpec(panelSkill())?.panel; if (!sp || !pickNow()) return;
  P.open = true; P.left = sp.open; if (h.state !== 'move') { h.vx = 0; h.vy = 0; } sfx('skill');
  const want = P.want ?? P.queued; P.want = null; P.queued = null; if (want) pickWeapon(want);
}
/** Weapon (or kind of bullet) `id` picked on the open panel: it goes in hand (true), or the panel just shuts (same one, or not open). */
export function pickWeapon(id: PickId): boolean {
  if (isAmmo(id)) return pickAmmo(id); if (isShape(id)) return pickShape(id);
  const h = W.hero, sk = skillSpec('swap'); if (!P.open || !h || !sk) return false;
  shut(); const from = heroWeapon(); if (id === from) return false;
  setWeapon(id); gearSwap(from, id); P.at = game.atime; h.cds.swap = skillCd('swap', sk.cd); // 白冠, 剑匣 (BACKLOG 137): the next move, the weapon put away
  saintCast(h, 'swap'); recordUse('swap'); branchTally.swaps++; sfx('swing');
  fieldSwap(h, id); // 剑域 (BACKLOG 116): swords of the new weapon
  boonSwordCall(h, id); // 剑鸣 (BACKLOG 154): the new weapon's light
  return true;
}
/** 换弹: kind `id` goes in, both 弹巢 are full (BACKLOG 209). */
function pickAmmo(id: AmmoId): boolean {
  const h = W.hero, sk = skillSpec('ammo'), from = heroAmmo(); if (!P.open || !h || !sk) return false;
  shut(); if (!from || id === from) return false;
  loadAmmo(id); fillMag(); P.at = game.atime; h.cds.ammo = skillCd('ammo', sk.cd); recordUse('ammo'); swapFx(from); sfx(NOTE[id]); sfx('cylinder'); wildSwap(h, id); boonLoad(); // 荒野 (BACKLOG 223); 满膛 (224)
  return true;
}
/** 换形: 火花 turns into `id` (BACKLOG 324); a grey cell: nothing, the panel stays as it is. */
function pickShape(id: ShapeId): boolean {
  const h = W.hero, now = heroShape(); if (!P.open || !h || !now || !canShape(id)) return false; shut(); if (id === now || h.dead || !['idle', 'walk', 'run'].includes(h.state) /* struck with it open: 换形 is no way out of that */) return false; P.at = game.atime; takeShape(h, id); return true;
}
/** The shape a bot wants with the next 换形: no panel for it. */
export function swapWish(): ShapeId | null { const w = P.want; if (!w || !isShape(w) || w === heroShape() || !canShape(w)) return null; P.want = null; P.at = game.atime; return w; }
const NOTE = { fire: 'ammoFire', glue: 'ammoGlue', burst: 'ammoBurst', pierce: 'ammoPierce', bounce: 'ammoBounce' } as const;
/** Each frame of real time `dt`: the panel shuts after `panel.open` s with nothing picked or pointed at. */
export function swapReal(dt: number): void {
  if (P.open) { if (!P.point && (P.left -= dt) <= 0) shut(); return; }
  P.want = null; // a bot pick not taken goes stale (the bots ask again every step)
  if (!swapBuffered()) P.queued = null; // a kept pick goes with the 换剑 it waited for (stale, replaced or turned down)
}
/** The bot's pick for the next 换剑 (logic/branchBot.ts). */
export function aimSwap(id: PickId): void { P.want = id; }
