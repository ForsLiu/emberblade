// 引星, 扫光, 引力井 and 空间切割 (BACKLOG 249, docs/ART.md 魔法师的技能特效; the rules: logic/arcane.ts). Star white and gold; what bends time and
// space 奇术紫, no ink and no cold cyan: the well is not 天洞.
import { game, W } from '../logic/state';
import { bigOf } from '../logic/pace';
import { SPLIT } from '../logic/arcane';
import { clamp } from '../logic/util';
import type { Hero, PitProj, SlitProj, StarProj } from '../logic/types';
import { g, px } from './gfx';
import { drawLight } from './clearView';

const STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#c9a24a', TIME = '#9b6bff', TIME_LT = '#cdb5ff', DARK = '#140c22', STONE = '#8d8496', GRASS = '#6f7a58';
/** An ellipse of the floor, outlined. */
function hoop(x: number, y: number, rx: number, ry: number, col: string, w = 1): void { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.stroke(); }

/** Where the star comes down: one very thin ring of gold, and another closing on the middle (an enemy's warning is filled, and red). */
export function drawStarMark(p: StarProj, cam: number): void {
  const x = p.x - cam, r = p.S.r * p.big, k = clamp(p.t / p.T, 0, 1), a = g.globalAlpha;
  g.globalAlpha = a * (0.45 + 0.4 * k); hoop(x, p.y, r, r * p.S.yScale, GOLD); g.globalAlpha = a * 0.5 * k; hoop(x, p.y, r * (1 - k), r * p.S.yScale * (1 - k), STAR); g.globalAlpha = a;
}
/** The star itself, a fist of light with a long tail, down from the top of the picture. */
export function drawStarFall(p: StarProj, cam: number): void {
  const u = clamp(p.t / p.T, 0, 1), q = u * u, x = Math.round(p.x - cam - p.face * 46 * (1 - q)), z = 250 * (1 - q), y = Math.round(p.y - z - 6), a = g.globalAlpha;
  for (let i = 14; i > 0; i--) { const s = Math.max(1, Math.round(6 - i * 0.38)); g.globalAlpha = a * (1 - i / 15) * 0.9; px(x - p.face * i * 1.5 - (s >> 1), y - i * 6 - (s >> 1), s, 7, i < 4 ? STAR : i < 9 ? GOLD : GOLD_DK); }
  g.globalAlpha = a * 0.35; px(x - 7, y - 4, 14, 8, GOLD); px(x - 4, y - 7, 8, 14, GOLD); g.globalAlpha = a;
  px(x - 4, y - 2, 8, 5, GOLD); px(x - 2, y - 4, 5, 8, GOLD); px(x - 2, y - 2, 4, 4, '#ffffff');
}

/** The well on the floor: a hole of 12 px, a ring of 奇术紫, stones and blades of grass turning in; at the end it draws to a point. */
export function drawPit(p: PitProj, cam: number): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y), t = p.t, P = p.P, a = g.globalAlpha, fly = 0.12;
  if (t < fly) { const u = t / fly, X = p.x0 + (p.x - p.x0) * u - cam, Y = p.y0 + (p.y - p.y0) * u - 26 * (1 - u) - 14 * Math.sin(Math.PI * u); px(X - 2, Y - 2, 5, 5, TIME); px(X - 1, Y - 1, 3, 3, DARK); return; }
  const shut = clamp((P.time - t) / 0.14, 0, 1), open = Math.min(1, (t - fly) / 0.1) * shut, r = P.r * p.big;
  g.globalAlpha = a * 0.4 * open; hoop(x, y, r, r * P.yScale, TIME); // how far it reaches
  for (let i = 0; i < 3; i++) { const u = 1 - ((t * 1.1 + i / 3) % 1); g.globalAlpha = a * 0.5 * (1 - u) * open; hoop(x, y, 8 + (r - 8) * u, (8 + (r - 8) * u) * P.yScale, TIME_LT); }
  g.globalAlpha = a; const s = 0.15 + 0.85 * open;
  g.fillStyle = TIME; g.beginPath(); g.ellipse(x, y, 9 * s, 5 * s, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = DARK; g.beginPath(); g.ellipse(x, y, 6.5 * s, 3.4 * s, 0, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 12; i++) { // round and in, quicker near the middle
    const u = (t * 0.9 + i * 0.37) % 1, d = (1 - u) ** 1.5 * r * 0.8 + 6, q = i * 2.4 + 5 * u * u + t * 2; g.globalAlpha = a * Math.min(1, u * 4) * open;
    px(Math.round(x + Math.cos(q) * d), Math.round(y + Math.sin(q) * d * P.yScale - (1 - u) * 3), i % 3 ? 2 : 1, i % 3 === 1 ? 2 : i % 3 ? 1 : 3, i % 3 === 1 ? STONE : i % 3 ? TIME_LT : GRASS);
  }
  if (shut < 1) { g.globalAlpha = a * (1 - shut); px(x - 1, y - 2, 3, 3, STAR); } g.globalAlpha = a;
}

