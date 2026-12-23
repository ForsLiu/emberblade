// 镇门 (docs/ART.md 场景·镇门, BACKLOG 37; redrawn in 181): outside 落星镇's arch at night. On the left the town wall, its
// tower and the gate, the lit street inside it; the townsfolk stand in it holding lamps (half of them turned away when few
// are lit). On the right 雷纳德 and four paladins in a block moving as one, drawn as they are in the fights. Between them the
// white banner pole with the church pennant and the sealed letter. Ivory and dark gold stand in for the armor's "white
// gold": starlight white-gold belongs to the hero (docs/ART.md 颜色).
import { DARK_GOLD, LAMP_ORANGE, ROOM, VH } from '../logic/consts';
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import type { Mon } from '../logic/types';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import { drawGuard } from './mobs4';
import { drawReynard } from './reynard';
import { dither, fade, flame, flicker, glow, lancet, masonry, paintPix, poly, ridge, shingles, toCanvas } from './scenePix';
import { drawSky } from './townScene';
import { drawInked } from './townPeople';
import { letterWobble } from '../logic/gate';

const IVORY = '#e8dcc0', WOOD = '#e6dfcf', WOOD_D = '#b9b09c', WAX = '#8a2a2a', LETTER = '#e9dfc4';
const STONE: Ramp = ['#5a5468', '#3a3647', '#25222e'], TRIM: Ramp = ['#746d84', '#4c4659', '#2e2a37'], TIMBER: Ramp = ['#7c5c3c', '#543c28', '#36271c'], IRON: Ramp = ['#6a6e7c', '#40434f', '#22242d'];
/** The arch opening (world x) and its height. */
const ARCH = [14, 190], ARCH_H = 92, WARM = '255,150,60';

