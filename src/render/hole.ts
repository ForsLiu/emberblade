// 天洞 (BACKLOG 162, docs/ART.md 场景“天洞（M6，终幕）”): inside the biggest sky hole — no sky, no wall, no moon. Far off,
// layer on layer of ink ripples spreading slowly, their edges cold cyan, and the few stars left; hanging in between, broken
// crystal from 星阶 and an iron frame of 观星台 upside down; underfoot flat ink that opens cold cyan rings where it is
// trodden or struck, and straight below, small and far, the lamps of 落星镇 (more of them the more people are lit). The
// boss room's ripples draw in toward the middle, and the hole's rim closes the top of the picture in cold cyan.
import { ROOM, VH, VW } from '../logic/consts';
import { game, save, W } from '../logic/state';
import { bossRoom } from '../logic/rooms';
import type { Actor } from '../logic/types';
import { g, px, ell } from './gfx';
import { view } from './screen';

const INK = '#0b0d18', INK_D = '#070812', INK_L = '#141a3a', CYAN = '#5fd0e0', CYAN_D = '#2a5a6c';
const CRYSTAL = '#3a4a6a', CRYSTAL_L = '#6a82a8', IRON = '#2a2630', IRON_L = '#4a4452', LAMP = '#ff9a3a', STAR = '#f4f1e6';

/** The room on screen is one of 天洞's (its dungeon is chapter 3's). */
export const inHole = (): boolean => !game.dojo && !game.train && !game.lake && !game.gate && W.D.dungeons[game.dungeon]?.chapter === 3;

/** One layer of ripples: a slow wave line across the picture at height `y`, ink filled below it. */
function wave(y: number, amp: number, len: number, shift: number, fill: string, alpha: number): void {
  const at = (x: number): number => y + Math.sin((x + shift) / len) * amp + Math.sin((x + shift) / (len * 0.43) + y) * amp * 0.35;
  g.fillStyle = fill; g.beginPath(); g.moveTo(0, ROOM.top); for (let x = 0; x <= VW; x += 6) g.lineTo(x, at(x)); g.lineTo(VW, ROOM.top); g.closePath(); g.fill();
  g.globalAlpha = alpha; g.strokeStyle = CYAN; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= VW; x += 6) { if (x) g.lineTo(x, at(x)); else g.moveTo(x, at(x)); } g.stroke(); g.globalAlpha = 1;
}

/** A shard of 星阶's crystal hanging in the air, bobbing a little. */
function shard(x: number, y: number, s: number): void {
  g.fillStyle = CRYSTAL; g.beginPath(); g.moveTo(x, y - 14 * s); g.lineTo(x + 9 * s, y - 2 * s); g.lineTo(x + 3 * s, y + 13 * s); g.lineTo(x - 7 * s, y + 4 * s); g.closePath(); g.fill();
  g.fillStyle = CRYSTAL_L; g.beginPath(); g.moveTo(x, y - 14 * s); g.lineTo(x + 2 * s, y); g.lineTo(x - 7 * s, y + 4 * s); g.closePath(); g.fill();
}

/** A length of 观星台's iron frame, upside down, its snapped chain hanging up. */
function frame(x: number, y: number): void {
  px(x, y, 3, 44, IRON); px(x + 34, y, 3, 30, IRON); px(x, y + 42, 26, 3, IRON_L); px(x, y, 1, 44, IRON_L);
  for (let j = 0; j < 4; j++) px(x + 17, y + 38 - j * 5, 2, 3, IRON_L);
}

/** The backdrop and the floor, over the wall layer and behind everyone. */
export function drawHole(cam: number): void {
  if (!inHole()) return;
  const t = game.atime, top = ROOM.top - 2, boss = bossRoom();
  px(0, 0, VW, VH, INK_D);
  for (let i = 0; i < 16; i++) { const x = ((i * 83 + 17) % 560) - (cam * 0.08) % 560, y = 10 + (i * 47) % 86, on = Math.sin(t * 0.8 + i * 2.1) > -0.4; if (on) px(x < -4 ? x + 560 : x, y, i % 5 ? 1 : 2, 1, STAR); }
  if (boss) rings(ROOM.w / 2 - cam, t);
  else for (let i = 0; i < 6; i++) wave(66 + i * 21, 3 + i * 0.7, 46 + i * 9, cam * (0.12 + i * 0.07) + t * (i % 2 ? 5 : -4), i % 2 ? INK_L : INK, 0.22 + i * 0.06);
  // hanging pieces: crystal brought down from 星阶, the frame of 观星台 upside down
  const par = cam * 0.45;
  for (let i = 0; i < 6; i++) { const x = ((i * 173 + 60) % 900) - par; if (x > -20 && x < VW + 20) shard(x, 74 + (i * 37) % 54 + Math.sin(t * 0.7 + i) * 2, 0.7 + (i % 3) * 0.25); }
  for (const x0 of [250, 640]) { const x = x0 - par; if (x > -50 && x < VW + 20) frame(x, 66 + Math.sin(t * 0.5 + x0) * 1.5); }
  // the floor: one flat sheet of ink
  px(0, top, VW, VH - top, INK); px(0, top, VW, 1, CYAN_D);
  for (let i = 0; i < 5; i++) { g.globalAlpha = 0.1 + i * 0.02; const y = top + 9 + i * 15, off = (cam + i * 41 + t * 3) % 96; for (let x = -off; x < VW; x += 96) px(x, y, 40 + i * 6, 1, CYAN); }
  g.globalAlpha = 1;
  town(t);
  if (boss) rim();
}

