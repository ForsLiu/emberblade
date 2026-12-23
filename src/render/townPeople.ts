// The people of 落星镇 in the town picture (BACKLOG 27, docs/ART.md 落星镇的人): small (24-40 px) but each with the
// card's three points. `x, y` is the foot; sprites face right and are mirrored for `face` -1.
import { LAMP_ORANGE } from '../logic/consts';
import { game } from '../logic/state';
import { figure, WARM_LINE } from './figure';
import { g, px, ell, drawTo } from './gfx';
import { drawLitPerson, litPerson } from './props';
import { drawTownKing } from './king';
import { drawTownSelene, townOf } from './selene';

/** docs/ART.md palette: 围巾红, 黄铜, 星塔蓝, 木褐, 象牙白. */
const SCARF = '#e8551f', BRASS = '#c9a24a', BRASS_D = '#8a6a2a', TOWER_BLUE = '#3a4a8a', WOOD = '#6b4a2f', IVORY = '#efe3c8';
const SKIN = '#d9a27a', SKIN_D = '#b07a58';

/** A small flame (lamp, pole tip), still while frozen. */
function tipFlame(x: number, y: number): void {
  const f = game.frozen ? 0 : Math.sin(game.atime * 11 + x) > 0 ? 1 : 0;
  px(x - 1, y - 3 - f, 3, 3 + f, LAMP_ORANGE); px(x, y - 2, 1, 2, '#ffd9a0');
}

/** 玛格 (36): stocky middle-aged woman, thick grey braid, brass clockwork left arm, a long lamplighting pole with a hook and a flame on her shoulder, red scarf, patched coat. */
function mag(x: number, y: number): void {
  px(x - 6, y - 12, 5, 12, '#3a3040'); px(x + 1, y - 12, 5, 12, '#3a3040'); px(x - 7, y - 2, 6, 2, '#241a14'); px(x + 1, y - 2, 6, 2, '#241a14');
  px(x - 9, y - 27, 18, 16, '#5a4a3a'); px(x - 9, y - 13, 18, 2, '#4a3a2c'); px(x - 6, y - 21, 4, 4, '#7a6048'); // patch
  // the pole on her shoulder: from behind her back up and forward, hook and flame at the tip
  g.strokeStyle = WOOD; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 14, y - 16); g.lineTo(x + 14, y - 44); g.stroke();
  g.strokeStyle = '#4a4e58'; g.lineWidth = 1; g.beginPath(); g.arc(x + 16, y - 43, 2, Math.PI, 0); g.stroke();
  tipFlame(x + 15, y - 46);
  // braid down her back
  px(x - 8, y - 30, 3, 14, '#9a9aa4'); px(x - 8, y - 17, 3, 2, SCARF);
  ell(x, y - 31, 5, 5, SKIN); px(x - 5, y - 36, 10, 3, '#a8a8b2'); px(x + 2, y - 32, 1, 1, '#2a1a14');
  px(x - 7, y - 27, 14, 3, SCARF); px(x - 9, y - 26, 3, 7, SCARF);
  // brass clockwork arm in front, gripping the pole
  px(x + 5, y - 25, 3, 10, BRASS); px(x + 5, y - 21, 3, 1, BRASS_D); ell(x + 7, y - 26, 2, 2, BRASS_D); px(x + 6, y - 28, 3, 3, BRASS);
}

