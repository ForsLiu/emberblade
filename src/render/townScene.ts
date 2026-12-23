// 落星镇 picture (BACKLOG 27, docs/ART.md 落星镇（M2 画法）; redrawn in 181): a 480×270 still of the town at night. Left to right:
// the grey-statue alley, the adventurers' guild, the beacon tower, the forge, the candy stall, the repair stall, the
// 坠星 tavern and the town gate with night mist outside. Night sky with stars and a sky hole dripping ink; no moon.
// The static layers are drawn once; window lights (by tier), flames and the mist are drawn live.
import { VW, VH, LAMP_ORANGE } from '../logic/consts';
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import { dither, DUST_D, fade, framing, lancet, masonry, moulding, nightSky, paintPix, poly, ridge, shingles, toCanvas } from './scenePix';

/** docs/ART.md palette. */
const INK = '#0b0d18', CYAN = '#5fd0e0', OUTLINE = '#1a1830';
const STONE: Ramp = ['#6e6a80', '#4a4758', '#2f2c3a'], TOWER: Ramp = ['#5e5b74', '#403d52', '#292738'], TIMBER: Ramp = ['#8a6440', '#5e422c', '#3a291d'], PLASTER: Ramp = ['#5a4c56', '#43383f', '#30282f'], SLATE: Ramp = ['#4e4868', '#363149', '#231f31'], TILE: Ramp = ['#6e3a34', '#4e2a2a', '#331c20'];
const IRON: Ramp = ['#6a6e7c', '#40434f', '#22242d'], BRASS: Ramp = ['#c9a24a', '#8a6a2a', '#57421f'], STATUE: Ramp = ['#a4a6b0', '#8d8f99', '#6c6e78'], WINE: Ramp = ['#8a2a3a', '#6e1a2a', '#48101e'], DOOR: Ramp = ['#6b4a2f', '#4a3222', '#2e2018'];
/** Where the street starts (building feet) and the window glow colours. */
export const STREET = 204;
const WIN_LIT = '#ffb35a', WIN_DARK = '#1c1f33';

const skyC = document.createElement('canvas'), townC = document.createElement('canvas');
/** Window rects [x, y, w, h], in an order that spreads the lit ones across the street. */
const WINDOWS: [number, number, number, number][] = [];
/** Small lamps and flames drawn live: [x, y, size]. */
const LAMPS: [number, number, number][] = [];

/** A window in a stone or timber frame; its glass is drawn live (lit or dark). */
function win(x: number, y: number, w = 5, h = 7): void { WINDOWS.push([x, y, w, h]); px(x - 1, y - 1, w + 2, h + 2, OUTLINE); px(x - 2, y + h, w + 4, 1, '#7a7488'); }
/** A lantern on a bracket, its flame live. */
function lamp(x: number, y: number, s = 1): void { LAMPS.push([x, y, s]); }
function door(x: number, w: number, h: number): void { moulding(x, STREET, w, h, 2, STONE); lancet(x, STREET, w, h, DOOR[1]); for (let i = -w / 2 + 2; i < w / 2; i += 3) px(x + i, STREET - h + 9, 1, h - 9, DOOR[2]); px(x - w / 2, STREET - 9, w, 1, IRON[1]); px(x - w / 2, STREET - 19, w, 1, IRON[1]); px(x + w / 2 - 3, STREET - 14, 1, 2, BRASS[0]); }
function chimney(x: number, y: number, h: number): void { tone(x, y, 8, h, STONE); px(x - 1, y - 1, 10, 2, STONE[0]); }

/** The night over the town: stars, the hole in the sky dripping ink down toward the crater, whose far rim glints with star dust. */
export function paintSky(): void {
  nightSky(VW, VH, 23, [INK, '#111730', '#1b2342', '#232a4a', '#232a4a'], 318, 46, 42); const r = makeLcg(24);
  ridge(VW, VH, (x) => 146 + Math.sin(x * 0.021) * 6 + Math.sin(x * 0.09) * 1.5, '#1a2140', '#2f3a60'); ridge(VW, VH, (x) => 158 + Math.sin(x * 0.03 + 2) * 5 + Math.sin(x * 0.11), '#141a32', '#222b4c');
  for (let i = 0; i < 26; i++) px(r() * VW, 152 + r() * 12, 1, 1, DUST_D); // stardust in the crater's wall
  dither(0, 150, VW, 40, '#2c3658', 0.16);
}

