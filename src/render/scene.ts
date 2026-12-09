// Draws one frame: backdrop, shadows, depth-sorted actors / items / projectiles, particles, then the HUD on top.
import { TIER_COL, VW, VH } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp, fxRnd } from '../logic/util';
import type { Actor, Item, Part, Proj } from '../logic/types';
import { buf, g, px, ell, setTint } from './gfx';
import { cv, cx } from './screen';
import { drawBG, drawDoor, vign } from './background';
import { drawHero } from './heroSprite';
import { DRAW_MON } from './monsterSprites';
import { drawBanner, drawHUD, drawNums } from './hud';
import { drawDebug, drawFrameData } from './debug';
import { warnings } from '../logic/warnings';

/** Danger colour of enemy attack warnings on the ground. */
const WARN = '#ff4040';

function drawEnt(e: Actor, cam: number): void {
  const sx = Math.round(e.x - cam), sy = Math.round(e.y - e.z);
  if (sx < -90 || sx > VW + 90) return;
  if (e.state === 'dead' && e.kind !== 'boss' && e.st > 0.35 && Math.floor(e.st * 16) % 2 === 0) return;
  let a = 1; if (e.state === 'spawn' && e.kind !== 'boss') a = clamp(e.st / 0.6, 0, 1);
  if (e === W.hero && e.inv > 0 && e.state !== 'move' && Math.floor(game.atime * 20) % 2 === 0) a *= 0.5;
  g.globalAlpha = a; setTint(e.flash > 0.06 ? '#ffffff' : null);
  if (e.kind === 'hero') drawHero(e, sx, sy); else DRAW_MON[e.kind](e, sx, sy);
  setTint(null); g.globalAlpha = 1;
}
function drawItem(it: Item, cam: number): void {
  const sx = Math.round(it.x - cam), sy = Math.round(it.y - it.z - (it.z <= 0 ? Math.sin(game.atime * 4 + it.x) * 1 : 0));
  if (it.k === 'gold') { px(sx - 2, sy - 4, 4, 4, '#c98a12'); px(sx - 2, sy - 4, 3, 3, '#ffd23f'); if (Math.floor(game.atime * 3 + it.x) % 5 === 0) px(sx - 1, sy - 5, 1, 1, '#ffffff'); }
  else if (it.k === 'hp' || it.k === 'mp') { px(sx - 1, sy - 9, 2, 2, '#c9c2b0'); px(sx - 3, sy - 7, 6, 6, it.k === 'hp' ? '#e8443a' : '#3a7ae8'); px(sx - 2, sy - 6, 2, 2, '#ffffff'); }
  else { const q = W.D.equipment[it.v] || { tier: 0 }, c = TIER_COL[q.tier] || '#ffffff'; g.globalAlpha = 0.35 + 0.15 * Math.sin(game.atime * 5); px(sx - 2, sy - 40, 4, 40, c); g.globalAlpha = 1; g.save(); g.translate(sx, sy - 4); g.rotate(-0.8); px(-6, -1, 12, 2, '#d9dee8'); px(-8, -2, 3, 4, c); g.restore(); }
}
function drawProj(p: Proj, cam: number): void {
  const sx = Math.round(p.x - cam);
  if (p.k === 'wave') {
    const sy = Math.round(p.y - p.z); g.save(); g.translate(sx, sy); g.scale(p.face, 1); g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,122,42,.5)'; g.lineWidth = 7; g.beginPath(); g.arc(-6, 0, 14, -1.2, 1.2); g.stroke();
    g.strokeStyle = '#ffb347'; g.lineWidth = 4; g.beginPath(); g.arc(-6, 0, 14, -1.15, 1.15); g.stroke();
    g.strokeStyle = '#fff3d6'; g.lineWidth = 1.5; g.beginPath(); g.arc(-6, 0, 13, -1.05, 1.05); g.stroke(); g.restore();
  }
  else if (p.k === 'gwave') { const h = 8 + Math.sin(p.t * 40) * 3; for (let i = 0; i < 3; i++) px(sx - 4 + i * 3, p.y - h - i * 2, 2, h + i * 2, i === 1 ? '#fff3c4' : '#ff8a3d'); }
  else if (p.k === 'bomb') { const sy = Math.round(p.y - p.z); ell(sx, sy - 3, 4, 4, '#1b1b22'); px(sx - 1, sy - 9, 1, 3, '#8a6a40'); if (Math.floor(p.t * 20) % 2) px(sx - 2, sy - 11, 3, 3, '#ffb347'); }
}
/**
 * Ground warnings (BACKLOG 19): the outline is exactly the hit area from logic/warnings.ts; the fill grows toward it as the
 * wind-up or fuse runs out. Then the boss shock ring itself and ring effects.
 */
