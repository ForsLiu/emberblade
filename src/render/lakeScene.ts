// 镜湖's picture (BACKLOG 113, redrawn in 181; docs/ART.md 第二章的房间·镜湖): a black lake as still as a mirror under a sky full
// of holes, the sky upside down in its far water; on the left the shore, its reeds and 奥娜's small stone hut, by the water
// the flat stone she sits on, on the right the shore path out. The hero walks in the shallows. Painted once; a few slow
// glints on the water move. In the awakening the rims of the reflected holes light up (`rim`).
import { ROOM, VH, VW } from '../logic/consts';
import { lakeData } from '../logic/lake';
import { makeLcg } from '../logic/rng';
import { game } from '../logic/state';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import type { Pix } from './pix';
import { deadTree, dither, fade, INDIGO, INK, masonry, NIGHT, paintPix, poly, ridge, shingles, skyHole, toCanvas } from './scenePix';

const STAR = '#fff6d8', STONE: Ramp = ['#6c6878', '#484452', '#2e2b36'], EARTH: Ramp = ['#4a4640', '#332f2e', '#211f22'], REED: Ramp = ['#5a6a52', '#3c4a3c', '#28332c'], WOOD: Ramp = ['#5e4838', '#42322a', '#2a201e'];
/** Where the far water ends and the walkable shallows begin (y), and the horizon. */
const SHORE = ROOM.top - 6, HORIZON = 120, DEEP = SHORE - HORIZON;
/** The holes in the sky: x, y, how wide. In the water each lies upside down, half as far from the horizon. */
const HOLES: readonly (readonly [number, number, number])[] = [[58, 40, 17], [166, 22, 11], [290, 50, 27], [404, 26, 14], [448, 74, 9], [214, 82, 7]];
export const reflected = (y: number): number => HORIZON + (HORIZON - y) * DEEP / HORIZON;

