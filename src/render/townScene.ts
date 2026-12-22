// 落星镇 picture (BACKLOG 27, docs/ART.md 落星镇（M2 画法）): a 480×270 still of the town at night. Left to right:
// the grey-statue alley, the adventurers' guild, the beacon tower, the forge, the candy stall, the repair stall, the
// 坠星 tavern and the town gate with night mist outside. Night sky with stars and a sky hole dripping ink; no moon.
// The static layers are drawn once; window lights (by tier), flames and the mist are drawn live.
import { VW, VH, LAMP_ORANGE, DARK_GOLD } from '../logic/consts';
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { g, px, ell, drawTo } from './gfx';

/** docs/ART.md palette. */
const SKY = '#141a2e', INDIGO = '#232a4a', INK = '#0b0d18', CYAN = '#5fd0e0', STAR_WHITE = '#fff6d8', STONE = '#4a4a5a',
  STATUE = '#8d8f99', WOOD = '#6b4a2f', WINE = '#6e1a2a', BRASS = '#c9a24a', OUTLINE = '#1a1830';
/** Where the street starts (building feet) and the window glow colours. */
export const STREET = 204;
const WIN_LIT = '#ffb35a', WIN_DARK = '#1c1f33';

const skyC = document.createElement('canvas'), townC = document.createElement('canvas');
/** Window rects [x, y, w, h], in an order that spreads the lit ones across the street. */
const WINDOWS: [number, number, number, number][] = [];
/** Small lamps and flames drawn live: [x, y, size]. */
const LAMPS: [number, number, number][] = [];

function win(x: number, y: number, w = 5, h = 7): void { WINDOWS.push([x, y, w, h]); }
function lamp(x: number, y: number, s = 1): void { LAMPS.push([x, y, s]); }

/** A pointed (gothic) arch filled with colour `c`, `w` wide, `h` high, feet at y. */
function arch(x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h + w * 0.6); g.quadraticCurveTo(x, y - h, x + w / 2, y - h);
  g.quadraticCurveTo(x + w, y - h, x + w, y - h + w * 0.6); g.lineTo(x + w, y); g.closePath(); g.fill();
}
/** A steep roof triangle over [x0, x1] from y up to the peak. */
function roof(x0: number, x1: number, y: number, peak: number, c: string): void {
  g.fillStyle = c; g.beginPath(); g.moveTo(x0, y); g.lineTo((x0 + x1) / 2, peak); g.lineTo(x1, y); g.closePath(); g.fill();
}
/** Timber framing on a wall: posts and a beam. */
function timber(x0: number, x1: number, y0: number, y1: number): void {
  px(x0, y0, 2, y1 - y0, WOOD); px(x1 - 2, y0, 2, y1 - y0, WOOD); px(x0, y0, x1 - x0, 2, WOOD); px(x0, Math.round((y0 + y1) / 2), x1 - x0, 2, WOOD);
}

function drawSkyLayer(): void {
  const r = makeLcg(23);
  const gr = g.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, INK); gr.addColorStop(0.35, SKY); gr.addColorStop(1, INDIGO);
  g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 110; i++) {
    const x = Math.floor(r() * VW), y = Math.floor(r() * 150), b = r();
    px(x, y, 1, 1, b < 0.15 ? STAR_WHITE : b < 0.55 ? '#8a90b8' : '#4d5480');
  }
  // the sky hole: an ink-black tear with a cold cyan rim, dripping ink down toward the crater
  const hx = 318, hy = 44;
  ell(hx, hy, 40, 20, '#16304a'); ell(hx, hy, 37, 18, CYAN); ell(hx, hy, 35, 17, INK);
  for (const [dx, len] of [[-22, 26], [-8, 44], [6, 30], [20, 52], [30, 20]]) {
    px(hx + dx - 1, hy + 10, 3, len, INK); ell(hx + dx, hy + 10 + len, 2.5, 3, INK); px(hx + dx - 2, hy + 12, 1, len - 6, '#1b3a52');
  }
  // the far rim of the great crater beyond the town, with a few glints of star shards
  g.fillStyle = '#1a2038'; g.beginPath(); g.moveTo(0, 150); for (let x = 0; x <= VW; x += 24) g.lineTo(x, 146 + Math.sin(x * 0.05) * 5 + r() * 4); g.lineTo(VW, VH); g.lineTo(0, VH); g.closePath(); g.fill();
}

