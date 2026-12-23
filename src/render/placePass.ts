// 王道关 (BACKLOG 181, docs/ART.md 场景, 第二章的房间): the king's road where it goes through a gothic fortress between two
// cliffs. Far: the night sky and its hole, the two cliffs, the keep with its spires between them. Middle: the curtain wall
// with its battlements and towers, the church's ivory and dark-gold banners, braziers. Ground: the paved road, worn by
// carts. Its light: brazier orange. 雷纳德's room: the great gate, its portcullis hanging half up.
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { px, ell } from './gfx';
import type { Place } from './places';
import { chain, dither, flame, flicker, glow, INK, lancet, masonry, moulding, nightSky, poly, ridge } from './scenePix';

const STONE: Ramp = ['#565264', '#3a3746', '#262430'], TRIM: Ramp = ['#6e697c', '#4a4658', '#2e2b38'], IRON: Ramp = ['#6a6e7c', '#40434f', '#22242d'], GOLD: Ramp = ['#a88a52', '#7a6238', '#4c3d26'], IVORY: Ramp = ['#cfc4aa', '#a49a84', '#736b5e'];
const FIRE = '255,138,42';

/** A church banner hung from a gilt rod: ivory cloth in folds, a dark-gold sun over a sword, a cut hem. */
function banner(x: number, y: number, h: number): void {
  px(x - 14, y - 2, 28, 2, GOLD[1]); px(x - 14, y - 2, 28, 1, GOLD[0]); for (const s of [-15, 13]) px(x + s, y - 3, 2, 4, GOLD[0]);
  for (let i = -11; i < 11; i++) { const f = (i + 33) % 7, cut = Math.abs(i) < 5 ? 5 - Math.abs(i) : (Math.abs(i) - 4) % 4; px(x + i, y, 1, h - cut, IVORY[f < 2 ? 0 : f < 5 ? 1 : 2]); px(x + i, y + h - cut, 1, 1, GOLD[2]); }
  px(x - 11, y, 1, h - 4, GOLD[1]); px(x + 10, y, 1, h - 4, GOLD[2]);
  ell(x, y + 15, 6, 6, GOLD[2]); ell(x, y + 15, 4, 4, GOLD[0]); for (let i = 0; i < 8; i++) px(x + Math.round(Math.cos(i * Math.PI / 4) * 8), y + 15 + Math.round(Math.sin(i * Math.PI / 4) * 8), 1, 1, GOLD[1]);
  px(x - 1, y + 25, 2, h - 36, GOLD[2]); px(x - 4, y + 28, 8, 2, GOLD[2]);
}
/** Battlements along the top of a wall. */
function battlements(x: number, y: number, w: number): void { px(x, y - 2, w, 3, TRIM[1]); px(x, y - 2, w, 1, TRIM[0]); for (let i = 0; i + 9 <= w; i += 15) { tone(x + i, y - 11, 9, 9, TRIM); } px(x, y + 1, w, 2, STONE[2]); }
/** A wall tower standing proud of the wall, a slit window, a corbelled crown. */
function tower(x: number, y: number, w: number, top: number, r: () => number): void {
  masonry(x - w / 2, top, w, y - top, TRIM, r); dither(x + w / 2 - 9, top, 9, y - top, STONE[2], 0.6); px(x - w / 2, top, 1, y - top, TRIM[0]); px(x + w / 2 - 1, top, 1, y - top, INK);
  for (let i = -w / 2 - 3; i < w / 2 + 2; i += 6) poly([[x + i, top], [x + i + 4, top], [x + i + 2, top + 6]], TRIM[2]);
  battlements(x - w / 2 - 4, top, w + 8);
  for (const j of [28, 66]) if (top + j < y - 26) { lancet(x, top + j + 16, 7, 18, INK); px(x - 5, top + j + 16, 10, 2, TRIM[0]); }
  px(x - w / 2 - 3, y - 7, w + 6, 7, TRIM[1]); px(x - w / 2 - 3, y - 7, w + 6, 1, TRIM[0]);
}
/** An iron basket on a leg, coals in it (its flame is live). */
function brazier(x: number, y: number): void { limb(x, y, x, y - 22, 2, 2, IRON); limb(x - 6, y, x, y - 8, 1, 1, IRON); limb(x + 6, y, x, y - 8, 1, 1, IRON); poly([[x - 7, y - 30], [x + 7, y - 30], [x + 4, y - 21], [x - 4, y - 21]], IRON[1]); px(x - 8, y - 31, 16, 2, IRON[0]); for (const k of [-3, 1]) px(x + k, y - 28, 1, 6, INK); }

/** Towers, banners and braziers of each room (middle layer x). */
const TOWERS = [[70, 420, 770], [230, 590], [70, 760]] as const, BANNERS = [[165, 245, 510, 590, 690], [80, 390, 460, 700], [210, 432, 520, 690]] as const, FIRES = [[120, 330, 460, 655], [170, 330, 535, 660], [130, 245, 397, 610, 700]] as const;
/** Where the wall is broken down to a low edge (the first room, still outside), the gate in 雷纳德's room. */
const GATE = 321, WALL = 96;

