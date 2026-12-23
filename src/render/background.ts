// Dungeon backdrop: the first chapter's places (render/places.ts, BACKLOG 180); for the others still the pre-rendered brick
// wall and floor with live torches (BACKLOG 181); the vignette, and the exit door in the place's own stone, wood or brass.
import { VW, VH, ROOM } from '../logic/consts';
import { game } from '../logic/state';
import { fxRandom, makeLcg } from '../logic/rng';
import { g, px, ell } from './gfx';
import { drawPlace, placeNow } from './places';

const wallC = document.createElement('canvas'), floorC = document.createElement('canvas');
export const vign = document.createElement('canvas');
/** Torch x positions on the wall layer; the wall scrolls at PAR of the camera speed. */
const TORCH: number[] = [], PAR = 0.6;
// Seeded random so the backdrop is the same every time
let srnd = makeLcg(7);

export function prerender(): void {
  srnd = makeLcg(11);
  const WW = Math.ceil(VW + (ROOM.w - VW) * PAR) + 16, WH = ROOM.top + 2;
  wallC.width = WW; wallC.height = WH; const w = wallC.getContext('2d')!;
  let gr = w.createLinearGradient(0, 0, 0, WH); gr.addColorStop(0, '#100b16'); gr.addColorStop(1, '#271d2f'); w.fillStyle = gr; w.fillRect(0, 0, WW, WH);
  const shades = ['#2b2233', '#2f2538', '#271f2e', '#33293d'];
  for (let row = 0; row * 12 < WH; row++) {
    const y = row * 12; let x = (row % 2) * -14;
    while (x < WW) {
      const bw = 20 + Math.floor(srnd() * 16);
      w.fillStyle = shades[Math.floor(srnd() * 4)]; w.fillRect(x + 1, y + 1, bw - 2, 10); w.fillStyle = '#3d3149'; w.fillRect(x + 1, y + 1, bw - 2, 1); w.fillStyle = '#1b1521'; w.fillRect(x + 1, y + 10, bw - 2, 1);
      if (srnd() < 0.07) { w.fillStyle = '#34402f'; w.fillRect(x + 2, y + 7, Math.max(2, bw - 6), 3); }
      if (srnd() < 0.05) { w.fillStyle = '#17111d'; w.fillRect(x + 4 + Math.floor(srnd() * 8), y + 2, 1, 7); }
      x += bw;
    }
  }
  gr = w.createLinearGradient(0, 0, 0, 100); gr.addColorStop(0, 'rgba(7,5,11,.95)'); gr.addColorStop(1, 'rgba(7,5,11,0)'); w.fillStyle = gr; w.fillRect(0, 0, WW, 100);
  TORCH.length = 0;
  for (let x = 70; x < WW; x += 210) {
    w.fillStyle = '#17121d'; w.fillRect(x - 10, 24, 26, WH - 24);
    w.fillStyle = '#352b3f'; w.fillRect(x - 14, 24, 24, WH - 24);
    w.fillStyle = '#4b3e58'; w.fillRect(x - 14, 24, 3, WH - 24);
    w.fillStyle = '#271f2f'; for (let y = 40; y < WH; y += 18) w.fillRect(x - 14, y, 24, 2);
    w.fillStyle = '#43374f'; w.fillRect(x - 18, 44, 32, 6); w.fillStyle = '#5b4c6b'; w.fillRect(x - 18, 44, 32, 1);
    w.fillStyle = '#5a4a3a'; w.fillRect(x - 6, 98, 10, 3); w.fillStyle = '#3a2a22'; w.fillRect(x - 3, 101, 4, 7);
    TORCH.push(x - 1);
    const b = x + 105;
    if (b < WW - 16) {
      w.fillStyle = '#2a2230'; w.fillRect(b - 12, 47, 24, 3); w.fillStyle = '#3e141c'; w.fillRect(b - 11, 50, 22, 58); w.fillStyle = '#5c1e29'; w.fillRect(b - 11, 50, 22, 3);
      for (let i = 0; i < 5; i++) { w.fillStyle = '#3e141c'; w.fillRect(b - 11 + i * 4.4, 108, 4, i % 2 ? 6 : 3); }
      w.fillStyle = '#ffb347'; w.fillRect(b - 1, 60, 2, 28); w.fillRect(b - 6, 82, 12, 2); w.fillStyle = '#ff6a2a'; w.fillRect(b - 3, 62, 1, 18);
    }
  }
  const FH = VH - ROOM.top + 4; floorC.width = ROOM.w; floorC.height = FH; const f = floorC.getContext('2d')!;
  gr = f.createLinearGradient(0, 0, 0, FH); gr.addColorStop(0, '#1a1421'); gr.addColorStop(0.25, '#2a2131'); gr.addColorStop(1, '#3b2f44'); f.fillStyle = gr; f.fillRect(0, 0, ROOM.w, FH);
  f.fillStyle = '#0c0910'; f.fillRect(0, 0, ROOM.w, 3);
  const rows = [4, 10, 18, 28, 40, 54, 70, FH];
  for (let i = 0; i < rows.length - 1; i++) {
    const y0 = rows[i], y1 = rows[i + 1], tw = 26 + i * 7, off = (i % 2) * tw / 2;
    f.fillStyle = 'rgba(8,5,12,.6)'; f.fillRect(0, y0, ROOM.w, 1); f.fillStyle = 'rgba(150,125,170,.08)'; f.fillRect(0, y0 + 1, ROOM.w, 1);
    f.strokeStyle = 'rgba(8,5,12,.5)'; f.lineWidth = 1; f.beginPath();
    for (let x = -off; x < ROOM.w + tw; x += tw) { f.moveTo(x + 0.5, y0 + 1); f.lineTo(x + 0.5 + (y1 - y0) * 0.3, y1); }
    f.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = srnd() * ROOM.w, y = 8 + srnd() * (FH - 12), r = srnd();
    if (r < 0.35) { f.strokeStyle = 'rgba(10,7,14,.7)'; f.beginPath(); f.moveTo(x, y); let ax = x, ay = y; for (let k = 0; k < 4; k++) { ax += srnd() * 10 - 3; ay += srnd() * 4 - 2; f.lineTo(ax, ay); } f.stroke(); }
    else if (r < 0.6) { f.fillStyle = '#cfc6b0'; f.fillRect(x, y, 5, 1); f.fillRect(x + 1, y - 1, 1, 3); f.fillRect(x + 4, y - 1, 1, 3); }
    else if (r < 0.8) { f.fillStyle = 'rgba(20,30,40,.55)'; f.beginPath(); f.ellipse(x, y, 8 + srnd() * 8, 2 + srnd() * 2, 0, 0, Math.PI * 2); f.fill(); f.fillStyle = 'rgba(150,170,200,.15)'; f.fillRect(x - 3, y - 1, 4, 1); }
    else { f.fillStyle = '#2e2537'; f.fillRect(x, y, 3, 2); f.fillRect(x + 4, y + 1, 2, 1); }
  }
  vign.width = VW; vign.height = VH; const v = vign.getContext('2d')!;
  const rg = v.createRadialGradient(VW / 2, VH * 0.55, VH * 0.35, VW / 2, VH * 0.55, VW * 0.62); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(4,2,8,.6)'); v.fillStyle = rg; v.fillRect(0, 0, VW, VH);
}

