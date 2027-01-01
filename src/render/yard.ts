// 冒险者公会's back yard (docs/ART.md 训练场; also the 修炼场's backdrop; redrawn in BACKLOG 181): the night sky with its hole,
// the town's roofs and the beacon tower over a plank fence, lamps on it, racks of greatswords, of katanas and of short
// swords (each its own), straw and shields against it, raked and trodden sand. Painted once; the lamps flicker.
import { ROOM, VH, VW } from '../logic/consts';
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import { dither, fade, flame, flicker, glow, lancet, masonry, paintPix, poly, shingles, toCanvas } from './scenePix';
import { drawSky } from './townScene';

const WOOD: Ramp = ['#7c5c3c', '#543c28', '#36271c'], POST: Ramp = ['#8a6844', '#5e442c', '#3a2a1e'], STEEL: Ramp = ['#b4bac8', '#7c8290', '#4a4e5c'], IRON: Ramp = ['#6a6e7c', '#40434f', '#22242d'], STRAW: Ramp = ['#a88c50', '#7c6638', '#524426'], WALL: Ramp = ['#2c2a40', '#201f31', '#171624'], ROOF: Ramp = ['#38304a', '#282338', '#1b1828'];
/** Racks against the fence and the lamps on it (world x). */
const RACKS = [160, 400, 660, 900], LAMPS = [70, 290, 530, 780];
/** The bales of straw (world x of the left end). */
export const BALES = [240, 730];
const top = ROOM.top;

