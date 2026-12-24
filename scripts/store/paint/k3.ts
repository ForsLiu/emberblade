// K3 捡到 (docs/ART.md “K3 捡到”): the bottom of the smoking crater under the great hole in the sky. 玛格 kneels with her
// lamp held up and reaches for a baby shining among the broken stones: warm light on the left, white on the right.
import { VH, VW } from '../../../src/logic/consts';
import { makeLcg } from '../../../src/logic/rng';
import { limb, tone, type Ramp } from '../../../src/render/figure';
import { drawTo, ell, px } from '../../../src/render/gfx';
import { DUST, DUST_D, fade, glow, INDIGO, INK, NIGHT, paintPix, poly, toCanvas } from '../../../src/render/scenePix';
import { canvas, ctx, INKED, piece } from './piece';

const HOLE = { x: 240, y: 38, rx: 78, ry: 27 }, BABY = { x: 286, y: 206 }, MAG = { x: 214, y: 226 };
/** The lamp's flame, from her feet. */
const LAMP = { x: 31, y: -99 };
const ROCK: Ramp = ['#4a4560', '#2e2a40', '#1a1828'], CHAR: Ramp = ['#38344a', '#221f30', '#14121e'], INK_BLACK = '#05060c', CYAN = '#5fd0e0';

function paintBack(): void {
  const r = makeLcg(33);
  fade(0, 0, VW, 190, [INK, NIGHT, INDIGO, '#2c3560', '#33355a']);
  for (let i = 0; i < 90; i++) { const b = r(); px(r() * VW, r() * 100, 1, 1, b < 0.6 ? '#454d74' : b < 0.9 ? '#7a83ac' : '#c9d2ee'); }
  // the great hole, its cold rim, the ink running out of it
  for (let k = -HOLE.rx; k <= HOLE.rx; k++) {
    const e = Math.sqrt(1 - (k / (HOLE.rx + 0.5)) ** 2), w = Math.sin(k * 0.5) * 1.4 + Math.sin(k * 1.7) * 0.9, up = Math.round(HOLE.y - e * HOLE.ry + w), dn = Math.round(HOLE.y + e * HOLE.ry + w * 0.8); if (dn <= up) continue;
    px(HOLE.x + k, up - 3, 1, 1, '#22405a'); px(HOLE.x + k, up - 1, 1, 2, k % 5 ? '#3f8fa0' : CYAN); px(HOLE.x + k, up + 1, 1, dn - up, INK_BLACK); px(HOLE.x + k, dn, 1, 2, k % 4 ? '#3f8fa0' : CYAN);
  }
  for (const [dx, len] of [[-58, 24], [-37, 40], [-14, 60], [9, 34], [30, 50], [55, 28]]) { const y0 = HOLE.y + Math.sqrt(1 - (dx / HOLE.rx) ** 2) * HOLE.ry - 1; for (let j = 0; j < len; j++) { px(HOLE.x + dx + Math.sin(j * 0.12 + dx) * 1.2, y0 + j, j < 7 ? 4 : j < len * 0.6 ? 2 : 1, 1, INK_BLACK); if (j % 3 === 0) px(HOLE.x + dx - 1 + Math.sin(j * 0.12 + dx) * 1.2, y0 + j, 1, 1, '#22405a'); } ell(HOLE.x + dx, y0 + len, 2, 3, INK_BLACK); }
  // the walls of the crater, one behind the other, coming down from both sides; burnt slabs, stardust fresh in them
  const wall = (n: number, x: number): number => { const u = Math.abs(x - 250) / 250; return Math.round([176 - u ** 1.5 * 74, 196 - u ** 1.8 * 122, 212 - u ** 2.6 * 128][n] + Math.sin(x * 0.11 + n * 2) * 3 + Math.sin(x * 0.37 + n) * 2); };
  for (const [n, c] of [['#363556', '#24233c', '#1c1b30'], ROCK, CHAR].entries()) {
    for (let x = 0; x < VW; x++) { const y = wall(n, x); px(x, y, 1, VH - y, c[1]); px(x, y, 1, 1, c[0]); }
    for (let i = 0; i < 70; i++) { // slabs leaning in towards the middle
      const x = r() * VW, y = wall(n, x) + 4 + r() * 64, s = x < 250 ? 1 : -1, l = 8 + r() * 15, h = 4 + r() * 8; if (y > 226) continue;
      poly([[x, y], [x + s * l, y + l * 0.45], [x + s * l * 0.4, y + l * 0.3 + h]], c[2]); limb(x, y, x + s * l, y + l * 0.45, 1, 1, [c[0], c[0], c[0]]);
    }
    for (let i = 0; i < 64; i++) { const x = Math.round(r() * VW), y = Math.round(wall(n, x) + 3 + r() * 60); if (y > 214) continue; px(x, y, 1, 1, i % 3 ? DUST_D : DUST); if (i % 7 === 0) { px(x - 1, y, 3, 1, DUST_D); px(x, y - 1, 1, 3, DUST_D); px(x, y, 1, 1, DUST); } }
  }
  // the floor
  for (let x = 0; x < VW; x++) { const y = Math.round(214 + Math.sin(x * 0.05) * 2 + Math.sin(x * 0.23)); px(x, y, 1, VH - y, '#211e2e'); px(x, y, 1, 1, '#3a364c'); } fade(0, 222, VW, VH - 222, ['#211e2e', '#191724', '#100f18']);
  for (let i = 0; i < 60; i++) { const x = r() * VW, y = 222 + r() * 44, w = 3 + r() * 9; ell(x, y, w * 0.5, w * 0.25, '#14121e'); px(x - w * 0.4, y - w * 0.25, w * 0.6, 1, '#343046'); }
}

