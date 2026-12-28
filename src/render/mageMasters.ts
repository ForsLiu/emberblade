// The 魔法师's three masters in the 训练场 (BACKLOG 255, docs/ART.md 伊莎贝拉, 卢恩, 赛勒斯在训练场), like the other six (render/train.ts,
// render/gunMasters.ts): foot at x, y, facing right. 赛勒斯 is the boss's own picture without his engine, a palm-sized hourglass in
// hand. None of them wears the hero's starlight white-gold; the light 精灵 on 卢恩's shoulder is ivory.
import { game } from '../logic/state';
import type { Mon } from '../logic/types';
import { drawCyrus } from './cyrus';
import { figure, INK_LINE, limb, type Ramp } from './figure';
import { ell, g, px } from './gfx';

const now = (): number => (game.frozen ? 0 : game.atime);
const SKIN: Ramp = ['#e8b48c', '#c8906a', '#8e5c44'], INK = '#1a1014', BOOT: Ramp = ['#4a3628', '#3a2a20', '#1a1014'];
/** 伊莎贝拉: wine red and ghost blue hair, a deep indigo robe, a dark gold badge; one glove charred, one frosted. */
const RED: Ramp = ['#d8465a', '#a02a40', '#5e1a2c'], ICE: Ramp = ['#dcebff', '#9cbcf0', '#5f7fbe'], ROBE: Ramp = ['#46508a', '#2d3560', '#1c2140'], BADGE = '#b08d57', BADGE_L = '#d8b878', BADGE_D = '#6e5630', CHAR = '#2a2024', EMBER = '#ff8a2a', FROST = '#e4f0ff';
/** 卢恩: a faded moss robe trimmed with green, an ivory 精灵, brass. */
const MOSS: Ramp = ['#7f9a78', '#56704f', '#34482f'], LEAF = '#3fcf6e', LEAF_D = '#2a8a4c', HAIR: Ramp = ['#d8d2c0', '#a8a08c', '#6e6858'], IVORY: Ramp = ['#fffaf0', '#efe3c8', '#c8b894'], BRASS = '#c9a24a';

/** One half of 伊莎贝拉's hair, out to `side` from the parting, each lock swinging on its own. */
function locks(side: 1 | -1, b: number, c: Ramp): void {
  const t = now(); for (const [y, len, drop, w] of [[-39, 9, 5, 4], [-37, 12, 11, 4], [-34, 10, 16, 3]] as const) { const s = Math.sin(t * 5 + y + side) * 1.5, x1 = side * (3 + len) + (side < 0 ? 0 : 1), y1 = y + drop + s; limb(side * 3, y + b, side * (3 + len * 0.6), y + drop * 0.35 + s * 0.5 + b, w, w, c); limb(side * (3 + len * 0.6), y + drop * 0.35 + s * 0.5 + b, x1, y1 + b, w, 1, c); }
}
/** 伊莎贝拉 (about 42): hair parted down the middle, red to one side and ice blue to the other, blown apart by two winds; one glove charred, one frosted; the badge she bent; a foot that never stops tapping. */
function isabellaBody(): void {
  const t = now(), b = Math.round(Math.sin(t * 2.6) * 0.6), tap = t * 2.6 % 1 < 0.35 ? 2 : 0;
  locks(-1, b, RED); locks(1, b, ICE);
  // boots: one planted, the other on its heel, tapping
  limb(-3, -12, -3, -2, 4, 4, BOOT); px(-5, -2, 6, 2, INK); limb(3, -12, 5, -2, 4, 4, BOOT); px(4, -2, 4, 2, INK); px(7, -2 - tap, 3, 2, BOOT[1]);
  // the robe: tight at the waist, split in front, its hem flying a little to both sides
  for (let i = 0; i < 24; i++) { const y = -31 + i, w = i < 10 ? 5 - i * 0.15 : 3.5 + (i - 10) * 0.42, x0 = Math.round(-w), x1 = Math.round(w) + 1; px(x0, y + (i < 14 ? b : 0), x1 - x0, 1, ROBE[1]); px(x0, y + (i < 14 ? b : 0), 2, 1, ROBE[0]); px(x1 - 3, y + (i < 14 ? b : 0), 3, 1, ROBE[2]); }
  px(1, -16, 2, 9, ROBE[2]); px(-4, -21 + b, 9, 2, BADGE_D); px(-9, -9, 3, 1, ROBE[0]); px(9, -9, 2, 1, ROBE[2]);
  // the badge, folded over by hand
  px(-1, -30 + b, 6, 6, INK); px(0, -29 + b, 4, 4, BADGE); px(0, -29 + b, 4, 1, BADGE_L); px(0, -29 + b, 1, 3, BADGE_L); px(3, -26 + b, 3, 3, BADGE_L); px(4, -25 + b, 2, 2, BADGE_D);
  // arms: the charred hand on her hip, the frosted one out, counting off
  limb(-4, -29 + b, -9, -23 + b, 3, 3, ROBE); limb(-9, -23 + b, -5, -19 + b, 3, 3, ROBE); px(-9, -23 + b, 6, 7, CHAR); px(-9, -23 + b, 6, 1, EMBER); px(-8, -20 + b, 1, 2, EMBER); px(-5, -19 + b, 1, 2, EMBER); px(-7, -17 + b, 1, 1, '#ffd0a0');
  const c = Math.round(Math.sin(t * 5.2)); limb(4, -29 + b, 8, -24 + b, 3, 3, ROBE); limb(8, -24 + b, 12, -27 + b + c, 3, 3, ROBE); px(10, -32 + b + c, 6, 6, FROST); px(10, -27 + b + c, 6, 2, ICE[1]); px(15, -35 + b + c, 1, 3, FROST); px(12, -34 + b + c, 2, 2, ICE[1]); px(9, -25 + b + c, 1, 2, FROST); px(13, -25 + b + c, 1, 3, FROST); px(16, -30 + b + c, 2, 1, FROST);
  // the face: brows up, lips pressed
  ell(1, -36 + b, 4, 5, SKIN[1]); px(0, -39 + b, 4, 6, SKIN[0]); px(-3, -35 + b, 2, 3, SKIN[2]); px(0, -37 + b, 1, 2, INK); px(4, -37 + b, 1, 2, INK); px(-1, -39 + b, 2, 1, RED[2]); px(3, -40 + b, 2, 1, ICE[2]); px(2, -33 + b, 2, 1, '#a84a48');
  // the parting, a cap of either colour
  px(-4, -42 + b, 5, 3, RED[1]); px(-3, -43 + b, 4, 1, RED[0]); px(-5, -40 + b, 3, 5, RED[1]); px(-5, -40 + b, 1, 4, RED[0]); px(1, -42 + b, 5, 3, ICE[1]); px(1, -43 + b, 4, 1, ICE[0]); px(5, -40 + b, 2, 5, ICE[1]); px(6, -40 + b, 1, 5, ICE[2]);
}
/** The hot glove smokes, the cold one lets fall a few grains of frost (outside the ink line). */
function isabella(x: number, y: number): void {
  g.save(); g.translate(x, y); figure(HER, isabellaBody, INK_LINE); const t = now(), a = g.globalAlpha;
  for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i / 3) % 1; g.globalAlpha = a * 0.8 * (1 - u); px(-7 + Math.round(Math.sin(u * 6 + i) * 2), -23 - Math.round(u * 9), 2, 2, '#6a6a7a'); g.globalAlpha = a * (1 - u); px(12 + i % 2 * 2, -25 + Math.round(u * 10), 1, 1, FROST); }
  g.globalAlpha = a; g.restore();
}