/** 皮普 (32): skinny boy, round glasses, a big satchel stuffed with notebooks, a cracked hourglass in his pocket, faded star-tower blue scarf. */
function pip(x: number, y: number): void {
  px(x - 3, y - 11, 2, 11, '#3a3040'); px(x + 1, y - 11, 2, 11, '#3a3040'); px(x - 4, y - 2, 4, 2, '#241a14'); px(x + 1, y - 2, 4, 2, '#241a14');
  px(x - 4, y - 23, 8, 13, '#6a5a48');
  // satchel at his hip, notebooks sticking out, strap across the chest
  px(x - 9, y - 17, 8, 8, WOOD); px(x - 8, y - 20, 2, 4, IVORY); px(x - 5, y - 21, 2, 5, '#c8b89a'); px(x - 3, y - 19, 1, 3, IVORY);
  g.strokeStyle = '#4a321e'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 4, y - 23); g.lineTo(x + 4, y - 13); g.stroke();
  // the cracked hourglass in his pocket
  px(x + 1, y - 15, 3, 1, BRASS); px(x + 1, y - 13, 3, 1, BRASS); px(x + 2, y - 14, 1, 1, '#d8c8a0');
  ell(x, y - 27, 4, 4, SKIN); px(x - 4, y - 31, 8, 3, '#5a3a22');
  px(x - 1, y - 28, 2, 2, '#1a1a24'); px(x + 2, y - 28, 2, 2, '#1a1a24'); px(x - 1, y - 28, 1, 1, '#9ab0c8'); px(x + 2, y - 28, 1, 1, '#9ab0c8');
  px(x - 4, y - 24, 8, 2, '#5a6898'); px(x - 5, y - 23, 2, 5, '#5a6898');
}

/** 老霍克 (40), lit: tall hunched night watchman, a big lantern hanging on his chest, a long halberd with a lantern hook, red scarf. */
function hock(x: number, y: number): void {
  const s = game.frozen ? 0 : Math.sin(game.atime * 6) * 1.5;
  px(x - 5, y - 14, 4, 14 + Math.min(0, s), '#2a2a3a'); px(x + 1, y - 14, 4, 14 - Math.max(0, s), '#2a2a3a');
  px(x - 6 + s, y - 2, 5, 2, '#1a1414'); px(x + 1 - s, y - 2, 5, 2, '#1a1414');
  // the halberd: shaft behind him, blade and hook up top
  px(x - 9, y - 46, 2, 44, WOOD); px(x - 12, y - 48, 7, 4, '#9aa0a8'); px(x - 11, y - 52, 2, 4, '#9aa0a8'); px(x - 7, y - 44, 3, 1, '#4a4e58'); px(x - 4, y - 44, 1, 3, '#4a4e58');
  // hunched long coat: shoulders pushed forward
  px(x - 6, y - 30, 12, 17, '#3a3448'); px(x - 4, y - 33, 12, 5, '#3a3448'); px(x - 6, y - 14, 12, 2, '#2a2436');
  ell(x + 5, y - 35, 4, 4, SKIN_D); px(x + 1, y - 39, 8, 2, '#2a2436'); px(x + 7, y - 36, 1, 1, '#1a1414');
  px(x - 3, y - 32, 12, 3, SCARF); px(x - 5, y - 31, 3, 9, SCARF);
  // the big chest lantern
  px(x + 2, y - 26, 7, 8, '#3a3030'); px(x + 3, y - 25, 5, 6, LAMP_ORANGE); px(x + 4, y - 24, 3, 3, '#ffd9a0'); px(x + 4, y - 28, 3, 2, '#3a3030');
  px(x - 7, y - 26, 3, 9, '#3a3448');
}

/** 哈罗德, lit: a gaunt engineer in tattered star-tower robes, brass goggles, a huge iron gauntlet set with a tuning crystal. */
function harold(x: number, y: number): void {
  px(x - 4, y - 8, 3, 8, '#2a2a34'); px(x + 1, y - 8, 3, 8, '#2a2a34');
  // tattered robe, ragged hem
  px(x - 5, y - 30, 10, 22, TOWER_BLUE); for (let i = 0; i < 5; i++) px(x - 5 + i * 2, y - 8, 2, i % 2 ? 3 : 1, TOWER_BLUE); px(x - 5, y - 30, 2, 22, '#5a6aa8');
  ell(x, y - 34, 4, 4, SKIN); px(x - 4, y - 38, 8, 2, '#6a6a74');
  px(x - 3, y - 36, 7, 2, BRASS); px(x - 2, y - 36, 2, 2, '#4a6a7a'); px(x + 2, y - 36, 2, 2, '#4a6a7a');
  // the gauntlet: much bigger than the arm, the tuning crystal set in its back (dull: cold cyan belongs to the long night)
  px(x + 2, y - 29, 3, 3, TOWER_BLUE); px(x + 4, y - 28, 3, 3, SKIN_D); px(x + 6, y - 27, 3, 4, '#4a4e58');
  px(x + 5, y - 31, 10, 10, '#4a4e58'); px(x + 5, y - 31, 10, 2, '#6a6e78'); px(x + 14, y - 31, 1, 10, '#2e3038'); px(x + 8, y - 28, 4, 4, '#8a7a5a');
}