/** The world layer, painted once: far hills and the crater's rim, the town wall between its towers, the arch with the lit street inside, the road. */
export function paintGate(): void {
  const r = makeLcg(37), y = ROOM.top, [a0, a1] = ARCH, m = (a0 + a1) / 2, w = a1 - a0;
  ridge(ROOM.w, y, (x) => 138 + Math.sin(x * 0.011) * 12 + Math.sin(x * 0.037) * 4, '#1a2038', '#2c3656'); ridge(ROOM.w, y, (x) => 156 + Math.sin(x * 0.017 + 2) * 8 + Math.sin(x * 0.06) * 2, '#12162a', '#20284a');
  for (let i = 0; i < 9; i++) { const x = 300 + i * 84 + r() * 40; limb(x, 172, x + r() * 6 - 3, 132 + r() * 14, 3, 1, ['#1c2238', '#141828', '#0e111e']); for (const k of [-1, 1]) limb(x, 154, x + k * (7 + r() * 6), 140 + r() * 6, 2, 1, ['#1c2238', '#141828', '#0e111e']); } // bare trees along the road
  // the arch first: the street inside, warm: houses, lit windows, cobbles
  px(a0 - 4, 70, w + 8, y - 70, '#2c1c16'); fade(a0 - 4, 84, w + 8, y - 84, ['#3a2419', '#5a3519', '#74421c']);
  for (let i = 0; i < 6; i++) { const x = a0 - 6 + i * 33, h = 48 + (i % 3) * 9, c = i % 2 ? '#2a1a14' : '#231611'; px(x, y - h, 28, h, c); shingles(x - 3, x + 31, y - h, y - h - 18, ['#4a2c20', '#33201a', '#201410']); for (const [q, j] of [[5, 10], [17, 10], [5, 28], [17, 28]]) if (r() < 0.75) { px(x + q, y - h + j, 6, 8, '#e8913a'); px(x + q + 1, y - h + j + 1, 4, 4, '#ffc07a'); px(x + q + 3, y - h + j, 1, 8, c); } }
  // the wall round it, course by course, open under the arch
  const spring = y - ARCH_H + Math.round(w * 0.36), top = (x: number): number => { const k = (x - m) / (w / 2); return Math.abs(k) >= 1 ? y : Math.round(spring - Math.sqrt(1 - Math.abs(k) ** 2.2) * w * 0.36); };
  const wall = paintPix(216, y - 78, () => masonry(0, 0, 216, y - 78, STONE, r, 9)); for (let x = 0; x < 212; x++) { const e = Math.min(y, top(x)); for (let q = 78; q < e; q++) { const c = wall.data[(q - 77) * wall.w + x + 1]; px(x, q, 1, 1, `rgb(${c & 255},${(c >> 8) & 255},${(c >> 16) & 255})`); } }
  for (let i = 0; i <= 26; i++) { const x = a0 + (w * i) / 26, k = Math.min(y - 4, top(Math.max(a0 + 1, Math.min(a1 - 1, x)))); tone(Math.round(x - 4), k - 8, 7, 9, TRIM); } for (const x of [a0 - 5, a1 - 2]) for (let q = spring; q < y; q += 10) tone(x, q, 7, 9, TRIM); // voussoirs
  px(0, 76, 212, 3, TRIM[1]); px(0, 76, 212, 1, TRIM[0]); for (let x = 2; x < 206; x += 15) tone(x, 66, 9, 10, TRIM);
  // the raised portcullis's spikes under the crown, the town's star over it
  for (let i = -4; i <= 4; i++) { const x = m + i * 14, t = top(x); px(x, t, 2, 9, IRON[1]); px(x, t, 1, 9, IRON[0]); poly([[x - 1, t + 9], [x + 3, t + 9], [x + 1, t + 14]], IRON[0]); }
  poly([[m, 74], [m + 3, 82], [m + 11, 85], [m + 3, 88], [m, 96], [m - 3, 88], [m - 11, 85], [m - 3, 82]].map(([a, b]) => [a, b - 2] as const), '#8a7040');
  // the tower at the wall's end, timber hoarding on its crown, two lamps by the gate
  masonry(196, 48, 46, y - 48, TRIM, r, 10); dither(228, 48, 14, y - 48, STONE[2], 0.6); px(196, 48, 1, y - 48, TRIM[0]); tone(190, 34, 58, 15, TIMBER); for (let x = 192; x < 246; x += 7) px(x, 35, 1, 13, TIMBER[2]); shingles(186, 252, 34, 6, ['#4c4260', '#332c44', '#201c2c']); px(218, 0, 2, 7, IRON[1]); for (const j of [74, 116]) { lancet(219, j + 18, 8, 18, j > 100 ? '#e8913a' : '#0c0a12'); px(213, j + 18, 12, 2, TRIM[0]); } px(192, y - 8, 54, 8, TRIM[1]); px(192, y - 8, 54, 1, TRIM[0]);
  limb(242, 132, 253, 130, 2, 2, IRON); px(251, 131, 1, 4, IRON[1]); px(247, 135, 9, 2, IRON[0]); px(248, 137, 7, 9, '#2a1c18'); px(247, 146, 9, 2, IRON[1]);
  // the road: cobbles inside, packed earth and frost outside, two ruts going off to the right
  fade(0, y - 4, ROOM.w, VH - y + 4, ['#1e1b26', '#282431', '#322d3b']); px(0, y - 4, ROOM.w, 2, '#12101a');
  for (let q = y, i = 0; q < VH; q += 5 + (i >> 1), i++) for (let x = (i % 2) * -6; x < 262; x += 12 + (i >> 1)) { if (x > 214 && r() < (x - 214) / 46) continue; const c = r(); px(x, q, 10 + (i >> 1), 4 + (i >> 2), c < 0.4 ? '#443c48' : c < 0.8 ? '#3a3440' : '#322c38'); px(x, q, 10 + (i >> 1), 1, '#564c58'); }
  for (const [q, t] of [[y + 20, 2], [y + 44, 3]]) for (let x = 236; x < ROOM.w; x++) if ((x * 7) % 13 > 1) { px(x, q + Math.round(Math.sin(x * 0.01) * 2), 1, t, '#1d1a25'); px(x, q + t + Math.round(Math.sin(x * 0.01) * 2), 1, 1, '#454052'); }
  for (let i = 0; i < 170; i++) { const x = 250 + r() * (ROOM.w - 250), q = y + 3 + r() * (VH - y - 5); px(x, q, 2 + r() * 4, 1, r() < 0.5 ? '#454052' : '#1f1c27'); if (r() < 0.12) { ell(x, q, 4, 2, '#4a4556'); px(x - 2, q - 2, 4, 1, '#6a6478'); } }
}
let pic: HTMLCanvasElement | null = null;

/** The gate backdrop: the night sky (no moon), then the world layer at the camera, the light of the street in the arch. */
export function drawGateBG(cam: number): void {
  pic ??= toCanvas(paintPix(ROOM.w, VH, paintGate)); drawSky(); g.drawImage(pic, -Math.round(cam), 0);
  const x = Math.round(102 - cam); if (x > -120) { glow(x, 158, 96, WARM, 0.3 + 0.03 * flicker(2)); }
  const l = Math.round(252 - cam); if (l > -40 && l < 520) { glow(l, 142, 34, WARM, 0.36 + 0.06 * flicker(4)); flame(l, 145, 2, 4); }
}

