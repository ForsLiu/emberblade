// Rooms of the current dungeon (data/dungeons.json): each room is a list of waves, the last room has the boss.
import { game, W } from './state';
import type { GameData } from './data';

type Room = GameData['dungeons'][number]['rooms'][number];

/** Rooms of the current dungeon. */
export const rooms = (): Room[] => (W.D.dungeons[game.dungeon] ?? W.D.dungeons[0]).rooms;
/** Waves of the current room. */
export const roomWaves = (): Room => { const r = rooms(); return r[Math.min(game.room, r.length - 1)]; };
/** True in the last (boss) room: its door leads to the result instead of the next room. */
export const lastRoom = (): boolean => game.room >= rooms().length - 1;
