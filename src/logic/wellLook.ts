// What 百星井 looks like on a floor (BACKLOG 150, docs/ART.md 场景·百星井): read only from the floor logic/wellGen.ts built
// (its depth, seed, and each room's dungeon and the one bleeding in), so the same seed always draws the same picture.
// render/wellBG.ts draws from this and nothing else.
import type { GameData } from './data';
import type { WellFloor } from './wellGen';

/** docs/ART.md: the silhouettes another dungeon's middle ground is drawn as when it bleeds in. */
export type WellShape = GameData['well']['look']['shapes'][string];

export interface WellLook {
  /** The floor (1-based) and a number from the seed and floor for the scenery's details (stones, braces, dust). */
  d: number; key: number;
  /** The dungeon whose middle ground and ground the room has; the one bleeding in (null: none) and its silhouette. */
  dg: number; bleed: number | null; shape: WellShape | null;
  /** Which half of the room the other dungeon takes (decided by the floor's seed). */
  side: 'l' | 'r';
  /** The sky through the 井口 at the top (floors 1–2); the star-dust stage (0 dots, 1 lines, 2 veins); the ground pieced too. */
  sky: boolean; dust: number; floorMix: boolean;
  /** The 夜雾 along the bottom, px (0: none); the cold cyan line under the floor's banner. */
  fog: number; line: boolean;
  /** A 星影 boss room: the boss's own room, no story props. */
  boss: boolean;
}

/** A number from the seed and the floor (no random stream is touched: the floor's build and drops stay as they are). */
export function lookKey(seed: number, d: number): number {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(d, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

/** The step of `table` for floor `d` (the last whose floor is ≤ d). */
const stepAt = (table: [number, number][], d: number): number => { let v = table[0][1]; for (const [f, x] of table) if (d >= f) v = x; return v; };

/** The look of room `room` of floor `f`. */
export function wellLook(f: WellFloor, room: number, D: GameData): WellLook {
  const L = D.well.look, R = f.rooms[Math.max(0, Math.min(room, f.rooms.length - 1))], key = lookKey(f.seed, f.d);
  const fog = f.d >= L.fog.from ? Math.min(L.fog.max, L.fog.px + (f.d - L.fog.from) * L.fog.per) : 0;
  const shape = R.bleed === null ? null : L.shapes[D.dungeons[R.bleed].boss] ?? null;
  return {
    d: f.d, key, dg: R.dg, bleed: R.bleed, shape, side: (key >>> 7) & 1 ? 'r' : 'l',
    sky: f.d <= L.sky, dust: stepAt(L.dust, f.d), floorMix: R.bleed !== null && f.d >= L.floor,
    fog, line: f.d >= D.well.bleed, boss: R.kind === 'boss',
  };
}