/** 芬恩 (36): a bard in colourful minstrel clothes with a lute. */
function finn(x: number, y: number): void {
  px(x - 4, y - 12, 3, 12, '#5a3a7a'); px(x + 1, y - 12, 3, 12, '#c8a040');
  px(x - 6, y - 26, 12, 15, '#2a7a5a'); px(x - 6, y - 26, 6, 15, '#a83a3a'); px(x - 6, y - 12, 12, 2, '#e0c070');
  ell(x, y - 30, 4, 4, SKIN); px(x - 5, y - 35, 10, 3, '#7a2a6a'); px(x + 3, y - 38, 1, 4, '#e0c070');
  // lute across the body
  ell(x + 2, y - 17, 5, 4, '#a8703f'); ell(x + 2, y - 17, 1.5, 1.5, '#3a2618'); px(x + 5, y - 26, 2, 9, WOOD); px(x + 5, y - 28, 3, 2, '#3a2618');
}

/** 莉拉 (36): a bard in colourful minstrel clothes with a hand drum. */
function lyra(x: number, y: number): void {
  px(x - 6, y - 14, 12, 14, '#c86a2a'); px(x - 6, y - 4, 12, 2, '#5a3a7a');
  px(x - 5, y - 26, 10, 13, '#3a6ab0'); px(x - 5, y - 21, 10, 2, '#e0c070');
  ell(x, y - 30, 4, 4, SKIN); px(x - 5, y - 34, 10, 3, '#8a2a3a'); px(x - 6, y - 33, 2, 9, '#8a2a3a');
  // hand drum held up beside her
  ell(x + 7, y - 24, 5, 5, '#c8b89a'); g.strokeStyle = '#8a4a2a'; g.lineWidth = 1; g.beginPath(); g.ellipse(x + 7, y - 24, 5, 5, 0, 0, Math.PI * 2); g.stroke();
  px(x + 6, y - 19, 2, 2, '#e0c070');
}

/** 格林 (34): a grinning grease-smeared foreman, goggles pushed up on his forehead, a belt full of wrenches. */
function grin(x: number, y: number): void {
  px(x - 5, y - 11, 4, 11, '#3a3a44'); px(x + 1, y - 11, 4, 11, '#3a3a44');
  px(x - 7, y - 25, 14, 15, '#7a6a4a'); px(x - 4, y - 19, 3, 3, '#2a2a2a');
  // wrench belt
  px(x - 7, y - 13, 14, 2, '#3a2618'); for (let i = 0; i < 4; i++) { px(x - 6 + i * 4, y - 12, 1, 5, '#9aa0a8'); px(x - 7 + i * 4, y - 8, 3, 1, '#9aa0a8'); }
  ell(x, y - 29, 5, 5, SKIN); px(x - 2, y - 28, 2, 2, '#4a3a2a'); px(x - 2, y - 26, 5, 1, IVORY);
  // goggles up on the forehead
  px(x - 5, y - 34, 10, 2, '#3a2618'); px(x - 4, y - 35, 3, 3, BRASS); px(x + 1, y - 35, 3, 3, BRASS); px(x - 3, y - 34, 1, 1, '#9aa8b8'); px(x + 2, y - 34, 1, 1, '#9aa8b8');
}

