// The current dungeon (data/dungeons.json): its rooms (each a list of waves, the last one has the boss), boss name and
// palette, monster multipliers, drop tables, and the order in which dungeons unlock.
import { game, W, save } from './state';
import type { BossColors, Dungeon, GameData } from './data';
import type { MonKind } from './consts';

type Room = GameData['dungeons'][number]['rooms'][number];

/** The current dungeon. */
export const dungeon = (): Dungeon => W.D.dungeons[game.dungeon] ?? W.D.dungeons[0];
/** Rooms of the current dungeon. */
export const rooms = (): Room[] => dungeon().rooms;
/** Waves of the current room. */
export const roomWaves = (): Room => { const r = rooms(); return r[Math.min(game.room, r.length - 1)]; };
/** True in the last (boss) room: its door leads to the result instead of the next room. */
export const lastRoom = (): boolean => game.room >= rooms().length - 1;

/** Display name of a monster kind; the boss is named by the current dungeon. */
export const monName = (kind: MonKind): string => (kind === 'boss' && dungeon().boss) || W.D.monsters[kind].name;
/** The boss palette of the current dungeon (undefined: the drawing's own colors). */
export const bossColors = (): BossColors | undefined => dungeon().colors;
/** HP and attack multipliers for monsters in the current dungeon. */
export const monMult = (): { hp: number; atk: number } => dungeon().mult ?? { hp: 1, atk: 1 };
/**
 * Equipment ids a monster (`mob`) or the boss can drop in the current dungeon; every piece when the dungeon has no
 * table (or none of its names exist).
 */
export function dropPool(who: 'mob' | 'boss'): number[] {
  const E = W.D.equipment, all = E.map((_, i) => i);
  const ids = (dungeon().drops?.[who] ?? []).map((n) => E.findIndex((e) => e.name === n)).filter((i) => i >= 0);
  return ids.length ? ids : all;
}

/** Dungeon `i` can be entered: the first one always, each later one once the one before it has been cleared. */
export const unlocked = (i: number): boolean => i <= save.cleared;
/** Records that the current dungeon was cleared, which unlocks the next one. */
export function markCleared(): void { save.cleared = Math.min(W.D.dungeons.length, Math.max(save.cleared, game.dungeon + 1)); }
