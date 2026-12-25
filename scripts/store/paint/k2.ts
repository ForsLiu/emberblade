// K2 摘星仪式 (docs/ART.md “K2 摘星仪式”): twelve years ago, 观星台 at night, the sky still full of stars. The star is
// dragged out of the tear it left, towards the open cage; four people stand and watch, their backs to us.
import { VH, VW } from '../../../src/logic/consts';
import { makeLcg } from '../../../src/logic/rng';
import { limb, tone, type Ramp } from '../../../src/render/figure';
import { drawTo, ell, px } from '../../../src/render/gfx';
import { dither, fade, glow, INDIGO, lancet, NIGHT, paintPix, poly, shingles, skyHole, toCanvas } from '../../../src/render/scenePix';
import { canvas, ctx, INKED, piece } from './piece';

const STONE: Ramp = ['#6a6288', '#464062', '#2c2842'], GOLD: Ramp = ['#d8b878', '#b08d57', '#6e5836'], PALE = '#fff6d8', STAR_GOLD = '#ffd36b';
/** The deck's middle and half axes; the cage's middle; the star's head; the tear it came from. */
const DECK = { x: 240, y: 214, rx: 150, ry: 22 }, CAGE = { x: 240, y: 96, w: 28, h: 32 }, HEAD = [262, 88] as const, TEAR = [392, 18] as const;
/** The rim of light on the two to the left of the star (it falls on the right edge): the star's, dimmed. */
const RIM = '#c9b98a';

const deckAt = (x: number, near: boolean): number => DECK.y + (near ? 1 : -1) * DECK.ry * Math.sqrt(Math.max(0, 1 - ((x - DECK.x) / DECK.rx) ** 2));

function paintBack(): void {
  const r = makeLcg(12);
  fade(0, 0, VW, VH, [NIGHT, '#1a2140', INDIGO, '#2f3866', '#262c50', '#181c34']);
  // stars closer together than in any other picture: none has fallen yet; a band of them across the sky
  for (let i = 0; i < 900; i++) { const x = Math.floor(r() * VW), y = Math.floor(r() * 190), b = r(); px(x, y, 1, 1, b < 0.5 ? '#4e5884' : b < 0.86 ? '#8791bc' : '#c9d2ee'); }
  for (let i = 0; i < 620; i++) { const x = r() * VW, y = 150 - x * 0.27 + (r() + r() + r() - 1.5) * 44; px(x, y, 1, 1, i % 4 ? '#6670a0' : '#aab4da'); }
  for (let i = 0; i < 26; i++) { const x = Math.floor(r() * VW), y = Math.floor(r() * 150); px(x - 1, y, 3, 1, '#8791bc'); px(x, y - 1, 1, 3, '#8791bc'); px(x, y, 1, 1, '#e4e9f8'); }
  // the tear, small, just made
  skyHole(TEAR[0], TEAR[1], 15, 4, r, false); for (const [a, b, c, d] of [[-14, 1, -22, 6], [13, -1, 22, -5], [6, 6, 10, 13]]) limb(TEAR[0] + a, TEAR[1] + b, TEAR[0] + c, TEAR[1] + d, 2, 1, ['#05060c', '#05060c', '#05060c']);
  // far below, hills
  for (let x = 0; x < VW; x++) { const y = Math.round(196 + Math.sin(x * 0.021 + 2) * 7 + Math.sin(x * 0.07) * 2); px(x, y, 1, VH - y, '#171b33'); px(x, y, 1, 1, '#363f6a'); }
  fade(0, 226, VW, VH - 226, ['#171b33', '#0f1224', '#0b0d18']);
}

