// The hero sprite: an original pixel swordsman drawn in code, posed from the state machine.
import { game, save } from '../logic/state';
import { rageTier } from '../logic/blood';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { g, px } from './gfx';

interface Pose { lean: number; bob: number; crouch: number; legA: number; legB: number; arm: number; rot: number; spin: boolean; speed: number }
/** Sword arm angle [wind-up, follow-through] per move. */
const SW: Record<string, [number, number]> = { Q: [-2.6, 1.3], W: [0.2, 0.2], atk1: [-1.7, 0.9], atk2: [1.3, -1.1], atk3: [-2.3, 1.3], dash: [0.05, 0.05], air: [-0.8, 1.9], A: [1.6, -1.95], F: [1.1, -0.7], S: [-2.4, 1.4], back: [1.3, 1.3], D: [0, 0] };

function heroPose(h: Hero): Pose {
  const t = game.atime, p: Pose = { lean: 0, bob: 0, crouch: 0, legA: 0, legB: 0, arm: 0.95, rot: 0, spin: false, speed: Math.abs(h.vx) / 60 }, s = h.state;
  if (s === 'idle') { p.bob = Math.sin(t * 3) > 0.3 ? -1 : 0; p.arm = 0.95 + Math.sin(t * 3) * 0.04; }
  else if (s === 'walk') { const c = h.anim * 10; p.legA = Math.sin(c) * 4; p.legB = -p.legA; p.bob = Math.abs(Math.sin(c)) > 0.7 ? -1 : 0; p.arm = 1.0; }
  else if (s === 'run') { const c = h.anim * 15; p.legA = Math.sin(c) * 6; p.legB = -p.legA; p.lean = 3; p.bob = Math.abs(Math.sin(c)) > 0.7 ? -1 : 0; p.arm = 2.6; }
  else if (s === 'jump') { p.legA = 3; p.legB = -2; p.crouch = -1; p.arm = h.vz > 0 ? -0.5 : 0.5; }
  else if (s === 'move' && h.move) {
    const d = h.move, k = h.mkey, tt = h.mt;
    const sw = SW[k as string] || [0.9, 0.9];
    const ht = d.hits && d.hits[0] ? d.hits[0].t : d.wave ? d.wave.t : 0.1;
    if (k === 'S') { p.arm = h.slammed ? sw[1] : sw[0]; p.crouch = h.slammed ? 3 : 0; }
    else { const u = clamp((tt - (ht - 0.05)) / 0.09, 0, 1); p.arm = sw[0] + (sw[1] - sw[0]) * u; }
    p.lean = k === 'dash' ? 5 : k === 'back' ? -4 : (k === 'atk3' && tt > ht) ? 3 : 2;
    if (k === 'atk3' && tt > ht && tt < ht + 0.2) p.crouch = 2;
    if (k === 'back') { p.legA = -3; p.legB = 3; }
    if (k === 'air') { p.legA = 3; p.legB = -2; }
    if (k === 'D') p.spin = true;
  }
  else if (s === 'hurt') { p.lean = -3; p.arm = 1.7; }
  else if (s === 'air') { p.rot = -0.6 - clamp(-h.vz / 400, -0.6, 0.9); p.arm = 2.2; }
  else if (s === 'down' || s === 'dead') { p.rot = -Math.PI / 2; p.arm = 0.2; }
  else if (s === 'getup') { p.rot = -0.6; p.crouch = 3; }
  return p;
}
function leg(x: number, by: number, stride: number, c: string): void { px(x, -13 + by * 0.5, 4, 7, c); px(x + stride * 0.35, -7, 4, 6, c); px(x + stride * 0.35 - 1, -2, 6, 2, '#5a3a2a'); }
function sword(x: number, y: number, a: number, jagged = false): void {
  g.save(); g.translate(x, y); g.rotate(a);
  px(0, -1.5, 8, 3, '#2e2440'); px(7, -2, 3, 4, '#f0c09a'); px(9, -4, 2, 8, '#e0b04a');
  if (jagged) {
    // 血刃's jagged greatsword (docs/ART.md M3 落地): a row of teeth on the back, a blood-red groove along the blade
    px(11, -2, 26, 4, '#b9bcc6'); for (let i = 0; i < 6; i++) px(13 + i * 4, -4, 2, 2, '#b9bcc6');
    px(12, 0, 23, 1, BLOOD); px(11, 1, 26, 1, '#7d808c'); px(37, -1, 2, 2, '#b9bcc6');
  } else { px(11, -2, 26, 4, '#d9dee8'); px(11, -2, 26, 1, '#ffffff'); px(11, 1, 26, 1, '#ff8a3d'); px(37, -1, 2, 2, '#ffffff'); }
  g.restore();
}
const BLOOD = '#b3202a', WINE = '#6e1a2a', INDIGO = '#232a4a';
/** 血刃's torn cloak behind the shoulders: deep indigo lined with wine red, a jagged hem that sways. */
function cloak(L: number, by: number, t: number, speed: number): void {
  const sw = Math.round(Math.sin(t * 4) + speed * 0.6);
  px(-9 + L * 0.3, -28 + by, 6, 13, INDIGO); px(-9 + L * 0.3, -28 + by, 1, 13, WINE);
  for (let i = 0; i < 3; i++) px(-10 - sw + i * 2 + L * 0.3, -15 + by, 2, 2 + ((i + 1) % 2) * 2, i === 1 ? WINE : INDIGO);
}
export function drawHero(h: Hero, sx: number, sy: number): void {
  const p = heroPose(h), t = game.atime, by = Math.round(p.bob + p.crouch), L = p.lean, blood = save.branch === 'blood', rage = blood ? rageTier(h) : 0;
  // 饮血突进 (BACKLOG 46): the hero stretches into a blood-red afterimage while lunging
  if (blood && h.state === 'move' && h.mkey === 'W' && h.move?.lunge && h.mt <= h.move.lunge[1]) for (let i = 3; i >= 1; i--) { const x = sx - h.face * i * 8; g.globalAlpha = 0.12 * (4 - i); px(x - 3, sy - 37, 7, 8, BLOOD); px(x - 5, sy - 28, 10, 15, BLOOD); px(x - 4, sy - 13, 8, 12, BLOOD); } g.globalAlpha = 1;
  g.save(); g.translate(sx, sy); g.scale(h.face, 1);
  if (p.rot) { g.translate(0, -6); g.rotate(p.rot); g.translate(0, 6); }
  for (let i = 0; i < 7; i++) { const xx = -3 - i * 2.6 - p.speed * i * 0.4 + L * 0.4, yy = -29 + by + Math.sin(t * 10 - i * 0.9) * (0.6 + i * 0.4) + i * 0.7; px(xx, yy, 3, 2, i < 3 ? '#ff7a2a' : i < 5 ? '#e8551f' : '#b83c18'); }
  if (blood) cloak(L, by, t, p.speed);
  leg(-3 + p.legB * 0.4, by, p.legB, '#16121f');
  px(-6 + L * 0.5, -26 + by, 3, 9, '#251c33');
  px(-7 + L * 0.3, -17 + by, 5, 9, '#271d36');
  px(-5 + L * 0.5, -28 + by, 10, 15, '#2e2440'); px(-5 + L * 0.5, -28 + by, 10, 2, '#463a5e'); px(1 + L * 0.5, -27 + by, 2, 13, '#ffb347');
  px(-5 + L * 0.5, -15 + by, 10, 2, '#6b3f2a'); px(L * 0.5, -15 + by, 2, 2, '#ffd27a');
  leg(1 + p.legA * 0.4, by, p.legA, '#1d1828');
  const hx = -3 + L, hy = -37 + by;
  px(hx, hy, 8, 8, '#f0c09a'); px(hx, hy + 6, 8, 2, '#d39a74'); px(hx + 5, hy + 3, 1, 2, rage ? BLOOD : '#20141a');
  // 血怒: the eyes glow blood red (docs/ART.md); the far eye shows as a second dot, brighter in the deeper tier
  if (rage) { px(hx + 7, hy + 3, 1, 2, BLOOD); g.globalAlpha = rage > 1 ? 0.6 : 0.35; px(hx + 4, hy + 3, 1, 2, BLOOD); px(hx + 8, hy + 3, 1, 2, BLOOD); g.globalAlpha = 1; }
  px(hx - 1, hy - 2, 9, 3, '#e9e3da'); px(hx - 2, hy, 3, 5, '#e9e3da'); px(hx + 5, hy - 3, 3, 2, '#e9e3da'); px(hx + 1, hy - 4, 3, 2, '#e9e3da'); px(hx - 3, hy + 1, 2, 4, '#b9b0a6');
  px(hx - 1, hy + 8, 9, 3, '#ff6a2a');
  px(1 + L * 0.6, -29 + by, 6, 4, '#8a8f9c'); px(1 + L * 0.6, -29 + by, 6, 1, '#c9ced8');
  // 血刃: a blood-red bandage down the right (sword) arm with two or three glowing rune dots
  if (blood) { px(2 + L * 0.6, -25 + by, 4, 6, BLOOD); px(2 + L * 0.6, -23 + by, 4, 1, WINE); const lit = rage ? '#fff6d8' : '#e8551f'; px(3 + L * 0.6, -24 + by, 1, 1, lit); px(4 + L * 0.6, -21 + by, 1, 1, lit); }
  if (p.spin) { const a = t * 22; g.globalAlpha *= 0.35; sword(3 + L * 0.6, -26 + by, a - 0.9, blood); sword(3 + L * 0.6, -26 + by, a - 0.45, blood); g.globalAlpha = Math.min(1, g.globalAlpha / 0.35); sword(3 + L * 0.6, -26 + by, a, blood); }
  else sword(3 + L * 0.6, -26 + by, p.arm, blood);
  g.restore();
}