export const pass: Place = {
  open: true, door: ['#6e697c', '#423f4f', '#282633'],
  far(w, h, v) {
    nightSky(w, h, 71 + v, [INK, '#131a30', '#1f2844', '#343c5a'], [236, 226, 440][v], 34, 34);
    // the cliffs shut the picture on both sides and lean in; snow on their ledges
    const r = makeLcg(5 + v), c = w * [0.5, 0.52, 0.5][v];
    for (const [i, col, lip] of [[0, '#252c46', '#3b4564'], [1, '#1b2138', '#2e3754']] as const) ridge(w, h, (x) => { const d = Math.abs(x - c) / w; return 168 - Math.max(0, d - 0.1 - i * 0.09) * (620 + i * 60) + Math.sin(x * 0.13 + i) * 4 + Math.sin(x * 0.31) * 3 + ((x * 13) % 7); }, col, lip);
    for (let i = 0; i < 60; i++) { const x = Math.floor(r() * w), y = 40 + Math.floor(r() * 110), d = Math.abs(x - c) / w; if (y > 176 - Math.max(0, d - 0.1) * 620) { px(x, y, 3 + Math.floor(r() * 7), 1, '#47526f'); px(x + 2, y + 1, 3, 1, '#2f3854'); } }
    // the keep between them: spires, buttresses, a rose window, a few lamps
    for (const [dx, bw, top] of [[-52, 18, 112], [-30, 14, 84], [-13, 28, 66], [18, 16, 92], [38, 20, 116]]) { const x = Math.round(c + dx); px(x, top, bw, h - top, '#1a1f35'); px(x, top, 1, h - top, '#323a58'); poly([[x - 2, top], [x + bw / 2, top - bw * 1.5], [x + bw + 2, top]], '#141829'); limb(x - 1, top, x + bw / 2, top - bw * 1.5, 1, 1, ['#39425f', '#39425f', '#39425f']); for (let j = top + 9; j < 150; j += 15) if (r() < 0.6) px(x + 4 + Math.floor(r() * (bw - 7)), j, 2, 4, r() < 0.6 ? '#c8742e' : '#2c3452'); }
    dither(0, 146, w, h - 146, '#3a4362', 0.22);
  },
  mid(w, h, v) {
    const r = makeLcg(90 + v * 3), y = h - 4;
    // the curtain wall; in the first room the road still runs below it, half fallen
    const low = (x: number): number => (v === 0 ? WALL + (x > 250 && x < 370 ? 34 : 0) : WALL);
    for (let x = 0; x < w; x += 40) { const q = low(x + 20); masonry(x, q, Math.min(40, w - x), y - q, STONE, r); battlements(x, q, Math.min(40, w - x)); }
    if (v === 0) { for (const [x, s] of [[250, 1], [370, -1]]) for (let j = 0; j < 34; j += 4) px(s > 0 ? x - Math.round(r() * 7) : x, WALL + j - 6, 8, 5, STONE[j % 8 ? 1 : 2]); for (let i = 0; i < 26; i++) { const x = 250 + r() * 124, k = 5 + Math.floor(r() * 9); tone(x, y - Math.floor(r() * 12) - 5, k, 6, STONE); } }
    for (let x = 0; x < w; x++) dither(x, y - 30, 1, 30, STONE[2], 0.45); // damp up the foot
    for (let x = 22; x < w; x += 58) { if (v === 0 && x > 240 && x < 380) continue; px(x - 1, WALL + 26, 3, 14, INK); px(x - 3, WALL + 32, 7, 2, INK); px(x - 3, WALL + 41, 7, 1, TRIM[0]); } // arrow loops
    for (const x of TOWERS[v]) tower(x, y, 54, 44 + (x % 3) * 8, r);
    if (v === 2) gate(y, r);
    for (const x of BANNERS[v]) banner(x, v === 2 && Math.abs(x - GATE) < 160 ? 62 : WALL + 10, 58);
    for (const x of FIRES[v]) brazier(x, y);
    // a stall of pikes and shields by the wall, barrels of the watch
    for (const x of [[208, 560], [120, 480], [560]][v]) { for (let i = 0; i < 4; i++) { limb(x + i * 6, y, x + 5 + i * 5, y - 58, 1, 1, ['#6b5038', '#6b5038', '#6b5038']); poly([[x + 4 + i * 5, y - 56], [x + 6 + i * 5, y - 66], [x + 8 + i * 5, y - 56]], '#8a8f9c'); } px(x - 3, y - 24, 30, 3, '#4c3826'); for (const q of [x + 34, x + 48]) { ell(q, y - 9, 7, 9, GOLD[2]); ell(q - 1, y - 9, 6, 8, IVORY[2]); px(q - 1, y - 16, 2, 14, GOLD[1]); px(q - 6, y - 10, 11, 2, GOLD[1]); } }
  },
  floor(w, h, v) {
    const r = makeLcg(140 + v), rows = [3, 10, 19, 30, 43, 58, h];
    px(0, 0, w, h, '#1c1a24');
    for (let i = 0; i < rows.length - 1; i++) for (let x = -Math.floor(r() * 20), y0 = rows[i], y1 = rows[i + 1]; x < w;) { const bw = 20 + i * 5 + Math.floor(r() * (14 + i * 4)), k = r(); px(x, y0, bw - 1, y1 - y0 - 1, k < 0.3 ? '#312e3b' : k < 0.75 ? '#2b2834' : '#262330'); px(x, y0, bw - 1, 1, '#3f3b4a'); if (k < 0.2) dither(x + 2, y0 + 2, bw - 5, y1 - y0 - 4, '#353240', 0.4); if (k > 0.92) limb(x + 4, y0 + 1, x + bw * 0.6, y1 - 2, 1, 1, ['#17151e', '#17151e', '#17151e']); x += bw; }
    px(0, 0, w, 3, '#121019');
    for (const [y, t] of [[26, 2], [50, 3]]) for (let x = 0; x < w; x++) { const q = y + Math.round(Math.sin(x * 0.012 + v) * 1.5); if ((x * 7) % 11 > 1) { px(x, q, 1, t, '#1f1d27'); px(x, q + t, 1, 1, '#3b3746'); } } // ruts worn by the carts
    for (let i = 0; i < 40; i++) { const x = r() * w, y = 6 + r() * (h - 10); px(x, y, 2 + r() * 3, 1, r() < 0.5 ? '#4a4656' : '#3a4236'); }
  },
  live(sx, v, lit) {
    if (lit) for (const [i, x0] of FIRES[v].entries()) { const x = Math.round(sx(x0)); if (x < -70 || x > 550) continue; glow(x, 146, 62, FIRE, 0.34 + 0.08 * flicker(i)); flame(x - 3, 153, 2, i * 3); flame(x + 3, 153, 2, i * 3 + 1); flame(x, 154, 4, i * 3 + 2); }
  },
  piece(i) { const r = makeLcg(8 + i); tower(-26, 0, 46, -124 + i * 12, r); masonry(-4, -72, 66, 72, STONE, r); battlements(-4, -72, 66); if (i) { lancet(30, 0, 32, 50, INK); } },
};

