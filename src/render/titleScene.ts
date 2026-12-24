// The picture behind the title (BACKLOG 183b, docs/ART.md 标题画面, 关键画面 K1): 诺瓦 seen from behind on the near rim of the
// 心坑, the greatsword on the shoulder and the long scarf blown to the right; over the crater the great 天洞, no light in it,
// dripping ink; nearer to us than the hero, along the bottom, the roofs of 落星镇 with their windows and the beacon lit. All
// but the scarf, the hair, the ink, the windows and the beacon is painted once.
import { VH, VW } from '../logic/consts';
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { ell, g, px } from './gfx';
import { dither, DUST, DUST_D, fade, glow, INDIGO, INK, masonry, NIGHT, paintPix, poly, shingles, skyHole, toCanvas } from './scenePix';

/** Where the hero stands (feet), the sword's tip, the great hole, the beacon's top: tests/unit/ui183b.test.ts checks the words keep off them. */
export const TITLE = { hero: { x: 330, y: 214, h: 76 }, tip: [285, 120], hole: { x: 330, y: 56, rx: 75, ry: 38 }, scarf: 425, beacon: [445, 168], town: 392 } as const;
const H = TITLE.hero, O = TITLE.hole;
const LINE = '#10142a', WARM = '#2a0f18', CYAN = '#5fd0e0', LAMP = '#ff9a3a', RIM = '#a8602c', PALE = '#fff6d8';
const HAIR: Ramp = ['#f4f1ea', '#c9ccd8', '#8a8fa8'], COAT: Ramp = ['#4a5a8a', '#2f3a62', '#1e2645'], LEG: Ramp = ['#3a4060', '#272c46', '#181c30'], BOOT: Ramp = ['#6a4a34', '#47301f', '#2c1d14'];
const STEEL: Ramp = ['#c8ccd4', '#8a90a4', '#565c74'], SCARF: Ramp = ['#d84a34', '#a83224', '#6e1f1c'], SLATE: Ramp = ['#544d72', '#393454', '#26233c'], WALL: Ramp = ['#4a4460', '#353048', '#232031'], IRON: Ramp = ['#4a4758', '#2f2c3a', '#1c1a26'], ROCK: Ramp = ['#3f4260', '#262a42', '#151829'];

/** The windows of the roofs below: x, y (3 × 4 px each). */
const WINDOWS: [number, number][] = [];
/** A house of the town near us: its ridge `peak` high, the eaves at `eave`, down to the picture's edge. */
function house(x0: number, x1: number, eave: number, peak: number, wins: number, r: () => number): void {
  masonry(x0 + 3, eave, x1 - x0 - 6, VH - eave, WALL, r, 8); shingles(x0, x1, eave, peak, SLATE);
  for (let i = 0; i < wins; i++) { const x = Math.round(x0 + 8 + (x1 - x0 - 18) * (wins > 1 ? i / (wins - 1) : 0.5)), y = eave + 8 + (i % 2) * 3; if (y < VH - 7) { px(x - 1, y - 1, 5, 6, LINE); WINDOWS.push([x, y]); } }
}

/** The heights of the crater's far rim and of the near one (the shop's banners run them on past the edges, scripts/store/paint/wide.ts). */
export const rim = (x: number): number => Math.round(165 + ((x - 250) / 260) ** 2 * -9 + Math.sin(x * 0.06) * 1.6 + Math.sin(x * 0.19));
export const nearRim = (x: number): number => Math.round(236 - 16 * Math.exp(-(((x - H.x) / 62) ** 2)) + Math.sin(x * 0.09) * 2 + Math.sin(x * 0.31));

