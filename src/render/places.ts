// The scenes (BACKLOG 180: the first chapter's five; 181: the second's; docs/ART.md 场景, M6 统一重画): each has its own far
// layer, middle ground and ground, three rooms' worth (two of the way there, the boss's; 审判庭地牢 also its sealed chapel),
// painted once when first seen and kept. 天洞 is all its own (render/hole.ts). Far
// scrolls slowest, the ground with the fight. 百星井 takes only the middle ground and the ground (its far layer is the
// shaft's wall, no fire but its own lamps), and other places' middle grounds as silhouettes.
import { ROOM, VH, VW } from '../logic/consts';
import { bossRoom, lastRoom, propRoom, rooms } from '../logic/rooms';
import { game, W } from '../logic/state';
import type { WellShape } from '../logic/wellLook';
import type { Ramp } from './figure';
import { g } from './gfx';
import { chapel, crypt } from './placeCrypt';
import { deck } from './placeDeck';
import { hall } from './placeHall';
import { hollow } from './placeHollow';
import { mine } from './placeMine';
import { pass } from './placePass';
import { stairs } from './placeStairs';
import { tower } from './placeTower';
import { woods } from './placeWoods';
import { works } from './placeWorks';
import { flatten, INK, paintPix, toCanvas } from './scenePix';

/** Which of a place's rooms: the first, the second, the boss's. */
export type Variant = 0 | 1 | 2;
export interface Place {
  /** The middle ground stands free before the far layer (false: a wall of its own, up to the top). */
  open: boolean;
  /** The door's frame: light, middle, dark. */
  door: Ramp;
  far(w: number, h: number, v: Variant): void;
  mid(w: number, h: number, v: Variant): void;
  floor(w: number, h: number, v: Variant): void;
  /** What moves on the middle ground each frame: `sx` turns its x into the screen's; `lit`: its fires burn (not in 百星井). */
  live(sx: (x: number) => number, v: Variant, lit: boolean): void;
  /** Light on the ground itself, over it. */
  after?(sx: (x: number) => number, v: Variant, lit: boolean): void;
  /** One thing out of the middle ground, its foot at 0, 0, for its silhouette (two of each). */
  piece(i: number): void;
}
/** By the dungeon's boss. */
export const PLACES: Readonly<Record<string, Place>> = { hawk: hollow, buck: mine, harold: woods, foreman: works, baul: hall, reynard: pass, cyrus: tower, victor: crypt, selene: stairs, augustine: deck };
const SHAPES: Partial<Record<WellShape, Place>> = { trees: hollow, timber: mine, bones: woods, gears: works, pillars: hall, gate: pass, spire: tower, arches: crypt, crystal: stairs, frames: deck };

/** How fast the far layer and the middle ground scroll. */
export const FAR = 0.25, MID = 0.6;
/** Sizes of the three layers, and where the ground starts. */
export const LAYERS = { far: [Math.ceil(VW + (ROOM.w - VW) * FAR) + 16, ROOM.top + 2], mid: [Math.ceil(VW + (ROOM.w - VW) * MID) + 16, ROOM.top + 2], floor: [ROOM.w, VH - ROOM.top + 4] } as const;
export type Layer = keyof typeof LAYERS;

/** Room `room` of the dungeon on now is 审判庭地牢's sealed chapel (it holds the throne). */
const throneIn = (room: number): boolean => !!W.D.dungeons[game.dungeon]?.props?.some((p) => p.room === room && p.throne);
const placeAt = (room: number): Place | null => (throneIn(room) ? chapel : PLACES[W.D.dungeons[game.dungeon]?.boss ?? ''] ?? null);
/** The place the dungeon on now is, if it has one here (天洞 has not). */
export const placeNow = (): Place | null => placeAt(propRoom());
export const variantNow = (): Variant => (bossRoom() ? 2 : game.room % 2 ? 1 : 0);

const kept = new Map<string, HTMLCanvasElement>();
/** The menus and ten rooms on: only so many pictures are kept, the longest unused go. */
const KEEP = 18;
const ALL = [...Object.values(PLACES), chapel], idOf = (p: Place, l: Layer, v: Variant): string => ALL.indexOf(p) + l + v;
function layer(p: Place, l: Layer, v: Variant): HTMLCanvasElement {
  const id = idOf(p, l, v), [w, h] = LAYERS[l]; let c = kept.get(id);
  if (c) kept.delete(id); else { c = toCanvas(paintPix(w, h, () => p[l](w, h, v))); if (kept.size >= KEEP) kept.delete(kept.keys().next().value!); }
  kept.set(id, c); return c;
}

/** The room is cleared and its door stands open: the next room's three pictures are painted now, one a frame, so walking in does not wait for them. */
function ahead(): void {
  const p = placeAt(game.room + 1); if (!p || !game.doorOpen || game.well || lastRoom()) return;
  const v: Variant = game.room + 1 >= rooms().length - 1 ? 2 : (game.room + 1) % 2 ? 1 : 0, l = (['far', 'mid', 'floor'] as const).find((q) => !kept.has(idOf(p, q, v)));
  if (l) layer(p, l, v);
}

/** The redrawn backdrop of the dungeon on now; false where there is none (天洞). */
export function drawPlace(cam: number): boolean {
  const p = placeNow(); if (!p) return false;
  const v = variantNow(), mx = Math.round(cam * MID);
  if (!game.well) g.drawImage(layer(p, 'far', v), -Math.round(cam * FAR), 0);
  g.drawImage(layer(p, 'mid', v), -mx, 0);
  p.live((x) => x - mx, v, !game.well);
  g.drawImage(layer(p, 'floor', v), -Math.round(cam), ROOM.top - 4);
  p.after?.((x) => x - mx, v, !game.well);
  ahead();
  return true;
}

/** Silhouettes' canvas: `w` × `h`, the foot at (`x`, `h`). */
const PIECE = { w: 128, h: 150, x: 64 };
/** The silhouette of a redrawn place's middle ground bleeding into 百星井, its foot at x, base; false where there is none (天洞's ripples: render/wellBG.ts). */
export function drawPiece(s: WellShape, x: number, base: number, i: number, edge: string): boolean {
  const p = SHAPES[s]; if (!p) return false;
  const id = s + (i & 1); let c = kept.get(id);
  if (c) kept.delete(id); else { const pix = paintPix(PIECE.w, PIECE.h, () => { g.translate(PIECE.x, PIECE.h); p.piece(i & 1); }); flatten(pix, INK, edge); c = toCanvas(pix); }
  kept.set(id, c); g.drawImage(c, Math.round(x) - PIECE.x, base - PIECE.h);
  return true;
}
