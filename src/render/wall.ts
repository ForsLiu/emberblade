// The lower half of a portrait phone, behind the touch keys (BACKLOG 183b, docs/ART.md 竖屏的下半屏): a wall of deep indigo
// stone, a dark-gold wrought-iron edge along its top, a small dimmed lamp in each bottom corner. Painted once a size, still,
// saying nothing, always fainter than the keys on it.
import { makeLcg } from '../logic/rng';
import { $ } from '../ui/dom';
import type { Ramp } from './figure';
import { ell, px } from './gfx';
import { dither, masonry, paintPix, toCanvas } from './scenePix';

const STONE: Ramp = ['#1c2140', '#171b34', '#11142a'], GOLD = '#8a6e45', GOLD_D = '#4a3c2a', IRON = '#0b0d18';
/** The wall `w` × `h` picture px. */
export function paintWall(w: number, h: number): void {
  masonry(0, 0, w, h, STONE, makeLcg(77), 14);
  for (let i = 0; i < 5; i++) dither(0, h - 60 + i * 12, w, 12, '#0f1226', 0.1 + i * 0.1);
  // the iron edge: two bars, scrolls between them, a diamond in the middle
  px(0, 0, w, 10, IRON); px(0, 1, w, 1, GOLD); px(0, 8, w, 1, GOLD_D);
  const m = Math.floor(w / 2);
  for (let x = m % 14; x < w; x += 14) if (Math.abs(x - m) > 6) { px(x - 3, 3, 5, 1, GOLD_D); px(x - 4, 4, 1, 3, GOLD_D); px(x + 2, 4, 1, 2, GOLD_D); px(x - 3, 7, 3, 1, GOLD_D); px(x, 5, 1, 2, GOLD_D); }
  for (let i = -3; i <= 3; i++) px(m + i, 1 + Math.abs(i), 1, 7 - Math.abs(i) * 2, GOLD);
  for (const x of [12, w - 13]) { // the lamps: an iron cage, the flame turned low
    const y = h - 14; for (let r = 18; r > 6; r -= 3) dither(x - r, y - r, r * 2, r * 2, '#2a2430', 0.1);
    px(x, y - 14, 1, 6, IRON); ell(x, y, 5, 7, IRON); px(x - 3, y - 4, 7, 8, '#2c1f1e'); px(x - 1, y - 2, 3, 5, '#7a4722'); px(x, y - 1, 1, 3, '#9a6232'); px(x - 4, y - 7, 9, 2, GOLD_D); px(x - 4, y + 5, 9, 2, GOLD_D); px(x, y - 5, 1, 10, IRON);
  }
}
let size = '';
/** Puts the wall under the stage: `w` × `h` CSS px (`w` 0: not a portrait screen), `k` CSS px to a picture px. */
export function drawWall(w: number, h: number, k: number): void {
  const box = $('wall'), on = w > 0 && h > 20; box.hidden = !on; if (!on) return;
  const a = Math.ceil(w / k), b = Math.ceil(h / k), key = a + 'x' + b; if (key === size) return;
  size = key; box.replaceChildren(toCanvas(paintPix(a, b, () => paintWall(a, b))));
}
