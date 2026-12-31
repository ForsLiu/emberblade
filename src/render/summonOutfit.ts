// What a 召唤师 wears (BACKLOG 253, docs/ART.md M9 落地·召唤师): the 魔法师's robe cut off at the knee, good for running, with an emerald hem; the crystal held
// in the ring of a tuning fork; a cord of light round the left wrist, where the lines begin, dark while no 精灵 is with him. And on the
// HUD the 精灵 by his side and the part of the MP bar they hold.
import { game } from '../logic/state';
import { bonded, heldShare, heldSum, nextOut } from '../logic/bond';
import { holdOf } from '../logic/summonGear';
import { netNow, resonateSeen } from '../logic/resonate';
import { bitmap, type Ramp } from './figure';
import { IRON, type Dress } from './heroBody';
import { ROBE } from './mageOutfit';
import { g, px } from './gfx';
import { cx, S } from './screen';
import { flush, rect } from './batch';
import type { Spirit } from '../logic/spirits';

const LEAF = '#3fcf6e', LEAF_LT = '#a8f0b8', LEAF_DK = '#1f7a44', DARK = '#1d3a2c', INK = '#0b0810', GOLD = '#ffd36b';
/** His own cloth, moss green and deep (BACKLOG 306b, docs/ART.md M10 改); under it the 魔法师's dark blue leggings. */
export const MOSS: Ramp = ['#558a72', '#2f5a4a', '#1d3a2c'];
export const BOND_DRESS: Dress = { coat: MOSS, sleeve: MOSS, legs: [ROBE[1], ROBE[2], ROBE[2]], trim: IRON[0] };
export const LEAVES: Ramp = [LEAF_LT, LEAF, LEAF_DK];
/** The hem, all one colour; how much shorter than the 魔法师's the robe is, px. */
export const LEAF_HEM = [LEAF, LEAF_DK] as const, SHORT = 6;

/** The ring of the tuning fork round the crystal, in the staff's own frame; `at`: the middle of the crystal, px out. */
export function forkRing(at: number): void {
  px(at - 6, -2, 3, 4, LEAF_DK); px(at - 5, -5, 3, 3, LEAF); px(at - 5, 3, 3, 3, LEAF_DK);
  px(at - 4, -6, 4, 2, LEAF); px(at - 4, -6, 4, 1, LEAF_LT); /* the one by his face a stump, or it hid half of that (BACKLOG 308) */ px(at - 3, 5, 9, 2, LEAF_DK); px(at - 3, 5, 9, 1, LEAF); // the two tines
}
/** The cord round the wrist: lit with a 精灵 by his side. */
export const cordCol = (): string => (bonded().length ? (Math.sin(game.atime * 5) > 0.3 ? LEAF_LT : LEAF) : DARK);
/** His left hand with the cord round the wrist, over the robe (the arm itself is on the far side), a point of light where the lines begin. In the sprite's own frame. */
export function cordHand(u: number, v: number): void {
  const x = Math.round(u), y = Math.round(v), on = bonded().length > 0, a = g.globalAlpha; if (on) { g.globalAlpha = a * 0.35; px(x - 4, y - 3, 9, 7, LEAF); g.globalAlpha = a; }
  px(x - 2, y - 2, 5, 5, INK); px(x - 1, y - 1, 3, 3, '#e6b48c'); px(x - 4, y - 2, 3, 5, INK); px(x - 3, y - 1, 2, 3, cordCol()); if (on) px(x, y - 1, 2, 2, '#fff6d8');
}
/** 前滚翻: a turn of the cord round the ball. */
export function ballCord(): void { const on = bonded().length > 0; for (let i = 0; i < 16; i++) { const q = i * Math.PI / 8; px(Math.cos(q) * 7 - 1, Math.sin(q) * 7 - 1 + Math.cos(q) * 2, 2, 2, on ? (i % 3 ? LEAF : LEAF_LT) : DARK); } }