/** 空间切割: a hair of 奇术紫; split, its two sides stand 3 px out of line, like paper cut through, with starlight between. */
export function drawSlit(p: SlitProj, cam: number): void {
  const b = p.box, x0 = p.x + p.face * b[0] - cam, x1 = p.x + p.face * b[1] - cam, y = Math.round(p.y - p.z - 22), a = g.globalAlpha, lo = Math.round(Math.min(x0, x1)), w = Math.round(Math.abs(x1 - x0));
  if (!p.split) { const u = clamp(p.t / 0.06, 0, 1), l = Math.round(w * u); px(p.face > 0 ? lo : lo + w - l, y, l, 1, TIME); if (u >= 1) { const q = Math.round(((p.t - 0.06) / p.L.after) * w); g.globalAlpha = a * 0.9; px((p.face > 0 ? lo + q : lo + w - q) - 5, y, 10, 1, STAR); g.globalAlpha = a; } return; }
  const u = clamp((p.t - p.L.after) / SPLIT, 0, 1), open = Math.round(5 * Math.sin(Math.PI * Math.min(1, u * 1.4 + 0.25)));
  g.globalAlpha = a * (1 - u * u); if (open > 0) { px(lo + 2, y - (open >> 1), w - 4, open, TIME_LT); if (open > 2) px(lo + 8, y - (open >> 1) + 1, w - 16, open - 2, '#ffffff'); for (let i = 0; i < 7; i++) px(lo + ((i * 37 + 11) % w), y - 1 + (i % 3), 2, 1, GOLD); }
  px(lo + 3, y - (open >> 1) - 1, w, 1, TIME); px(lo - 3, y + Math.ceil(open / 2), w, 1, TIME); g.globalAlpha = a;
}

/** The rows 扫光 lay on in the last half second. */
const trail: { x: number; y: number; face: number; l: number; at: number }[] = [];
const TRAIL = 0.5;
/** 扫光: from the head of the 法杖 to the floor at its end, 6 px, white between gold; the end lags behind as the hero goes up or down, and leaves a pale trace. */
export function drawRay(cam: number): void {
  const h: Hero | null = W.hero, m = h?.state === 'move' && h.move?.moveY ? h.move.multi : undefined, now = game.atime, a = g.globalAlpha;
  while (trail.length && (now - trail[0].at > TRAIL || trail[0].at > now)) trail.shift();
  /** `x`, `y`: where the hero stands (or stood); `end`: the row its far end is on. */
  const beam = (x: number, y: number, face: number, l: number, end: number, w: number, col: string): void => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x + face * 26 - cam, y - 23); g.lineTo(x + face * l - cam, end - 5); g.stroke(); };
  for (const q of trail) { g.globalAlpha = a * 0.13 * (1 - (now - q.at) / TRAIL); beam(q.x, q.y, q.face, q.l, q.y, 2, GOLD); } g.globalAlpha = a;
  if (!h || !m || h.mt < m.from - 0.03 || h.mt > m.to + 0.03) return;
  const l = m.box[1], last = trail.at(-1); if (!last || now - last.at > 0.03) trail.push({ x: h.x, y: h.y, face: h.face, l, at: now });
  const end = trail.find((q) => now - q.at < 0.12)?.y ?? h.y, big = bigOf(h), fl = Math.floor(now * 30) % 2; // the end follows a moment later
  drawLight(h.mt - m.from, () => {
  g.globalAlpha = a * 0.25; beam(h.x, h.y, h.face, l, end, (10 + fl * 2) * big, GOLD); g.globalAlpha = a; beam(h.x, h.y, h.face, l, end, 6 * big, GOLD); beam(h.x, h.y, h.face, l, end, (2 + fl) * big, '#ffffff');
  const x = Math.round(h.x + h.face * l - cam), y = Math.round(end - 4); g.globalAlpha = a * 0.6; px(x - 8, y + 2, 16, 3, GOLD); g.globalAlpha = a; px(x - 4, y - 3, 8, 6, STAR); px(x - 2, y - 5 - fl, 4, 10, '#ffffff');
  const bx = Math.round(h.x + h.face * 26 - cam), by = Math.round(h.y - 23); px(bx - 4, by - 4, 8, 8, GOLD); px(bx - 3, by - 3, 6, 6, '#ffffff');
  });
}