/** The sky over the lake, down to the far shore's hills; for the water without the `ink` running from its holes (upside down it looks like bushes). */
export function lakeSky(ink = true): void {
  const r = makeLcg(113); fade(0, 0, VW, HORIZON, [INK, NIGHT, INDIGO, '#343d63']);
  for (let i = 0; i < 130; i++) { const b = r(); px(Math.floor(r() * VW), Math.floor(r() * 104), 1, 1, b < 0.2 ? '#c9d2ee' : b < 0.55 ? '#7a83ac' : '#4a5278'); }
  for (const [i, [x, y, q]] of HOLES.entries()) skyHole(x, y, q, 5 + i, r, ink);
  ridge(VW, HORIZON, (x) => 106 + Math.sin(x * 0.019) * 7 + Math.sin(x * 0.07) * 2, '#1d2440', '#2f3a5c'); ridge(VW, HORIZON, (x) => 114 + Math.sin(x * 0.03 + 2) * 4, '#141a30');
}
/** That sky lying in the water: squeezed, darker, each row a little out of line. */
export function mirrored(sky: Pix): Pix {
  const p = paintPix(VW, DEEP, () => px(0, 0, VW, DEEP, INK)), dim = (c: number): number => { let o = 0xff000000; for (const s of [0, 8, 16]) o |= Math.round(((c >>> s) & 255) * 0.62 + 5) << s; return o >>> 0; };
  for (let y = 0; y < DEEP; y++) { const from = HORIZON - 1 - Math.floor(y * HORIZON / DEEP), off = Math.round(Math.sin(y * 1.3) * (0.4 + y * 0.03)); for (let x = 0; x < VW; x++) p.data[(y + 1) * p.w + x + 1] = dim(sky.data[(from + 1) * sky.w + Math.max(0, Math.min(VW - 1, x + off)) + 1]); }
  return p;
}
/** The far water as the game shows it: that sky without its running ink. */
export const lakeWater = (): Pix => mirrored(paintPix(VW, HORIZON, () => lakeSky(false)));
/** What stands along the water, and the shallows (world layer; clear where the lake lies open). */
export function lakeShore(): void {
  const r = makeLcg(31), D = lakeData(), y = SHORE;
  // the shallows: black water over pebbles
  fade(0, y, ROOM.w, VH - y, ['#10152a', '#0e1224', '#0b0e1c']); px(0, y, ROOM.w, 1, '#3b4a72'); px(0, y + 1, ROOM.w, 1, '#1d2644');
  for (let i = 0; i < 120; i++) { const q = y + 5 + r() * (VH - y - 8), k = 1 + (q - y) * 0.03; ell(r() * ROOM.w, q, 2 + r() * 2 * k, k, r() < 0.5 ? '#171d34' : '#1a2140'); }
  for (let i = 0; i < 60; i++) px(r() * ROOM.w, y + 6 + r() * (VH - y - 10), 8 + r() * 26, 1, '#1e2747');
  // the near shore on the left: a bank of earth and stones, dead trees over it, reeds
  const bank = (x: number): number => HORIZON + 6 + Math.max(0, x - 150) * 0.9 + Math.sin(x * 0.11) * 2; for (let x = 0; x < 216; x++) { const t = Math.round(bank(x)); if (t < y) { px(x, t, 1, y - t, EARTH[1]); px(x, t, 1, 2, EARTH[0]); dither(x, t + 10, 1, y - t - 10, EARTH[2], 0.45); } }
  deadTree(22, 134, 96, 6, 0.1, 0.5, r, ['#4c4a58', '#2f2d3a', '#1e1d28']); deadTree(168, 146, 60, 4, 0.25, 0.7, r, ['#4c4a58', '#2f2d3a', '#1e1d28']);
  hut(92, y - 12, r);
  for (let i = 0; i < 24; i++) { const x = r() * 214, k = 4 + r() * 7; ell(x, y - 1, k, k * 0.45, STONE[1]); px(x - k * 0.5, y - 1 - k * 0.4, k * 0.8, 1, STONE[0]); ell(x + 1, y + 1, k, k * 0.25, STONE[2]); }
  for (const x0 of [6, 134, 196, 232, 470, 800]) reeds(x0, y + 1, x0 > 210 ? 6 : 9, r);
  // the flat stone 奥娜 sits on, behind her by the water
  const s = D.ona[0] + 22; ell(s, y + 9, 19, 6, STONE[2]); ell(s, y + 5, 18, 6, STONE[1]); dither(s + 4, y + 2, 12, 7, STONE[2], 0.5); ell(s - 3, y + 3, 13, 3, STONE[0]); ell(s - 3, y + 4, 13, 3, STONE[1]); px(s - 24, y + 13, 46, 1, '#2f3d66');
  // the path out on the right: a rising bank with trodden earth, a stake with an unlit lamp by it
  const e = D.exit; for (let x = e - 70; x < ROOM.w; x++) { const t = Math.round(y - Math.min(56, Math.max(0, x - e + 70) * 0.62) + Math.sin(x * 0.13) * 2); if (t < y) { px(x, t, 1, y - t, EARTH[1]); px(x, t, 1, 2, EARTH[0]); dither(x, t + 8, 1, y - t - 8, EARTH[2], 0.45); } }
  poly([[e + 2, y + 1], [e + 58, y - 52], [e + 76, y - 52], [e + 52, y + 1]], '#544c42'); dither(e + 22, y - 40, 40, 41, EARTH[1], 0.4); for (let i = 0; i < 9; i++) px(e + 16 + i * 5 + r() * 14, y - 4 - i * 5, 5, 1, '#6a6052');
  limb(e - 6, y, e - 5, y - 44, 3, 2, WOOD); limb(e - 6, y - 41, e + 5, y - 43, 2, 1, WOOD); px(e + 3, y - 42, 1, 4, '#22242d'); tone(e, y - 38, 7, 9, ['#5a5e68', '#34363e', '#22242d']); px(e + 2, y - 36, 3, 5, '#26222c');
  for (let i = 0; i < 9; i++) ell(e - 60 + r() * 130, y, 5 + r() * 6, 3, STONE[1 + (i % 2)]);
}
/** 奥娜's small stone hut: a shingled roof, a round dark window, the door ajar, her star charts drying under the eaves. */
function hut(x: number, y: number, r: () => number): void {
  masonry(x - 30, y - 38, 60, 40, STONE, r, 7); dither(x + 12, y - 38, 18, 40, STONE[2], 0.4); shingles(x - 38, x + 38, y - 36, y - 66, ['#4c4656', '#322e3c', '#201d28']); tone(x + 14, y - 72, 9, 20, STONE); px(x + 12, y - 73, 13, 2, STONE[0]);
  ell(x + 14, y - 21, 7, 7, STONE[0]); ell(x + 14, y - 21, 5, 5, INK); px(x + 14, y - 26, 1, 10, STONE[1]); px(x + 9, y - 21, 10, 1, STONE[1]);
  px(x - 20, y - 27, 18, 29, STONE[0]); px(x - 18, y - 25, 14, 27, '#0c0b12'); tone(x - 18, y - 25, 8, 27, WOOD); px(x - 12, y - 12, 1, 2, '#8a7040');
  for (const [k, c] of [[-28, '#8a8270'], [2, '#7a7466'], [24, '#8a8270']] as const) { px(x + k, y - 35, 6, 8, c); px(x + k + 1, y - 33, 4, 1, '#4a4a68'); px(x + k + 2, y - 31, 2, 1, '#4a4a68'); }
  tone(x - 46, y - 3, 13, 6, WOOD); for (let i = 0; i < 4; i++) limb(x - 45 + i * 3, y - 3, x - 46 + i * 3, y - 12 - (i % 2) * 3, 2, 1, WOOD); // drift wood
}
function reeds(x: number, y: number, n: number, r: () => number): void { for (let i = 0; i < n; i++) { const h = 10 + r() * 17, q = x + i * 2.4 + r() * 2, l = (r() - 0.4) * 7; limb(q, y, q + l, y - h, 1, 1, i % 2 ? REED : [REED[1], REED[1], REED[1]]); if (r() < 0.4) px(q + l - 1, y - h - 4, 2, 5, '#5a4432'); } }

