// 灰烬林 (BACKLOG 180, docs/ART.md 场景): a wood burnt to ash white, its trees like bones. Far: the night sky and its hole over
// rows of pale trunks fading into haze. Middle: bone trees, ribs of fallen trunks, 哈罗德's small iron cages hanging on
// chains. Ground: drifted ash over charred roots. Its light: grey white, flakes of ash drifting down. 哈罗德's room: the
// giant cage (render/harold.ts) behind a torn furrow, snapped trees and chains.
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, type Ramp } from './figure';
import { px, ell } from './gfx';
import type { Place } from './places';
import { chain, deadTree, dither, fade, INK, nightSky, poly, ridge } from './scenePix';

const BONE: Ramp = ['#8a8788', '#5e5c64', '#3c3b46'], CHAR: Ramp = ['#4a4850', '#2a2932', '#1b1a22'], IRON: Ramp = ['#6a6e7c', '#40434f', '#22242d'];

/** Knuckles up a bone tree: pale rings where a twig broke off. */
function bone(x: number, y: number, h: number, w: number, lean: number, r: () => number): void {
  deadTree(x, y, h, w, lean, -0.7, r, BONE);
  for (let i = 0; i < 2; i++) { const k = (i * 1.7 + 0.7) * h * 0.1, q = x + Math.sin(lean) * k; px(q - w / 2, y - k, w + 1, 1, BONE[0]); px(q - w / 2, y - k + 1, w + 1, 1, BONE[2]); }
}
/** A fallen trunk whose limbs stand up like ribs: no two the same length, lean or distance apart, one or two snapped short. */
function ribs(x: number, y: number, n: number): void {
  const r = makeLcg(Math.round(x) * 7 + n), len = n * 13;
  limb(x - 6, y - 3, x + len * 0.5, y - 7, 7, 8, BONE); limb(x + len * 0.5, y - 7, x + len, y - 3, 8, 4, BONE);
  for (let i = 0, q = x + 3; i < n; i++) {
    const k = (i + 0.7) / n, h = (15 + Math.sin(k * Math.PI) * 26) * (0.8 + r() * 0.4), a = -4 - r() * 7 + k * 5, w = 3 + Math.round(r() * 1.4), snap = i % 4 === 2; // leaning back at the root end, upright at the other
    limb(q, y - 6, q + a, y - h * 0.55, w + 1, w, BONE); if (snap) { px(q + a - 1, y - h * 0.55 - 3, 2, 3, BONE[0]); limb(q + a + 7, y - 4, q + a + 17, y - 6, 2, 1, BONE); } else limb(q + a, y - h * 0.55, q + a + 5 + r() * 6, y - h, w, 1, BONE);
    q += 7 + r() * 13;
  }
}
/** A small round cage hanging on its chain, empty, its door open. */
function cage(x: number, y0: number, y: number): void {
  chain(x, y0, y - 24, IRON[0], IRON[1]);
  dither(x - 8, y - 22, 17, 20, '#14131a', 0.8);
  for (let j = 0; j < 22; j++) { const k = Math.round(Math.sqrt(1 - ((Math.min(j, 9) - 9) / 10) ** 2) * 8); for (const s of [-1, -0.4, 0.3, 1]) px(x + Math.round(s * k), y - 23 + j, 1, 1, s < 0 ? IRON[0] : IRON[1]); }
  px(x - 9, y - 2, 19, 2, IRON[1]); px(x - 9, y - 12, 19, 1, IRON[1]); ell(x, y - 24, 2, 2, IRON[0]); limb(x + 9, y - 11, x + 14, y - 4, 1, 1, IRON);
}

