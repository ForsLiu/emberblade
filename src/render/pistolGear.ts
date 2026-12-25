// 双枪客's own gear, as it looks (BACKLOG 223, docs/ART.md 套装和史诗的特效 枪手的): 六响's big bullet, 回头客's coming back, 赌徒's
// chip. No outline: none of it is a state of an actor.
import { ammoCol } from '../logic/ammo';
import { W } from '../logic/state';
import type { ComeBack } from '../logic/data';
import type { GunFx, WaveProj } from '../logic/types';
import { g, px } from './gfx';

const STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#b08d57', INK = '#141a2e', RED = '#c8455a', IVORY = '#efe3c8';

/** 六响's: a star-gold bullet as big as a head, its nose round, a tail all the way back to where it was fired, a rim in the colour of the kind loaded. */
export function drawSix(p: WaveProj, sx: number): void {
  const y = Math.round(p.y - p.z), f = p.face, a = g.globalAlpha, col = ammoCol(p.ammo?.[0]) ?? GOLD, L = Math.round(Math.abs(p.vx) * p.t), at = (d: number, w: number): number => (f > 0 ? sx - d - w : sx + d);
  g.globalAlpha = a * 0.28; px(at(8, L), y - 4, L, 8, GOLD); g.globalAlpha = a * 0.6; px(at(8, L), y - 1, L, 3, GOLD); g.globalAlpha = a * 0.9; px(at(8, Math.round(L * 0.5)), y, Math.round(L * 0.5), 1, STAR); g.globalAlpha = a;
  px(at(1, 13), y - 7, 13, 14, col); px(at(-2, 3), y - 5, 3, 10, col); px(at(-4, 2), y - 3, 2, 6, col);
  px(at(2, 11), y - 6, 11, 12, GOLD); px(at(-1, 3), y - 4, 3, 8, GOLD); px(at(-3, 2), y - 2, 2, 4, GOLD); px(at(3, 7), y - 4, 7, 3, STAR); px(at(-1, 3), y - 2, 3, 3, '#ffffff'); px(at(11, 2), y - 6, 2, 12, GOLD_DK);
}
/** 回头客's: a turn on the spot, a ring of dark gold; then home, bobbing, an arc of dark gold behind it. */
export function drawHome(p: WaveProj, sx: number): void {
  const turn = (W.D.epics.comeBack as ComeBack).turn, a = g.globalAlpha, y = Math.round(p.y - p.z);
  if (p.t < turn) { const u = p.t / turn, s = p.face; g.strokeStyle = GOLD_DK; g.lineWidth = 2; g.beginPath(); g.arc(sx - s * 5, y - 5, 6, s > 0 ? Math.PI * 0.5 : Math.PI * 0.5, Math.PI * (0.5 + (s > 0 ? 1.6 : -1.6) * u), s < 0); g.stroke(); px(sx - 1, y - 1, 3, 2, STAR); return; }
  const v = Math.hypot(p.vx, p.vy ?? 0) || 1, ux = p.vx / v, uy = (p.vy ?? 0) / v, at = (d: number): number => Math.sin(((p.t - turn) * 7 - d * 0.045)) * 5;
  for (let i = 6; i >= 1; i--) { const d = i * 4; g.globalAlpha = a * (1 - i / 8); px(sx - Math.round(ux * d) - 2, y - Math.round(uy * d + at(d)) - 1, 4, 2, i % 2 ? GOLD_DK : GOLD); }
  g.globalAlpha = a; const h = y - Math.round(at(0)); px(sx - 3, h - 1, 6, 3, GOLD); px(sx - 1, h - 1, 3, 2, STAR);
}
/** 赌徒 3 件: a chip turning over as it falls: its face, then its edge. */
export function drawChip(p: GunFx, x: number, y: number): void {
  x = Math.round(x); y = Math.round(y); if (p.life < 0.15 && Math.floor(p.life * 40) % 2) return;
  const k = Math.abs(Math.cos((p.max - p.life) * 11)), h = Math.max(1, Math.round(k * 6)); g.save(); g.translate(x, y); g.scale(1.5, 1.5); g.translate(-x, -y); /* a phone has to show it (playtest 223) */ px(x - 7, y - h - 1, 14, h * 2 + 2, INK); px(x - 5, y - h - 2, 10, h * 2 + 4, INK);
  px(x - 6, y - h, 12, h * 2, p.col); px(x - 4, y - h - 1, 8, h * 2 + 2, p.col); if (h < 3) { px(x - 6, y, 12, 1, IVORY); g.restore(); return; }
  for (const [u, v] of [[-6, 0], [5, 0], [0, -h - 1], [0, h]] as const) px(x + u - (u ? 0 : 1), y + v - (v ? 0 : 1), u ? 1 : 3, v ? 1 : 3, IVORY); px(x - 3, y - h + 2, 6, h * 2 - 4, IVORY); px(x - 1, y - 1, 2, 2, RED); g.restore();
}
