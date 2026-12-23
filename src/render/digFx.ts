// 捞星 (BACKLOG 155, docs/ART.md 特效“夜雾（捞星，M5.5）”, 界面“下井的 HUD”“结算（百星井）”): the bag's small picture
// (a bulging canvas bag, 木褐, a 围巾红 cord round its neck, a little 星光金 showing at the mouth), the HUD's 夜雾 line
// (cold cyan seconds that hop gently in the last 10, the bag and its count), the 夜雾 rising from the bottom edge over its
// last `warn` seconds (up to half the screen, a cold cyan rim, what is inside it greyed), and the engulfing show: the fog
// over the whole screen, the cage's rope coming down round the hero's waist and pulling them up and out, the bag slipping
// down into the fog with a string of grey bubbles; then the 井口: the hero drops out of the cage under its lamp and lands
// on one knee, the red scarf swaying. No sparks and no re-forming (being engulfed is not a 重燃).
import { VW, VH, ROOM } from '../logic/consts';
import { game, W } from '../logic/state';
import { fill, TXT } from '../logic/text';
import { bagShines, bagSize, digging, engulfAt, fogRise } from '../logic/dig';
import { bestHud } from '../logic/well';
import type { Hero } from '../logic/types';
import { g, px, ell } from './gfx';
import { drawHero, kneelPose } from './heroSprite';
import { heroWeapon } from '../logic/saint';
import { clamp } from '../logic/util';
import { cx, S, view } from './screen';
import { R, T } from './hud';

const INK = '#0b0d18', CYAN = '#5fd0e0', IVORY = '#efe6d8', LAMP = '#e8902a', LAMP_L = '#ffc46b', IRON = '#2a2630', IRON_L = '#4a4452', BRASS = '#b08d57', ROPE = '#8a6a44';

/** The bag, 9×9: [x, y, w, h, colour]. */
const BAG: readonly [number, number, number, number, string][] = [
  [4, 0, 1, 1, '#ffd36b'], [3, 1, 3, 1, '#5e4428'], [4, 1, 1, 1, '#ffd36b'], [2, 2, 5, 1, '#c0392b'], [7, 2, 1, 1, '#c0392b'],
  [1, 3, 7, 6, '#8a6a44'], [0, 4, 9, 4, '#8a6a44'], [2, 4, 2, 2, '#a88458'], [1, 8, 7, 1, '#5e4428'], [0, 7, 1, 1, '#5e4428'], [8, 7, 1, 1, '#5e4428'],
];
/** The bag drawn with `rect(x, y, w, h, colour)` at (x, y), each of its pixels `k` units. */
function bag(rect: (x: number, y: number, w: number, h: number, c: string) => void, x: number, y: number, k = 1): void {
  for (const [bx, by, w, h, c] of BAG) rect(x + bx * k, y + by * k, w * k, h * k, c);
}
/** The bag as a small DOM canvas (the result's loot column title). */
export function bagCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = 9; cv.height = 9; cv.className = 'bagPic';
  const c = cv.getContext('2d');
  if (c) bag((x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); }, 0, 0);
  return cv;
}

/** One run of words of the well's HUD line, as drawn (tests read them off hudInfo.wellLine). */
export interface WellWord { text: string; x: number; size: number; col: string }
/** The line's size (docs/ART.md 界面 M6: at least 8 CSS px high) and 最深's colour, a step brighter than 暗金 (BACKLOG 161b). */
const lineSize = (): number => Math.max(6, 8 / view.css), DEEP = '#d8b878';
/**
 * HUD (logical units, under the 第 {room}/{rooms} 间 line at `y`), all one size (BACKLOG 161b): 捞星's 夜雾 {秒} in cold cyan,
 * then the bag's picture (a little 星光金 round it with a 神器 or 史诗 in it) and 袋子 {件数}; 探底's 最深 {层数}.
 */
export function drawWellLine(x: number, y: number): WellWord[] {
  const r = game.well, out: WellWord[] = []; if (!r || r.end) return out;
  const word = (text: string, wx: number, size: number, col: string, wy = y): number => { T(text, wx, wy, size, col, 'left', 800); out.push({ text, x: wx, size, col }); return wx + cx.measureText(text).width / S; };
  const deep = bestHud(r); if (deep) word(deep, x, lineSize(), DEEP);
  if (!digging(r)) return out;
  const hop = r.fog <= 10 && r.fog > 0 && (r.fog % 1) > 0.82 ? -1 : 0; // the last 10 s: a small hop as each second turns
  const last = r.fog <= 10, size = lineSize() + (last ? 3 : 0); // BACKLOG 158: and bigger, to be read in a fight
  const bx = word(fill(TXT.well.digFog, { 秒: Math.ceil(r.fog - 1e-9) }), x, size, CYAN, y + hop + (last ? 1.5 : 0)) + 6;
  if (bagShines(r)) shine(bx + 4.5, y);
  bag(R, bx, y - 4.5, 1);
  word(fill(TXT.well.digBag, { 件数: bagSize(r) }), bx + 12, lineSize(), IVORY);
  return out;
}
/** A 神器 or 史诗 in the bag (BACKLOG 161b): a soft 星光金 glow behind its picture, centred at (x, y), and four small points of light round it. */
function shine(x: number, y: number): void {
  const k = 0.75 + 0.25 * Math.sin(game.atime * 4), gr = cx.createRadialGradient(x * S, y * S, S, x * S, y * S, 8 * S);
  gr.addColorStop(0, `rgba(255,211,107,${0.6 * k})`); gr.addColorStop(1, 'rgba(255,211,107,0)');
  cx.fillStyle = gr; cx.fillRect((x - 8) * S, (y - 8) * S, 16 * S, 16 * S);
  cx.globalAlpha = k; for (const [dx, dy] of [[-6, -3], [5.5, -4.5], [-6, 3.5], [6, 2.5]]) R(x + dx, y + dy, 1, 1, '#ffd36b'); cx.globalAlpha = 1;
}