/** Everything that does not move. */
export function paintTitle(): void {
  WINDOWS.length = 0; const r = makeLcg(183);
  fade(0, 0, VW, 172, [INK, NIGHT, INDIGO, '#2c3560']);
  for (let i = 0; i < 120; i++) { const x = Math.floor(r() * VW), y = Math.floor(r() * 140), b = r(); if (x < 240 && b < 0.7) continue; px(x, y, 1, 1, b < 0.75 ? '#454d74' : b < 0.93 ? '#7a83ac' : '#c9d2ee'); }
  // the great hole: a flat ragged oval of night ink with a cold rim, hairs of ink along it; small ones far off
  for (const [x, y, w] of [[214, 30, 12], [446, 34, 16], [430, 104, 9], [252, 108, 7]]) skyHole(x, y, w, x, r);
  for (let k = -O.rx; k <= O.rx; k++) {
    const e = Math.sqrt(1 - (k / (O.rx + 0.5)) ** 2), w = Math.sin(k * 0.5) * 1.4 + Math.sin(k * 1.7) * 0.9, up = Math.round(O.y - e * O.ry + w), dn = Math.round(O.y + e * O.ry + w * 0.8);
    if (dn <= up) continue;
    px(O.x + k, up - 3, 1, 1, '#22405a'); px(O.x + k, up - 1, 1, 2, k % 5 ? '#3f8fa0' : CYAN); px(O.x + k, up + 1, 1, dn - up, '#05060c'); px(O.x + k, dn, 1, 2, k % 4 ? '#3f8fa0' : CYAN); if (k % 9 === 0) px(O.x + k, up - 5, 1, 3, '#2c6274');
  }
  // the crater: the far rim, its wall with stardust in it, a cold mist at the bottom
  for (let x = 0; x < VW; x++) { const y = rim(x); px(x, y - 2, 1, 1, '#4a5684'); px(x, y - 1, 1, VH, '#1d2442'); }
  for (let x = 0; x < VW; x++) for (let j = 0, y = rim(x); j < 40; j++) if ((x * 7 + j * 13 + ((x >> 3) * 5)) % 17 < 5 - j / 9) px(x, y + j, 1, 1, '#2f3a62');
  fade(0, 190, VW, 40, ['#1a2040', '#111529', '#0c0f1e']); dither(0, 178, VW, 14, '#1a2040', 0.5); px(0, 230, VW, 40, '#0c0f1e');
  for (let i = 0; i < 70; i++) { const x = r() * VW, y = rim(x) + 3 + r() * r() * 44; px(x, y, 1, 1, i % 3 ? DUST_D : DUST); if (i % 9 === 0) px(x - 1, y, 3, 1, DUST_D); }
  for (const [x, y, a] of [[250, 208, 70], [170, 214, 60], [420, 206, 50]]) for (let j = -4; j <= 4; j++) dither(Math.round(x - a * Math.sqrt(1 - (j / 5) ** 2)), y + j, Math.round(2 * a * Math.sqrt(1 - (j / 5) ** 2)), 1, '#2c6274', 0.22);
  // the near rim and the stone he stands on
  for (let x = 0; x < VW; x++) { const y = nearRim(x); px(x, y, 1, VH - y, ROCK[2]); px(x, y, 1, 1, ROCK[1]); if ((x * 5) % 7 < 2) px(x, y + 2, 2, 1, ROCK[1]); }
  poly([[H.x - 44, 232], [H.x - 34, H.y + 1], [H.x + 26, H.y - 1], [H.x + 40, 224], [H.x + 52, 244], [H.x - 56, 246]], ROCK[1]); poly([[H.x - 34, H.y + 1], [H.x + 26, H.y - 1], [H.x + 20, H.y + 5], [H.x - 30, H.y + 6]], ROCK[0]); poly([[H.x + 26, H.y - 1], [H.x + 40, 224], [H.x + 52, 244], [H.x + 24, 236], [H.x + 20, H.y + 5]], ROCK[2]);
  for (const [a, b, c, d] of [[-20, 6, -26, 24], [2, 7, 6, 22], [12, 6, 20, 16]]) limb(H.x + a, H.y + b, H.x + c, H.y + d, 1, 1, [ROCK[2], ROCK[2], ROCK[2]]);
  // 落星镇: the mass of it on the right with the beacon, a few roofs on the left
  house(422, 460, 228, 198, 2, r);
  const [bx, by] = TITLE.beacon; masonry(bx - 6, by + 14, 13, VH - by - 14, WALL, r, 7); px(bx - 9, by + 12, 19, 3, IRON[1]); px(bx - 9, by + 12, 19, 1, IRON[0]); px(bx - 5, by + 4, 11, 8, '#2a1c14'); for (const x of [bx - 6, bx, bx + 5]) px(x, by + 3, 1, 9, IRON[1]); shingles(bx - 8, bx + 9, by + 4, by - 5, SLATE);
  house(396, 430, 238, 210, 2, r); house(450, 494, 236, 205, 3, r); house(410, 450, 248, 224, 3, r); house(444, 480, 252, 231, 3, r); house(390, 416, 254, 236, 2, r);
  house(-14, 34, 250, 229, 2, r); house(28, 68, 256, 238, 1, r); house(76, 116, 258, 243, 1, r);
}

