// The current dungeon (data/dungeons.json): its rooms (each a list of waves, the last one has the boss), its boss
// (data/bosses.json), the item levels it drops, and the order in which dungeons unlock.
import { dbg, game, W, save } from './state';
import type { BossData, Dungeon, GameData } from './data';
import { noData, type MonKind } from './consts';
import type { Mon } from './types';
import { shownCount, unmetNeed } from './chapter';

type Room = GameData['dungeons'][number]['rooms'][number];

/** The current dungeon; in 百星井 (BACKLOG 148) the one the room being played was taken from (its look, its boss). */
export const dungeon = (): Dungeon => W.D.dungeons[game.dungeon] ?? W.D.dungeons[0];
/** Rooms of the current dungeon; in 百星井 the floor's rooms (logic/wellGen.ts). */
export const rooms = (): Room[] => (game.well ? game.well.floor.rooms.map((r) => r.waves as Room) : dungeon().rooms);
/**
 * The room the dungeon's story props, cages, thrones and scaffolds are looked up by: none in 百星井 (-1), where a room is
 * taken from a dungeon without its story (SPEC M5.5 3.: 首领房不带剧情物件).
 */
export const propRoom = (): number => (game.well ? -1 : game.room);
/** Waves of the current room. */
export const roomWaves = (): Room => { const r = rooms(); return r[Math.min(game.room, r.length - 1)]; };
/** True in the last (boss) room: its door leads to the result instead of the next room. */
export const lastRoom = (): boolean => game.room >= rooms().length - 1;
/** The boss room's scenery is drawn here: a dungeon's last room; in 百星井 only a 星影 boss room (an elite room comes last too). */
export const bossRoom = (): boolean => (game.well ? game.well.floor.rooms[Math.min(game.room, game.well.floor.rooms.length - 1)]?.kind === 'boss' : lastRoom());

/** Id (data/bosses.json) of the current dungeon's boss. */
export const bossId = (): string => dungeon().boss;
/** A boss's data, by the id it was made with. */
export const bossOf = (e: Mon): BossData => W.D.bosses[e.bid] ?? W.D.bosses[bossId()];
/** Display name of a monster kind; 'boss' is the current dungeon's boss. */
export const monName = (kind: MonKind): string => (kind === 'boss' ? W.D.bosses[bossId()]?.name ?? '' : noData(kind) ? '' : W.D.monsters[kind].name);
/** Item levels the current dungeon's equipment drops come from (BACKLOG 65); every level there is when it has none. */
export const dropTiers = (): number[] => dungeon().drops?.tiers ?? [...new Set(W.D.equipment.map((e) => e.lv))].sort((a, b) => a - b);

/** Dungeon `i` can be entered: the first one always, each later one once the one before it has been cleared. */
/** Locked only by level (BACKLOG 61): open in order, but the hero is below its entry level (SPEC M3.6 5.: no master needed). */
export const needsLv = (i: number): boolean => save.lv < (W.D.dungeons[i]?.lv ?? 1);
/** Dungeon `i` exists for this player: not while it is still being built (`soon`, BACKLOG 162), except with ?dev. */
export const shown = (i: number): boolean => !W.D.dungeons[i]?.soon || !!dbg.dev;
/** Open: its turn has come, the level is high enough and its `need` holds (SPEC M4 2.: 第一章结尾, a master, 觉醒). */
export const unlocked = (i: number): boolean => shown(i) && i <= save.cleared && !needsLv(i) && !unmetNeed(i);
/** Records that the current dungeon was cleared, which unlocks the next one; one still being built never counts. */
export function markCleared(): void { save.cleared = Math.min(shownCount(), Math.max(save.cleared, game.dungeon + 1)); }
