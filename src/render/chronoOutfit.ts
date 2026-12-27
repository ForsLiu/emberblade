// What an 奇术师 wears (BACKLOG 254, docs/ART.md M9 落地·奇术师): the 魔法师's robe in 奇术紫, the marks of a clock face printed round its hem; an hourglass as
// big as a palm floating behind the shoulder, turning slowly, its sand running up; it stands still while a book is open. On the move two of
// himself, faded, a step behind. And on the HUD the small clock: a dot for each 旧我 not begun yet, a ring running back while a book is open.
import { game } from '../logic/state';
import { booked, ledgerNow } from '../logic/ledger';
import { pastsWait } from '../logic/past';
import { bitmap, type Ramp } from './figure';
import type { Dress } from './heroBody';
import { px } from './gfx';
import { cx, S } from './screen';

export const TIME_COL = '#9b6bff';
const TIME_LT = '#cdb5ff', BRASS = '#c9a24a', BRASS_DK = '#7a5c2a', SAND = '#efe3c8', GLASS = '#b9a8e0', INK = '#0b0810', GOLD = '#ffd36b';
export const CLOAK: Ramp = ['#8f6ad8', '#5b3f9e', '#2f2358'];
export const CHRONO_DRESS: Dress = { coat: CLOAK, sleeve: CLOAK, legs: [CLOAK[1], CLOAK[2], CLOAK[2]], trim: BRASS };
/** The hem: the marks of a clock face, a gold one and the cloth by turns. */
export const TICKS: readonly string[] = Array.from({ length: 11 }, (_, i) => (i % 2 ? CLOAK[2] : BRASS));
export const TICK_COL = BRASS;

/** The hourglass about (x, y), 7 × 11; the caller has turned it. */
function glass(x: number, y: number): void {
  const still = booked(), t = game.atime, rise = still ? 0.5 : (t * 0.35) % 1, X = Math.round(x), Y = Math.round(y);
  px(X - 4, Y - 6, 8, 2, BRASS); px(X - 4, Y + 4, 8, 2, BRASS_DK); px(X - 4, Y - 6, 1, 12, BRASS_DK); px(X + 3, Y - 6, 1, 12, BRASS_DK);
  for (const [v, w] of [[-4, 6], [-3, 6], [-2, 4], [-1, 2], [0, 2], [1, 2], [2, 4], [3, 6]] as const) px(X - w / 2, Y + v, w, 1, GLASS);
  const up = Math.round(1 + rise * 2), low = 3 - up; for (let i = 0; i < up; i++) px(X - (i > 1 ? 1 : 2), Y - 4 + i, i > 1 ? 2 : 4, 1, SAND); for (let i = 0; i < low; i++) px(X - 2, Y + 3 - i, 4, 1, SAND); // it fills from the bottom up
  px(X, Y + (still ? 0 : 1 - Math.floor(t * 8) % 3), 1, 1, GOLD);
}
/** Behind the shoulder, up and down a pixel a second as a hand ticks. (`hx`, `hy`): the head. */
export function hourglass(hx: number, hy: number, sway: number): void { const beat = booked() ? 0 : Math.floor(game.atime) % 2; glass(hx - 15 - Math.max(0, sway) * 0.6, hy + 3 - beat); }
/** 前滚翻: the hourglass hugged in the ball, still to be seen. */
export function ballGlass(): void { glass(-9, -6); }
/** The portrait (docs/ART.md 对话头像): the hourglass by the ear, the marks of a clock on the collar. */
export function chronoFace(): void {
  bitmap(16, 2, ['bbbbbb', '.gssg.', '.gssg.', '..gg..', '..Gg..', '.gGgg.', '.gsgg.', 'dddddd'], { b: BRASS, d: BRASS_DK, g: GLASS, s: SAND, G: GOLD });
  for (const [x, y] of [[4, 20], [7, 21], [16, 21], [19, 20]]) px(x, y, 1, 2, BRASS);
}

/** The clock on the HUD (docs/ART.md 旧我和账), 9 px across, its middle at (`x`, `y`), logical px: how many wait, whether a book is open. Null: nothing to show. */
export function drawChronoHud(x: number, y: number): { waits: number; book: boolean; end: number } | null {
  const l = pastsWait(), b = ledgerNow(); if (!l.length && !b) return null; const X = x * S, Y = y * S, disc = (r: number, c: string): void => { cx.fillStyle = c; cx.beginPath(); cx.arc(X, Y, r * S, 0, Math.PI * 2); cx.fill(); };
  disc(5.6, INK); disc(4.5, '#2f2358'); cx.fillStyle = BRASS; for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; cx.fillRect(X + (Math.cos(q) * 3.9 - 0.4) * S, Y + (Math.sin(q) * 3.9 - 0.4) * S, 0.8 * S, 0.8 * S); }
  if (b) { cx.strokeStyle = TIME_LT; cx.lineWidth = 1.3 * S; cx.beginPath(); cx.arc(X, Y, 4.6 * S, -Math.PI / 2 - Math.PI * 2 * (1 - b.k), -Math.PI / 2); cx.stroke(); }
  for (const p of l) { const q = -Math.PI / 2 - Math.PI * 2 * (p.left / p.of), u = X + Math.cos(q) * 2.8 * S, v = Y + Math.sin(q) * 2.8 * S; cx.fillStyle = SAND; cx.beginPath(); cx.arc(u, v, 1.1 * S, 0, Math.PI * 2); cx.fill(); }
  if (l.length) { const q = -Math.PI / 2 - Math.PI * 2 * (l[0].left / l[0].of); cx.strokeStyle = GOLD; cx.lineWidth = 0.7 * S; cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(X + Math.cos(q) * 2.4 * S, Y + Math.sin(q) * 2.4 * S); cx.stroke(); }
  return { waits: l.length, book: !!b, end: x + 6 };
}
