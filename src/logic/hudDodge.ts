// Big words and speech bubbles keep out of the way (SPEC M5.5 1c, docs/ART.md 界面·大字和对白让位): the boss's
// banners ("狂暴了！", "首领来袭") sit a quarter of the way down the scene (data/view.json `bannerY`), clear of "打断！"
// on the boss; a speech bubble that would cover the HUD's combo count moves down below it. Pure geometry in logical px
// of the screen canvas, so the render code and the tests use the same numbers.
import { VH } from './consts';
import { game, W } from './state';
import type { Actor } from './types';

/** A box in logical px: left, top, width, height. */
export type Box = { x: number; y: number; w: number; h: number };

/** The banner's middle line (logical px from the top of the canvas) under a HUD strip `top` px tall. */
export const bannerMid = (top: number): number => top + VH * W.D.view.bannerY;

/** The first pickup line's middle (logical px from the top of the canvas): under the banner's band, so clear of the banner and of the HUD's gear row (BACKLOG 160). */
export const msgMid = (top: number): number => bannerMid(top) + 18;

/** Where the gear row starts: right of the weapon's name and of the room line on its left (widths `name`, `room`), in steps of 4 so the running clock does not shake it (BACKLOG 160). */
export const gearRowX = (name: number, room: number): number => Math.max(112, Math.ceil((7 + Math.max(name, room) + 6) / 4) * 4);

/** Largest the combo number grows while it pops (render/hud.ts draws it at 16 × (1 + pop × 0.4), pop ≤ 1). */
const COMBO_MAX = 16 * 1.4;
/** Right edge of the number and of the word under it (from the view's right), their lines and the word's size: render/hud.ts draws the combo count with these; width of one digit as a share of the size. */
export const NUM_R = 28, WORD_R = 26, NUM_Y = 96, WORD_Y = 110, WORD_SIZE = 6.5;
const DIGIT = 0.62;

/** Where the combo count (number and the word under it) is drawn in a view `w` wide under a `top` px strip; its largest size, so a bubble does not jump while it pops. */
export function comboBox(w: number, top: number, combo: number): Box {
  const digits = String(combo).length, x1 = w - Math.min(NUM_R, WORD_R) + 2, x0 = Math.min(w - NUM_R - digits * COMBO_MAX * DIGIT, w - WORD_R - WORD_SIZE * 2) - 2;
  const y0 = top + NUM_Y - COMBO_MAX / 2 - 1, y1 = top + WORD_Y + WORD_SIZE / 2 + 2;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** How much of the rows on the left of the HUD (from 7 px to `right`) is left while 天洞's light [x0, x1] (view px) falls across them (BACKLOG 183b; data/view.json `padFade`, as for the keys); 1 clear of it. */
export const underLight = (light: { x0: number; x1: number } | null, right: number): number => (light && light.x0 < right && light.x1 > 7 ? W.D.view.padFade : 1);

/** The boss's big words are up ("首领来袭", "狂暴了！"; BACKLOG 182): numbers that float into their band go faint, the pickup lines wait. */
export const bossWords = (): boolean => !!game.banner?.boss;
/** How much of a number `size` px tall, its middle at `y`, is left while it is in the band of the boss's big words (data/view.json `numUnder`); 1 clear of them. */
export function underWords(y: number, size: number, top: number): number {
  const b = bannerBox(1, top); return bossWords() && y + size / 2 > b.y && y - size / 2 < b.y + b.h ? W.D.view.numUnder : 1;
}
/** Where `n` pickup lines are drawn, the widest `tw` px. */
export const msgBox = (w: number, top: number, n: number, tw: number): Box => ({ x: (w - tw) / 2 - 1, y: msgMid(top) - 5, w: tw + 2, h: (n - 1) * 11 + 10 });

/** The two boxes overlap. */
export const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The banner's band in a view `w` wide under a `top` px strip (its text is 16 px, popping to 1.3 × as it comes in). */
export function bannerBox(w: number, top: number): Box { const m = bannerMid(top), half = 16 * 1.3 / 2 + 1; return { x: 0, y: m - half, w, h: half * 2 }; }

/**
 * The y a bubble at `box` takes when it would cover `card` (残光's card, BACKLOG 160): just above the card when that is
 * under `top` and clear of `avoid`, else its own y (null: it does not meet the card).
 */
export function dodgeUp(box: Box, card: Box | null, avoid: (Box | null)[], top: number): number | null {
  if (!card || !overlaps(box, card)) return null;
  const y = card.y - box.h - 2;
  return y >= top && !avoid.some((a) => a && overlaps({ ...box, y }, a)) ? y : null;
}

/** The y a line of words at `box` takes: just above 残光's `card` when it would run into it (BACKLOG 161b), else its own. */
export const overCard = (box: Box, card: Box | null): number => (card && overlaps(box, card) ? card.y - box.h - 2 : box.y);

/**
 * The y a bubble at `box` moves to so it covers none of `avoid` (the combo count, a banner): just below whichever it
 * meets, never past `bottom` (then it stays as low as it fits).
 */
export function dodgeDown(box: Box, avoid: (Box | null)[], bottom: number): number {
  let y = box.y;
  for (const a of avoid.filter((b): b is Box => !!b).sort((p, q) => p.y - q.y)) if (overlaps({ ...box, y }, a)) y = a.y + a.h + 2;
  return Math.min(y, bottom - box.h);
}

/** The highest in the picture (px from its top) the feet of 你的影子 are drawn in a leap: its head stays under the boss's HP bar and the row of lamps. */
const LEAP_TOP = 152;
/** How much lower than it is 你的影子 is drawn at the top of a leap (坠星斩, 断头台; BACKLOG 183b, docs/ART.md); 0 for everyone else. What hits is where it was. */
export function leapDip(e: Actor): number {
  return e.kind === 'boss' && e.bid === 'shadow' && e.z > 0 && e.state !== 'spawn' && e.state !== 'idle' ? Math.max(0, LEAP_TOP - (e.y - e.z)) : 0;
}