/** 卢恩 (about 48 though bent over, and thin: the tallest but 赛勒斯; BACKLOG 272): the head held to the shoulder where a small light 精灵 lies, the beard in one thin plait with a tuning fork at its end, scratches and tooth marks all over the robe. */
function luenBody(): void {
  const t = now(), b = Math.round(Math.sin(t * 1.4) * 0.7), sway = Math.round(Math.sin(t * 1.4 - 0.6));
  px(-5, -2, 5, 2, INK); px(2, -2, 5, 2, INK);
  // the robe: narrow, the back a long bow forward
  for (let i = 0; i < 38; i++) { const y = -39 + i, k = i / 38, cx = 2 - 5 * k * (1 - k) * 2 - 2 * k, w = 3.4 + 3.1 * k, up = i < 16 ? b : 0, x0 = Math.round(cx - w), x1 = Math.round(cx + w) + 1; px(x0, y + up, x1 - x0, 1, MOSS[1]); px(x0, y + up, 2, 1, MOSS[0]); px(x1 - 3, y + up, 3, 1, MOSS[2]); }
  px(-7, -3, 15, 1, LEAF_D); px(-7, -2, 15, 1, LEAF); limb(4, -38 + b, 1, -4, 1, 1, [LEAF, LEAF, LEAF]); // its green trim
  for (const [x, y] of [[-3, -27], [-1, -28], [1, -27], [-5, -13], [-3, -14], [-1, -13]] as const) px(x, y, 1, 4, MOSS[2]); px(3, -9, 1, 1, INK); px(5, -9, 1, 1, INK); px(4, -7, 1, 1, INK); // claws, teeth
  // the arms hang long, hands folded before him
  limb(-2, -36 + b, -3, -25 + b, 3, 3, MOSS); limb(-3, -25 + b, 5, -20 + b, 3, 3, MOSS); px(5, -22 + b, 3, 3, SKIN[1]); px(5, -22 + b, 3, 1, SKIN[0]); px(4, -22 + b, 1, 3, LEAF);
  // the head, tipped back toward the 精灵; eyes nearly shut
  const hx = 5, hy = -43 + b; ell(hx, hy, 4, 5, SKIN[1]); px(hx - 1, hy - 3, 4, 6, SKIN[0]); px(hx + 1, hy - 1, 2, 1, INK); px(hx + 4, hy, 1, 2, SKIN[1]); px(hx + 1, hy + 3, 2, 1, '#8a5a48');
  px(hx - 4, hy - 5, 7, 3, HAIR[1]); px(hx - 3, hy - 6, 6, 1, HAIR[0]); px(hx - 5, hy - 3, 3, 7, HAIR[1]); px(hx - 5, hy - 3, 1, 6, HAIR[0]); px(hx - 4, hy + 4, 2, 3, HAIR[2]);
  // the plait, the tuning fork at its end, swinging
  for (let i = 0; i < 9; i++) px(hx + 2 + (i % 2) + Math.round(sway * i / 9), hy + 5 + i, 2, 1, HAIR[i % 3 ? 0 : 2]); const fx = hx + 2 + sway, fy = hy + 14; px(fx - 1, fy, 1, 5, BRASS); px(fx + 2, fy, 1, 5, BRASS); px(fx - 1, fy, 4, 1, BRASS); px(fx, fy - 1, 2, 1, BRASS);
  // the light 精灵 on the shoulder behind: two ears, an eye, a tail that curls
  const ex = -6, ey = -41 + b, blink = t % 3.2 > 3; ell(ex, ey, 4, 3, IVORY[1]); px(ex - 2, ey - 3, 4, 1, IVORY[0]); px(ex - 3, ey - 5, 1, 3, IVORY[1]); px(ex + 1, ey - 6, 1, 4, IVORY[1]); px(ex + 1, ey - 1, 1, blink ? 1 : 2, INK); limb(ex - 3, ey + 1, ex - 6, ey + 4 + sway, 2, 1, IVORY);
}
/** A 火蜥蜴 dozing at his feet. */
function dozing(): void { const t = now(), b = Math.round(Math.sin(t * 1.8) * 0.5); px(-19, -5 - b, 9, 4 + b, '#c8502a'); px(-19, -5 - b, 8, 1, '#ff8a2a'); px(-12, -4, 5, 3, '#c8502a'); px(-9, -3, 1, 1, INK); limb(-19, -2, -24, -1, 2, 1, ['#ff8a2a', '#c8502a', '#7a2c1c']); px(-17, -1, 2, 1, '#7a2c1c'); px(-12, -1, 2, 1, '#7a2c1c'); }
function luen(x: number, y: number): void {
  g.save(); g.translate(x, y); figure(PET, dozing, INK_LINE); figure(HIM, luenBody, INK_LINE); const t = now(), a = g.globalAlpha;
  g.globalAlpha = a * (0.16 + 0.05 * Math.sin(t * 2)); ell(-6, -41, 8, 7, IVORY[1]); g.globalAlpha = a; g.restore();
}