/** The street, left to right (docs/ART.md 落星镇（M2 画法）). */
export function paintTown(): void {
  WINDOWS.length = 0; LAMPS.length = 0; const r = makeLcg(41), S = STREET;
  // back row of roofs: silhouettes, a chimney here and there
  for (let x = -10, i = 0; x < VW; x += 24 + Math.floor(r() * 14), i++) { const h = 42 + Math.floor(r() * 24); px(x, S - h, 27, h, '#1d2138'); px(x, S - h, 1, h, '#2a3050'); shingles(x - 3, x + 30, S - h, S - h - 15 - (i % 3) * 5, ['#2a3050', '#1c2036', '#151829']); if (i % 3 === 0) px(x + 19, S - h - 20, 5, 16, '#1d2138'); }

  // 1. grey-statue alley (0-58): two walls close together, a row of cold statues in the dark, a small lamp before each
  px(8, S - 66, 44, 66, '#12141f'); dither(8, S - 66, 44, 40, '#1d2136', 0.4); masonry(0, S - 80, 13, 80, STONE, r, 8); masonry(48, S - 74, 13, 74, STONE, r, 8); px(8, S - 66, 44, 5, TIMBER[1]); px(8, S - 66, 44, 1, TIMBER[0]);
  for (const [i, x] of [11, 23, 35, 47].entries()) {
    const y = S - 2 - (i % 2), h = 17 + (i % 2) * 3; poly([[x - 3, y - h], [x + 3, y - h], [x + 5, y], [x - 5, y]], STATUE[1]); px(x + 1, y - h + 2, 3, h - 2, STATUE[2]); px(x - 3, y - h, 1, h, STATUE[0]); ell(x, y - h - 3, 3, 3.4, STATUE[1]); px(x - 2, y - h - 6, 2, 3, STATUE[0]); px(x + 1, y - h - 4, 2, 4, STATUE[2]); px(x - 4, y - h + 1, 8, 1, STATUE[0]);
    px(x - 1, y - h + 5, 1, 4, CYAN); px(x, y - h + 9, 1, 3, CYAN); px(x + 2, y - h + 12, 1, 3, '#2f7482'); px(x - 6, y, 12, 2, '#3a3a48'); px(x - 6, y, 12, 1, '#565668'); lamp(x + 4, y - 3, 0.6);
  }

  // 2. adventurers' guild (60-128): a stone hall, buttresses, a rose window over the pointed door, its star-and-sword sign
  masonry(60, S - 88, 68, 88, STONE, r, 9); dither(108, S - 88, 20, 88, STONE[2], 0.45); shingles(54, 134, S - 88, S - 124, SLATE); for (const x of [58, 124]) { tone(x, S - 78, 7, 78, STONE); poly([[x - 1, S - 78], [x + 3, S - 90], [x + 8, S - 78]], STONE[0]); }
  px(94, S - 131, 1, 9, IRON[1]); poly([[94, S - 142], [96, S - 137], [101, S - 135], [96, S - 133], [94, S - 128], [93, S - 133], [88, S - 135], [93, S - 137]], BRASS[1]); px(94, S - 139, 1, 4, BRASS[0]); ell(94, S - 64, 11, 11, STONE[0]); ell(94, S - 64, 9, 9, OUTLINE); WINDOWS.push([90, S - 68, 8, 8]);
  door(94, 16, 34); win(70, S - 72); win(113, S - 72); win(70, S - 44); win(113, S - 44);
  limb(104, S - 41, 116, S - 41, 1, 1, IRON); px(106, S - 40, 1, 3, IRON[1]); px(114, S - 40, 1, 3, IRON[1]); tone(103, S - 37, 15, 11, TIMBER); poly([[110.5, S - 37], [112, S - 33], [116, S - 31.5], [112, S - 30], [110.5, S - 26], [109, S - 30], [105, S - 31.5], [109, S - 33]], BRASS[1]); limb(106, S - 28, 114, S - 35, 1, 1, ['#c8ccd4', '#c8ccd4', '#c8ccd4']); lamp(83, S - 28); lamp(105, S - 22, 0.8);

  // 3. the beacon tower (centre left, x 150): a tall stone shaft with a stair of slits, an iron gallery, the ever-burning lamp
  const t = 150; masonry(t - 13, 47, 26, S - 47, TOWER, r, 10); px(t - 13, 47, 2, S - 47, TOWER[0]); dither(t + 3, 47, 10, S - 47, TOWER[2], 0.55); px(t + 12, 47, 1, S - 47, OUTLINE); tone(t - 17, S - 14, 34, 14, TOWER); px(t - 18, S - 15, 36, 2, TOWER[0]);
  for (const y of [100, 150]) { px(t - 15, y, 30, 3, TOWER[1]); px(t - 15, y, 30, 1, TOWER[0]); } door(t, 12, 24); win(t - 2, 76, 4, 9); win(t - 2, 122, 4, 9);
  for (const k of [-1, 1]) for (let j = 0; j < 6; j++) px(t + k * (13 + j) - (k > 0 ? 1 : 0), 52 - j, 1, 6 - j * 0.6, TOWER[1]); px(t - 19, 42, 38, 5, IRON[1]); px(t - 19, 42, 38, 1, IRON[0]); for (let i = 0; i < 8; i++) px(t - 18 + i * 5, 34, 1, 8, IRON[1]); px(t - 19, 34, 38, 1, IRON[0]);
  px(t - 8, 24, 16, 18, '#2a1c14'); for (const x of [t - 10, t - 3, t + 2, t + 8]) px(x, 23, 2, 19, IRON[1]); shingles(t - 14, t + 14, 24, 7, SLATE); px(t - 1, 1, 2, 7, IRON[0]); poly([[t - 6, 2], [t + 5, 3], [t - 6, 5]], IRON[1]); lamp(t, 38, 2.6);

  // 4. forge (180-240): timber and plaster, a big chimney, the open front with the fire, an anvil, bars and shoes on the wall
  px(180, S - 62, 60, 62, PLASTER[1]); dither(180, S - 62, 60, 62, PLASTER[2], 0.3); framing(180, 240, S - 62, S - 32, TIMBER); chimney(187, S - 100, 34); shingles(174, 246, S - 62, S - 92, TILE, 16); tone(180, S - 33, 4, 33, TIMBER); tone(236, S - 33, 4, 33, TIMBER);
  px(184, S - 30, 32, 30, '#120c0e'); masonry(190, S - 20, 20, 20, ['#5a4a48', '#3c3032', '#241c20'], r, 6); px(193, S - 13, 14, 11, '#1c0f0c'); lamp(200, S - 3, 1.8); tone(219, S - 9, 14, 4, IRON); px(231, S - 9, 5, 2, IRON[0]); tone(223, S - 5, 6, 5, IRON);
  win(219, S - 53); win(229, S - 53); limb(217, S - 28, 234, S - 28, 1, 1, IRON); for (const [x, h] of [[219, 9], [223, 6], [227, 10], [231, 7]]) px(x, S - 27, 1, h, IRON[0]); tone(205, S - 45, 14, 10, TIMBER); px(211, S - 43, 2, 6, '#9aa0a8'); px(209, S - 43, 6, 2, '#c8ccd4');

  // 5. candy stall (254-292): a cart under a striped awning, jars, bags and tiny lanterns
  for (let i = 0; i < 40; i++) { const c = Math.floor(i / 5) % 2 ? WINE : (['#d8c8a8', '#b8a888', '#8a7c68'] as const), d = 2 + Math.round(Math.sin((i % 5) / 4 * Math.PI) * 3); px(253 + i, S - 42, 1, 3, c[0]); px(253 + i, S - 39, 1, 3, c[1]); px(253 + i, S - 36, 1, d, c[2]); }
  px(257, S - 34, 2, 16, TIMBER[1]); px(287, S - 34, 2, 16, TIMBER[1]); tone(255, S - 19, 36, 13, TIMBER); px(253, S - 21, 40, 2, TIMBER[0]); for (let x = 262; x < 290; x += 8) px(x, S - 17, 1, 10, TIMBER[2]);
  for (const x of [263, 283]) { ell(x, S - 5, 5, 5, TIMBER[2]); ell(x, S - 5, 3, 3, TIMBER[0]); ell(x, S - 5, 1, 1, TIMBER[2]); } for (const [i, c] of ['#d86a8a', '#8ac8a0', '#d8a860', '#7a9ad0', '#d86a8a'].entries()) { px(260 + i * 6, S - 26, 4, 5, c); px(260 + i * 6, S - 27, 4, 1, '#8a7c68'); px(260 + i * 6, S - 26, 1, 4, '#f0e0d0'); } lamp(260, S - 29, 0.7); lamp(286, S - 29, 0.7);

  // 6. repair stall (298-348): a lean-to, cogs and tools on its wall, a vice on the bench, a clock half mended
  px(298, S - 50, 50, 50, '#2c2833'); for (let x = 298; x < 348; x += 7) px(x, S - 50, 1, 50, '#201d27'); shingles(292, 354, S - 50, S - 65, SLATE, 34); tone(297, S - 50, 3, 50, TIMBER); tone(346, S - 50, 3, 50, TIMBER);
  for (const [x, y, a] of [[310, S - 35, 7], [325, S - 29, 5]]) { for (let i = 0; i < 8; i++) px(x + Math.cos(i * Math.PI / 4) * (a + 1) - 1, y + Math.sin(i * Math.PI / 4) * (a + 1) - 1, 2, 2, BRASS[1]); ell(x, y, a, a, BRASS[1]); ell(x - 0.5, y - 0.5, a - 1, a - 1, BRASS[0]); ell(x, y, a - 2, a - 2, '#201d27'); px(x - a + 1, y - 1, a * 2 - 2, 2, BRASS[1]); px(x - 1, y - a + 1, 2, a * 2 - 2, BRASS[1]); } px(335, S - 42, 2, 12, '#9aa0a8'); px(333, S - 43, 6, 3, '#c8ccd4'); limb(342, S - 42, 340, S - 30, 1, 1, IRON); tone(302, S - 17, 42, 4, TIMBER); px(306, S - 13, 3, 13, TIMBER[2]); px(337, S - 13, 3, 13, TIMBER[2]); tone(306, S - 24, 8, 7, IRON); tone(329, S - 28, 9, 11, TIMBER); ell(333, S - 23, 3, 3, '#b8ae98'); px(333, S - 25, 1, 3, INK); lamp(320, S - 41, 0.8);

  // 7. 坠星 tavern (354-434): two timbered storeys, a jetty, wide windows with people inside, a falling star for a sign
  masonry(356, S - 50, 76, 50, STONE, r, 8); px(354, S - 98, 80, 48, PLASTER[1]); dither(354, S - 98, 80, 48, PLASTER[2], 0.3); framing(354, 394, S - 98, S - 52, TIMBER); framing(392, 434, S - 98, S - 52, TIMBER); px(352, S - 53, 84, 4, TIMBER[1]); px(352, S - 53, 84, 1, TIMBER[0]); for (let x = 356; x < 434; x += 9) px(x, S - 49, 4, 2, TIMBER[2]);
  chimney(412, S - 134, 24); shingles(346, 442, S - 98, S - 132, TILE, 22); door(393, 14, 28); win(361, S - 40, 15, 13); win(410, S - 40, 15, 13); win(361, S - 86, 8, 11); win(379, S - 86, 8, 11); win(400, S - 86, 8, 11); win(418, S - 86, 8, 11);
  limb(424, S - 70, 437, S - 70, 1, 1, IRON); px(427, S - 69, 1, 3, IRON[1]); px(435, S - 69, 1, 3, IRON[1]); tone(424, S - 66, 14, 12, TIMBER); poly([[431, S - 65], [432, S - 61], [436, S - 60], [432, S - 58], [431, S - 55], [430, S - 58], [426, S - 60], [430, S - 61]], LAMP_ORANGE); px(433, S - 64, 1, 1, LAMP_ORANGE); px(434, S - 65, 1, 1, LAMP_ORANGE); lamp(382, S - 27); lamp(404, S - 27); chimney(372, S - 128, 10);

  // 8. town gate (440-480): a stone arch between two piers; beyond it, the night (mist drawn live)
  masonry(440, S - 84, 40, 24, TOWER, r, 8); for (let x = 439; x < 480; x += 11) tone(x, S - 92, 7, 9, TOWER); masonry(440, S - 62, 11, 62, TOWER, r, 9); masonry(471, S - 62, 9, 62, TOWER, r, 9); moulding(461, S, 21, 62, 2, STONE); lancet(461, S, 21, 62, INK); lamp(446, S - 44); limb(443, S - 40, 449, S - 40, 1, 1, IRON);

  // the street: worn cobbles in courses, a gutter, puddles
  fade(0, S, VW, VH - S, ['#231f2c', '#2e2938', '#3a3346']); px(0, S, VW, 2, '#15121b'); px(0, S + 2, VW, 1, '#4a4356');
  for (let i = 0, y = S + 4; y < VH; i++, y += 5 + (i >> 1)) for (let x = (i % 2) * -7 - Math.floor(r() * 5); x < VW;) { const w = 10 + i + Math.floor(r() * 5), h = 4 + (i >> 1), c = r(); px(x, y, w - 1, h, c < 0.35 ? '#39323f' : c < 0.75 ? '#322c3a' : '#2b2633'); px(x + 1, y, w - 3, 1, c < 0.6 ? '#4c4454' : '#403948'); x += w; }
  for (const [x, y, a] of [[118, 254, 17], [300, 226, 13], [388, 257, 20]]) { ell(x, y, a, a * 0.2, '#1c1d2e'); px(x - a * 0.5, y - 1, a * 0.8, 1, '#3b4468'); }

  // spread lit windows across the street rather than left to right
  for (let i = WINDOWS.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [WINDOWS[i], WINDOWS[j]] = [WINDOWS[j], WINDOWS[i]]; }
}

