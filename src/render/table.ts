// 黄铜大厅's long table (docs/ART.md 物件·长桌和上座; redrawn in BACKLOG 183d): scenery of the boss room behind the seat, it stays
// on a replay when the seat does not. Brass over a wine-red cloth that hangs in folds, its hem
// scalloped with a brass fringe, the turned legs in the dark under it. Painted once; the candles' flames are live.
import { LAMP_ORANGE } from '../logic/consts';
import { game, W } from '../logic/state';
import { tableData } from '../logic/seat';
import { limb, tone, type Ramp } from './figure';
import { ell, g, px, tinted } from './gfx';
import { dither, glow, glowPic, paintPix, toCanvas } from './scenePix';

const CLOTH: Ramp = ['#7c2434', '#521522', '#320c16'], WOOD: Ramp = ['#5e3a26', '#3e2418', '#26150f'], BRASS: Ramp = ['#d8b45c', '#a07c38', '#5e4620'];
/** The candelabra, how far along the table; its candles: x from the middle, y over the table's top. */
const STANDS = [0.3, 0.72], CANDLES = [[-8, -15], [0, -20], [8, -15]] as const;
/** Room over the table's top in its picture. */
export const OVER = 26;

/** The table `w` px long, its top at y = OVER. */
export function paintTable(w: number): void {
  const y = OVER;
  for (const x of [6, w * 0.33, w * 0.66, w - 12]) { tone(Math.round(x), y + 14, 5, 13, WOOD); px(Math.round(x) - 1, y + 25, 7, 3, WOOD[1]); px(Math.round(x) - 1, y + 25, 7, 1, WOOD[0]); }
  // the cloth on top, lit along the far edge and by each candelabrum
  px(2, y, w - 4, 1, '#94303f'); px(1, y + 1, w - 2, 3, CLOTH[0]); px(0, y + 4, w, 1, CLOTH[2]); for (const f of STANDS) { const c = Math.round(w * f); dither(c - 26, y + 1, 52, 3, '#a8483e', 0.4); }
  // hanging down: folds of uneven width, each lit on its left and dark where it turns under; deeper in the middle of each swag
  for (let x = 0, i = 0; x < w; i++) {
    const f = Math.min(w - x, 7 + (i * 5) % 6); for (let k = 0; k < f; k++) { const q = x + k, sag = Math.round(Math.abs(Math.sin(q / 25 * Math.PI)) * 5), c = k < 2 ? CLOTH[0] : k < f * 0.6 ? CLOTH[1] : CLOTH[2]; px(q, y + 5, 1, 9 + sag, c); if (k < 2) px(q, y + 11, 1, 3 + sag, CLOTH[1]); px(q, y + 14 + sag, 1, 1, BRASS[1]); if (q % 2) px(q, y + 15 + sag, 1, 1, BRASS[2]); }
    x += f;
  }
  dither(0, y + 5, w, 2, '#26080f', 0.5); // the shade under the edge
  // set for a feast nobody is at: plates, goblets, a covered dish, a bowl of fruit
  for (let x = 14, i = 0; x < w - 12; x += 23, i++) {
    if (STANDS.some((f) => Math.abs(w * f - x) < 13)) continue;
    if (i % 4 === 1) { ell(x, y - 1, 8, 2, BRASS[1]); ell(x, y - 3, 6, 4.5, BRASS[1]); px(x - 4, y - 6, 3, 2, BRASS[0]); px(x - 1, y - 9, 2, 2, BRASS[0]); px(x - 8, y - 1, 16, 1, BRASS[2]); }
    else if (i % 4 === 3) { for (const [a, b, c] of [[-3, -5, '#8a3a30'], [2, -5, '#7a6a30'], [0, -8, '#96483a']] as const) { ell(x + a, y + b, 2.5, 2.5, c); px(x + a - 1, y + b - 2, 1, 1, '#c89868'); } ell(x, y - 2, 6, 2.5, BRASS[1]); px(x - 5, y - 3, 10, 1, BRASS[0]); px(x - 2, y, 4, 1, BRASS[2]); }
    else { ell(x, y, 6, 2, BRASS[1]); ell(x, y, 4, 1, BRASS[0]); px(x + 8, y - 6, 3, 3, BRASS[1]); px(x + 8, y - 6, 1, 3, BRASS[0]); px(x + 9, y - 3, 1, 3, BRASS[2]); px(x + 8, y, 3, 1, BRASS[1]); }
  }
  for (const f of STANDS) { const c = Math.round(w * f); tone(c - 1, y - 17, 3, 17, BRASS); px(c - 4, y - 1, 9, 2, BRASS[1]); px(c - 4, y - 1, 9, 1, BRASS[0]); for (const s of [-1, 1]) { limb(c, y - 8, c + s * 8, y - 9, 2, 2, BRASS); limb(c + s * 8, y - 9, c + s * 8, y - 12, 2, 2, BRASS); } for (const [q, j] of CANDLES) { px(c + q - 1, y + j, 3, 4, '#c8bda4'); px(c + q - 1, y + j, 1, 4, '#e4dac4'); px(c + q - 2, y + j + 4, 5, 1, BRASS[0]); } }
}

const kept = new Map<number, HTMLCanvasElement>();
/** The table at the camera, its candles burning (out in 百星井). */
export function drawTable(cam: number): void {
  const s = tableData();
  if (!s) return;
  const [a, b] = W.D.props.table, w = Math.round(b - a), x0 = Math.round(s.x + a - cam), y = Math.round((s.y ?? W.D.props.y) - 30);
  // its picture and its light are made as the room comes up, not when the fight first gets that far (BACKLOG 294)
  let c = kept.get(w); if (!c) { c = toCanvas(paintPix(w, OVER + 30, () => paintTable(w))); kept.set(w, c); glowPic(30, '236,160,80'); }
  if (x0 + w < -10 || x0 > 500) return;
  g.globalAlpha = 0.4; ell(x0 + w / 2, y + 28, w / 2 + 6, 5, '#000'); g.globalAlpha = 1;
  g.drawImage(c, x0, y - OVER);
  if (tinted() || game.well) return;
  for (const f of STANDS) { const cx = x0 + Math.round(w * f); glow(cx, y - 14, 30, '236,160,80', 0.2); for (const [q, j] of CANDLES) { const h = 3 + Math.round(0.5 + 0.5 * Math.sin(game.atime * 9 + q * 2 + f * 7)); px(cx + q, y + j - h, 1, h, LAMP_ORANGE); px(cx + q, y + j - 2, 1, 1, '#ffd9a0'); } }
}