/** Broken stones round the hollow the baby lies in; the nearer ones in front of it. Lit white on the side towards it. */
function stones(front: boolean): void {
  const r = makeLcg(front ? 71 : 70);
  if (!front) { ell(BABY.x, BABY.y + 7, 40, 11, '#4a4452'); ell(BABY.x, BABY.y + 7, 30, 8, '#8d8470'); ell(BABY.x, BABY.y + 7, 20, 5, '#d8cba0'); }
  // [across, down, half its width, how high]: slabs and lumps of every size, none like the next
  const at: [number, number, number, number][] = front ? [[-33, 15, 6, 5], [-22, 19, 11, 7], [-6, 21, 5, 4], [8, 22, 12, 6], [25, 19, 7, 8], [38, 15, 10, 6], [54, 18, 5, 4], [66, 12, 8, 5], [-44, 21, 4, 3], [30, 28, 5, 3], [-12, 29, 4, 3]] : [[-32, -2, 7, 6], [-20, -5, 5, 4], [17, -7, 7, 6], [31, -6, 11, 13], [46, 1, 9, 8], [60, 5, 6, 5], [76, 2, 8, 4]];
  for (const [dx, dy, w, h] of at) {
    const x = BABY.x + dx, y = BABY.y + dy, t = -Math.sign(dx) || 1, q = (r() - 0.5) * w * 0.7, lit = front ? '#a89c80' : '#e0d2a4', top: [number, number][] = [[x - t * w, y], [x - t * w * 0.75, y - h * 0.65], [x + q, y - h], [x + t * w * 0.7, y - h * (0.45 + r() * 0.3)], [x + t * w, y]];
    poly(top, '#39354a'); poly([[x + q - t * w * 0.1, y], [x + q, y - h], top[3], top[4]], front ? '#6e675e' : '#94896e');
    limb(x + q, y - h, ...top[3], 1, 1, [lit, lit, lit]); if (h > 5) limb(x + q - t * 2, y - h * 0.6, x - t * w * 0.5, y - h * 0.2, 1, 1, ['#26233a', '#26233a', '#26233a']);
  }
}

/** The baby in its wrapping of light: a round face, one small hand held out towards her. */
function baby(): void {
  const L = '#fff6d8', M = '#f4e2ae', D = '#d8bc7c', S = '#f2cfae', SD = '#d8a888';
  poly([[-3, -8], [6, -8], [13, -4], [16, 2], [12, 7], [0, 8], [-7, 4]], M); poly([[-3, -8], [6, -8], [11, -4], [4, 0], [-5, 2]], L); poly([[14, -2], [16, 2], [12, 7], [2, 8], [9, 4]], D); limb(-2, 5, 10, -4, 1, 1, [D, D, D]); limb(3, 7, 13, 0, 1, 1, [D, D, D]);
  ell(-4, -4, 7, 7, L); ell(-5, -3, 5, 5.2, S); px(-3, 1, 3, 1, SD); // the face, turned up to her
  px(-8, -4, 2, 1, '#5a3a38'); px(-4, -4, 2, 1, '#5a3a38'); px(-7, 0, 3, 1, '#b06a5c'); px(-9, -2, 1, 1, '#e8a890'); px(-3, -2, 1, 1, '#e8a890'); px(-6, -9, 3, 2, '#ffffff'); px(-4, -10, 1, 1, '#ffffff'); // white hair already
  limb(-8, 2, -13, -5, 3, 2, [S, S, SD]); ell(-13.5, -7, 1.8, 1.8, S); px(-15, -9, 1, 2, S); px(-13, -10, 1, 2, S); // the hand
}