/** A small picture of each kind, 7 × 7. */
const ICON: Record<Spirit['M']['kind'], { rows: string[]; col: string; low: string }> = {
  salamander: { rows: ['.#.#...', '#.#.#..', '.####..', '#######', '######.', '#.##.#.', '.......'], col: '#ff8a2a', low: '#c4684a' },
  wolf: { rows: ['....#.#', '....###', '.##.###', '#######', '#####..', '#.#.#..', '#.#.#..'], col: '#dfeaff', low: '#9aa3b4' },
  bird: { rows: ['..#.#..', '#..#..#', '##.#.##', '.#####.', '..####.', '..###..', '...#...'], col: '#e6d98a', low: '#a8915a' },
  golem: { rows: ['..###..', '.#####.', '##.#.##', '##.####', '##.#.##', '..#.#..', '.##.##.'], col: '#a9a5b0', low: '#7c7885' },
};
const SHOWN = 6;
/** The 精灵 by his side, one picture each up to six, the first come first; a line under it once the next one called takes its place. Null: none, or no 召唤师. */
export function drawSpiritsHud(x: number, y: number): { n: number; shown: number; end: number } | null {
  const all = bonded(); if (!all.length) return null; const l = all.slice(0, SHOWN), out = nextOut();
  l.forEach((q, i) => {
    const u = x + i * 8.5, P = ICON[q.M.kind]; rect(INK, (u - 0.7) * S, (y - 0.7) * S, 8.4 * S, 9.6 * S);
    P.rows.forEach((row, j) => { for (let c = 0; c < 7; c++) if (row[c] === '#') rect(j < 4 ? P.col : P.low, (u + c) * S, (y + j) * S, 1.02 * S, 1.02 * S); });
    if (q.n > 1) { rect(LEAF, (u - 0.7) * S, (y - 1.7) * S, 8.4 * S, 1 * S); rect(LEAF, (u + 2.5) * S, (y - 2.7) * S, 2 * S, 1 * S); } // three in one: a knot of rope on it (立约人, BACKLOG 267)
    if (q === out) rect(GOLD, u * S, (y + 7.6) * S, 7 * S, 1 * S);
  }); flush(cx);
  return { n: all.length, shown: l.length, end: x + l.length * 8.5 };
}
/** The part of the MP bar (logical px) the 精灵 hold: emerald hatching, from the right end on. */
export function drawHeld(x: number, y: number, w: number, h: number): void {
  const t = game.atime - resonateSeen().at, melt = netNow() && t < 0.6 ? 1 - t / 0.6 : 1, s = heldShare() || (melt < 1 ? Math.min(1, heldSum()) : 0); if (!s) return; const W0 = w * s, x0 = x + w - W0;
  cx.save(); cx.globalAlpha *= melt; /* 共鸣核心: it melts away */ cx.beginPath(); cx.rect(x0 * S, y * S, W0 * S, h * S); cx.clip(); cx.fillStyle = '#143522'; cx.fillRect(x0 * S, y * S, W0 * S, h * S);
  cx.strokeStyle = LEAF; cx.lineWidth = 0.9 * S; cx.beginPath(); for (let u = x0 - h; u < x + w + h; u += 3) { cx.moveTo(u * S, (y + h) * S); cx.lineTo((u + h) * S, y * S); } cx.stroke();
  const G = w * Math.min(s, bonded().reduce((n, q) => n + (q.M.kind === 'golem' ? holdOf(q.M) * q.n : 0), 0)); if (G > 0) { cx.beginPath(); cx.rect((x + w - G) * S, y * S, G * S, h * S); cx.clip(); cx.beginPath(); for (let u = x0 - h + 1.5; u < x + w + h; u += 3) { cx.moveTo(u * S, (y + h) * S); cx.lineTo((u + h) * S, y * S); } cx.stroke(); } // 石魔像's share twice as dense (BACKLOG 260)
  cx.restore(); if (melt < 1) return;
  cx.fillStyle = LEAF_LT; cx.fillRect(x0 * S, y * S, Math.max(1, 0.4 * S), h * S);
}
/** The portrait (docs/ART.md 对话头像): a leaf behind the ear, half a 火蜥蜴 looking out by the neck. */
export function summonFace(): void {
  bitmap(4, 7, ['..gg', '.gGg', 'gGgd', 'gGd.', 'gd..', 'd...'], { g: LEAF, G: LEAF_LT, d: LEAF_DK });
  bitmap(15, 14, ['..f.f..', '.fFfFf.', '.cccccc', 'cccwkcc', 'ccccccc', 'wwoooo.', '.wwww..'], { f: '#ff8a2a', F: '#ffd36b', c: '#6b3a3c', w: '#c4684a', k: '#1b1720', o: '#ffb347' });
}