function drawTownLayer(): void {
  WINDOWS.length = 0; LAMPS.length = 0;
  const r = makeLcg(41);
  // back row of roofs (silhouettes, no detail)
  for (let x = -10; x < VW; x += 26 + Math.floor(r() * 14)) { const h = 40 + Math.floor(r() * 22); px(x, STREET - h, 26, h, '#1d2136'); roof(x - 3, x + 29, STREET - h, STREET - h - 14, '#191c2e'); }

  // 1. grey-statue alley (0-58): two dark walls, a row of cold statues, a small lamp in front of each
  px(0, STREET - 76, 12, 76, '#2a2a38'); px(48, STREET - 70, 12, 70, '#2a2a38'); px(12, STREET - 60, 36, 60, '#161827');
  for (const [i, sx] of [10, 22, 34, 46].entries()) {
    const sy = STREET - 2 - (i % 2), h = 18 + (i % 2) * 3;
    px(sx - 3, sy - h, 6, h, STATUE); ell(sx, sy - h - 2, 3, 3, STATUE); px(sx - 3, sy - h, 1, h, '#6c6e78');
    px(sx - 1, sy - h + 4, 1, 3, CYAN); px(sx + 1, sy - h + 9, 1, 3, CYAN);
    px(sx - 5, sy, 10, 2, '#3a3a48');
    lamp(sx + 4, sy - 3, 0.6);
  }

  // 2. adventurers' guild (60-128): stone hall, tall pointed door, a hanging star-and-sword sign
  px(60, STREET - 86, 68, 86, STONE); px(60, STREET - 86, 68, 3, '#5c5c6e'); roof(56, 132, STREET - 86, STREET - 118, '#2e2a40');
  for (let y = STREET - 80; y < STREET; y += 8) px(60, y, 68, 1, '#3e3e4c');
  arch(86, STREET, 16, 34, OUTLINE); arch(88, STREET, 12, 31, '#3a2416');
  win(66, STREET - 70); win(117, STREET - 70); win(66, STREET - 44); win(117, STREET - 44);
  // rose window
  ell(94, STREET - 64, 8, 8, OUTLINE); WINDOWS.push([90, STREET - 68, 8, 8]);
  px(106, STREET - 40, 1, 6, '#2a2a30'); px(103, STREET - 34, 12, 8, WOOD); px(108, STREET - 33, 2, 6, '#c8ccd4'); px(106, STREET - 31, 6, 1, DARK_GOLD);
  lamp(84, STREET - 30); lamp(104, STREET - 30);

  // 3. the beacon tower (centre left, x 150): tall stone shaft, iron gallery, the ever-burning lamp on top
  const tx = 150;
  px(tx - 12, 46, 24, STREET - 46, '#3e3e50'); px(tx - 12, 46, 3, STREET - 46, '#585870'); px(tx + 9, 46, 3, STREET - 46, '#2c2c3c');
  for (let y = 58; y < STREET; y += 14) px(tx - 12, y, 24, 1, '#30303e');
  arch(tx - 6, STREET, 12, 22, OUTLINE); arch(tx - 5, STREET, 10, 20, '#7a4a22');
  win(tx - 2, 80, 4, 8); win(tx - 2, 120, 4, 8);
  px(tx - 17, 40, 34, 6, '#2a2a36'); for (let i = 0; i < 6; i++) px(tx - 16 + i * 6, 32, 1, 8, '#2a2a36');
  px(tx - 9, 24, 18, 16, OUTLINE); px(tx - 7, 26, 14, 12, '#3a2a1a');
  roof(tx - 12, tx + 12, 24, 8, '#2e2a40'); px(tx - 1, 2, 2, 7, '#2e2a40');
  lamp(tx, 32, 2.6);

  // 4. forge (180-240): timber house, open front with the forge fire and an anvil
  px(180, STREET - 62, 60, 62, '#3a3040'); timber(180, 240, STREET - 62, STREET - 30); roof(176, 244, STREET - 62, STREET - 92, '#3a2224');
  px(186, STREET - 28, 26, 28, '#140e12'); px(194, STREET - 12, 12, 12, '#2a1a14');
  lamp(200, STREET - 14, 1.8);
  px(222, STREET - 9, 12, 4, '#4a4e58'); px(225, STREET - 5, 6, 5, '#3a3e48');
  px(190, STREET - 74, 8, 18, '#2a2a34');
  win(220, STREET - 54); win(230, STREET - 54);
  px(208, STREET - 40, 14, 9, WOOD); px(213, STREET - 38, 3, 5, '#9aa0a8'); px(212, STREET - 38, 5, 2, '#9aa0a8');

  // 5. candy stall (254-292): a cart with a striped awning and tiny lanterns
  px(256, STREET - 18, 34, 12, WOOD); px(256, STREET - 6, 3, 6, '#3a2618'); px(287, STREET - 6, 3, 6, '#3a2618');
  for (let i = 0; i < 6; i++) px(254 + i * 6, STREET - 40, 6, 6, i % 2 ? WINE : '#c8b89a');
  px(256, STREET - 34, 2, 16, '#3a2618'); px(288, STREET - 34, 2, 16, '#3a2618');
  for (const [i, c] of ['#d86a8a', '#8ac8a0', '#e0c070', '#d86a8a'].entries()) px(262 + i * 6, STREET - 22, 4, 4, c);
  lamp(260, STREET - 31, 0.7); lamp(286, STREET - 31, 0.7);

  // 6. repair stall (298-348): a workbench under a lean-to, gears and tools on the wall
  px(298, STREET - 50, 50, 50, '#33303c'); roof(294, 352, STREET - 50, STREET - 64, '#2a2630');
  px(304, STREET - 16, 38, 5, WOOD); px(306, STREET - 11, 3, 11, '#3a2618'); px(337, STREET - 11, 3, 11, '#3a2618');
  g.strokeStyle = BRASS; g.lineWidth = 2; g.beginPath(); g.arc(314, STREET - 34, 6, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(328, STREET - 30, 4, 0, Math.PI * 2); g.stroke();
  px(336, STREET - 40, 2, 10, '#9aa0a8'); px(334, STREET - 40, 6, 2, '#9aa0a8');
  lamp(320, STREET - 46, 0.8);

  // 7. 坠星 tavern (354-434): two timber storeys, a star sign, wide windows with people inside
  px(354, STREET - 96, 80, 96, '#3c3244'); timber(354, 434, STREET - 96, STREET - 50); timber(354, 434, STREET - 50, STREET);
  roof(350, 438, STREET - 96, STREET - 128, '#3a2224'); px(410, STREET - 122, 8, 20, '#2a2a34');
  arch(386, STREET, 14, 26, OUTLINE); arch(388, STREET, 10, 24, '#3a2416');
  win(362, STREET - 40, 14, 12); win(408, STREET - 40, 14, 12); win(362, STREET - 84, 8, 10); win(380, STREET - 84, 8, 10); win(400, STREET - 84, 8, 10); win(418, STREET - 84, 8, 10);
  px(428, STREET - 70, 1, 6, '#2a2a30'); px(423, STREET - 64, 12, 10, WOOD); px(428, STREET - 63, 2, 8, LAMP_ORANGE); px(425, STREET - 60, 8, 2, LAMP_ORANGE); px(427, STREET - 61, 4, 4, LAMP_ORANGE); px(431, STREET - 64, 1, 2, LAMP_ORANGE);
  lamp(382, STREET - 30); lamp(402, STREET - 30);

  // 8. town gate (440-480): a stone arch; beyond it, the night (mist drawn live)
  px(440, STREET - 70, 10, 70, STONE); px(472, STREET - 70, 8, 70, STONE); px(440, STREET - 80, 40, 12, '#565668');
  arch(450, STREET, 22, 62, INK);
  lamp(446, STREET - 46);

  // the street: cobbles, warm near the lamps
  const gr = g.createLinearGradient(0, STREET, 0, VH); gr.addColorStop(0, '#2c2838'); gr.addColorStop(1, '#3c3448'); g.fillStyle = gr; g.fillRect(0, STREET, VW, VH - STREET);
  px(0, STREET, VW, 2, '#18151f');
  for (let row = 0, y = STREET + 4; y < VH; row++, y += 6 + row) for (let x = (row % 2) * 6; x < VW; x += 12 + row) px(x, y, 8 + row, 1, '#252130');

  // spread lit windows across the street rather than left to right
  for (let i = WINDOWS.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [WINDOWS[i], WINDOWS[j]] = [WINDOWS[j], WINDOWS[i]]; }
}

/** Draws the static layers once (call again after a resize is not needed: the picture is in logical px). */
export function prerenderTown(): void {
  for (const c of [skyC, townC]) { c.width = VW; c.height = VH; }
  drawTo(skyC.getContext('2d')!, drawSkyLayer);
  drawTo(townC.getContext('2d')!, drawTownLayer);
}

/** A flickering lamp: warm glow, flame. Flames hold still while frozen. */
function flame(x: number, y: number, s: number, i: number): void {
  const t = game.frozen ? 0 : game.atime, f = (Math.sin(t * 9 + i * 1.7) + Math.sin(t * 13 + i)) * 0.25;
  g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(x, y, 1, x, y, 14 * s); rg.addColorStop(0, 'rgba(255,150,60,.32)'); rg.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = rg; g.fillRect(x - 14 * s, y - 14 * s, 28 * s, 28 * s); g.globalCompositeOperation = 'source-over';
  const w = Math.max(1, Math.round(2 * s)), h = Math.max(2, Math.round((3 + f) * s));
  px(x - w / 2, y - h, w, h, LAMP_ORANGE); px(x - w / 4, y - h * 0.6, Math.max(1, w / 2), Math.max(1, h * 0.5), '#ffd9a0');
}

/** Ink mist outside the gate, cold cyan at its edge, creeping along the ground. */
function mist(): void {
  const t = game.frozen ? 0 : game.atime;
  g.save(); g.beginPath(); g.rect(450, 120, 30, STREET - 120 + 30); g.rect(470, STREET - 10, 10, 40); g.clip();
  for (let i = 0; i < 6; i++) {
    const x = 452 + ((i * 9 + t * 4) % 30), y = STREET - 8 - (i % 3) * 14;
    ell(x, y, 12, 6, i % 2 ? '#10142a' : INK); ell(x - 4, y - 4, 6, 2, i % 2 ? CYAN : '#1b3a52');
  }
  g.restore();
  g.globalAlpha = 0.6; for (let i = 0; i < 3; i++) ell(476 - i * 8 + Math.sin(t + i) * 2, STREET + 8 + i * 3, 10, 3, INK); g.globalAlpha = 1;
}

/** The night sky only (ending and credits): stars, the sky hole, the crater rim. */
export function drawSky(): void { g.drawImage(skyC, 0, 0); }

/** The town picture with `share` (0-1) of its windows lit; in an ending's show (BACKLOG 166b) also of its `lamps`, how much `mist` is left at the gate, and what is up in the sky `behind` the houses. */
export function drawTown(share: number, o: { lamps?: number; mist?: number; behind?: () => void } = {}): void {
  g.drawImage(skyC, 0, 0); o.behind?.(); g.drawImage(townC, 0, 0);
  const n = Math.round(WINDOWS.length * share);
  WINDOWS.forEach(([x, y, w, h], i) => {
    px(x, y, w, h, i < n ? WIN_LIT : WIN_DARK);
    if (i < n) { px(x, y + h - 2, w, 2, '#e07a2a'); if (w >= 12) px(x + 3, y + 3, 3, h - 3, '#3a2418'); }
  });
  const m = Math.round(LAMPS.length * (o.lamps ?? 1)); LAMPS.forEach(([x, y, s], i) => { if ((i * 7) % LAMPS.length < m || m === LAMPS.length) flame(x, y, s, i); });
  const a = g.globalAlpha; g.globalAlpha = a * (o.mist ?? 1); if ((o.mist ?? 1) > 0.3) mist(); g.globalAlpha = a;
}

/** Number of windows in the picture and how many are lit at `share` (tests read the tier through this). */
export const windowCount = (share: number): { total: number; lit: number } => ({ total: WINDOWS.length, lit: Math.round(WINDOWS.length * share) });