const COAT: Ramp = ['#8a7050', '#5a4a3a', '#382e28'], SKIN: Ramp = ['#f0b488', '#d09070', '#8a5848'], HAIR: Ramp = ['#7a6458', '#4c3c3a', '#2c2228'], BRASS: Ramp = ['#e8c070', '#b08840', '#6e5228'], SCARF: Ramp = ['#d84a34', '#a83224', '#6e1f1c'], LEG: Ramp = ['#4e4254', '#3a3040', '#241e2a'], BOOT: Ramp = ['#5a4030', '#3a281e', '#241a14'];
/** 玛格 on one knee, facing right, twelve years younger; her feet's middle at (0, 0). */
function mag(): void {
  // the far arm, brass, lifting the lamp
  limb(6, -53, 25, -58, 9, 7, COAT); ell(26, -59, 4.5, 4.5, BRASS[1]); limb(27, -60, 31, -80, 6, 5, BRASS); for (const y of [-66, -72]) px(26, y, 7, 1, BRASS[2]); ell(32, -83, 3.5, 3.5, BRASS[0]); px(30, -84, 5, 1, BRASS[2]);
  // the leg she kneels on, the shin along the ground behind; the other foot planted in front
  limb(-6, -22, -4, -5, 14, 11, LEG); limb(-4, -5, -26, -3, 9, 7, LEG); limb(-24, -4, -33, -6, 8, 6, BOOT); px(-35, -9, 3, 7, BOOT[2]);
  limb(-2, -24, 17, -23, 14, 11, LEG); limb(17, -23, 16, -6, 10, 8, LEG); tone(11, -8, 10, 7, BOOT); tone(12, -4, 15, 4, BOOT);
  // the coat: broad back bent forward, belt, skirt over the thigh and behind; a patch
  poly([[-18, -54], [-8, -62], [6, -61], [14, -52], [13, -36], [9, -26], [-14, -24], [-20, -38]], COAT[1]); poly([[-18, -54], [-8, -62], [6, -61], [10, -57], [-4, -50], [-10, -26], [-14, -24], [-20, -38]], COAT[2]); poly([[4, -61], [6, -61], [14, -52], [13, -36], [9, -30], [7, -46]], COAT[0]);
  poly([[-15, -28], [9, -28], [18, -19], [12, -15], [-2, -14], [-13, -8], [-27, -5], [-22, -18]], COAT[1]); poly([[-15, -28], [-4, -28], [-10, -14], [-27, -5], [-22, -18]], COAT[2]); limb(9, -27, 18, -19, 2, 2, [COAT[0], COAT[0], COAT[0]]);
  tone(-15, -31, 25, 4, BOOT); tone(5, -31, 4, 4, BRASS); tone(-7, -23, 8, 7, ['#9a8060', '#7a6048', '#5a4636']); for (const [x, y] of [[-8, -22], [-8, -18], [1, -21], [1, -17]]) px(x, y, 1, 1, '#d8c8a0');
  // the head, looking down at what she has found; dark hair in a thick braid over the back
  ell(6, -69, 9, 9.5, HAIR[1]); ell(9, -67, 7.5, 8, SKIN[1]); poly([[9, -75], [15, -72], [17, -66], [15, -61], [9, -59], [12, -66]], SKIN[0]); px(16, -67, 2, 3, SKIN[0]); px(12, -68, 3, 1, '#2a1a14'); px(11, -71, 5, 1, HAIR[2]); px(12, -62, 3, 1, '#8a4a40'); px(6, -61, 5, 2, SKIN[2]); ell(4, -67, 2, 2.5, SKIN[2]);
  poly([[-3, -72], [2, -79], [9, -80], [15, -76], [15, -73], [9, -74], [4, -70], [2, -62], [-3, -64]], HAIR[1]); limb(2, -78, 13, -76, 2, 1, [HAIR[0], HAIR[0], HAIR[0]]); limb(-1, -74, 6, -72, 1, 1, [HAIR[2], HAIR[2], HAIR[2]]);
  for (let i = 0; i < 6; i++) { const x = -5 - i * 2.4 - (i > 3 ? 1 : 0), y = -62 + i * 5.4; ell(x, y, 4.4 - i * 0.25, 3.6, HAIR[2]); ell(x - 0.6, y - 0.8, 3.2 - i * 0.2, 2.4, HAIR[1]); px(x - 2, y - 2, 3, 1, HAIR[0]); } px(-21, -33, 5, 2, SCARF[0]); limb(-19, -31, -21, -25, 4, 2, HAIR);
  // the red scarf round her neck, an end blown back
  limb(-7, -58, 12, -56, 6, 6, SCARF); limb(-6, -57, -17, -52, 5, 4, SCARF); limb(-17, -52, -28, -55, 4, 3, SCARF); px(-30, -57, 3, 4, SCARF[2]);
  // the near arm: down and out to the baby, the hand open under its own
  limb(2, -50, 20, -38, 10, 8, COAT); limb(20, -38, 40, -29, 8, 6, COAT); limb(37, -31, 42, -28, 7, 7, [COAT[0], COAT[2], COAT[2]]); limb(43, -28, 49, -26, 5, 4, SKIN); limb(49, -26, 54, -27, 2, 1, SKIN); limb(49, -25, 54, -24, 2, 1, SKIN); limb(46, -28, 50, -31, 2, 1, SKIN);
}
/** Her lamp: an iron cage of glass with a flame, by its ring in the brass hand. */
function lamp(): void {
  const { x, y } = LAMP; const F: Ramp = ['#7a7480', '#4a4650', '#2a262e'];
  limb(x + 1, y + 9, x + 1, y + 13, 3, 3, F); poly([[x - 7, y - 8], [x, y - 14], [x + 1, y - 14], [x + 8, y - 8]], F[1]); px(x - 1, y - 17, 3, 3, F[0]); tone(x - 7, y - 8, 15, 2, F); px(x - 6, y - 6, 13, 13, '#ff9a3a'); px(x - 4, y - 5, 9, 12, '#ffc07a'); tone(x - 7, y + 7, 15, 3, F); for (const q of [-6, 6]) px(x + q, y - 6, 1, 13, F[1]); px(x - 1, y - 4, 3, 10, '#ffe2b0'); px(x, y - 3, 1, 7, '#ffffff');
}

