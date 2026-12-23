// The dungeon's vignette, and the exit door in the place's own stone, wood, brass or crystal (the places themselves:
// render/places.ts; 天洞: render/hole.ts).
import { VW, VH, ROOM } from '../logic/consts';
import { game } from '../logic/state';
import { g, px, ell } from './gfx';
import { placeNow } from './places';

export const vign = document.createElement('canvas');

export function prerender(): void {
  vign.width = VW; vign.height = VH; const v = vign.getContext('2d')!;
  const rg = v.createRadialGradient(VW / 2, VH * 0.55, VH * 0.35, VW / 2, VH * 0.55, VW * 0.62); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(4,2,8,.6)'); v.fillStyle = rg; v.fillRect(0, 0, VW, VH);
}

export function drawDoor(cam: number): void {
  const x = Math.round(ROOM.w - 34 - cam), y = ROOM.top - 1; if (x < -60 || x > VW + 60) return;
  const [lt, mid, dk] = placeNow()?.door ?? ['#544763', '#3a3045', '#2a2333'];
  px(x - 26, y - 74, 52, 74, dk); px(x - 22, y - 70, 44, 70, '#0f0a15');
  px(x - 30, y - 80, 60, 8, mid); px(x - 30, y - 80, 60, 2, lt); px(x - 30, y - 72, 8, 72, mid); px(x + 22, y - 72, 8, 72, mid); px(x - 30, y - 72, 2, 72, lt);
  if (game.doorOpen) { for (let i = 0; i < 6; i++) { const k = (game.atime * 1.5 + i / 6) % 1; g.globalAlpha = 1 - k; ell(x, y - 34, 4 + k * 18, 6 + k * 28, i % 2 ? '#ff7a2a' : '#b26bff'); } g.globalAlpha = 1; ell(x, y - 34, 6, 10, '#fff3c4'); }
  else { for (let i = 0; i < 5; i++) px(x - 18 + i * 9, y - 68, 3, 68, '#4a4f5c'); px(x - 22, y - 40, 44, 3, '#4a4f5c'); px(x - 3, y - 46, 6, 6, (Math.floor(game.atime * 2) % 2) ? '#ff3b3b' : '#a8222a'); }
}