/** Draws the static layers once (call again after a resize is not needed: the picture is in logical px). */
export function prerenderTown(): void {
  for (const [c, paint] of [[skyC, paintSky], [townC, paintTown]] as const) { c.width = VW; c.height = VH; c.getContext('2d')!.drawImage(toCanvas(paintPix(VW, VH, paint)), 0, 0); }
}

/** A flickering lamp: warm glow, flame. Flames hold still while frozen. */
function flame(x: number, y: number, s: number, i: number): void {
  const t = game.frozen ? 0 : game.atime, f = (Math.sin(t * 9 + i * 1.7) + Math.sin(t * 13 + i)) * 0.25;
  g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(x, y, 1, x, y, 14 * s); rg.addColorStop(0, 'rgba(255,150,60,.32)'); rg.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = rg; g.fillRect(x - 14 * s, y - 14 * s, 28 * s, 28 * s); g.globalCompositeOperation = 'source-over';
  const w = Math.max(1, Math.round(2 * s)), h = Math.max(2, Math.round((3 + f) * s));
  px(x - w / 2, y - h, w, h, LAMP_ORANGE); px(x - w / 4, y - h * 0.6, Math.max(1, w / 2), Math.max(1, h * 0.5), '#ffd9a0');
}

/** Ink mist outside the gate, cold cyan at its edge, creeping along the ground. */
function mist(): void {
  const t = game.frozen ? 0 : game.atime;
  g.save(); g.beginPath(); g.rect(450, 120, 30, STREET - 120 + 30); g.rect(470, STREET - 10, 10, 40); g.clip();
  for (let i = 0; i < 6; i++) {
    const x = 452 + ((i * 9 + t * 4) % 30), y = STREET - 8 - (i % 3) * 14;
    ell(x, y, 12, 6, i % 2 ? '#10142a' : INK); ell(x - 4, y - 4, 6, 2, i % 2 ? '#2f7482' : '#1b3a52');
  }
  g.restore();
  g.globalAlpha = 0.6; for (let i = 0; i < 3; i++) ell(476 - i * 8 + Math.sin(t + i) * 2, STREET + 8 + i * 3, 10, 3, INK); g.globalAlpha = 1;
}