/** 托比 (26): a skinny boy drummer with a small iron bucket as a helmet and a drum wider than himself on his chest. */
function toby(x: number, y: number): void {
  px(x - 3, y - 7, 2, 7, '#3a3040'); px(x + 1, y - 7, 2, 7, '#3a3040');
  px(x - 3, y - 17, 6, 10, '#6a4a3a');
  ell(x, y - 19, 3, 3, SKIN);
  // the bucket helmet
  px(x - 4, y - 26, 8, 6, '#6a6e78'); px(x - 5, y - 21, 10, 2, '#4a4e58'); px(x - 4, y - 26, 8, 1, '#8a8e98');
  // the drum, wider than he is
  px(x - 9, y - 15, 18, 8, SCARF); px(x - 9, y - 15, 18, 2, IVORY); px(x - 9, y - 9, 18, 2, IVORY);
  for (let i = 0; i < 4; i++) px(x - 8 + i * 5, y - 13, 1, 4, BRASS);
}

/** 奥德里克国王 (M4): on the bench under the beacon tower, keeping the lamp for 玛格 (render/king.ts). */
const DRAW: Record<string, (x: number, y: number) => void> = { mag, pip, hock, harold, finn, lyra, grin, toby, king: drawTownKing, selene: drawTownSelene };

/** Draws one of the people drawn here (`id` in DRAW) with the foot at x, y, facing `face`, no shadow; false if there is no drawing. */
export function drawFolk(id: string, x: number, y: number, face: number): boolean {
  const d = DRAW[id]; if (!d) return false;
  g.save(); g.translate(x, 0); g.scale(face, 1); g.translate(-x, 0); d(x, y); g.restore();
  return true;
}

/** Draws townsperson `id` with the foot at x, y (rounded), facing `face`; false if there is no drawing. */
export function drawTownsfolk(id: string, x: number, y: number, face: number): boolean {
  x = Math.round(x); y = Math.round(y);
  g.globalAlpha = 0.32; ell(x, y, 8, 2, '#000'); g.globalAlpha = 1;
  if (id === 'selene') return drawFolk(id, x, y, face); // drawn as a figure already
  return drawInked(id, x, y, face);
}
/** Each with a wine-black ink line of their own, like everyone redrawn (docs/ART.md M6 统一重画; BACKLOG 181). */
const isDrawn = (id: string): boolean => id in DRAW || litPerson(id);
const inked: Record<string, object> = {};
/** What person `id`'s picture is kept under (render/figure.ts pictureOf; tests). */
export const inkedOf = (id: string): object => (id === 'selene' ? townOf : inked[id]);
export function drawInked(id: string, x: number, y: number, face: number): boolean {
  if (!isDrawn(id)) return false;
  g.save(); g.translate(x, y); figure((inked[id] ??= {}), () => { drawFolk(id, 0, 0, face) || drawLitPerson(id, 0, 0, face); }, WARM_LINE); g.restore(); return true;
}

/** Portrait canvas size for a shop panel (docs/ART.md 蒂莉的糖摊, 铁匠铺的分解栏): the person at full size, shown at about 24 px tall. */
export const PIC_W = 32, PIC_H = 44;
/** Draws person `id` standing in a PIC_W × PIC_H canvas (cleared first), foot at the bottom middle, facing left toward the panel. */
export function drawPortrait(ctx: CanvasRenderingContext2D, id: string): void {
  ctx.clearRect(0, 0, PIC_W, PIC_H);
  drawTo(ctx, () => { if (!drawFolk(id, PIC_W / 2, PIC_H - 2, -1)) drawLitPerson(id, PIC_W / 2, PIC_H - 2, -1); });
}

/** Where the foot goes under a small likeness, half of the person's height; 托比 is a boy (26). */
const MINI_FOOT = 21, MINI_SMALL: Record<string, number> = { toby: 14 };
/** Person `id`'s head and shoulders, half size, in a `size` px box at x, y (logical px of the screen canvas, `k` canvas px each), facing `face`. */
export function drawTownMini(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, k: number, face: 1 | -1): void {
  ctx.save(); ctx.beginPath(); ctx.rect(x * k, y * k, size * k, size * k); ctx.clip();
  ctx.translate((x + size / 2) * k, (y + (MINI_SMALL[id] ?? MINI_FOOT)) * k); ctx.scale(k / 2, k / 2);
  drawTo(ctx, () => { if (!drawFolk(id, 0, 0, face)) drawLitPerson(id, 0, 0, face); }); ctx.restore();
}
