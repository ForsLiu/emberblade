// 镜湖 (BACKLOG 113, docs/ART.md 第二章的房间·镜湖, 奥娜在镜湖, 弹回来的光, 特效·觉醒); the picture itself is in
// render/lakeScene.ts. The hero walks in the shallows, rings spreading at the feet. 奥娜
// stands by her stone with the telescope cane (white outline from statusOf: nothing hurts her); her light is the hero's
// own, so it is star white-gold. The first awakening: light pours out of the chest up into the lake's sky, the rims of
// the reflected holes light up, and "觉醒 · {觉醒技名}" stands in the middle of the screen.
import { VH } from '../logic/consts';
import { game, W } from '../logic/state';
import { fill, TXT } from '../logic/text';
import { clamp } from '../logic/util';
import { lakeData } from '../logic/lake';
import { skillSpec } from '../logic/branch';
import { g, px, ell } from './gfx';
import { drawLakeScene } from './lakeScene';
import { cx, view } from './screen';
import { T, R } from './hud';

const STAR = '#fff6d8', GOLD = '#e8c872';

/** The backdrop (render/lakeScene.ts). */
export const drawLakeBG = (cam: number): void => drawLakeScene(cam, sceneRim());

/** Rings spreading on the water at the hero's feet while they walk (docs/ART.md 镜湖). */
export function drawRipples(cam: number): void {
  const h = W.hero; if (!game.lake || !h) return;
  const moving = h.state === 'walk' || h.state === 'run', k = (game.atime * 1.6) % 1;
  if (!moving && h.state !== 'idle') return;
  g.globalAlpha = (moving ? 0.5 : 0.2) * (1 - k); g.strokeStyle = '#3a4470'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(h.x - cam, h.y, 6 + k * 14, (6 + k * 14) * 0.3, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
}

/** Her light flying back along the floor: a star white-gold orb with a short trail (docs/ART.md 弹回来的光). */
export function drawLakeOrb(cam: number): void {
  const b = game.lake?.orb; if (!b) return;
  const x = Math.round(b.x - cam), y = Math.round(b.y - 6), d = Math.sign(b.vx) || 1;
  g.globalAlpha = 0.3; ell(b.x - cam, b.y, 6, 2, '#000'); g.globalAlpha = 1;
  for (let i = 1; i <= 4; i++) { g.globalAlpha = 0.5 - i * 0.1; ell(x - d * i * 5, y, 5 - i, 4 - i * 0.8, GOLD); }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(x, y, 0, x, y, 12); rg.addColorStop(0, 'rgba(255,246,216,.85)'); rg.addColorStop(1, 'rgba(255,246,216,0)');
  g.fillStyle = rg; g.fillRect(x - 12, y - 12, 24, 24); g.globalCompositeOperation = 'source-over';
  ell(x, y, 4, 4, STAR); px(x - 1, y - 2, 2, 2, '#ffffff');
}

/** How lit the rims of the reflected holes are: up over the scene's first 1.2 s, down over its last 0.8 s, none after (playtest 113). */
const sceneRim = (): number => { const r = game.lake; return !r || r.phase !== 'show' ? 0 : clamp(Math.min(r.show / 1.2, (lakeData().show - r.show) / 0.8), 0, 1); };

/** The scene in the world: a column of light from the hero's chest up into the sky, a four-pointed star behind them. */
export function drawAwakeLight(cam: number): void {
  const r = game.lake, h = W.hero; if (!r || r.phase !== 'show' || !h) return;
  const t = r.show, L = lakeData().show, k = clamp(t / 0.6, 0, 1), fade = clamp((L - t) / 0.6, 0, 1);
  const x = Math.round(h.x - cam), y = Math.round(h.y - h.z - h.h * 0.6), w = 3 + 5 * k;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.7 * fade; g.fillStyle = STAR; g.fillRect(x - w / 2, 0, w, y);
  g.globalAlpha = 0.25 * fade; g.fillRect(x - w * 2, 0, w * 4, y);
  // the big four-pointed star
  const s = 10 + 40 * k;
  g.globalAlpha = 0.8 * fade; g.fillStyle = STAR; g.beginPath();
  g.moveTo(x, y - s); g.lineTo(x + s * 0.18, y - s * 0.18); g.lineTo(x + s, y); g.lineTo(x + s * 0.18, y + s * 0.18);
  g.lineTo(x, y + s); g.lineTo(x - s * 0.18, y + s * 0.18); g.lineTo(x - s, y); g.lineTo(x - s * 0.18, y - s * 0.18); g.closePath(); g.fill();
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

/** The big words in the middle of the screen during the scene: 觉醒 · {觉醒技名}. */
export function drawAwakeTitle(): void {
  const r = game.lake; if (!r || r.phase !== 'show' || !r.key) return;
  const t = r.show, L = lakeData().show, a = clamp(Math.min((t - 0.3) / 0.4, (L - t) / 0.5), 0, 1); if (a <= 0) return;
  const name = skillSpec(r.key)?.name ?? '', txt = fill(TXT.awakeTitle, { 觉醒技名: name });
  cx.globalAlpha = a;
  R(0, view.top + VH * 0.3, view.w, 26, 'rgba(8,6,16,.55)');
  T(txt, view.w / 2, view.top + VH * 0.3 + 13, view.w < 300 ? 13 : 16, STAR, 'center', 900);
  cx.globalAlpha = 1;
}