function drawFloorFx(cam: number): void {
  const pulse = 0.75 + 0.25 * Math.sin(game.atime * 18);
  for (const w of warnings()) {
    g.fillStyle = WARN; g.strokeStyle = WARN; g.lineWidth = 1;
    if (w.kind === 'lane') {
      const x0 = w.x0 - cam, len = w.x1 - w.x0, top = w.y - w.depth, h = w.depth * 2;
      g.globalAlpha = 0.12; g.fillRect(x0, top, len, h);
      g.globalAlpha = 0.25 + 0.2 * w.k; g.fillRect(x0, w.y - 1, len, 2);
      g.globalAlpha = (0.6 + 0.35 * w.k) * pulse; g.strokeRect(x0 + 0.5, top + 0.5, len - 1, h - 1);
    } else {
      g.beginPath(); g.ellipse(w.x - cam, w.y, w.rx, w.ry, 0, 0, Math.PI * 2);
      g.globalAlpha = 0.12 + 0.12 * w.k; g.fill();
      if (w.kind === 'ring') g.setLineDash([4, 3]);
      g.globalAlpha = (0.6 + 0.35 * w.k) * pulse; g.stroke(); g.setLineDash([]);
      g.beginPath(); g.ellipse(w.x - cam, w.y, Math.max(0.5, w.rx * w.k), Math.max(0.5, w.ry * w.k), 0, 0, Math.PI * 2);
      g.globalAlpha = 0.2; g.fill();
    }
    g.globalAlpha = 1;
  }
  for (const p of W.projs) if (p.k === 'ring') {
    const sq = W.D.monsters.boss.attacks.stomp.ring.squash;
    g.globalAlpha = 0.9; g.strokeStyle = '#ff5a2a'; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x - cam, p.y, p.r, p.r / sq, 0, 0, Math.PI * 2); g.stroke(); g.strokeStyle = '#ffd27a'; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
  }
  for (const p of W.parts) if (p.t === 'ringfx') { g.globalAlpha = clamp(p.life / p.max, 0, 1); g.strokeStyle = p.col; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x - cam, p.y, p.r, p.r * 0.32, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
}
function drawPart(p: Part, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), sx = p.x - cam, sy = p.y - p.z;
  if (p.t === 'spark') { g.fillStyle = p.col; const s = Math.max(1, Math.round(p.size * k + 0.5)); g.fillRect(Math.round(sx), Math.round(sy), s, s); }
  else if (p.t === 'ember') { g.globalAlpha = k; g.fillStyle = p.col; g.fillRect(Math.round(sx), Math.round(sy), p.size, p.size); g.globalAlpha = 1; }
  else if (p.t === 'smoke' || p.t === 'dust') { g.globalAlpha = k * 0.6; ell(sx, sy, p.size, p.size * 0.7, p.col); g.globalAlpha = 1; }
  else if (p.t === 'arc') {
    g.save(); g.translate(Math.round(sx), Math.round(sy)); g.scale(p.face, 1); const r = p.r * (1 + (1 - k) * 0.15), ccw = p.a1 < p.a0; g.lineCap = 'round';
    g.globalAlpha = 0.35 * k; g.strokeStyle = p.col; g.lineWidth = p.w + 3; g.beginPath(); g.arc(0, 0, r, p.a0, p.a1, ccw); g.stroke();
    g.globalAlpha = 0.9 * k; g.lineWidth = p.w; g.stroke();
    g.globalAlpha = k; g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r - 1, p.a0, p.a1, ccw); g.stroke(); g.restore(); g.globalAlpha = 1;
  }
}
function shadow(o: { x: number; y: number; z: number; w?: number }, cam: number): void { const w = (o.w || 8) * 0.7 * (1 - Math.min(0.5, o.z / 240)); g.globalAlpha = 0.32; ell(o.x - cam, o.y, w, Math.max(1.5, w * 0.3), '#000'); g.globalAlpha = 1; }

export function render(): void {
  const hero = W.hero, sh = game.shake, cam = Math.round(game.camX + (sh ? fxRnd(-sh, sh) : 0)), oy = sh ? Math.round(fxRnd(-sh, sh) * 0.5) : 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0b0810'; g.fillRect(0, 0, VW, VH);
  g.setTransform(1, 0, 0, 1, 0, oy);
  drawBG(cam); drawDoor(cam); drawFloorFx(cam);
  const all: (Actor | Item)[] = W.ents.slice(); if (hero) all.push(hero); for (const it of W.items) all.push(it);
  for (const o of all) shadow(o, cam);
  for (const p of W.projs) if (p.k === 'bomb') shadow({ x: p.x, y: p.y, z: p.z, w: 8 }, cam);
  const list: (Actor | Item | Proj)[] = (all as (Actor | Item | Proj)[]).concat(W.projs.filter((p) => p.k !== 'ring')).sort((a, b) => a.y - b.y);
  for (const o of list) { if ('isItem' in o) drawItem(o, cam); else if ('isProj' in o) drawProj(o, cam); else drawEnt(o, cam); }
  for (const p of W.parts) if (p.t !== 'ringfx') drawPart(p, cam);
  if (game.showBoxes) drawDebug(cam);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(vign, 0, 0);
  if (game.flashT > 0) { g.fillStyle = 'rgba(255,236,214,' + Math.min(0.75, game.flashT * 1.5) + ')'; g.fillRect(0, 0, VW, VH); }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false; cx.drawImage(buf, 0, 0, cv.width, cv.height);
  if (game.mode !== 'title') drawHUD();
  if (game.showBoxes && game.mode !== 'title') drawFrameData();
  drawNums(); drawBanner();
}