/** A hand lamp (lit: lamp orange with a small glow). */
function lamp(x: number, y: number): void {
  const f = game.frozen ? 0 : Math.sin(game.atime * 9 + x) * 0.5;
  g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(x, y, 1, x, y, 10); rg.addColorStop(0, 'rgba(255,150,60,.35)'); rg.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = rg; g.fillRect(x - 10, y - 10, 20, 20); g.globalCompositeOperation = 'source-over';
  px(x - 2, y - 2, 4, 5, '#3a2a1a'); px(x - 1, y - 1 - f, 2, 3, LAMP_ORANGE);
}

/** A townsperson holding a lamp (玛格 has her lamplighting pole); facing -1 when turned away. */
function folk(e: Mon, x: number, y: number): void {
  const who = e.prop!.who;
  if (who === 'reynard') { knight(e, x, y, true); return; }
  if (who === 'paladin') { knight(e, x, y, false); return; }
  // turned away (fewer than five lit): back to the scene, in the shadow of the arch, lamp lowered behind the body
  const away = e.face < 0;
  if (away) g.globalAlpha = 0.55;
  drawInked(who, x, y, e.face);
  g.globalAlpha = 1;
  if (who !== 'mag' && !away) lamp(x + 7 * e.face, y - Math.round(e.h * 0.45));
}

/** Stand-ins for 雷纳德 and his paladins: drawn as the boss (render/reynard.ts) and a 晨曦卫兵 (render/mobs4.ts), standing or walking off. */
const likes = new WeakMap<Mon, Mon>();
/** 雷纳德 (`lord`) or one of his paladins, the row in step. */
function knight(e: Mon, x: number, y: number, lord: boolean): void {
  let k = likes.get(e); if (!k) likes.set(e, k = Object.create(e) as Mon);
  Object.assign(k, { kind: lord ? 'boss' : 'guard', bid: 'reynard', state: e.state === 'leave' ? 'walk' : 'idle', st: 0, mv: '', phase: 1, dead: false, end: undefined, face: e.face, vx: e.vx, anim: game.atime });
  if (!lord) { drawGuard(k, x, y); return; }
  g.save(); g.translate(x, y); g.scale(e.face, 1); drawReynard(k); g.restore();
}

/** The white banner pole: the church pennant at its top (ivory, dark-gold trim); standing, or cut (a stump, the rest lying). */
function pole(e: Mon, x: number, y: number): void {
  const h = e.h;
  if (e.state === 'broken') {
    px(x - 2, y - 10, 4, 10, WOOD); px(x + 1, y - 10, 1, 10, WOOD_D);
    px(x + 6, y - 3, h - 14, 3, WOOD); px(x + 6, y - 1, h - 14, 1, WOOD_D);
    px(x + h - 12, y - 7, 9, 6, IVORY); px(x + h - 12, y - 1, 9, 1, DARK_GOLD);
    return;
  }
  px(x - 2, y - h, 4, h, WOOD); px(x + 1, y - h, 1, h, WOOD_D);
  // cracks from the hits so far
  for (let i = 0; i < e.prop!.hits; i++) px(x - 2, y - 20 - i * 6, 3, 1, '#6a6050');
  ell(x, y - h - 1, 2, 2, DARK_GOLD);
  const wave = game.frozen ? 0 : Math.round(Math.sin(game.atime * 3) * 1);
  px(x + 2, y - h + 2, 12, 8 + wave, IVORY); px(x + 2, y - h + 2, 12, 1, DARK_GOLD); px(x + 7, y - h + 4, 3, 3, DARK_GOLD);
}

/** The sealed letter (a sun-marked wax seal): nailed on the pole, falling or lying on the road once cut, gone once kept. */
function letter(e: Mon, x0: number, y: number): void {
  if (e.state === 'kept') return;
  const x = x0 + Math.round(letterWobble()); // the hint shake near the pole (BACKLOG 54)
  const w = e.w, h = e.h;
  px(x - w / 2, y - h, w, h, LETTER); px(x - w / 2, y - h, w, 1, '#fff7e0'); px(x - w / 2, y - 1, w, 1, '#b9ad90');
  px(x - 1, y - h / 2 - 1, 3, 3, WAX); px(x, y - h / 2, 1, 1, DARK_GOLD);
  if (e.state === 'idle') px(x0, y - h - 1, 1, 2, '#6a6050'); // the nail
}

/** Draws a gate prop (folk, pole, letter) with its foot at `sx, sy`; false for other props. */
export function drawGateProp(e: Mon, sx: number, sy: number): boolean {
  const k = e.prop?.kind;
  if (k === 'folk') folk(e, sx, sy); else if (k === 'pole') pole(e, sx, sy); else if (k === 'letter') letter(e, sx, sy); else return false;
  return true;
}