function paintDeck(): void {
  const r = makeLcg(34), { x: cx, y: cy, rx, ry } = DECK;
  // two thin spires, left and right, behind the rail
  for (const s of [-1, 1]) {
    const x = cx + s * 134; tone(x - 6, 112, 13, 104, STONE); shingles(x - 9, x + 10, 113, 62, ['#5a5480', '#3a355a', '#26233c']); px(x, 50, 1, 13, GOLD[1]); px(x - 2, 54, 5, 1, GOLD[1]); px(x - 1, 49, 3, 2, GOLD[0]);
    for (const y of [140, 176]) { lancet(x, y, 5, 14, '#12152a'); } for (const y of [118, 148, 184]) px(x - 7, y, 15, 2, STONE[0]);
    for (const q of [-1, 1]) { shingles(x + q * 9 - 3, x + q * 9 + 4, 128, 112, ['#5a5480', '#3a355a', '#26233c']); tone(x + q * 9 - 2, 128, 5, 70, STONE); }
  }
  // the rail along the far edge: pointed arches between posts, a coping stone
  for (let x = cx - rx + 4; x <= cx + rx - 4; x++) { const y = Math.round(deckAt(x, false)), k = (((x - cx) % 14) + 14) % 14; px(x, y - 19, 1, 3, STONE[1]); px(x, y - 19, 1, 1, STONE[0]); px(x, y - 3, 1, 4, STONE[1]); const gap = k < 3 ? 0 : Math.round(12 - Math.abs(k - 8) ** 1.5 * 0.9); if (gap < 13) px(x, y - 16, 1, 13 - Math.max(0, gap), k === 0 ? STONE[0] : k === 2 ? STONE[2] : STONE[1]); }
  // the deck itself, its thick near side cut open towards us
  for (let x = cx - rx; x <= cx + rx; x++) { const a = Math.round(deckAt(x, false)), b = Math.round(deckAt(x, true)); px(x, a, 1, b - a, STONE[1]); px(x, b, 1, VH - b, STONE[2]); px(x, b, 1, 2, STONE[0]); px(x, b + 9, 1, 1, '#1c192c'); px(x, b + 10, 1, 1, STONE[1]); }
  for (const k of [0.82, 0.56, 0.3]) for (let a = 0; a < 360; a += 0.4) { const t = a / 180 * Math.PI; px(cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k, 1, 1, k === 0.56 ? GOLD[2] : STONE[2]); }
  for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16 * Math.PI * 2; limb(cx + Math.cos(t) * rx * 0.56, cy + Math.sin(t) * ry * 0.56, cx + Math.cos(t) * rx * 0.97, cy + Math.sin(t) * ry * 0.97, 1, 1, [STONE[2], STONE[2], STONE[2]]); }
  for (let x = cx - rx + 8; x < cx + rx - 8; x += 26 + Math.floor(r() * 3)) { const y = deckAt(x, true); lancet(x + 6, Math.max(y + 34, y + 30), 12, 18, '#151226'); px(x + 19, y + 11, 1, 40, '#1c192c'); px(x + 20, y + 11, 1, 40, STONE[1]); }
  dither(0, 252, VW, 18, '#0b0d18', 0.45); dither(0, 262, VW, 8, '#0b0d18', 0.7);
}

/** The far bars of the cage, and its near ones in front of the star's light: dark gold ribs, a floor, a pointed crown; the door swung open to the right. */
function cage(near: boolean): void {
  const { x, y, w, h } = CAGE, top = y - h, foot = y + h, c: Ramp = near ? GOLD : ['#8a7048', '#6e5836', '#453723'];
  const bow = (k: number): void => { let last: [number, number] | null = null; for (let i = 0; i <= 16; i++) { const u = i / 16, q = Math.min(1, Math.sin(Math.min(1, u * 1.7) * Math.PI / 2)), p: [number, number] = [x + k * w * q, top + 8 + u * (h * 2 - 14)]; if (last) limb(...last, ...p, near ? 2 : 1, near ? 2 : 1, c); last = p; } };
  for (const k of near ? [-1, -0.42, 0.16] : [-0.72, -0.12, 0.42, 1]) bow(k);
  for (const [v, k] of [[0.42, 1], [0.98, 1]]) { const yy = top + 8 + v * (h * 2 - 14); for (let a = 0; a <= 180; a += 2) { const t = a / 180 * Math.PI; if (near && v < 0.9 && Math.cos(t) > 0.3) continue; px(x + Math.cos(t) * w * k, yy + (near ? 1 : -1) * Math.sin(t) * 5, 2, near ? 2 : 1, c[near && a > 90 ? 0 : 1]); } }
  if (!near) { ell(x, foot - 5, w - 1, 5, '#3a2f22'); return; }
  px(x - w, foot - 6, w * 2, 2, GOLD[1]); for (let i = -2; i <= 2; i++) poly([[x + i * 11 - 3, foot - 2], [x + i * 11 + 3, foot - 2], [x + i * 11, foot + 6]], GOLD[2]);
  poly([[x - 8, top + 10], [x, top - 4], [x + 8, top + 10]], GOLD[1]); poly([[x, top - 4], [x + 8, top + 10], [x + 2, top + 10]], GOLD[2]); ell(x, top - 5, 3, 3, GOLD[0]);
  // the door, as high as the walls: it hangs by three hinges on the cage's right post and stands wide open, seen half from its side
  const post = (v: number): [number, number] => { const u = 0.3 + v * 0.62; return [x + w * Math.min(1, Math.sin(Math.min(1, u * 1.7) * Math.PI / 2)), top + 8 + u * (h * 2 - 14)]; }, out = (v: number, k: number): [number, number] => { const [a, b] = post(v); return [a + 2 + k * 23, b + k * 6 - Math.sin(k * Math.PI) * 2]; };
  for (const k of [0, 0.33, 0.67, 1]) limb(...out(0, k), ...out(1, k), k % 1 ? 1 : 2, k % 1 ? 1 : 2, GOLD); for (const v of [0, 0.5, 1]) for (let i = 0; i < 6; i++) limb(...out(v, i / 6), ...out(v, (i + 1) / 6), 2, 2, GOLD);
  for (const v of [0.08, 0.5, 0.92]) { const [a, b] = post(v); px(a - 2, b - 2, 6, 4, GOLD[0]); px(a - 2, b + 1, 6, 1, GOLD[2]); }
}
/** The four chains the cage hangs by, out of the top of the picture. */
function chains(): void { for (const [a, b] of [[-44, -7], [-16, -3], [16, 3], [44, 7]]) for (let i = 0; i <= 60; i += 3) { const u = i / 60; if (i % 2) px(CAGE.x + a + (b - a) * u, u * (CAGE.y - CAGE.h), 1, 3, GOLD[1]); else px(CAGE.x + a + (b - a) * u - 1, u * (CAGE.y - CAGE.h), 3, 2, GOLD[2]); } }

