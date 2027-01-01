// 对话头像 (BACKLOG 182, docs/ART.md 对话头像): whoever speaks as a 24 × 24 bust in a dark gold iron frame, painted once and
// kept. The one way to draw one: beside a speech bubble, in the HUD's corner, 皮普的本子, the credits, the panels' titles.
// 诺瓦 follows the branch (and 血怒's red eyes); 你的影子 is the same face in ink. 图纸 and 请帖 are a small sheet of paper.
import { game, save } from '../logic/state';
import { perClass } from '../logic/heroClass';
import { DARK_GOLD } from '../logic/consts';
import { rageTier } from '../logic/blood';
import { FOE_FACES } from './faceFoes';
import { TOWN_FACES } from './faceTown';
import { heroFace, type HeroLook } from './faceHero';
import { INK_LINE, WARM_LINE } from './figure';
import { drawTo, px, setShades, setTint, shadesNow, tintColor } from './gfx';
import { Pix, pixel } from './pix';

export const FACE = 24;
/** 你的影子: the hero's outline with a face of nothing but night ink and two cold eyes. */
const INKY = (c: string): string => { const n = parseInt(c.slice(1), 16), l = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; return l > 0.75 ? '#2b3050' : l > 0.45 ? '#1c2444' : l > 0.2 ? '#141a3a' : '#0b0d18'; };
const BACK = ['#232a4a', '#1a2040'], STAR = '#ffd36b', STAR_D = '#a87c34', GOLD_D = '#5e4a2c';

function plan(): void { px(5, 4, 14, 16, '#d8c49a'); px(5, 4, 14, 1, '#efe3c8'); px(18, 5, 1, 15, '#a08a60'); px(4, 3, 16, 2, '#b89c6a'); px(4, 19, 16, 2, '#b89c6a'); for (const y of [7, 9]) px(7, y, 9, 1, '#5a6aa8'); px(8, 11, 1, 5, '#5a6aa8'); px(11, 11, 1, 5, '#5a6aa8'); px(14, 11, 1, 3, '#5a6aa8'); px(14, 15, 3, 3, '#a83c44'); }
function letter(): void { px(3, 6, 18, 13, '#efe3c8'); px(3, 18, 18, 1, '#a08a60'); px(20, 7, 1, 12, '#c8b48a'); for (let i = 0; i < 9; i++) { px(3 + i, 6 + i * 0.7, 1, 1, '#a08a60'); px(20 - i, 6 + i * 0.7, 1, 1, '#a08a60'); } px(10, 10, 5, 5, '#a8823a'); px(11, 11, 3, 3, '#6e1a2a'); }
const PAPERS: Record<string, () => void> = { plan, letter };

/** Has a picture of their own (a paper has one, but no frame). */
export const hasFace = (id: string): boolean => id === 'hero' || id === 'shadow' || id in TOWN_FACES || id in FOE_FACES || id in PAPERS;
export const isPaper = (id: string): boolean => id in PAPERS;

/** Paints `id`'s picture, frame and all. */
export function paintFace(id: string, look: HeroLook = 'none', red = false, data?: Uint32Array): Pix {
  const p = new Pix(FACE, FACE, 0, 0, data), tint = tintColor(), shades = shadesNow(), ink = id === 'shadow';
  setTint(null); setShades(ink ? INKY : null);
  try {
    drawTo(p as unknown as CanvasRenderingContext2D, () => {
      if (id === 'hero' || ink) heroFace(look, red, ink); else (TOWN_FACES[id] ?? FOE_FACES[id] ?? PAPERS[id])?.();
      if (ink) { setShades(null); heroFace.eyes('#5fd0e0'); }
    });
  } finally { setTint(tint); setShades(shades); }
  p.finish(ink ? '#3f7f96' : id === 'hero' ? INK_LINE : WARM_LINE, null); // the shadow's edge catches cold light: ink on the night would not show
  if (isPaper(id)) return p;
  // the ground behind: lighter on the lamp's side, dithered; then the frame over the outer pixel
  const d = p.data, at = (x: number, y: number): number => y * FACE + x, [lt, dk] = BACK.map(pixel);
  for (let y = 0; y < FACE; y++) for (let x = 0; x < FACE; x++) if (!d[at(x, y)]) d[at(x, y)] = x + y < 20 || (x + y < 26 && (x + y) % 2 === 0) ? lt : dk;
  const [hi, lo] = (id === 'hero' ? [STAR, STAR_D] : [DARK_GOLD, GOLD_D]).map(pixel), rivet = pixel(INK_LINE), E = FACE - 1;
  for (let i = 0; i < FACE; i++) { d[at(i, 0)] = hi; d[at(0, i)] = hi; d[at(i, E)] = lo; d[at(E, i)] = lo; }
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [E, 0, -1, 1], [0, E, 1, -1], [E, E, -1, -1]]) { d[at(x, y)] = rivet; d[at(x + sx, y + sy)] = hi; d[at(x + sx * 2, y + sy)] = lo; d[at(x + sx, y + sy * 2)] = lo; } // wrought corners
  return p;
}

/** Each class's face before 转职. */
const BARE: Record<string, HeroLook> = { swordsman: 'none', gunner: 'gunner', mage: 'mage', assassin: 'assassin', knight: 'none' /* his own: BACKLOG 320 */ };
/** The hero as they are now: the branch, 血刃's eyes red in 血怒. */
const lookNow = (): HeroLook => save.branch ?? perClass(BARE);
const redNow = (id: string): boolean => id === 'hero' && save.branch === 'blood' && game.mode !== 'title' && rageTier() > 0;
const kept = new Map<string, HTMLCanvasElement>();
/** `id`'s picture on a canvas of its own (24 × 24), or null when they have none. */
export function faceOf(id: string): HTMLCanvasElement | null {
  if (!hasFace(id)) return null;
  const own = id === 'hero' || id === 'shadow', look = own ? lookNow() : 'none', red = redNow(id), key = `${id} ${look} ${red}`;
  let c = kept.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = FACE; c.height = FACE;
  const x = c.getContext('2d'); if (!x) return c;
  const img = x.createImageData(FACE, FACE); paintFace(id, look, red, new Uint32Array(img.data.buffer)); x.putImageData(img, 0, 0);
  kept.set(key, c); return c;
}
/** Draws `id`'s picture `size` px across at (x, y) of a canvas; false when they have none. */
export function drawFace(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number): boolean {
  const c = faceOf(id); if (!c) return false;
  const s = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(c, Math.round(x), Math.round(y), Math.round(size), Math.round(size)); ctx.imageSmoothingEnabled = s; return true;
}
/** Puts `id`'s picture on the panel canvas `cv`. */
export function faceOn(cv: HTMLCanvasElement, id: string): HTMLCanvasElement {
  cv.width = FACE; cv.height = FACE; cv.dataset.who = id; cv.setAttribute('aria-hidden', 'true');
  const x = cv.getContext('2d'); if (x) drawFace(x, id, 0, 0, FACE); return cv;
}