/** 诺瓦 from behind, standing: the body that does not move (the hair's tips, the coat's hem and the scarf are drawn live). */
function paintHero(): void {
  const x = H.x, y = H.y, o = (f: () => void): void => f();
  o(() => { // the greatsword over the right shoulder, up to the left; its lower edge catches the town's light
    const [tx, ty] = TITLE.tip, gx = x + 13, gy = y - 45, a = Math.atan2(ty - gy, tx - gx), n: [number, number] = [-Math.sin(a), Math.cos(a)], at = (d: number, s: number): [number, number] => [gx + Math.cos(a) * d + n[0] * s, gy + Math.sin(a) * d + n[1] * s], L = Math.hypot(tx - gx, ty - gy);
    poly([at(12, -6), at(L - 9, -6), at(L + 1, 0), at(L - 9, 6), at(12, 6)], LINE); poly([at(12, -4.5), at(L - 9, -4.5), at(L - 1.5, 0), at(12, 0)], STEEL[1]); poly([at(12, 0), at(L - 1.5, 0), at(L - 9, 4.5), at(12, 4.5)], STEEL[0]); limb(...at(12, 0), ...at(L - 8, 0), 1, 1, [STEEL[2], STEEL[2], STEEL[2]]); limb(...at(14, -4.5), ...at(L - 9, -4.5), 1, 1, [RIM, RIM, RIM]);
    limb(...at(11, -9), ...at(11, 9), 4, 4, ['#d8b878', '#b08d57', '#6e5836']); limb(...at(-9, 0), ...at(9, 0), 3.5, 3.5, BOOT); ell(...at(-11, 0), 3, 3, '#b08d57');
  });
  // legs apart, boots
  for (const [s, k] of [[-1, 0], [1, 1]] as const) { limb(x + s * 4, y - 32, x + s * 8, y - 10, 9.5, 8.5, [LINE, LINE, LINE]); limb(x + s * 4, y - 32, x + s * 8, y - 11, 7.5, 6.5, LEG); tone(Math.round(x + s * 8 - 5), y - 13, 10, 13, [LINE, LINE, LINE]); tone(Math.round(x + s * 8 - 4), y - 12, 8, 11, BOOT); px(x + s * 8 - 4 + k * 7, y - 12, 1, 11, RIM); }
  // the coat: shoulders, waist, a long split skirt; a line of star light down both sides from the mark on the chest
  poly([[x - 13, y - 54], [x + 13, y - 54], [x + 11, y - 34], [x + 15, y - 17], [x + 2, y - 19], [x, y - 27], [x - 2, y - 19], [x - 15, y - 17], [x - 11, y - 34]], LINE);
  poly([[x - 12, y - 53], [x + 12, y - 53], [x + 10, y - 34], [x + 13, y - 18], [x + 3, y - 20], [x, y - 30], [x - 3, y - 20], [x - 13, y - 18], [x - 10, y - 34]], COAT[1]);
  poly([[x - 12, y - 53], [x - 2, y - 53], [x - 6, y - 34], [x - 9, y - 19], [x - 13, y - 18], [x - 10, y - 34]], COAT[0]); poly([[x + 5, y - 53], [x + 12, y - 53], [x + 10, y - 34], [x + 13, y - 18], [x + 8, y - 19]], COAT[2]);
  px(x, y - 50, 1, 20, COAT[2]); px(x - 11, y - 35, 22, 3, BOOT[1]); px(x - 11, y - 35, 22, 1, BOOT[0]); px(x - 1, y - 35, 3, 3, '#b08d57');
  px(x - 13, y - 50, 1, 15, PALE); px(x + 12, y - 50, 1, 15, PALE); limb(x + 12, y - 33, x + 14, y - 18, 1, 1, [RIM, RIM, RIM]); limb(x - 12, y - 33, x - 14, y - 18, 1, 1, [RIM, RIM, RIM]);
  // the left arm hangs, a fist; the right one bent up to the grip
  limb(x - 13, y - 50, x - 17, y - 36, 7, 6, [LINE, LINE, LINE]); limb(x - 17, y - 36, x - 16, y - 24, 6, 5, [LINE, LINE, LINE]); limb(x - 13, y - 50, x - 17, y - 36, 5, 4, COAT); limb(x - 17, y - 36, x - 16, y - 25, 4, 4, COAT); ell(x - 16, y - 23, 2.5, 2.5, '#d8a888');
  limb(x + 13, y - 50, x + 19, y - 39, 7, 6, [LINE, LINE, LINE]); limb(x + 19, y - 39, x + 15, y - 46, 6, 6, [LINE, LINE, LINE]); limb(x + 13, y - 50, x + 19, y - 39, 5, 4, COAT); limb(x + 19, y - 39, x + 15, y - 46, 4, 4, COAT); ell(x + 14, y - 46, 3, 3, '#d8a888');
  // the head from behind: only hair, wild and star white
  ell(x, y - 63, 9.5, 10, LINE); ell(x, y - 63, 8.5, 9, HAIR[1]); ell(x - 2, y - 65, 6, 6, HAIR[0]); ell(x + 4, y - 60, 4, 5, HAIR[2]);
}