/** Thin smoke, rising from where the stones still burn, a wisp to a place. */
function smoke(x: CanvasRenderingContext2D): void {
  for (const [x0, y0, h, s] of [[64, 176, 92, 1], [128, 206, 74, 2], [356, 200, 88, 3], [418, 168, 84, 4], [334, 224, 58, 5]]) for (let j = 0; j < h; j++) for (const k of [1, 0.5]) { const u = j / h, w = Math.round((2 + u * 10) * k); x.fillStyle = `rgba(150,146,176,${(0.2 * (1 - u)).toFixed(3)})`; x.fillRect(Math.round(x0 + Math.sin(j * 0.07 + s) * (3 + u * 9) + u * 10 - w / 2), y0 - j, w, 1); }
}

export function paintK3(): HTMLCanvasElement {
  const c = canvas(VW, VH), x = ctx(c), put = (p: HTMLCanvasElement, a = 0, b = 0): void => { x.drawImage(p, a, b); };
  put(toCanvas(paintPix(VW, VH, paintBack))); smoke(x);
  const lx = MAG.x + LAMP.x, ly = MAG.y + LAMP.y;
  drawTo(x, () => { glow(lx, ly, 74, '255,140,50', 0.45); glow(BABY.x, BABY.y, 84, '255,246,216', 0.4); });
  put(piece(VW, VH, 0, 0, INKED.cold, () => stones(false)));
  x.fillStyle = 'rgba(6,5,12,.5)'; for (let j = 0; j < 6; j++) x.fillRect(MAG.x - 40 + j * 3, MAG.y - 1 + j, 74 - j * 6, 1);
  const put2 = (paint: () => void, warm: boolean, rim: string | null = null): void => put(piece(160, 140, 60, 125, warm ? INKED.warm : INKED.cold, paint, rim), MAG.x - 60, MAG.y - 125);
  put2(mag, true, '#c9b98a'); put2(lamp, true);
  put(piece(60, 40, 30, 20, '#8a6a48', baby), BABY.x - 30, BABY.y - 20); put(piece(VW, VH, 0, 0, INKED.cold, () => stones(true)));
  drawTo(x, () => { glow(lx, ly, 40, '255,154,58', 0.55); glow(lx, ly, 14, '255,217,160', 0.4); glow(BABY.x, BABY.y, 46, '255,246,216', 0.12); });
  // motes of its light going up
  const r = makeLcg(9); for (let i = 0; i < 22; i++) { x.fillStyle = i % 3 ? DUST : '#fff6d8'; x.fillRect(Math.round(BABY.x + (r() - 0.5) * 64), Math.round(BABY.y - 8 - r() * 60), 1, 1); }
  return c;
}