export const woods: Place = {
  open: true, door: ['#6e6c74', '#44434c', '#282730'],
  far(w, h, v) {
    nightSky(w, h, 53 + v, [INK, '#151827', '#262835', '#3a3a44', '#4a494f'], [284, 370, 395][v], 38, 36);
    const r = makeLcg(6 + v);
    for (let i = 0; i < 3; i++) { // rows of trunks, each nearer one darker
      const c = ['#45444c', '#3a3942', '#2f2e38'][i], d: Ramp = [c, c, c];
      for (let x = 6 + i * 5; x < w; x += 15 + Math.floor(r() * 16)) deadTree(x, 156 + i * 6, 60 + i * 20 + r() * 26, 2 + (i >> 1), (r() - 0.5) * 0.3, -0.6, r, d);
      ridge(w, h, (x) => 146 + i * 9 + Math.sin(x * 0.04 + i * 3) * 4, ['#403f47', '#35343d', '#2b2a33'][i]); dither(0, 128 + i * 8, w, 18, '#4a494f', 0.12);
    }
  },
  mid(w, h, v) {
    const r = makeLcg(33 + v * 5), y = h - 4;
    for (let x = 34 + v * 20, i = 0; x < w; x += 118 + Math.floor(r() * 36), i++) {
      const big = 124 + r() * 40, lean = (r() - 0.5) * 0.36;
      if (v === 2 && x > 440 && x < 700) { limb(x, y, x + 5, y - 40, 11, 9, BONE); poly([[x, y - 38], [x + 1, y - 56], [x + 4, y - 47], [x + 8, y - 62], [x + 10, y - 38]], BONE[1]); limb(x + 6, y - 42, x + 40, y - 12, 7, 4, BONE); limb(x + 28, y - 22, x + 42, y - 30, 3, 1, BONE); continue; } // snapped off round the great cage
      bone(x, y, big, 9 + Math.floor(r() * 3), lean, r);
    }
    for (const x of [[112, 370, 640], [210, 520, 760], [100, 260, 420]][v]) cage(x, 0, 98 + Math.floor(r() * 26));
    if (v === 2) for (const x of [470, 520, 590, 650]) chain(x, 0, 50 + Math.floor(r() * 40), IRON[0], IRON[1]); // the chains it hung by, snapped
    for (const x of [[170, 560], [40, 420], [150]][v]) ribs(x, y, 6);
    ridge(w, h, (x) => y - 4 + Math.sin(x * 0.04 + v) * 3 + Math.sin(x * 0.11) * 2, '#36353f', '#5a5962'); // drifts of ash
    for (let x = 20; x < w; x += 46 + Math.floor(r() * 50)) { limb(x, y + 2, x + 2, y - 8 - r() * 7, 6, 4, CHAR); px(x - 2, y - 9, 6, 2, '#6a6870'); } // charred stumps capped with ash
  },
  floor(w, h, v) {
    const r = makeLcg(80 + v);
    fade(0, 0, w, h, ['#1f1e27', '#2a2932', '#34333c', '#3c3b44']); px(0, 0, w, 2, '#14131a');
    for (let i = 0; i < 70; i++) { const y = 5 + Math.floor(r() * (h - 8)), a = 12 + r() * (14 + y * 0.4), x = r() * w; ell(x, y + 1, a, 1.5 + y * 0.02, '#292831'); ell(x, y, a, 1 + y * 0.02, '#45444d'); px(Math.round(x - a * 0.5), Math.round(y - 1), Math.round(a * 0.7), 1, '#53525b'); } // drifts
    for (let i = 0; i < 16; i++) { let x = r() * w, y = 10 + r() * (h - 24); for (let k = 0; k < 5; k++) { const nx = x + 6 + r() * 9, ny = y + r() * 6 - 3; limb(x, y, nx, ny, 2, 1, CHAR); if (r() < 0.5) limb(nx, ny, nx + 4, ny + (r() < 0.5 ? -5 : 5), 1, 1, CHAR); x = nx; y = ny; } } // charred roots
    for (let i = 0; i < 160; i++) px(Math.floor(r() * w), 4 + Math.floor(r() * (h - 5)), 1, 1, r() < 0.4 ? '#66656d' : '#1f1e27');
    if (v === 2) for (let x = 540; x < 960; x++) { const y = 12 + Math.round(Math.sin(x * 0.02) * 2); px(x, y, 1, 6, '#1b1a22'); px(x, y - 2, 1, 2, '#53525b'); if ((x * 7) % 5 < 2) px(x, y + 6, 1, 2, '#45444d'); } // the furrow the cage was dragged along
  },
  live(sx) {
    for (let i = 0; i < 26; i++) { // ash drifting down, near flakes faster
      const near = i % 3, t = game.atime * (9 + near * 7), y = (i * 53 + t) % 184, x = ((sx(i * 41) + Math.sin(game.atime * 0.8 + i) * 8) % 500 + 500) % 500 - 10; px(x, y, near === 2 ? 2 : 1, 1, near ? '#a3a1a4' : '#74737a');
    }
  },
  piece(i) { const r = makeLcg(14 + i); bone(0, 0, 112 + i * 14, 9, i ? -0.1 : 0.12, r); if (i) ribs(14, 0, 3); },
};