function star(): void {
  const [x, y] = HEAD, dx = TEAR[0] - x, dy = TEAR[1] - y, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, r = makeLcg(5);
  // the tail: gold, pale in the middle, breaking up towards the tear
  for (let i = 0; i < L; i++) { const u = i / L, w = 7 * (1 - u) ** 0.8 + 0.6; for (let s = -w; s <= w; s += 0.5) { const e = Math.abs(s) / w; if (r() < (u - 0.25) * 0.9 * (0.4 + e)) continue; px(x + dx * u + nx * s, y + dy * u + ny * s, 1, 1, e < 0.35 && u < 0.6 ? PALE : e < 0.7 ? STAR_GOLD : '#c99a48'); } }
  for (let i = 0; i < 46; i++) { const u = r(), s = (r() - 0.5) * 26 * (1 - u * 0.5); px(x + dx * u + nx * s, y + dy * u + ny * s, 1, 1, i % 3 ? '#c99a48' : STAR_GOLD); }
  // thin chains hooked on it, taut, to the cage and down to the deck
  for (const [a, b] of [[CAGE.x - 24, CAGE.y - 14], [CAGE.x - 22, CAGE.y + 24], [CAGE.x + 4, CAGE.y - 30], [CAGE.x + 20, CAGE.y + 28]]) { const n = Math.round(Math.hypot(a - x, b - y)); for (let i = 5; i < n; i++) px(x + (a - x) * i / n, y + (b - y) * i / n, 1, 1, i % 3 ? '#f0dca8' : GOLD[1]); }
  // its head: a four-pointed star like the mark on the hero's chest
  for (const [k, c] of [[15, STAR_GOLD], [12, PALE], [6, '#ffffff']] as const) poly([[x, y - k], [x + k * 0.28, y - k * 0.28], [x + k, y], [x + k * 0.28, y + k * 0.28], [x, y + k], [x - k * 0.28, y + k * 0.28], [x - k, y], [x - k * 0.28, y - k * 0.28]], c); ell(x, y, 5, 5, PALE); ell(x, y, 3.5, 3.5, '#ffffff');
}

const ROBE = { wine: ['#8e2a3a', '#6e1a2a', '#43101c'], ivory: ['#e8e2d2', '#c4bcab', '#867e74'], blue: ['#4a5390', '#2e3668', '#1c2146'], silk: ['#8e5aa0', '#5e2e70', '#38184a'] } satisfies Record<string, Ramp>;
/** A robe from behind: `s` half its width at the shoulders, `w` at the hem, folds falling from the shoulders. */
function robe(c: Ramp, s: number, w: number, top: number, folds: number): void {
  poly([[-s, top + 3], [-s + 3, top], [s - 3, top], [s, top + 3], [w, -1], [w - 2, 0], [-w + 2, 0], [-w, -1]], c[1]);
  poly([[-s, top + 3], [-s + 3, top], [-s * 0.3, top], [-w * 0.45, 0], [-w + 2, 0], [-w, -1]], c[0]); poly([[s * 0.45, top], [s - 3, top], [s, top + 3], [w, -1], [w - 2, 0], [w * 0.5, 0]], c[2]);
  for (let i = 0; i < folds; i++) { const k = (i + 0.5) / folds * 2 - 1; limb(k * s * 0.7, top + 14 + (i % 2) * 6, k * w * 0.9, -1, 1, 2, k < -0.2 ? [c[1], c[1], c[1]] : [c[2], c[2], c[2]]); }
}

