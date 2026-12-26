// What 转职 puts on the hero (BACKLOG 176, docs/ART.md 主角 M3 落地, M6 统一重画): 血刃's bandaged arm and torn cloak, 灵阵师's
// long grey coat, runed arm, chain and soul fires; 剑圣's coat, ponytail and worn swords are in render/saint.ts. And the
// ball each of them makes in a 前滚翻. In the sprite's frame, except the wisps, which circle the hero outside the figure.
import { COAT, EYE, HAIR, IRON, LEATHER, MARK, SCARF, SKIN, TIP, type Dress } from './heroBody';
import { bitmap, INK_LINE, limb, tone, type Ramp } from './figure';
import { g, px, tinted } from './gfx';

export const BLOOD = '#b3202a', WINE = '#6e1a2a', INDIGO = '#232a4a', GHOST = '#bcd7ff', STONE = '#4a4a5a';
const CLOAK: Ramp = [IRON[2], '#3c4674', INK_LINE], BAND: Ramp = [BLOOD, BLOOD, WINE], BLOOD_COAT: Ramp = ['#54406a', '#352746', INK_LINE];
/** Shared shades: at most 24 colours a sprite (docs/ART.md 总则). */
const GREY: Ramp = ['#7a7a8c', '#565668', '#363644'], AZURE: Ramp = ['#5a72c8', '#3a4a8a', INDIGO], IVORY: Ramp = [HAIR[0], '#c9c2b4', HAIR[2]];
export type Look = 'blood' | 'rune' | 'saint' | null;

export const DRESS: Record<'none' | 'blood' | 'rune' | 'saint', Dress> = {
  none: { coat: COAT, sleeve: COAT, legs: [COAT[1], '#2a2240', COAT[2]], trim: IRON[1] },
  blood: { coat: BLOOD_COAT, sleeve: BAND, legs: [BLOOD_COAT[1], BLOOD_COAT[2], BLOOD_COAT[2]], trim: WINE },
  rune: { coat: GREY, sleeve: GREY, legs: [GREY[2], INDIGO, INK_LINE], trim: INDIGO },
  saint: { coat: AZURE, sleeve: IVORY, legs: AZURE, trim: AZURE[1] },
};

/** 血刃: the torn cloak from the shoulders, its hem in ragged points, each swinging a little later than the last. */
export function cloak(x: number, by: number, sway: number, t: number): void {
  x = Math.round(x);
  for (let i = 0; i < 5; i++) {
    const s = sway * (0.5 + i * 0.16) + Math.sin(t * 3 - i * 0.8) * 0.9, len = [13, 17, 14, 19, 15][i], x0 = x - i * 1.6;
    limb(x0, -29 + by, x0 - 5 - s, -29 + by + len, 4, 1, i % 2 ? CLOAK : [CLOAK[1], CLOAK[2], CLOAK[2]]);
    if (i % 2) px(x0 - 5 - s, -30 + by + len, 1, 2, BLOOD);
  }
  px(x - 8, -30 + by, 10, 2, CLOAK[0]); px(x - 8, -28 + by, 9, 1, WINE);
}
/** 灵阵师: the long coat's hem behind (`back`) and in front, down to the calf. */
export function longCoat(x: number, by: number, sway: number, back: boolean, kneel: boolean): void {
  x = Math.round(x); const d = DRESS.rune.coat, foot = kneel ? -1 : -5 + Math.max(0, by);
  if (back) { limb(x - 3, -15 + by, x - 7 - sway, foot, 6, 5, [d[1], d[2], d[2]]); px(x - 9 - sway, foot, 5, 1, INDIGO); return; }
  limb(x - 3, -15 + by, x - 4 - sway * 0.6, foot - 1, 5, 5, d); px(x - 6 - sway * 0.6, foot - 1, 5, 1, INDIGO);
  if (!kneel) { limb(x + 4, -15 + by, x + 4 - sway * 0.3, -8 + by, 3, 3, d); px(x + 3 - sway * 0.3, -8 + by, 3, 1, INDIGO); }
}
/** The coat from behind (BACKLOG 241): over the front, one seam down the middle, the belt; no clasps, no mark. */
export function backCoat(x: number, by: number, look: Look): void {
  x = Math.round(x); const d = DRESS[look ?? 'none'], c = look === 'saint' ? IVORY : d.coat;
  tone(x - 5, -29 + by, 11, 14, c); px(x, -28 + by, 1, 12, c[2]); px(x - 5, -30 + by, 11, 2, look === 'saint' ? AZURE[1] : d.trim); px(x - 4, -16 + by, 10, 2, LEATHER[1]); px(x - 4, -16 + by, 7, 1, LEATHER[0]);
  tone(x - 5, -14 + by, 10, 5, c); px(x, -14 + by, 1, 5, c[2]);
}
/** 灵阵师's left arm, held out behind so its column of lit runes is seen. */
export function runeArm(x: number, by: number, sway: number): void {
  x = Math.round(x); const hx = x - 8 - sway * 0.4;
  limb(x - 4, -27 + by, hx, -17 + by, 4, 3, [SKIN[1], SKIN[2], SKIN[2]]);
  for (let i = 0; i < 4; i++) px(x - 5 + (hx - x + 4) * (i + 0.5) / 4, -26 + i * 2.6 + by, 2, 1, GHOST);
  px(hx - 1, -16 + by, 3, 2, SKIN[1]);
}
/** The see-through chain from that wrist: links wide and thin by turns, swinging out behind (over the figure: it has no ink line). */
export function chain(x: number, by: number, sway: number, t: number): void {
  const a = g.globalAlpha, hx = Math.round(x) - 10 - sway * 0.4; g.globalAlpha = a * (tinted() ? 1 : 0.85);
  for (let i = 0; i < 5; i++) { const q = hx - i * i * 0.07 * sway + Math.sin(t * 2.4 - i * 0.7) * i * 0.35, y = -14 + by + i * 2.4; if (i % 2) px(q, y, 1, 3, GHOST); else { px(q - 1, y, 3, 2, GHOST); if (!tinted()) px(q, y + 1, 1, 1, STONE); } }
  g.globalAlpha = a;
}
/** Three small soul fires circling the hero (behind when `back`): a pale heart, a flame licking up, a tail left along the circle. */
export function wisps(t: number, by: number, back: boolean): void {
  const a = g.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const at = (q: number): [number, number] => [Math.cos(q) * 14, -22 + Math.sin(q * 2 + i) * 4 + Math.sin(q) * 2 + by];
    const q = t * 1.8 + (i * Math.PI * 2) / 3, front = Math.sin(q) > 0; if (front === back) continue;
    const [x, y] = at(q), k = front ? 1 : 0.6, f = Math.floor(t * 10 + i) % 3;
    if (!tinted()) for (let j = 1; j <= 5; j++) { const [u, v] = at(q - j * 0.13); g.globalAlpha = a * k * (0.5 - j * 0.08); px(u, v - 1, j < 3 ? 2 : 1, j < 3 ? 2 : 1, GHOST); }
    g.globalAlpha = a * k * 0.9; px(x - 1, y - 1, 3, 3, GHOST); px(x, y - 3 - (f === 1 ? 1 : 0), 1, 2, GHOST); px(x - 1 + f, y - 2, 1, 1, GHOST);
    if (!tinted()) { g.globalAlpha = a * k; px(x, y, 1, 1, '#eef5ff'); }
  }
  g.globalAlpha = a;
}