let kept: { back: HTMLCanvasElement; hero: HTMLCanvasElement } | null = null;
const canvases = (): NonNullable<typeof kept> => (kept ??= { back: toCanvas(paintPix(VW, VH, paintTitle)), hero: toCanvas(paintPix(VW, VH, paintHero)) });

/** Six drawings of the scarf in 1.2 s. */
const FRAMES = 6, LOOP = 1.2;
function scarf(f: number): void {
  const x = H.x, y = H.y - 53, a = f / FRAMES * Math.PI * 2;
  for (const [n, len, dy] of [[0, 92, 0], [1, 74, 5]] as const) {
    const at = (u: number): [number, number] => [x + 5 + u * (len - 2), y + dy - Math.sin(u * 2.6) * 9 + Math.sin(u * 7 - a + n) * (1 + u * 5) + u * u * 8];
    for (const k of [0, 1]) for (let i = 0; i <= len; i++) { const u = i / len, [sx, sy] = at(u), h = 7 - u * 2.5; if (k) { px(sx, sy - h / 2, 1.5, h, n ? SCARF[2] : SCARF[1]); if (!n) px(sx, sy - h / 2, 1.5, 2, SCARF[0]); if (i % 5 === 0) px(sx, sy + h / 2 - 1, 2, 1, SCARF[2]); } else px(sx - 1, sy - h / 2 - 1, 3.5, h + 2, WARM); }
  }
  ell(x, y, 11, 4.5, WARM); ell(x, y, 10, 3.5, SCARF[1]); px(x - 8, y - 2, 13, 1, SCARF[0]);
}
/** The tips of the hair, blown the same way. */
function tips(f: number): void {
  const x = H.x, y = H.y - 63;
  for (let i = 0; i < 9; i++) { const q = -2.9 + i * 0.36, sw = Math.sin(f / FRAMES * Math.PI * 2 + i) * 0.8, bx = x + Math.cos(q) * 7, by = y + Math.sin(q) * 7, l = 6 + (i * 5) % 4; limb(bx, by, bx + Math.cos(q) * l * 0.7 + 3 + sw, by + Math.sin(q) * l + 1, 4.5, 1.5, [LINE, LINE, LINE]); limb(bx, by, bx + Math.cos(q) * l * 0.6 + 2.5 + sw, by + Math.sin(q) * l * 0.85 + 1, 3, 1, HAIR); }
  for (let i = 0; i < 4; i++) limb(x - 6 + i * 4, y + 6, x - 5 + i * 4.2 + Math.sin(f + i) * 0.6, y + 11 + (i % 2) * 2, 3, 1, i > 1 ? [HAIR[1], HAIR[2], HAIR[2]] : HAIR);
}
/** The ink: threads drawn out of the hole's lower rim, let go, falling into the crater; each its own time. */
const INKS: [number, number, number][] = [[-52, 6.5, 38], [-30, 8, 62], [-9, 7.2, 84], [16, 9, 58], [36, 6.2, 46], [57, 7.6, 30]];
function ink(t: number): void {
  for (const [i, [dx, dur, len]] of INKS.entries()) {
    const u = (t / dur + i * 0.37) % 1, x = O.x + dx, y0 = O.y + Math.sqrt(1 - (dx / O.rx) ** 2) * O.ry - 1, grow = Math.min(1, u / 0.7), l = len * (0.35 + 0.65 * grow), cut = Math.max(0, (u - 0.7) / 0.3);
    const top = len * 0.35, bottom = 172 - y0;
    for (let j = 0; j < (cut > 0 ? top : l); j++) { px(x + Math.sin(j * 0.12 + i) * 1.2, y0 + j, j < 8 ? 4 : j < l * 0.6 ? 2 : 1, 1, '#05060c'); if (j % 3 === 0) px(x - 1 + Math.sin(j * 0.12 + i) * 1.2, y0 + j, 1, 1, '#22405a'); }
    if (cut > 0) { const d = l + (bottom - l) * cut * cut; if (d < bottom) { ell(x, y0 + d - 3, 2, 4, '#05060c'); px(x - 2, y0 + d - 5, 1, 4, '#22405a'); px(x, y0 + top + (d - top) * 0.6, 1, 5, '#05060c'); } } else ell(x, y0 + l, 2, 3, '#05060c');
  }
}