/** 奥德里克国王, standing straight: the crown, a wine cloak trailing on the stone. */
function king(): void {
  robe(ROBE.wine, 10, 15, -38, 5); poly([[-15, -3], [15, -3], [22, 1], [10, 3], [-16, 3], [-23, 1]], ROBE.wine[1]); poly([[4, -3], [15, -3], [22, 1], [10, 3]], ROBE.wine[2]);
  limb(-23, 2, -12, 4, 2, 2, GOLD); limb(-12, 4, 12, 4, 2, 2, GOLD); limb(12, 4, 22, 2, 2, 2, GOLD); px(-1, -34, 1, 34, ROBE.wine[2]);
  poly([[-11, -36], [-7, -41], [7, -41], [11, -36], [8, -32], [-8, -32]], '#d8d2c4'); for (const [x, y] of [[-7, -35], [-3, -38], [1, -34], [5, -37], [8, -35], [-4, -33]]) px(x, y, 1, 2, '#2a2430'); // ermine
  ell(0, -45, 5, 5.5, '#6a5448'); ell(-1.5, -46, 3, 4, '#8a7060'); px(-5, -43, 10, 4, '#5a463c');
  tone(-6, -51, 12, 4, GOLD); for (const x of [-6, -2, 2, 5]) px(x, -54, 1, 3, GOLD[0]); px(-1, -55, 2, 3, GOLD[0]); px(-3, -50, 1, 1, '#a83224'); px(2, -50, 1, 1, '#a83224');
}
/** 奥古斯丁, the star-staff held up at the star, its cage of an orb open; plain white, his beard still grey. */
function archbishop(): void {
  limb(16, -4, 20, -46, 2, 2, ['#d8c8a0', '#b89c70', '#6e5836']); // the staff
  for (const [a, b, c, d] of [[16, -48, 16, -54], [24, -48, 24, -54], [16, -54, 20, -58], [20, -58, 24, -54], [16, -48, 20, -45], [20, -45, 24, -48], [20, -45, 20, -57]]) limb(a, b, c, d, 1, 1, GOLD); limb(24, -54, 29, -57, 1, 1, GOLD);
  robe(ROBE.ivory, 9, 13, -41, 5); px(-8, -40, 16, 2, '#f2ead0');
  limb(8, -38, 15, -32, 7, 6, ROBE.ivory); limb(15, -32, 18, -40, 6, 5, ROBE.ivory); ell(18, -41, 2.5, 2.5, '#d8a888'); limb(-9, -37, -11, -20, 6, 6, ROBE.ivory); ell(-11, -17, 2, 2, '#d8a888');
  ell(0, -46, 4.5, 5.5, '#8e8c94'); ell(-1.5, -47, 3, 4, '#aeacb2'); px(-4, -42, 8, 3, '#7a7882'); px(4, -44, 2, 4, '#9a98a0');
}
/** 赛勒斯, tall and thin, stars charted on the blue; the hourglass on his back. */
function mage(): void {
  robe(ROBE.blue, 9, 14, -42, 4); poly([[-10, -39], [-6, -43], [6, -43], [10, -39], [8, -33], [-8, -33]], '#424c86'); px(-8, -33, 16, 1, '#8a7040');
  const pts: [number, number][] = [[-9, -7], [-5, -12], [-10, -17], [6, -6], [10, -11], [8, -4]]; pts.forEach(([x, y], i) => { px(x, y, 1, 1, '#c8d0f4'); if (i % 3) limb(...pts[i - 1], x, y, 1, 1, ['#5a66a4', '#5a66a4', '#5a66a4']); }); limb(-13, -2, 13, -2, 1, 1, ['#8a7040', '#8a7040', '#8a7040']);
  // the hourglass: two bulbs in a frame, the sand half run
  tone(-7, -36, 14, 3, GOLD); tone(-7, -15, 14, 3, GOLD); px(-7, -33, 1, 18, GOLD[1]); px(6, -33, 1, 18, GOLD[2]);
  poly([[-5, -33], [5, -33], [1, -24], [5, -15], [-5, -15], [-1, -24]], '#5a68a8'); poly([[-3, -29], [3, -29], [0, -24]], '#c4b080'); poly([[-4, -15], [4, -15], [0, -20]], '#c4b080'); px(0, -25, 1, 8, '#c4b080'); px(-4, -32, 1, 4, '#a8b4e4');
  ell(0, -47, 4.5, 5.5, '#32262c'); ell(-1.5, -48, 3, 4, '#54444a'); px(-5, -44, 10, 6, '#32262c'); px(-5, -44, 2, 6, '#54444a');
}
/** 鲍尔, round, in violet silk, a heavy gold chain across his back; his hands behind him. */
function guildmaster(): void {
  const c = ROBE.silk; px(-7, -5, 5, 5, '#2a1c20'); px(3, -5, 5, 5, '#1c1216');
  ell(0, -23, 16, 18.5, c[1]); ell(-5, -26, 10, 14, c[0]); ell(-1, -22, 13, 15, c[1]); poly([[8, -38], [15, -29], [16, -19], [11, -8], [7, -8], [11, -22]], c[2]); poly([[-13, -14], [13, -14], [15, -4], [-15, -4]], c[1]); poly([[5, -14], [13, -14], [15, -4], [6, -4]], c[2]); limb(-15, -4, 15, -4, 2, 2, GOLD); px(0, -13, 1, 9, c[2]);
  limb(-13, -34, -16, -22, 7, 6, c); limb(13, -34, 16, -22, 7, 6, [c[1], c[2], c[2]]); limb(-16, -21, -4, -15, 5, 4, c); limb(16, -21, 4, -15, 5, 4, [c[1], c[2], c[2]]); ell(-2, -14, 2.5, 2.5, '#cc9270'); ell(2, -14, 2.5, 2.5, '#ecbc96');
  for (let i = 0; i <= 20; i++) { const k = i / 20 * 2 - 1; px(k * 12 - 1, -38 + (1 - k * k) * 9, 2, 2, i % 2 ? GOLD[0] : GOLD[2]); } ell(0, -28, 2.5, 2.5, GOLD[0]); ell(0, -28, 1, 1, GOLD[2]);
  px(-7, -42, 14, 4, GOLD[1]); px(-7, -42, 14, 1, GOLD[0]); ell(0, -46, 5.5, 5.5, '#cc9270'); ell(0, -48, 6, 4.5, '#553e1c'); ell(-2, -49, 3.5, 2.5, '#765a30'); px(-6, -46, 12, 2, '#553e1c');
}

