// The current dungeon (data/dungeons.json): its rooms (each a list of waves, the last one has the boss), its boss
// (data/bosses.json), the item levels it drops, and the order in which dungeons unlock.
import { game, W, save } from './state';
import type { BossData, Dungeon, GameData } from './data';
import { noData, type MonKind } from './consts';
import { STORY } from './story';
import type { Mon } from './types';

type Room = GameData['dungeons'][number]['rooms'][number];

/** The current dungeon. */
export const dungeon = (): Dungeon => W.D.dungeons[game.dungeon] ?? W.D.dungeons[0];
/** Rooms of the current dungeon. */
export const rooms = (): Room[] => dungeon().rooms;
/** Waves of the current room. */
export const roomWaves = (): Room => { const r = rooms(); return r[Math.min(game.room, r.length - 1)]; };
/** True in the last (boss) room: its door leads to the result instead of the next room. */
export const lastRoom = (): boolean => game.room >= rooms().length - 1;

/** Id (data/bosses.json) of the current dungeon's boss. */
export const bossId = (): string => dungeon().boss;
/** A boss's data, by the id it was made with. */
export const bossOf = (e: Mon): BossData => W.D.bosses[e.bid] ?? W.D.bosses[bossId()];
/** Display name of a monster kind; 'boss' is the current dungeon's boss. */
export const monName = (kind: MonKind): string => (kind === 'boss' ? W.D.bosses[bossId()]?.name ?? '' : noData(kind) ? '' : W.D.monsters[kind].name);
/** Item levels the current dungeon's equipment drops come from (BACKLOG 65); every level there is when it has none. */
export const dropTiers = (): number[] => dungeon().drops?.tiers ?? [...new Set(W.D.equipment.map((e) => e.lv))].sort((a, b) => a - b);

/** Dungeon `i` can be entered: the first one always, each later one once the one before it has been cleared. */
/** Index of the dungeon that waits for a master (发条矿场, right after 灰烬林; BACKLOG 49b), or -1. */
export const masterGate = (): number => { const i = W.D.dungeons.findIndex((d) => d.boss === STORY.train.after); return i < 0 ? -1 : i + 1; };
/** Locked only because no master has been picked yet: 先去训练场。 */
export const needsMaster = (i: number): boolean => i === masterGate() && !save.branch;
/** Locked only by level (BACKLOG 61): open in order and the master picked, but the hero is below its entry level. */
export const needsLv = (i: number): boolean => save.lv < (W.D.dungeons[i]?.lv ?? 1);
export const unlocked = (i: number): boolean => i <= save.cleared && !needsMaster(i) && !needsLv(i);
/** Records that the current dungeon was cleared, which unlocks the next one. */
export function markCleared(): void { save.cleared = Math.min(W.D.dungeons.length, Math.max(save.cleared, game.dungeon + 1)); }