/** The rising fog's top edge on the buffer (VH: none). */
function fogTop(): number {
  const r = game.well; if (!digging(r)) return VH;
  const at = engulfAt(r);
  if (at !== null) { const k = Math.min(1, at / (W.D.well.dig.fog.engulf * 0.5)); const t0 = VH - fogRise(r) * VH / 2; return t0 + (-12 - t0) * k; }
  if (r.end) return VH;
  return VH - fogRise(r) * VH / 2;
}

/**
 * World layer, over the room and its floor but under the warnings and everyone in it: the 夜雾 rising (its last `warn` seconds).
 * Boss warnings, 霸体 and 无敌 outlines and lit weak spots stay as they are (docs/PILLARS.md 状态提示, playtest 158).
 */
export function drawDigRise(cam: number): void {
  const r = game.well; if (digging(r) && engulfAt(r) === null && !r.end) drawFogBank(cam, null);
}
/** World layer, over everyone: while engulfed, the show (then the 井口 behind the panels). */
export function drawDigFog(cam: number): void {
  const r = game.well; if (!digging(r)) return;
  const at = engulfAt(r), F = W.D.well.dig.fog;
  if (at !== null && at >= F.engulf) { drawMouth(cam, at - F.engulf); return; }
  if (at === null && r.end === 'fog') { drawMouth(cam, F.reform); return; } // behind the 夜雾 panel and the result: still at the 井口
  if (at !== null) drawFogBank(cam, at);
}
/** The bank of fog up to its top edge; `at`: seconds into the engulfing show (null: still rising). */
function drawFogBank(cam: number, at: number | null): void {
  const F = W.D.well.dig.fog, top = fogTop(); if (top >= VH - 0.5) return;
  const t = game.atime, h = VH - top;
  // grey what is inside it, then the ink of the fog (see-through: the fight in it still shows)
  g.save(); g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, top, VW, h); g.restore();
  const gr = g.createLinearGradient(0, top, 0, VH);
  gr.addColorStop(0, 'rgba(20,40,56,.35)'); gr.addColorStop(Math.min(1, 24 / Math.max(24, h)), 'rgba(11,13,24,.6)'); gr.addColorStop(1, 'rgba(11,13,24,.85)');
  g.fillStyle = gr; g.fillRect(0, top, VW, h);
  // slow billows along the rim and a cold cyan edge that ripples
  for (let i = 0; i < 10; i++) {
    const bx = ((i * 53 + t * (8 + (i % 3) * 4)) % (VW + 80)) - 40, by = top + 4 + Math.sin(t * 0.9 + i) * 2, rx = 20 + (i % 4) * 7;
    g.globalAlpha = 0.45; ell(bx, by, rx, 6, INK);
  }
  g.globalAlpha = 0.85;
  for (let x = 0; x < VW; x += 2) px(x, Math.round(top + Math.sin(x * 0.06 + t * 1.4) * 2), 2, 1, CYAN);
  g.globalAlpha = 1;
  if (at !== null) { g.fillStyle = `rgba(11,13,24,${(0.45 * Math.min(1, at / (F.engulf * 0.5))).toFixed(3)})`; g.fillRect(0, Math.max(0, top), VW, VH); drawPull(cam, at); } // engulfed: the fog thickens over everything
}