let pics: { sky: HTMLCanvasElement; water: HTMLCanvasElement; shore: HTMLCanvasElement } | null = null;
/** The backdrop at the camera; `rim` 0 to 1: how lit the rims of the holes in the water are. */
export function drawLakeScene(cam: number, rim: number): void {
  if (!pics) { pics = { sky: toCanvas(paintPix(VW, HORIZON, () => lakeSky())), water: toCanvas(lakeWater()), shore: toCanvas(paintPix(ROOM.w, VH, lakeShore)) }; }
  g.drawImage(pics.sky, 0, 0); g.drawImage(pics.water, 0, HORIZON); px(0, HORIZON, VW, 1, '#46527c');
  if (rim > 0) for (const [hx, hy, r] of HOLES) { const y = reflected(hy); g.globalAlpha = rim * (0.6 + 0.4 * Math.sin(game.atime * 6 + hx)); g.strokeStyle = STAR; g.lineWidth = 1; g.beginPath(); g.ellipse(hx, y, r + 1, r * 0.22 + 1, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
  for (let i = 0; i < 9; i++) { const y = HORIZON + 5 + i * 6, k = 0.5 + 0.5 * Math.sin(game.atime * 0.7 + i * 1.9), w = 14 + (i * 17) % 34; g.globalAlpha = 0.12 + 0.3 * k; px(((i * 97 - cam * 0.2) % (VW + 60) + VW + 60) % (VW + 60) - 40, y, w, 1, '#5a6a9a'); } g.globalAlpha = 1;
  g.drawImage(pics.shore, -Math.round(cam), 0);
}
