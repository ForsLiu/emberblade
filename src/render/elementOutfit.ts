// What an 元素师 wears over the 魔法师's robe (BACKLOG 252, docs/ART.md M9 落地·元素师): a broad hem in three pieces, orange, ice blue and straw yellow; one
// glove burnt, one frosted; a grain of fire, one of ice and one of thunder going round the head of the 法杖, the one his 飞弹 carry
// now a size bigger; standing still, a small flame on his open palm. And the three dots on the HUD.
import { game } from '../logic/state';
import { dyeNow, MARKS, type Mark } from '../logic/reaction';
import { AIL_COL } from './numLook';
import { bitmap, type Ramp } from './figure';
import { g, px } from './gfx';
import { cx, S } from './screen';

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', INK = '#0b0d18';
/** Each mark's own colour (docs/ART.md 配色). */
export const MARK_COL: Record<Mark, string> = { fire: FIRE, ice: AIL_COL.slow, thunder: AIL_COL.shock };
/** The three pieces of the hem, from behind to the front. */
export const HEM = [MARK_COL.fire, MARK_COL.ice, MARK_COL.thunder] as const;
/** The gloves: the near hand's burnt black, still glowing at its edge, the far one's frosted. */
export const GLOVES = { near: ['#1c1416', '#c4501a'], far: ['#bcd7ff', '#7fa3dc'] } as const;

/** One grain about (x, y): a lick of flame, a splinter, a small fork; `big`: the one his 飞弹 carry. */
function grain(k: Mark, x: number, y: number, big: boolean): void {
  const c = MARK_COL[k], X = Math.round(x), Y = Math.round(y);
  if (big) { const a = g.globalAlpha; g.globalAlpha = a * 0.45; px(X - 3, Y - 2, 7, 5, c); px(X - 2, Y - 3, 5, 7, c); g.globalAlpha = a; } else { px(X - 2, Y - 2, 4, 5, INK); }
  if (k === 'fire') { px(X - 1, Y, 3, 2, c); px(X, Y - 1 - (big ? 1 : 0), 1, 2, LAMP); if (big) px(X - 1, Y, 2, 2, GOLD); }
  else if (k === 'ice') { px(X, Y - 1, 1, 3, c); px(X - 1, Y, 3, 1, c); if (big) { px(X, Y - 2, 1, 5, '#eef5ff'); px(X - 2, Y, 5, 1, c); } }
  else { px(X, Y - 1, 2, 1, c); px(X, Y, 1, 1, c); px(X - 1, Y + 1, 2, 1, c); if (big) { px(X + 1, Y - 2, 2, 1, c); px(X - 2, Y + 2, 2, 1, c); } }
}
/** Round the head of the staff, in its own frame (`head` px out along +x): those behind it are drawn too, the staff is thin. */
export function grains(head: number): void {
  const t = game.atime, now = dyeNow()?.mark; MARKS.forEach((k, i) => { const q = t * 2.4 + i * Math.PI * 2 / 3; grain(k, head + 5 + Math.cos(q) * 8, Math.sin(q) * 8, k === now); });
}
/** The small flame on the open palm at (x, y). */
export function palmFire(x: number, y: number): void {
  const f = Math.floor(game.atime * 9) % 3, X = Math.round(x), Y = Math.round(y) - 4; px(X - 1, Y - 1, 4, 3, FIRE); px(X, Y - 3 - (f === 1 ? 1 : 0), 2, 3, LAMP); px(X + (f === 2 ? 1 : 0), Y - 1, 1, 2, GOLD);
}
/** The high collar standing up round the back of his head (BACKLOG 306b): blue with a silver edge, open in front; drawn before the head. */
export function highCollar(hx: number, hy: number, [lt, mid, dk]: Ramp, edge: string): void {
  bitmap(hx - 11, hy, ['SSSSS...............SS', 'SaaabcS............SaS', 'SaaabccS..........ScaS', '.SaabccS..........cbaS', '.SaaabcS..........cbaS', '..SaabccS........ccbS.', '..SaaabccS......ccbaS.', '...SaabbccccccccccbS..', '....SaabbbbbbbbbbbaS..', '.....SaabbbbbbbbbaS...', '......SabbbbbbbbaS....'], { a: lt, b: mid, c: dk, S: edge }); // two broad wings, dark inside, the head between them
}
/** The hem on a rolled up hero: a strip of the three round the ball (its own space). */
export function ballHem(): void { MARKS.forEach((k, i) => { for (let j = 0; j < 4; j++) { const q = 0.35 + (i * 4 + j) * 0.13; px(Math.cos(q) * 8.5 - 1, Math.sin(q) * 8.5 - 1, 2, 3, MARK_COL[k]); } });
  for (const [q, l] of [[2.5, 6], [3.15, 7]] as const) for (let i = 0; i < l; i++) px(Math.cos(q) * (8 + i) - 1, Math.sin(q) * (8 + i) - 1, i < l - 2 ? 3 : 2, 2, i > l - 3 ? '#cfd6e6' : '#4a78c8'); } // … and the two points of the collar out behind it (BACKLOG 308)

/** What his 飞弹 carry on the HUD (docs/ART.md 飞弹的颜色): fire, ice, thunder, the one on a size bigger, swelling as it changes. (`x`, `y`): the first dot, logical px. Its end; null: no 元素师. */
export function drawDyeHud(x: number, y: number): { mark: Mark | null; end: number } | null {
  const d = dyeNow(); if (!d) return null;
  MARKS.forEach((k, i) => {
    const on = d.mark === k, r = on ? 3 + 1.6 * Math.max(0, 1 - d.since / 0.25) : 1.6, X = (x + i * 8) * S, Y = y * S;
    for (const [R, c] of [[r + 0.9, INK], [r, MARK_COL[k]]] as const) { cx.fillStyle = c; cx.globalAlpha = on || c === INK ? 1 : 0.65; cx.beginPath(); cx.arc(X, Y, R * S, 0, Math.PI * 2); cx.fill(); }
    if (on) { cx.fillStyle = '#fff6d8'; cx.beginPath(); cx.arc(X - 0.8 * S, Y - 0.8 * S, 0.9 * S, 0, Math.PI * 2); cx.fill(); } cx.globalAlpha = 1;
  });
  return { mark: d.mark, end: x + 16 + 4 };
}
