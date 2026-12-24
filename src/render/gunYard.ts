// 「玛格教开枪」 (BACKLOG 203, docs/ART.md 玛格在公会后院, 物件·瓶子): 玛格 with her pole leaning on the fence behind her, a
// plank across two barrels and the three green bottles on it. The yard itself: render/yard.ts, the door: render/train.ts.
import type { Mon } from '../logic/types';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell, tinted } from './gfx';
import { drawInked } from './townPeople';

const WOOD: Ramp = ['#8a6340', '#6b4a2e', '#4a321e'], POLE: Ramp = ['#b08a5c', '#8a6340', '#4a321e'], HOOP = '#4a4a55';
const GLASS = '#4f9a5c', GLASS_L = '#a8dca0', GLASS_D = '#2f6a3e', CLOTH = '#d8c8a0';

/** The pole she lights the lamps with, its hook up, leaning on the fence. */
function pole(x: number, y: number): void {
  limb(x - 34, y - 4, x - 24, y - 70, 3, 3, POLE); px(x - 26, y - 72, 5, 3, HOOP); // clear of her and of the rack
  g.strokeStyle = '#b4bac8'; g.lineWidth = 2; g.beginPath(); g.arc(x - 20, y - 71, 4, Math.PI, Math.PI * 2.4); g.stroke();
}
function plank(x: number, y: number, w: number, h: number): void {
  for (const s of [-1, 1]) {
    const bx = Math.round(x + s * (w / 2 - 11)); if (!tinted()) { g.globalAlpha = 0.3; ell(bx, y, 11, 2, '#000'); g.globalAlpha = 1; }
    tone(bx - 8, y - h + 3, 16, h - 3, WOOD); px(bx - 9, y - h + 8, 18, h - 13, WOOD[1]); px(bx - 9, y - h + 8, 1, h - 13, WOOD[0]); px(bx + 8, y - h + 8, 1, h - 13, WOOD[2]);
    for (const k of [6, h - 5]) { px(bx - 9, y - h + k, 18, 2, HOOP); px(bx - 9, y - h + k, 6, 1, '#7a7a88'); }
    for (const k of [-3, 3]) px(bx + k, y - h + 9, 1, h - 15, WOOD[2]);
  }
  tone(x - w / 2, y - h, w, 3, WOOD);
}
function bottle(x: number, y: number): void {
  px(x - 3, y - 6, 5, 6, GLASS_D); px(x - 2, y - 6, 3, 5, GLASS); px(x - 1, y - 8, 2, 2, GLASS); px(x - 2, y - 5, 1, 3, GLASS_L); px(x - 1, y - 9, 2, 1, CLOTH);
}

/** Draws one of the yard's own with its foot at `sx, sy` (a bottle already lifted onto the plank); false for any other prop. */
export function drawYardProp(e: Mon, sx: number, sy: number): boolean {
  const p = e.prop; if (!p) return false;
  if (p.kind === 'plank') plank(sx, sy, e.w, e.h);
  else if (p.kind === 'bottle') bottle(sx, sy);
  else if (p.kind === 'master' && p.who === 'mag') { pole(sx, sy); drawInked('magYard', sx, sy, e.face); }
  else return false;
  return true;
}
