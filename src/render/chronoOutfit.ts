// What an 奇术师 wears (BACKLOG 254, docs/ART.md M9 落地·奇术师): the 魔法师's robe in 奇术紫, the marks of a clock face printed round its hem; an hourglass as
// big as a palm floating behind the shoulder, turning slowly, its sand running up; it stands still while a book is open. On the move two of
// himself, faded, a step behind. And on the HUD the small clock: a dot for each 旧我 not begun yet, a ring running back while a book is open.
import { game } from '../logic/state';
import { booked, ledgerNow } from '../logic/ledger';
import { stillNow } from '../logic/still';
import { pastsWait } from '../logic/past';
import { driftNow, driftOn } from '../logic/drift';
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

/** The hourglass about (x, y), 8 × 12: no posts at its sides, or its waist is lost at this size. */
function glass(x: number, y: number): void {
  const still = booked() || !!stillNow(), t = game.atime, rise = still ? 0.5 : (t * 0.35) % 1, X = Math.round(x), Y = Math.round(y);
  px(X - 4, Y - 6, 8, 2, BRASS); px(X - 4, Y + 4, 8, 2, BRASS_DK);
  for (const [v, w] of [[-4, 6], [-3, 6], [-2, 4], [-1, 2], [0, 2], [1, 2], [2, 4], [3, 6]] as const) px(X - w / 2, Y + v, w, 1, GLASS);
  const up = Math.round(1 + rise * 2), low = 3 - up; for (let i = 0; i < up; i++) px(X - (i > 1 ? 1 : 2), Y - 4 + i, i > 1 ? 2 : 4, 1, SAND); for (let i = 0; i < low; i++) px(X - 2, Y + 3 - i, 4, 1, SAND); // it fills from the bottom up
  px(X, Y + (still ? 0 : 1 - Math.floor(t * 8) % 3), 1, 1, GOLD);
}
let bare = false;
/** Draws `f` without the hourglass (the two behind him on the move: only a 旧我 has one, as he has). */
export function withoutGlass(f: () => void): void { bare = true; try { f(); } finally { bare = false; } }
/** Behind the shoulder, up and down a pixel a second as a hand ticks. (`hx`, `hy`): the head. */
export function hourglass(hx: number, hy: number, sway: number): void { if (bare) return; const beat = booked() || stillNow() ? 0 : Math.floor(game.atime) % 2; glass(hx - 15 - Math.max(0, sway) * 0.6, hy + 3 - beat); }
/** 前滚翻: the hourglass on the back of the ball, dark all round it, over everything else (BACKLOG 272: violet on violet it was lost). */
export function ballGlass(): void { px(-15, -13, 10, 14, INK); glass(-10, -6); }
/** The portrait (docs/ART.md 对话头像): behind him, half a shoulder over, himself a shade paler. Drawn before the rest of the face. */
export function chronoFace(): void {
  bitmap(12, 2, ['...wwHHw..', '.HHHHHHHHw', 'HHHLHHLHHH', 'HHLHHHHLHw', 'HHHHLHLHHH', 'HLHHHLSSLw', 'HHHLSSSSLH', 'HHHSSiSSiS', 'HHLSSiSSiS', 'HHHSSSSSSS', 'HLHSSSSsS.', 'HHLSSSSSs.', '.HLsSSSs..', '..rrrssrr.', '.rrrrrrrrr', 'cccqqqqccc', 'ccccccccca', 'cccccccaaa', 'ccccccaaaa', 'cccccaaaaa'], { w: '#e9e2cf', H: '#cfc6b2', L: '#aaa190', S: '#c9b496', s: '#a8947a', i: '#6e6478', r: '#b98a78', q: '#96705f', c: '#7d728c', a: '#9488a4' });
}

/** In his own 时差 (BACKLOG 261, docs/ART.md 时差的图标): a clock face lying flat, its hand flying, among the buffs; whole seconds left, or null. */
export function drawDriftHud(x: number, y: number): number | null {
  const D = driftNow(); if (!D || !driftOn()) return null; const X = x * S, Y = y * S, oval = (r: number, c: string): void => { cx.fillStyle = c; cx.beginPath(); cx.ellipse(X, Y, r * S, r * 0.72 * S, 0, 0, Math.PI * 2); cx.fill(); };
  oval(4.4, INK); oval(3.8, TIME_COL); oval(2.9, '#2f2358'); const q = D.turned * Math.PI / 2; cx.strokeStyle = GOLD; cx.lineWidth = 0.8 * S; cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(X + Math.cos(q) * 2.4 * S, Y + Math.sin(q) * 1.7 * S); cx.stroke(); return Math.ceil(D.left);
}
/** The clock on the HUD (docs/ART.md 旧我和账), 9 px across, its middle at (`x`, `y`), logical px: how many wait, whether a book is open. Null: nothing to show. */
export function drawChronoHud(x: number, y: number): { waits: number; book: boolean; end: number } | null {
  const l = pastsWait(), b = ledgerNow(); if (!l.length && !b) return null; const X = x * S, Y = y * S, disc = (r: number, c: string): void => { cx.fillStyle = c; cx.beginPath(); cx.arc(X, Y, r * S, 0, Math.PI * 2); cx.fill(); };
  disc(5.6, INK); disc(4.5, '#2f2358'); cx.fillStyle = BRASS; for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; cx.fillRect(X + (Math.cos(q) * 3.9 - 0.4) * S, Y + (Math.sin(q) * 3.9 - 0.4) * S, 0.8 * S, 0.8 * S); }
  /** The hand, a share of the way round. */ const hand = (k: number): void => { const q = -Math.PI / 2 + Math.PI * 2 * k; cx.strokeStyle = GOLD; cx.lineWidth = 0.7 * S; cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(X + Math.cos(q) * 2.4 * S, Y + Math.sin(q) * 2.4 * S); cx.stroke(); };
  if (b) { cx.strokeStyle = '#6a559c'; cx.lineWidth = 1.3 * S; cx.beginPath(); cx.arc(X, Y, 4.6 * S, 0, Math.PI * 2); cx.stroke(); /* the whole ring under it: a bright bow alone is no clock */ cx.strokeStyle = TIME_LT; cx.lineWidth = 1.3 * S; cx.beginPath(); cx.arc(X, Y, 4.6 * S, -Math.PI / 2 - Math.PI * 2 * (1 - b.k), -Math.PI / 2); cx.stroke(); }
  for (const p of l.slice(0, 6)) { const q = -Math.PI / 2 - Math.PI * 2 * (p.left / p.of), u = X + Math.cos(q) * 2.8 * S, v = Y + Math.sin(q) * 2.8 * S; cx.fillStyle = SAND; cx.beginPath(); cx.arc(u, v, 1.1 * S, 0, Math.PI * 2); cx.fill(); }
  hand(l.length ? 1 - l[0].left / l[0].of : b!.k);
  return { waits: l.length, book: !!b, end: x + 6 };
}