/** The gate tower's front: a tall moulded arch, the dark passage, the portcullis half up on its chains. */
function gate(y: number, r: () => number): void {
  const x = GATE, w = 92, h = 118;
  masonry(x - 76, 30, 152, y - 30, TRIM, r); dither(x + 52, 30, 24, y - 30, STONE[2], 0.55); battlements(x - 80, 30, 160);
  for (const s of [-1, 1]) { tone(x + s * 66 - 6, 22, 12, y - 22, TRIM); poly([[x + s * 66 - 8, 22], [x + s * 66, 0], [x + s * 66 + 8, 22]], TRIM[1]); px(x + s * 66 - 1, 0, 1, 22, TRIM[0]); for (let j = 48; j < y; j += 32) { px(x + s * 66 - 8, j, 16, 3, TRIM[1]); px(x + s * 66 - 8, j, 16, 1, TRIM[0]); } }
  moulding(x, y, w + 8, h + 5, 4, TRIM); moulding(x, y, w, h, 3, GOLD); lancet(x, y, w, h, '#08070c');
  // the passage's far mouth, a breath of the night beyond
  lancet(x + 4, y, 34, 58, '#141a2e'); for (const [a, b] of [[-5, 40], [6, 46], [12, 30]]) px(x + 4 + a, y - b, 1, 1, '#6a7399');
  for (const s of [-1, 1]) chain(x + s * 30, y - h + 24, y - h + 44, IRON[0], IRON[1]);
  // the portcullis: bars ending in spikes, held at mid height
  const top = y - h + 34, len = 40; for (let i = -3; i <= 3; i++) { const q = x + i * 13; tone(q - 1, Math.max(top, y - h + 4 + Math.abs(i) * 12), 4, len + top - Math.max(top, y - h + 4 + Math.abs(i) * 12), IRON); poly([[q - 1, top + len], [q + 3, top + len], [q + 1, top + len + 7]], IRON[0]); }
  for (let j = 6; j < len; j += 12) { px(x - 43, top + j, 86, 3, IRON[1]); px(x - 43, top + j, 86, 1, IRON[0]); }
  // over the arch: the church's sun in gilt stone
  ell(x, 46, 9, 9, GOLD[2]); ell(x, 46, 6, 6, GOLD[1]); ell(x - 1, 45, 4, 4, GOLD[0]); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; limb(x + Math.cos(a) * 9, 46 + Math.sin(a) * 9, x + Math.cos(a) * 13, 46 + Math.sin(a) * 13, 1, 1, GOLD); }
}