/** Seconds the little hourglass runs, then he turns it over, in `TURN` s. */
const RUNS = 5, TURN = 0.6;
/** The hourglass on his palm, its foot at (x, y). */
function glass(x: number, y: number): void {
  const t = now() % RUNS, u = t < TURN ? t / TURN : 1, k = Math.max(0, (t - TURN) / (RUNS - TURN)), cy = y - 6 - Math.round(Math.sin(Math.PI * u) * 3);
  g.save(); g.translate(x, cy); g.rotate(u < 1 ? Math.PI * u : 0);
  for (let j = -4; j <= 4; j++) { const w = Math.max(0, Math.abs(j) - 1); px(-w, j, w * 2 + 1, 1, '#7d8cd0'); }
  const top = u < 1 ? 0 : Math.round(3 * (1 - k)), low = 3 - top; for (let j = 0; j < top; j++) px(-1 - (j > 1 ? 1 : 0), -2 - j, j > 1 ? 5 : 3, 1, '#c4b080'); for (let j = 0; j < low; j++) px(-2, 4 - j, 5, 1, '#c4b080'); if (top) px(0, -1, 1, 4, '#c4b080');
  for (const j of [-6, 5]) { px(-4, j, 9, 2, '#8a7040'); px(-4, j, 9, 1, '#b89a5a'); } g.restore();
}
/** He stands as the boss does, unhurt, with nobody to fight. */
const TEACHING = { kind: 'boss', bid: 'cyrus', state: 'idle', phase: 1, st: 0, hp: 1, maxHp: 1, dead: false, shade: false, face: 1, vx: 0, vz: 0, z: 0, anim: 0 } as unknown as Mon;
function cyrus(x: number, y: number): void { TEACHING.anim = now(); g.save(); g.translate(x, y); drawCyrus(TEACHING, glass); g.restore(); }

const HER = {}, HIM = {}, PET = {};
export const MAGE_MASTERS: Record<string, (x: number, y: number) => void> = { isabella, luen, cyrus };