/** 前滚翻, about the middle of the ball (the caller turns it): hunched back, tucked head, shins and boots; then what tells the branch. */
export function ball(look: Look, red: boolean): void {
  const d = DRESS[look ?? 'none'], back = look === 'saint' ? IVORY : d.coat;
  if (look === 'saint') { limb(-3, 6, -15, 9, 3, 2, AZURE); px(-17, 8, 2, 3, IRON[1]); } // a length of scabbard
  if (look === 'blood') bitmap(-21, -10, ['............aa', '.........aaabb', '......aaabbbbb', '...aaabbbbbbbb', 'aaabbbbbbbbbbb', '.cbbbbbbbbbbbb', '...cbbbbbbbbbb', '..cbbbbbbbbbbb', '....cc.bbbbbbb', '.......cbbbbbb', '......cbbbb...'], { a: CLOAK[0], b: CLOAK[1], c: BLOOD }); // the torn cloak flung out, one long corner, its lower edge ragged and red (BACKLOG 183)
  bitmap(-9, -9, [
    '......hhhHh.......',
    '...aahhhhhhhHh....',
    '..aabHhhhhllhhh...',
    '.aabbrhhllsssh....',
    '.abbbrrlsssses....',
    'aabbbbrrrssss.....',
    'aabbbbbbrrrppp....',
    'abbbbbbbbmmpppp...',
    'abbbbbbbmMMmpppq..',
    'abbbbbbbbmmppppq..',
    'abbbbbbbbbppppqq..',
    'cabbbbbccqqppqqk..',
    '.cbbbbccqqqqqkkk..',
    '.ccbbccPqqqkkkkk..',
    '..cccPPPPkkkkk....',
    '....PPPPkkkk......',
    '......PPkk........',
  ], { a: back[0], b: back[1], c: back[2], h: HAIR[0], H: TIP, l: HAIR[1], s: SKIN[0], e: red ? BLOOD : EYE, r: SCARF[1], p: d.legs[0], q: d.legs[1], P: d.legs[2], k: LEATHER[1], m: MARK, M: TIP });
  if (look === 'blood') { limb(-3, -2, 5, 4, 4, 4, BAND); for (const [x, y] of [[-2, -3], [1, -1], [4, 1]]) px(x, y, 1, 3, WINE); px(5, 4, 3, 3, SKIN[0]); } // the bandaged arm round the knees
}
/** The bandage's runes along the sword arm, lit. */
export function armRunes(lit: string): void { for (const x of [1, 3, 5]) px(x, x === 3 ? 0 : -1, 1, 1, lit); }
/** The sword arm along +x from the shoulder (the caller turns it), in the sword's own frame: a sleeve, a cuff. */
export function sleeve(d: Dress, bandage: boolean): void {
  tone(-1, -2, 8, 4, d.sleeve); if (bandage) for (const x of [0, 2, 4, 6]) px(x, -2, 1, 4, WINE); else px(5, -2, 2, 4, d.trim);
}