/** The night sky only (ending and credits): stars, the sky hole, the crater rim. */
export function drawSky(): void { g.drawImage(skyC, 0, 0); }

/** The town picture with `share` (0-1) of its windows lit; in an ending's show (BACKLOG 166b) also of its `lamps`, how much `mist` is left at the gate, and what is up in the sky `behind` the houses. */
export function drawTown(share: number, o: { lamps?: number; mist?: number; behind?: () => void } = {}): void {
  g.drawImage(skyC, 0, 0); o.behind?.(); g.drawImage(townC, 0, 0);
  const n = Math.round(WINDOWS.length * share);
  WINDOWS.forEach(([x, y, w, h], i) => {
    px(x, y, w, h, i < n ? WIN_LIT : WIN_DARK);
    if (i < n) { px(x, y + h - 2, w, 2, '#e07a2a'); if (w >= 12) { px(x + 3, y + 5, 4, h - 5, '#3a2418'); px(x + 4, y + 3, 2, 2, '#3a2418'); } }
    px(x + (w >> 1), y, 1, h, OUTLINE); if (h > 7) px(x, y + (h >> 1), w, 1, OUTLINE);
  });
  const m = Math.round(LAMPS.length * (o.lamps ?? 1)); LAMPS.forEach(([x, y, s], i) => { if ((i * 7) % LAMPS.length < m || m === LAMPS.length) flame(x, y, s, i); });
  const a = g.globalAlpha; g.globalAlpha = a * (o.mist ?? 1); if ((o.mist ?? 1) > 0.3) mist(); g.globalAlpha = a;
}

/** Number of windows in the picture and how many are lit at `share` (tests read the tier through this). */
export const windowCount = (share: number): { total: number; lit: number } => ({ total: WINDOWS.length, lit: Math.round(WINDOWS.length * share) });
