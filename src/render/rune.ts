// 灵阵师's floor and HUD looks (BACKLOG 47, docs/ART.md 剑士分支的技能特效): the circles (a ghost-blue rune ring, the
// kind's sign in the middle, a see-through ghost face floating in it, blinking the last seconds), the pillars of light
// 镇魂斩 sends up, and the four small rings on the HUD.
import { CIRCLE_COL, circles, type Circle } from '../logic/rune';
import { branchData } from '../logic/branch';
import { game, save } from '../logic/state';
import { clamp } from '../logic/util';
import type { PillarFx } from '../logic/types';
import { g } from './gfx';
import { cx, S } from './screen';

const GHOST = '#bcd7ff', INK = '#0b0d18';

function ellipse(x: number, y: number, rx: number, ry: number): void { g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); }

/** The kind's sign in the middle: an ice crystal, a flame, or poison bubbles. */
function sign(c: Circle, x: number, y: number): void {
  const col = CIRCLE_COL[c.kind]; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1;
  if (c.kind === 'ice') {
    g.beginPath(); for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; g.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 3.5); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 3.5); } g.stroke();
  } else if (c.kind === 'fire') {
    g.beginPath(); g.moveTo(x - 6, y + 2); g.quadraticCurveTo(x - 4, y - 4, x, y - 2); g.quadraticCurveTo(x + 4, y - 5, x + 6, y + 2); g.closePath(); g.fill();
  } else { for (const [dx, dy, r] of [[-4, 0, 2], [2, -1, 1.5], [5, 1, 1]] as const) { ellipse(x + dx, y + dy, r, r * 0.7); g.fill(); } }
}

/** A see-through ghost face floating over the circle, bobbing. */
function face(x: number, y: number, t: number): void {
  const fy = y - 12 + Math.sin(t * 2.4) * 1.5;
  g.globalAlpha *= 0.45; g.fillStyle = GHOST; ellipse(x, fy, 4, 5); g.fill();
  g.fillRect(x - 4, fy, 8, 5); for (let i = 0; i < 3; i++) g.fillRect(x - 4 + i * 3, fy + 5, 2, 2);
  g.fillStyle = INK; g.fillRect(x - 2.5, fy - 1, 1.5, 2); g.fillRect(x + 1, fy - 1, 1.5, 2); g.fillRect(x - 1, fy + 2.5, 2, 1);
}

/** Every circle on the floor layer (drawn before the actors, so they stand over it). */
export function drawCircles(cam: number): void {
  if (!circles.length) return;
  const C = branchData()?.core?.circle, t = game.atime;
  for (const c of circles) {
    if (C && c.life < C.blink && Math.floor(c.life * 8) % 2 === 0) continue; // the last seconds blink
    const x = Math.round(c.x - cam), y = Math.round(c.y), born = clamp((c.max - c.life) / 0.2, 0, 1), rx = c.rx * born, ry = c.ry * born;
    g.globalAlpha = 0.18; g.fillStyle = GHOST; ellipse(x, y, rx, ry); g.fill();
    g.globalAlpha = 0.9; g.strokeStyle = GHOST; g.lineWidth = 1.5; ellipse(x, y, rx, ry); g.stroke();
    g.lineWidth = 1; g.globalAlpha = 0.6; ellipse(x, y, rx * 0.72, ry * 0.72); g.stroke();
    // rune marks between the two rings, slowly turning
    g.globalAlpha = 0.9; g.fillStyle = GHOST;
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + t * 0.6; g.fillRect(Math.round(x + Math.cos(a) * rx * 0.86) - 1, Math.round(y + Math.sin(a) * ry * 0.86), 2, 1); }
    g.globalAlpha = 0.85; sign(c, x, y);
    g.globalAlpha = born; face(x, y, t + c.x);
    g.globalAlpha = 1;
  }
}

/** A pillar of ghost-blue light shooting up from a blown-up circle, narrowing as it fades. */
export function drawPillar(p: PillarFx, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), w = p.w * k, x = p.x - cam, top = p.y - 120 * Math.min(1, (1 - k) * 4 + 0.3);
  g.globalAlpha = 0.5 * k; g.fillStyle = p.col; g.fillRect(x - w / 2, top, w, p.y - top);
  g.globalAlpha = 0.9 * k; g.fillRect(x - w / 6, top, w / 3, p.y - top);
  g.globalAlpha = 1;
}

/** HUD: four small ghost-blue rings under the bars, lit for each circle still on the ground (only for a 灵阵师). */
export function drawCircleHud(x0: number, y0: number): void {
  const C = branchData()?.core?.circle; if (save.branch !== 'rune' || !C) return;
  for (let i = 0; i < C.max; i++) {
    const x = (x0 + i * 8) * S, y = y0 * S, lit = i < circles.length;
    cx.beginPath(); cx.ellipse(x, y, 3 * S, 2 * S, 0, 0, Math.PI * 2);
    cx.fillStyle = lit ? GHOST : 'rgba(11,8,16,.86)'; cx.fill();
    cx.lineWidth = Math.max(1, S * 0.6); cx.strokeStyle = lit ? INK : '#5a6a8a'; cx.stroke();
  }
}
