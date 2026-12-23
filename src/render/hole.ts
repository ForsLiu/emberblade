// 天洞 (BACKLOG 162, docs/ART.md 场景“天洞（M6，终幕）”): inside the biggest sky hole — no sky, no wall, no moon. Far off,
// layer on layer of ink ripples spreading slowly, their edges cold cyan, and the few stars left; hanging in between, broken
// crystal from 星阶 and an iron frame of 观星台 upside down; underfoot flat ink that opens cold cyan rings where it is
// trodden or struck, and straight below, small and far, the lamps of 落星镇 (more of them the more people are lit). The
// boss room's ripples draw in toward the middle, and the hole's rim closes the top of the picture in cold cyan.
import { ROOM, VH, VW } from '../logic/consts';
import { game, save, W } from '../logic/state';
import { bossRoom } from '../logic/rooms';
import type { Actor } from '../logic/types';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import { chain, paintPix, poly, toCanvas } from './scenePix';
import { view } from './screen';

const INK = '#0b0d18', INK_D = '#070812', INK_L = '#141a3a', CYAN = '#5fd0e0', CYAN_D = '#2a5a6c';
const CRYSTAL: Ramp = ['#6a82a8', '#3a4a6a', '#222c44'], EDGE: Ramp = ['#a4b8d8', '#a4b8d8', '#a4b8d8'], IRON: Ramp = ['#5c5668', '#383342', '#211e29'], LAMP = '#ff9a3a', STAR = '#f4f1e6';

/** The room on screen is one of 天洞's (its dungeon is chapter 3's). */
export const inHole = (): boolean => !game.dojo && !game.train && !game.lake && !game.gate && W.D.dungeons[game.dungeon]?.chapter === 3;

/** One layer of ripples: a slow wave line across the picture at height `y`, ink filled below it, a second fainter lip under the first. */
function wave(y: number, amp: number, len: number, shift: number, fill: string, alpha: number): void {
  const at = (x: number): number => y + Math.sin((x + shift) / len) * amp + Math.sin((x + shift) / (len * 0.43) + y) * amp * 0.35;
  g.fillStyle = fill; g.beginPath(); g.moveTo(0, ROOM.top); for (let x = 0; x <= VW; x += 6) g.lineTo(x, at(x)); g.lineTo(VW, ROOM.top); g.closePath(); g.fill();
  for (let x = 0; x < VW; x += 3) { // broken where the wave turns down, so it runs like light on ink
    const q = at(x), up = q - at(x + 3); g.globalAlpha = alpha * (up > 0 ? 1 : 0.55); px(x, q, 3, 1, CYAN); if ((x / 3) % 4 < 2) { g.globalAlpha = alpha * 0.35; px(x, q + 4 + up * 2, 3, 1, CYAN); }
  }
  g.globalAlpha = 1;
}

/** What hangs here, painted once: three shards of 星阶's crystal, and a length of 观星台's iron frame upside down. */
let kept: HTMLCanvasElement[] | null = null;
const hanging = (): HTMLCanvasElement[] => (kept ??= [...[0.7, 0.95, 1.2].map((s) => toCanvas(paintPix(34, 46, () => {
  const m = 17, n = 24; poly([[m + 1, n - 18 * s], [m + 11 * s, n - 3 * s], [m + 4 * s, n + 17 * s], [m - 9 * s, n + 5 * s], [m - 7 * s, n - 6 * s]], CRYSTAL[1]); poly([[m + 1, n - 18 * s], [m + 3 * s, n + 1], [m - 9 * s, n + 5 * s], [m - 7 * s, n - 6 * s]], CRYSTAL[0]); poly([[m + 3 * s, n + 1], [m + 11 * s, n - 3 * s], [m + 4 * s, n + 17 * s]], CRYSTAL[2]);
  limb(m + 1, n - 18 * s, m + 3 * s, n + 1, 1, 1, EDGE); limb(m + 3 * s, n + 1, m - 9 * s, n + 5 * s, 1, 1, EDGE); limb(m + 3 * s, n + 1, m + 4 * s, n + 17 * s, 1, 1, CRYSTAL);
}))), toCanvas(paintPix(84, 74, () => {
  tone(8, 2, 5, 62, IRON); tone(60, 14, 5, 50, IRON); tone(0, 62, 76, 6, IRON); for (let x = 3; x < 70; x += 12) limb(x, 67, x + 7, 63, 1, 1, [IRON[0], IRON[0], IRON[0]]); limb(12, 44, 28, 62, 3, 3, IRON); limb(61, 44, 45, 62, 3, 3, IRON); for (let y = 10; y < 60; y += 12) { px(10, y, 1, 1, IRON[0]); px(62, y + 6, 1, 1, IRON[0]); }
  ell(37, 58, 6, 6, IRON[1]); ell(37, 58, 3, 3, INK); chain(37, 22, 52, IRON[0], IRON[1]); px(36, 19, 2, 3, IRON[0]); poly([[8, 2], [10, -3], [13, 4]], IRON[1]); // its chain hangs upward: down is the other way here
}))]);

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
  for (let i = 0; i < 6; i++) { const x = ((i * 173 + 60) % 900) - par; if (x > -20 && x < VW + 20) g.drawImage(hanging()[i % 3], Math.round(x) - 17, Math.round(74 + (i * 37) % 54 + Math.sin(t * 0.7 + i) * 2) - 24); }
  for (const x0 of [250, 640]) { const x = x0 - par; if (x > -90 && x < VW + 20) g.drawImage(hanging()[3], Math.round(x) - 8, Math.round(58 + Math.sin(t * 0.5 + x0) * 1.5)); }
  // the floor: one flat sheet of ink
  px(0, top, VW, VH - top, INK); px(0, top, VW, 1, CYAN_D);
  for (let i = 0; i < 5; i++) { g.globalAlpha = 0.1 + i * 0.02; const y = top + 9 + i * 15, off = (cam + i * 41 + t * 3) % 96; for (let x = -off; x < VW; x += 96) { px(x, y, 40 + i * 6, 1, CYAN); px(x + 8, y + 1 + (i >> 1), 18 + i * 4, 1, CYAN); } }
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