/** The boss room: the ripples as rings closing on the middle of the room, where the shadow stands. */
function rings(mx: number, t: number): void {
  for (let i = 9; i >= 0; i--) {
    const k = (i + 1 - (t * 0.25) % 1) / 10, r = 30 + 420 * k * k + 60 * k; // shrinking: drawn in
    ell(mx, 176, r, r * 0.36, i % 2 ? INK_L : INK);
    g.globalAlpha = 0.45 * (1 - k * 0.6); g.strokeStyle = CYAN; g.lineWidth = 1; g.beginPath(); g.ellipse(mx, 176, r, r * 0.36, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  }
}

/** The boss room: the hole's own rim along the very top, cold cyan, ink running off it. */
function rim(): void {
  const cx = view.x0 + view.w / 2;
  g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.ellipse(cx, 50, 270, 50, 0, Math.PI, 0); g.stroke();
  for (const [w, a] of [[5, 0.15], [1, 0.9]] as const) { g.globalAlpha = a; g.strokeStyle = CYAN; g.lineWidth = w; g.beginPath(); g.ellipse(cx, 56, 270, 50, 0, Math.PI, 0); g.stroke(); }
  g.globalAlpha = 1;
}

/** 落星镇 straight below, wherever the hero walks: a huddle of lamps about a fifth of the picture wide, seen through the ink. */
function town(t: number): void {
  const lit = Object.keys(save.flags.rescued).length, n = 7 + lit * 2, cx = view.x0 + view.w / 2, half = view.w / 10, y0 = ROOM.top + 34;
  // one soft glow with no edge, so it never reads as a circle on the floor that does something
  g.save(); g.translate(cx, y0); g.scale(1, 12 / half); const gr = g.createRadialGradient(0, 0, 0, 0, 0, half * 1.3); gr.addColorStop(0, 'rgba(255,154,58,.16)'); gr.addColorStop(0.5, 'rgba(255,154,58,.07)'); gr.addColorStop(1, 'rgba(255,154,58,0)');
  g.fillStyle = gr; g.fillRect(-half * 1.3, -half * 1.3, half * 2.6, half * 2.6); g.restore();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 0.5) / n), x = cx + Math.cos(a) * r * half, y = y0 + Math.sin(a) * r * 10;
    g.globalAlpha = 0.55 + 0.25 * Math.sin(t * 1.7 + i * 1.9); px(x + Math.sin(t * 0.9 + y) * 0.8, y, 1, 1, LAMP); if (i % 4 === 0) px(x + 1, y, 1, 1, LAMP);
  }
  g.globalAlpha = 1;
}

/** Cold cyan rings opening on the ink under whoever walks or runs, and under whoever has just been struck. */
export function drawHoleRipples(cam: number): void {
  if (!inHole()) return;
  const ring = (a: Actor, k: number, alpha: number, r: number): void => { g.globalAlpha = alpha * (1 - k); g.strokeStyle = CYAN; g.lineWidth = 1; g.beginPath(); g.ellipse(a.x - cam, a.y, 5 + k * r, (5 + k * r) * 0.3, 0, 0, Math.PI * 2); g.stroke(); };
  const all: Actor[] = W.hero ? [W.hero, ...W.ents] : W.ents;
  for (const a of all) {
    if (a.kind === 'prop' || a.z > 2) continue;
    const step = Math.abs(a.vx) + Math.abs(a.vy) > 8 || a.state === 'walk' || a.state === 'run', k = (game.atime * 1.8 + (a.kind === 'hero' ? 0 : a.anim * 0.1)) % 1;
    ring(a, k, step ? 0.85 : 0.3, 16); if (step) ring(a, (k + 0.5) % 1, 0.6, 16);
    if (a.state === 'hurt' || a.state === 'down') ring(a, Math.min(0.95, a.st / 0.35), 0.8, 30);
  }
  g.globalAlpha = 1;
}