export function paintK2(): HTMLCanvasElement {
  const c = canvas(VW, VH), x = ctx(c), put = (p: HTMLCanvasElement, px0 = 0, py0 = 0): void => { x.drawImage(p, px0, py0); };
  put(toCanvas(paintPix(VW, VH, paintBack))); put(piece(VW, VH, 0, 0, INKED.cold, paintDeck)); put(piece(VW, VH, 0, 0, INKED.cold, chains));
  put(piece(VW, VH, 0, 0, INKED.warm, () => cage(false)));
  drawTo(x, () => { glow(HEAD[0], HEAD[1], 90, '255,240,200', 0.32); glow(HEAD[0] + 46, HEAD[1] - 25, 60, '255,211,107', 0.22); });
  put(toCanvas(paintPix(VW, VH, star))); put(piece(VW, VH, 0, 0, INKED.warm, () => cage(true)));
  drawTo(x, () => glow(HEAD[0], HEAD[1], 34, '255,246,216', 0.28));
  // the star's light on the stone: pale, nothing like a lamp's
  for (const [w, h, k] of [[104, 15, 0.09], [76, 11, 0.11], [44, 6, 0.14]]) { x.fillStyle = `rgba(255,240,200,${k})`; for (let j = -h; j <= h; j++) { const a = Math.round(w * Math.sqrt(1 - (j / (h + 0.5)) ** 2)); x.fillRect(DECK.x + 6 - a, DECK.y + j, a * 2, 1); } }
  for (const [draw, fx, fy, line] of [[archbishop, 196, 198, INKED.cold], [mage, 286, 198, INKED.cold], [king, 142, 206, INKED.warm], [guildmaster, 340, 206, INKED.warm]] as const) {
    x.fillStyle = 'rgba(8,8,20,.45)'; for (let j = 0; j < 4; j++) x.fillRect(fx - 20 + j * 2, fy + 1 + j, 40 - j * 4, 1); // the shadow falls towards us
    put(piece(90, 100, 45, 86, line, draw, fx < HEAD[0] ? RIM : null), fx - 45, fy - 86);
  }
  return c;
}