/** The whole picture into the world buffer. */
export function drawTitle(): void {
  const t = game.frozen ? 0 : game.atime, C = canvases(), f = Math.floor((t % LOOP) / LOOP * FRAMES), [bx, by] = TITLE.beacon;
  g.drawImage(C.back, 0, 0); ink(t);
  WINDOWS.forEach(([x, y], i) => { const every = 2 + (i * 7) % 4 + 0.5, on = (t + i * 1.7) % every > 0.35; px(x, y, 3, 4, on ? LAMP : '#8a4a20'); if (on) px(x, y, 3, 1, '#ffc07a'); });
  const b = 0.75 + 0.25 * Math.sin(t / 4 * Math.PI * 2);
  glow(bx, by + 7, 34, '255,150,60', 0.55 * b); px(bx - 2, by + 6, 4, 6, LAMP); px(bx - 1, by + 7, 2, 4, '#ffd9a0');
  for (const x of [412, 456, 24]) glow(x, 262, 44, '255,130,50', 0.16);
  glow(H.x, H.y - 40, 26, '255,246,216', 0.22); // the mark on his chest, round both sides of him
  scarf(f); g.drawImage(C.hero, 0, 0); tips(f); neck();
}
/** The scarf's turn round the neck, over the coat and under the hair. */
function neck(): void { const x = H.x, y = H.y - 54; ell(x, y, 9, 3, WARM); ell(x, y, 8, 2.2, SCARF[1]); px(x - 6, y - 1, 9, 1, SCARF[0]); }