/** The engulfing show's first part (fog over the screen): the rope round the waist, the pull, the bag sinking with bubbles. */
function drawPull(cam: number, at: number): void {
  const h = W.hero; if (!h) return;
  const F = W.D.well.dig.fog, half = F.engulf * 0.5, sx = Math.round(h.x - cam), feet = Math.round(h.y - h.z);
  const ropeK = Math.min(1, at / half), waist = feet - 16, ropeEnd = Math.round(-4 + (waist + 4) * ropeK);
  // the hero shows through the fog, the rope comes down to the waist and wraps it
  g.globalAlpha = 0.8; drawHero(h as Hero, sx, feet); g.globalAlpha = 1;
  px(sx - 1, 0, 2, Math.max(0, ropeEnd), ROPE);
  if (ropeK >= 1) { px(sx - 6, waist - 1, 12, 2, ROPE); px(sx - 6, waist - 1, 12, 1, '#a88458'); }
  // the bag slips from the hand as the rope comes down, sinking into the fog with grey bubbles
  const slip = half * 0.4, fall = Math.max(0, at - slip), rest = F.engulf - slip; // BACKLOG 158: it starts as the rope comes down, twice as big, to be seen going
  if (fall > 0) {
    const by = Math.round(h.y - 20 + fall * fall * 260), a = Math.min(1, Math.max(0, 1.6 * (1 - fall / rest)));
    g.globalAlpha = a; bag(px, sx + 8, by, 2); g.globalAlpha = 1;
    for (let i = 0; i < 4; i++) { const u = fall * 3 - i * 0.25; if (u <= 0 || u > 1) continue; g.globalAlpha = 0.6 * (1 - u); ell(sx + 10 + (i % 2) * 3, h.y - u * 26, 1.5 + i * 0.4, 1.5 + i * 0.4, '#8a8f9c'); }
    g.globalAlpha = 1;
  }
}

/** Getting up off the knee takes this long, at the show's end (s). */
const RISE = 0.3;
/** The show's second part: the 井口 under its lamp; the hero drops out of the cage and lands on one knee. */
function drawMouth(cam: number, t: number): void {
  const h = W.hero; if (!h) return;
  const cxp = Math.round(h.x - cam), fy = Math.round((ROOM.top + ROOM.bot) / 2) + 20;
  g.fillStyle = INK; g.fillRect(0, 0, VW, VH);
  // the ground at the 井口 and the timber frame of the hole behind
  px(0, fy, VW, VH - fy, '#1a1422'); px(0, fy, VW, 1, '#2a2133');
  px(cxp - 70, fy - 70, 4, 70, '#3e2a1a'); px(cxp - 34, fy - 70, 4, 70, '#3e2a1a'); px(cxp - 72, fy - 72, 44, 4, '#6b4a2f');
  // the lamp: an iron post, a caged lantern, a pool of warm light round the landing spot
  const lx = cxp + 26;
  g.save(); g.translate(cxp + 4, fy + 4); g.scale(1, 0.4);
  const pool = g.createRadialGradient(0, 0, 2, 0, 0, 46); pool.addColorStop(0, 'rgba(255,196,107,.6)'); pool.addColorStop(0.6, 'rgba(232,144,42,.25)'); pool.addColorStop(1, 'rgba(232,144,42,0)');
  g.fillStyle = pool; g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fill(); g.restore();
  px(lx - 2, fy - 50, 4, 50, IRON); px(lx - 1, fy - 50, 1, 50, IRON_L); px(lx - 2, fy - 52, 14, 3, IRON);
  px(lx + 7, fy - 46, 8, 9, IRON); px(lx + 8, fy - 45, 6, 7, LAMP); px(lx + 9, fy - 44, 4, 4, LAMP_L);
  g.globalAlpha = 0.25; ell(lx + 11, fy - 41, 16, 14, LAMP); g.globalAlpha = 1;
  // the cage hanging on its rope above the landing spot, the hero dropping out of it
  const cageY = fy - 86; px(cxp - 1, 0, 2, cageY, ROPE); px(cxp - 13, cageY, 26, 24, BRASS); px(cxp - 11, cageY + 2, 22, 20, '#1a1422'); for (let i = 0; i < 4; i++) px(cxp - 9 + i * 6, cageY + 2, 2, 20, IRON_L);
  const drop = 0.25, k = Math.min(1, t / drop), y = Math.round(cageY + 22 + (fy - cageY - 22) * k * k);
  // lands on one knee, a hand on the floor, and gets up as the show ends (BACKLOG 176)
  const still = { ...(h as Hero), state: 'idle', move: null, mkey: null, vx: 0, vz: 0, face: 1 } as Hero;
  if (t < drop) drawHero({ ...still, state: 'air', vz: -200 }, cxp, y);
  else drawHero(still, cxp, y, undefined, { pose: kneelPose(clamp((t - (W.D.well.dig.fog.reform - RISE)) / RISE, 0, 1)), hand: heroWeapon() ?? 'great', scarf: true, of: h });
  if (t >= drop && t < drop + 0.25) for (let i = 0; i < 6; i++) { g.globalAlpha = 0.5 * (1 - (t - drop) / 0.25); ell(cxp - 10 + i * 4, fy - 1, 2, 1, '#6a6a7a'); } // a puff of dust as the knee lands
  g.globalAlpha = 1;
  // a little of the 夜雾 still along the bottom
  const gr = g.createLinearGradient(0, VH - 14, 0, VH); gr.addColorStop(0, 'rgba(11,13,24,0)'); gr.addColorStop(1, 'rgba(11,13,24,.9)');
  g.fillStyle = gr; g.fillRect(0, VH - 14, VW, 14);
}
