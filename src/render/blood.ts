// 血刃's screen and floor looks (BACKLOG 46, docs/ART.md 剑士分支的技能特效): the blood-red vignette of 血怒 and the bone
// crack 裂骨斩 leaves on the ground.
import { rageTier } from '../logic/blood';
import { VH } from '../logic/consts';
import { save, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { CrackFx, Hero } from '../logic/types';
import { g } from './gfx';

const BLOOD = '#b3202a';

/** 血怒: a blood-red rim around the visible part of the buffer (`x0`, `w`), faint below half HP, thick below a quarter. */
export function drawRageVignette(x0: number, w: number): void {
  const tier = rageTier(W.hero); if (!tier) return;
  const a = tier > 1 ? 0.55 : 0.28, cx = x0 + w / 2, cy = VH / 2, r = Math.hypot(w, VH) / 2;
  const grd = g.createRadialGradient(cx, cy, r * (tier > 1 ? 0.45 : 0.6), cx, cy, r);
  grd.addColorStop(0, 'rgba(179,32,42,0)'); grd.addColorStop(1, `rgba(179,32,42,${a})`);
  g.fillStyle = grd; g.fillRect(x0, 0, w, VH);
}

/** A jagged blood-red crack across the floor, fading out. */
export function drawCrack(p: CrackFx, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), x = Math.round(p.x - cam), y = Math.round(p.y);
  g.globalAlpha = k; g.strokeStyle = BLOOD; g.lineWidth = 2; g.beginPath();
  const pts: [number, number][] = [[-16, 1], [-9, -2], [-3, 2], [3, -1], [9, 3], [16, 0]];
  pts.forEach(([dx, dy], i) => (i ? g.lineTo(x + dx * p.face, y + dy) : g.moveTo(x + dx * p.face, y + dy))); g.stroke();
  g.lineWidth = 1; g.beginPath(); g.moveTo(x - 3 * p.face, y + 2); g.lineTo(x - 6 * p.face, y + 6); g.moveTo(x + 9 * p.face, y + 3); g.lineTo(x + 12 * p.face, y - 3); g.stroke();
  g.globalAlpha = 1;
}

/** 饮血突进: the hero stretches into a blood-red afterimage while lunging; drawn before the hero and its status outline (not part of the body). */
export function drawBloodTrail(h: Hero, sx: number, sy: number): void {
  if (save.branch !== 'blood' || h.state !== 'move' || h.mkey !== 'W' || !h.move?.lunge || h.mt > h.move.lunge[1]) return;
  const a0 = g.globalAlpha;
  for (let i = 3; i >= 1; i--) {
    const x = Math.round(sx - h.face * i * 8); g.globalAlpha = a0 * 0.12 * (4 - i); g.fillStyle = BLOOD;
    g.fillRect(x - 3, sy - 37, 7, 8); g.fillRect(x - 5, sy - 28, 10, 15); g.fillRect(x - 4, sy - 13, 8, 12);
  }
  g.globalAlpha = a0;
}
