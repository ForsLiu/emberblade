// 镜湖 (BACKLOG 113, docs/ART.md 第二章的房间·镜湖, 奥娜在镜湖, 弹回来的光, 特效·觉醒): a black lake as still as a
// mirror under the night sky full of holes, its far water showing the sky upside down; on the left the shore and 奥娜's
// small stone hut, on the right the shore path out. The hero walks in the shallows, rings spreading at the feet. 奥娜
// stands by her stone with the telescope cane (white outline from statusOf: nothing hurts her); her light is the hero's
// own, so it is star white-gold. The first awakening: light pours out of the chest up into the lake's sky, the rims of
// the reflected holes light up, and "觉醒 · {觉醒技名}" stands in the middle of the screen.
import { ROOM, VH, VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { fill, TXT } from '../logic/text';
import { clamp } from '../logic/util';
import { lakeData } from '../logic/lake';
import { skillSpec } from '../logic/branch';
import type { Mon } from '../logic/types';
import { g, px, ell } from './gfx';
import { drawSky } from './townScene';
import { cx, view } from './screen';
import { T, R } from './hud';

const STAR = '#fff6d8', GOLD = '#e8c872', INK = '#0b0d18', WATER = '#0d1020', WATER_L = '#1a2038', CYAN = '#5fd0e0';
const STONE = '#4a4652', STONE_D = '#34303c', STONE_L = '#625e6a';
/** 奥娜: white hair, a grey cloth over her eyes, a deep indigo and stone grey shawl, the brass telescope cane (docs/ART.md). */
const HAIR = '#e6e2da', CLOTH = '#8a8494', SHAWL = '#3a3a5a', SHAWL_D = '#2a2a44', ROBE = '#55525e', SKIN = '#c8a088', BRASS = '#a8843a', BRASS_D = '#6a5424';

/** Where the far water ends and the walkable shallows begin (y), and the horizon. */
const SHORE = ROOM.top - 6, HORIZON = 120;

/** Holes in the sky (x in view px): the reflection draws them upside down; in the scene their rims light up. */
const HOLES: [number, number, number][] = [[60, 40, 7], [170, 22, 5], [290, 52, 9], [400, 30, 6], [445, 70, 4]];

export function drawLakeBG(cam: number): void {
  drawSky();
  const rim = sceneRim();
  // the far water: the sky upside down, darker, broken by a few slow ripples
  g.save(); g.beginPath(); g.rect(0, HORIZON, VW, SHORE - HORIZON); g.clip();
  g.fillStyle = INK; g.fillRect(0, HORIZON, VW, SHORE - HORIZON);
  g.globalAlpha = 0.45; g.translate(0, HORIZON * 2); g.scale(1, -1); drawSky(); g.restore();
  g.globalAlpha = 1;
  for (const [hx, hy, r] of HOLES) {
    const y = HORIZON * 2 - hy - 30; if (y < HORIZON || y > SHORE) continue;
    ell(hx, y, r, r * 0.4, '#000000');
    if (rim > 0) { g.globalAlpha = rim * (0.6 + 0.4 * Math.sin(game.atime * 6 + hx)); g.strokeStyle = STAR; g.lineWidth = 1; g.beginPath(); g.ellipse(hx, y, r + 1, r * 0.4 + 1, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
  }
  for (let i = 0; i < 5; i++) { const y = HORIZON + 8 + i * 12, w = 30 + ((i * 37) % 40); g.globalAlpha = 0.25; px(((i * 97 - cam * 0.3) % VW + VW) % VW, y, w, 1, WATER_L); g.globalAlpha = 1; }
  // the shallows the hero walks in
  px(0, SHORE, VW, VH - SHORE, WATER); px(0, SHORE, VW, 1, '#2a3050');
  for (let i = 0; i < 6; i++) { const y = SHORE + 10 + i * 12, x = ((i * 131 - cam) % (VW + 80) + VW + 80) % (VW + 80) - 40; g.globalAlpha = 0.3; px(x, y, 36, 1, WATER_L); g.globalAlpha = 1; }
  shore(cam); hut(cam); onaStone(cam); path(cam);
}

/** The left shore: dark stones and reeds by the water. */
function shore(cam: number): void {
  const x = -cam; if (x > VW) return;
  px(x, HORIZON - 4, 200, SHORE - HORIZON + 4, STONE_D);
  for (let i = 0; i < 8; i++) ell(x + 14 + i * 24, SHORE - 2, 12, 4, i % 2 ? STONE : STONE_D);
  for (let i = 0; i < 10; i++) px(x + 8 + i * 19, SHORE - 14 - (i % 3) * 3, 1, 12 + (i % 3) * 3, '#3a4a3a');
}
/** 奥娜's small stone hut on the shore, one dark window. */
function hut(cam: number): void {
  const x = Math.round(90 - cam), y = SHORE - 8; if (x < -60 || x > VW + 60) return;
  px(x - 26, y - 34, 52, 34, STONE); px(x - 26, y - 34, 52, 2, STONE_L);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) px(x - 25 + c * 10 + (r % 2) * 5, y - 30 + r * 8, 1, 6, STONE_D);
  g.fillStyle = STONE_D; g.beginPath(); g.moveTo(x - 32, y - 34); g.lineTo(x, y - 52); g.lineTo(x + 32, y - 34); g.fill();
  px(x + 8, y - 24, 8, 8, INK); px(x - 8, y - 20, 10, 20, '#2a2228');
}
/** The flat stone 奥娜 sits on, left behind her by the water. */
function onaStone(cam: number): void {
  const [ox] = lakeData().ona, x = Math.round(ox + 22 - cam), y = SHORE + 2; if (x < -40 || x > VW + 40) return;
  ell(x, y, 16, 6, STONE_D); ell(x, y - 3, 14, 5, STONE); px(x - 8, y - 7, 10, 1, STONE_L);
}
/** The shore path out on the right. */
function path(cam: number): void {
  const x = Math.round(lakeData().exit - cam); if (x > VW + 60) return;
  px(x, HORIZON - 4, ROOM.w - lakeData().exit + 20, SHORE - HORIZON + 4, STONE_D);
  g.fillStyle = '#3a3428'; g.beginPath(); g.moveTo(x + 10, SHORE); g.lineTo(x + 70, HORIZON + 6); g.lineTo(x + 90, HORIZON + 6); g.lineTo(x + 60, SHORE); g.fill();
}

/** Rings spreading on the water at the hero's feet while they walk (docs/ART.md 镜湖). */
export function drawRipples(cam: number): void {
  const h = W.hero; if (!game.lake || !h) return;
  const moving = h.state === 'walk' || h.state === 'run', k = (game.atime * 1.6) % 1;
  if (!moving && h.state !== 'idle') return;
  g.globalAlpha = (moving ? 0.5 : 0.2) * (1 - k); g.strokeStyle = '#3a4470'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(h.x - cam, h.y, 6 + k * 14, (6 + k * 14) * 0.3, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
}

/**
 * 奥娜 (docs/ART.md 奥娜在镜湖, about 34): standing, both hands on the telescope cane, facing the hero. A blow lands on the
 * cane and its lens flashes; winding up (state 'wind') she lifts the cane, the lens brighter and brighter.
 */
export function drawOna(e: Mon, x: number, y: number): void {
  const f = e.face, wind = e.state === 'wind' ? clamp(e.st / lakeData().light.wind, 0, 1) : 0, hit = clamp(1 - (e.prop?.t ?? 9) / 0.25, 0, 1);
  // robe and shawl
  px(x - 6, y - 18, 12, 18, ROBE); px(x - 7, y - 2, 14, 2, '#2e2a34');
  px(x - 7, y - 24, 14, 9, SHAWL); px(x - 7, y - 16, 3, 6, SHAWL_D); px(x + 4, y - 16, 3, 6, SHAWL_D);
  // head: white hair, the cloth over the eyes
  ell(x, y - 28, 5, 5, SKIN); px(x - 5, y - 34, 10, 4, HAIR); px(x - 6, y - 31, 3, 9, HAIR); px(x + 3, y - 31, 3, 6, HAIR);
  px(x - 5, y - 30, 10, 2, CLOTH); px(x + f * 4, y - 30, 2, 3, CLOTH);
  // the cane: upright by her, lifted forward while winding up; the lens at its head
  const lift = wind * 14, cx0 = x + f * 7, top = y - 30 - lift;
  g.strokeStyle = BRASS_D; g.lineWidth = 3; g.beginPath(); g.moveTo(cx0, y); g.lineTo(cx0 + f * wind * 6, top); g.stroke();
  g.strokeStyle = BRASS; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx0, y - 1); g.lineTo(cx0 + f * wind * 6, top); g.stroke();
  px(cx0 - 2 + f * wind * 6, top - 2, 4, 4, BRASS);
  const lx = cx0 + f * wind * 6, glow = Math.max(wind, hit);
  // hands on the cane
  px(cx0 - 2, y - 18 - lift * 0.5, 4, 3, SKIN);
  if (glow > 0) {
    g.globalCompositeOperation = 'lighter';
    const rg = g.createRadialGradient(lx, top, 0, lx, top, 4 + glow * 10); rg.addColorStop(0, `rgba(255,246,216,${0.9 * glow})`); rg.addColorStop(1, 'rgba(255,246,216,0)');
    g.fillStyle = rg; g.fillRect(lx - 16, top - 16, 32, 32); g.globalCompositeOperation = 'source-over';
  }
  px(lx - 1, top - 1, 2, 2, glow > 0 ? STAR : CYAN);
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