/** A rack, one kind of blade each (`i`): 巨剑 standing broad and tall, 太刀 lying curved on pegs one over another, 短剑 in a row hung by their brass hilts, points down; the fourth is 巨剑 again. */
function rack(x: number, i: number): void {
  const y = top + 1, kind = i % 3, h = kind === 2 ? 36 : 44; for (const s of [-25, 23]) { tone(x + s, y - h, 4, h, POST); limb(x + s + 1, y - 10, x + s + (s < 0 ? -6 : 9), y, 3, 2, POST); }
  if (kind === 0) {
    tone(x - 26, y - 38, 54, 4, POST);
    for (const [q, l] of [[-14, 50], [2, 55], [18, 47]]) { poly([[x + q - 4, y - l + 7], [x + q, y - l], [x + q + 4, y - l + 7], [x + q + 4, y - 14], [x + q - 4, y - 14]], STEEL[1]); px(x + q - 4, y - l + 7, 2, l - 21, STEEL[0]); px(x + q, y - l + 9, 1, l - 25, STEEL[2]); px(x + q + 3, y - l + 7, 1, l - 21, STEEL[2]); px(x + q - 7, y - 15, 15, 3, IRON[1]); px(x + q - 7, y - 15, 15, 1, IRON[0]); px(x + q - 1, y - 12, 3, 9, WOOD[2]); px(x + q - 2, y - 4, 5, 3, IRON[0]); }
    tone(x - 26, y - 21, 54, 4, POST);
  } else if (kind === 1) {
    for (const [k, b] of [[0, 40], [1, 28], [2, 16]]) { // edge up, the curve plain: a bright blade, a dark sheath, a blade again
      for (let q = -30; q < 33; q++) { const u = (q + 30) / 62, c = Math.round(Math.sin(u * Math.PI) * -5), d = y - b + c, hilt = q < -14; if (hilt) { px(x + q, d, 1, 3, (q + 30) % 4 < 2 ? '#8a3038' : '#3a1c24'); continue; } if (k === 1) { px(x + q, d, 1, 3, '#3a2630'); px(x + q, d, 1, 1, '#6a4652'); } else if (q < 30 || k) { px(x + q, d, 1, 1, '#d4d8e2'); px(x + q, d + 1, 1, q > 28 ? 1 : 2, q % 6 < 3 ? STEEL[1] : STEEL[2]); } }
      px(x - 14, y - b - 5, 2, 7, '#c9a24a'); for (const s of [-24, 24]) { px(x + s, y - b + 1, 4, 2, WOOD[0]); px(x + s, y - b - 1, 1, 2, WOOD[0]); }
    }
  } else {
    tone(x - 26, y - 34, 54, 4, POST); tone(x - 26, y - 9, 54, 3, POST);
    for (let k = 0; k < 5; k++) { const q = x - 17 + k * 9; px(q - 1, y - 41, 3, 3, '#c9a24a'); px(q, y - 38, 1, 5, WOOD[2]); px(q - 3, y - 33, 7, 2, '#a8823a'); px(q - 1, y - 31, 3, 15, STEEL[0]); px(q + 1, y - 31, 1, 15, STEEL[2]); px(q, y - 16, 1, 3, STEEL[0]); }
  }
}
export function paintYard(): void {
  const r = makeLcg(41);
  // roofs beyond the fence, chimneys, a lit window here and there; the beacon tower far off over them
  for (let x = -20, i = 0; x < ROOM.w; i++) { const w = 46 + r() * 26, h = 34 + r() * 26, y = top - 30 - h; px(x, y, w, h + 30, WALL[1]); dither(x + w * 0.6, y, w * 0.4, h, WALL[2], 0.6); shingles(Math.round(x - 4), Math.round(x + w + 4), Math.round(y), Math.round(y - 20 - r() * 12), ROOF, i % 3 ? 0 : 14); if (i % 2) tone(x + w * 0.7, y - 26, 7, 18, WALL); for (let k = 0; k < 2; k++) if (r() < 0.55) { const q = Math.round(x + 9 + k * 22); px(q, y + 8, 6, 8, '#b0682e'); px(q + 3, y + 8, 1, 8, WALL[2]); px(q, y + 12, 6, 1, WALL[2]); } x += w - 5; }
  masonry(462, 44, 28, top - 44, ['#4c4862', '#35324a', '#232134'], r, 9); dither(480, 44, 10, top - 44, '#232134', 0.6); lancet(476, 96, 7, 16, '#b0682e'); lancet(476, 132, 7, 16, '#141320');
  px(457, 40, 38, 5, '#4c4862'); px(457, 40, 38, 1, '#6a6684'); for (let x = 458; x < 494; x += 5) px(x, 34, 1, 6, '#4c4862'); for (const x of [465, 484]) tone(x, 24, 3, 16, IRON); shingles(460, 492, 24, 4, ROOF); px(475, 0, 2, 5, ROOF[0]);
  // the fence: uneven planks between posts, two rails
  for (let x = 0; x < ROOM.w;) { const w = 8 + Math.floor(r() * 5), h = 33 + Math.floor(r() * 5), c = r() < 0.3 ? WOOD[2] : r() < 0.6 ? '#4a3524' : WOOD[1]; px(x, top - h, w, h + 1, c); poly([[x, top - h], [x + w / 2, top - h - 4], [x + w, top - h]], c); px(x, top - h, 1, h, WOOD[0]); px(x + w - 1, top - h, 1, h + 1, '#1d1612'); if (r() < 0.4) ell(x + w / 2, top - 10 - r() * 18, 1, 2, WOOD[2]); if (r() < 0.5) dither(x + 2, top - h + 4, w - 4, h - 6, WOOD[2], 0.25); x += w; }
  for (const y of [top - 28, top - 11]) { px(0, y, ROOM.w, 4, POST[1]); px(0, y, ROOM.w, 1, POST[0]); px(0, y + 4, ROOM.w, 1, '#1d1612'); for (let x = 5; x < ROOM.w; x += 23) px(x, y + 1, 1, 1, IRON[0]); }
  for (let x = 30; x < ROOM.w; x += 120) { tone(x, top - 46, 8, 47, POST); px(x - 1, top - 48, 10, 3, POST[0]); }
  for (const x of LAMPS) { limb(x, top - 40, x, top - 58, 3, 2, POST); limb(x, top - 57, x + 9, top - 58, 2, 1, IRON); px(x + 8, top - 57, 1, 3, IRON[1]); px(x + 4, top - 54, 9, 2, IRON[0]); px(x + 5, top - 52, 7, 8, '#2a1c18'); px(x + 4, top - 44, 9, 2, IRON[1]); }
  RACKS.forEach(rack);
  // bales of straw, round shields, a barrel of practice sticks
  for (const x of BALES) { tone(x, top - 15, 30, 16, STRAW); for (let i = 0; i < 26; i++) px(x + 1 + r() * 27, top - 14 + r() * 13, 3, 1, STRAW[r() < 0.5 ? 0 : 2]); px(x + 8, top - 15, 1, 16, WOOD[2]); px(x + 21, top - 15, 1, 16, WOOD[2]); tone(x + 6, top - 27, 22, 13, STRAW); px(x + 16, top - 27, 1, 13, WOOD[2]); }
  for (const x of [340, 590]) { ell(x, top - 10, 10, 11, IRON[1]); ell(x, top - 10, 8, 9, '#6e2a30'); ell(x - 1, top - 11, 5, 6, '#8a3a3c'); ell(x, top - 10, 3, 3, IRON[0]); }
  for (const x of [470, 838]) { for (const q of [-4, 0, 4]) limb(x + q, top - 14, x + q * 2, top - 36, 2, 2, POST); tone(x - 9, top - 20, 18, 21, WOOD); for (const q of [-17, -5]) px(x - 9, top + q, 18, 2, IRON[1]); }
  // the sand: raked in long lines, trodden round the posts and the racks
  fade(0, top, ROOM.w, VH - top, ['#2b2320', '#3a3029', '#453930']); px(0, top, ROOM.w, 2, '#1a1412');
  for (let i = 0; i < 11; i++) for (let x = 0; x < ROOM.w; x++) if ((x * 7 + i * 13) % 19 > 5) px(x, top + 9 + i * 7 + Math.round(Math.sin(x * 0.013 + i * 0.4) * 2), 1, 1, i % 2 ? '#4e4136' : '#332a24');
  for (let i = 0; i < 46; i++) { const x = r() * ROOM.w, y = top + 7 + r() * (VH - top - 12), a = 6 + r() * 14; ell(x, y, a, a * 0.22, '#352b25'); px(x - a * 0.6, y + a * 0.2, a * 1.2, 1, '#54463a'); }
  for (let i = 0; i < 230; i++) px(r() * ROOM.w, top + 4 + r() * (VH - top - 5), 1 + Math.floor(r() * 3), 1, r() < 0.5 ? '#5a4b3e' : '#2b2320');
}

let yard: HTMLCanvasElement | null = null;
/** The backdrop: the night sky (no moon), then the yard at the camera, lamps flickering on the fence and the beacon burning; `out`: the lamp (the last) somebody has blown out, how far it burns (古斯塔夫, BACKLOG 326). */
export function drawYard(cam: number, out = 1): void {
  yard ??= toCanvas(paintPix(ROOM.w, VH, paintYard)); drawSky(); g.drawImage(yard, -Math.round(cam), 0);
  const b = Math.round(476 - cam); if (b > -50 && b < VW + 50) { glow(b, 32, 44, '255,150,60', 0.5 + 0.08 * flicker(9)); flame(b, 39, 3, 9); }
  for (const [i, lx] of LAMPS.entries()) { const x = Math.round(lx + 8 - cam); const k = i === LAMPS.length - 1 ? out : 1; if (x < -40 || x > VW + 40 || k <= 0) continue; glow(x, top - 48, 34, '255,150,60', (0.36 + 0.06 * flicker(i)) * k); flame(x, top - 45, 2, i); }
}