/** Last flame size per torch. */
const flicker: number[] = [];
/** The wall, its torches (not in 百星井: fire there only on the 井灯, docs/ART.md) and the floor. */
export function drawBG(cam: number, torches = true): void {
  if (drawPlace(cam)) return;
  const wx = Math.round(cam * PAR);
  g.drawImage(wallC, -wx, 0);
  if (torches) TORCH.forEach((tx, i) => {
    const x = tx - wx; if (x < -50 || x > VW + 50) return;
    // the flames hold still while the game is frozen (frame-by-frame inspection, status-outline e2e)
    if (!game.frozen) flicker[i] = fxRandom();
    const fl = flicker[i] ?? 0;
    g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(x, 92, 2, x, 92, 48); gr.addColorStop(0, 'rgba(255,150,60,.34)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(x - 48, 44, 96, 96); g.globalCompositeOperation = 'source-over';
    px(x - 3, 86 - fl * 2, 6, 9 + fl * 2, '#ff6a2a'); px(x - 2, 84 - fl * 3, 4, 8, '#ffb347'); px(x - 1, 89, 2, 4, '#fff3c4');
  });
  g.drawImage(floorC, -Math.round(cam), ROOM.top - 4);
}

export function drawDoor(cam: number): void {
  const x = Math.round(ROOM.w - 34 - cam), y = ROOM.top - 1; if (x < -60 || x > VW + 60) return;
  const [lt, mid, dk] = placeNow()?.door ?? ['#544763', '#3a3045', '#2a2333'];
  px(x - 26, y - 74, 52, 74, dk); px(x - 22, y - 70, 44, 70, '#0f0a15');
  px(x - 30, y - 80, 60, 8, mid); px(x - 30, y - 80, 60, 2, lt); px(x - 30, y - 72, 8, 72, mid); px(x + 22, y - 72, 8, 72, mid); px(x - 30, y - 72, 2, 72, lt);
  if (game.doorOpen) { for (let i = 0; i < 6; i++) { const k = (game.atime * 1.5 + i / 6) % 1; g.globalAlpha = 1 - k; ell(x, y - 34, 4 + k * 18, 6 + k * 28, i % 2 ? '#ff7a2a' : '#b26bff'); } g.globalAlpha = 1; ell(x, y - 34, 6, 10, '#fff3c4'); }
  else { for (let i = 0; i < 5; i++) px(x - 18 + i * 9, y - 68, 3, 68, '#4a4f5c'); px(x - 22, y - 40, 44, 3, '#4a4f5c'); px(x - 3, y - 46, 6, 6, (Math.floor(game.atime * 2) % 2) ? '#ff3b3b' : '#a8222a'); }
}
