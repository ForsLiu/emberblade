// 魔法师's looks so far (BACKLOG 247, docs/ART.md M9 落地, 魔法师的技能特效): the 法杖 in hand with its crystal, how the arms hold it, the 飞弹,
// 闪现's light, the thin shield of a full crystal, the crystal on the HUD. The robe and the full 动作卡 come with BACKLOG 251.
import { game, W } from '../logic/state';
import { crystalNow } from '../logic/crystal';
import { blinkFrom } from '../logic/mage';
import { clamp } from '../logic/util';
import type { BoltProj, Hero } from '../logic/types';
import type { Pose } from './heroPose';
import { g, px } from './gfx';
import { cx, S } from './screen';

const WOOD = '#6b4a2f', WOOD_LT = '#94693f', WOOD_DK = '#4a3020', TOWER = '#4a78c8', TOWER_LT = '#8fb4ff', TOWER_DK = '#2c4a86', GOLD = '#ffd36b', GOLD_DK = '#c9a24a', STAR = '#fff6d8', INK = '#0b0d18';
/** The staff along +x from the shoulder: the hand at 9, the butt behind it, the crystal's middle this far out. */
const HEAD = 27;

/** The 法杖 along +x (the caller turns it): 24 px of wood, a cloth round the grip, a gold band, a crystal of three faces, one gold for each light. */
export function drawStaff(): void {
  px(-2, -1, 26, 2, WOOD); px(-2, -1, 26, 1, WOOD_LT); px(-3, -1, 1, 2, WOOD_DK); px(7, -1, 5, 2, '#cbbfa8'); px(8, 0, 1, 1, WOOD_DK); px(22, -2, 2, 4, GOLD_DK);
  const lit = crystalNow()?.lit ?? 0, C = (i: number, on: string, off: string): string => (lit > i ? on : off);
  px(HEAD - 3, -1, 2, 3, C(0, GOLD_DK, TOWER_DK)); px(HEAD - 2, 1, 4, 2, C(0, GOLD, TOWER_DK)); // the lower face
  px(HEAD - 2, -3, 3, 4, C(1, GOLD, TOWER)); px(HEAD - 1, -4, 2, 1, C(1, GOLD, TOWER)); // the one behind
  px(HEAD + 1, -2, 2, 3, C(2, STAR, TOWER_LT)); px(HEAD + 3, -1, 1, 1, C(2, STAR, TOWER_LT)); // the one in front
}
/** The light round the crystal while it is full (in the staff's own frame): a glow, two or three motes drifting off, the faces glinting by turns. */
export function staffLight(): void {
  const c = crystalNow(); if (!c?.full) return;
  const a = g.globalAlpha, t = game.atime, i = Math.floor(t * 6) % 3;
  g.globalAlpha = a * 0.22; px(HEAD - 5, -5, 10, 10, STAR); px(HEAD - 7, -3, 14, 6, STAR); g.globalAlpha = a;
  px(HEAD + [-2, -1, 2][i], [1, -3, -1][i], 1, 1, '#ffffff');
  for (let k = 0; k < 3; k++) { const u = (t * 0.9 + k / 3) % 1; g.globalAlpha = a * (1 - u); px(HEAD + 2 + u * 9, Math.round(Math.sin(k * 2.4 + t) * 4) - 1, 1, 1, STAR); } g.globalAlpha = a;
}
/** The full crystal's shield (in the hero's own space): a faint tower-blue arc in front; for a moment after it took a blow, breaking like glass. No outline: it is neither 霸体 nor 无敌. */
export function drawShield(): void {
  const c = crystalNow(); if (!c || (!c.full && c.sinceBroke > 0.22)) return;
  const a = g.globalAlpha, lw = g.lineWidth, u = c.full ? 0 : c.sinceBroke / 0.22; g.strokeStyle = TOWER_LT; g.fillStyle = TOWER_LT;
  if (c.full) {
    g.globalAlpha = a * (c.sinceGraze < 0.25 ? 0.55 : 0.26 + 0.06 * Math.sin(game.atime * 3)); g.lineWidth = 3; g.beginPath(); g.ellipse(6, -20, 14, 22, 0, -Math.PI / 2.6, Math.PI / 2.6); g.stroke();
    g.lineWidth = 1; g.globalAlpha = a * 0.4; g.beginPath(); g.ellipse(6, -20, 16, 24, 0, -Math.PI / 2.6, Math.PI / 2.6); g.stroke();
  } else for (let i = 0; i < 9; i++) { const q = -1.2 + i * 0.3, r = 1 + u * 0.7; g.globalAlpha = a * (1 - u) * 0.9; g.save(); g.translate(6 + Math.cos(q) * 14 * r, -20 + Math.sin(q) * 22 * r + u * u * 10); g.rotate(q + u * (i % 2 ? 3 : -3)); g.beginPath(); g.moveTo(-3, -2); g.lineTo(3, -1); g.lineTo(0, 4); g.closePath(); g.fill(); g.restore(); }
  g.lineWidth = lw; g.globalAlpha = a;
}

const ease = (t: number, a: number, b: number): number => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** The body's own poses with a staff in the right hand, until its 动作卡 (BACKLOG 251); `walk`: steps, while it walks as it shoots. */
export function magePose(h: Hero, p: Pose, walk: () => void): void {
  const s = h.state; if (s === 'idle') { p.arm = -0.95 + 0.03 * Math.sin(game.atime * 3); return; } if (s === 'walk') { p.arm = -0.8; return; } if (s === 'run') { p.arm = 2.75; return; }
  if (s === 'guard') { p.arm = -1.15; return; } if (s !== 'move' || !h.move) return;
  const k = h.mkey, t = h.mt, legs = (): void => { if (Math.abs(h.vx) + Math.abs(h.vy) > 12) walk(); else { p.legA = 4; p.legB = -4; } };
  if (k === 'atk1') { const u = ease(t, 0, 0.07), b = ease(t, 0.16, 0.3); p.crouch = 0; p.lean = 1 + u; p.arm = -1.1 + 1.05 * u - 0.45 * b; legs(); } // a jab, as at a door
  else if (k === 'atk2') { const u = ease(t, 0.02, 0.14), b = ease(t, 0.2, 0.32); p.crouch = 0; p.twist = -0.6 + 1.2 * u; p.lean = 1; p.arm = 1.25 - 1.85 * u + 0.3 * b; legs(); } // round from below
  else if (k === 'atk3') { const w = ease(t, 0, 0.12), u = ease(t, 0.15, 0.22), b = ease(t, 0.36, 0.52); p.lean = -4 * w + 9 * u - 4 * b; p.crouch = 3 * u - 2 * b; p.arm = -0.6 - 1.5 * w + 2.3 * u - 0.5 * b; p.legA = 3 + 5 * u; p.legB = -4 - 3 * u; } // both hands up over the head, down
  else if (k === 'dash') { const u = ease(t, 0.04, 0.18); p.crouch = 7 - 4 * ease(t, 0.26, 0.42); p.lean = 6; p.arm = 2.5 - 2.0 * u; p.legA = 9; p.legB = -8; }
  else if (k === 'air') { p.arm = 1.45; p.lean = 1; if (h.slammed) { p.crouch = Math.round(8 * (1 - ease(t, 0.25, 0.4))); p.legA = 6; p.legB = -5; } else { p.legA = 1; p.legB = -1; p.liftA = 2; p.liftB = 3; } }
  else if (k === 'gust') { const w = ease(t, 0, 0.06), u = ease(t, 0.07, 0.15); p.lean = -2 * w + 5 * u; p.crouch = 3 * w - 3 * u; p.arm = 0.95 + 1.5 * w - 4.1 * u; p.legA = 6; p.legB = -6; } // the butt up from the floor
  // 引星: the free hand up, then a pull down like a bell rope's; 扫光: the staff level at the hip, pushed back by it; 引力井: thrown from the wrist; 空间切割: one straight line up, held
  else if (k === 'starcall') { const w = ease(t, 0, 0.09), u = ease(t, 0.11, 0.18), b = ease(t, 0.28, 0.42); p.lean = -2 * w + 4 * u - 2 * b; p.crouch = 6 * u - 5 * b; p.arm = -1.1 - 0.5 * w + 2.1 * u - 0.6 * b; legs(); }
  else if (k === 'ray') { const u = ease(t, 0.02, 0.1), b = ease(t, 1.08, 1.18), s = t > 0.12 && t < 1.08 ? Math.sin(game.atime * 40) * 0.6 : 0; p.arm = -0.95 + 0.92 * u - 0.8 * b; p.lean = -3 * u + 3 * b + s; p.crouch = 3 * u - 3 * b; p.legA = 8; p.legB = -7; }
  else if (k === 'gravity') { const w = ease(t, 0, 0.1), u = ease(t, 0.12, 0.18), b = ease(t, 0.24, 0.42); p.lean = -2 * w + 6 * u - 3 * b; p.arm = -1.1 + 0.4 * w - 0.5 * u; p.twist = -0.4 * w + 0.9 * u - 0.5 * b; p.legA = 6; p.legB = -5; }
  else if (k === 'slit') { const u = ease(t, 0.05, 0.11), b = ease(t, 0.38, 0.44); p.arm = 1.35 - 2.5 * u + 0.2 * b; p.lean = 2 * u; p.legA = 6; p.legB = -6; }
  // 火球: the fire stirred in front, then thrown from the shoulder; 冰锥: the staff across the chest, flung outward; a 精灵: down on one knee, then drawn up out of the floor
  else if (k === 'fireball') { const w = ease(t, 0, 0.12), u = ease(t, 0.13, 0.2), b = ease(t, 0.3, 0.5); p.lean = -3 * w + 8 * u - 4 * b; p.twist = -0.5 * w + 1.1 * u - 0.5 * b; p.arm = -0.6 - 0.5 * Math.sin(w * Math.PI * 2) - 1.1 * w + 1.6 * u - 0.5 * b; p.crouch = 2 * w - 2 * u; p.legA = 4 + 4 * u; p.legB = -6; }
  else if (k === 'icicle') { const w = ease(t, 0, 0.08), u = ease(t, 0.09, 0.15), b = ease(t, 0.26, 0.44); p.twist = -0.8 * w + 1.6 * u - 0.7 * b; p.lean = -1 * w + 3 * u - 2 * b; p.arm = -1.1 + 0.9 * w + 0.2 * u + 2.2 * b; p.legA = 6; p.legB = -5; }
  else if (k === 'salamander' || k === 'iceWolf') { const w = ease(t, 0, 0.12), u = ease(t, 0.18, 0.26), b = ease(t, 0.28, 0.42); p.crouch = 9 * w - 5 * u - 3 * b; p.lean = 6 * w - 6 * u; p.arm = -1.3 - 0.2 * w; p.legA = 7 - 3 * b; p.legB = -7 + 3 * b; }
  else if (k === 'blink') { p.arm = 0; p.lean = 5; p.legA = 7; p.legB = -8; }
}

/** 闪现 (docs/ART.md): between its two ends the hero is one bright line; true: that is drawn, and nothing else of the hero. */
export function drawBlinking(h: Hero, sx: number, sy: number): boolean {
  const b = blinkFrom(h); if (!b || b.gone <= 0 || b.gone >= 1) return false;
  const x0 = Math.round(sx - (h.x - b.x) * 0.6), lo = Math.min(x0, sx), w = Math.max(10, Math.abs(sx - x0)); const f = Math.sign(sx - x0) || h.face;
  for (const [k, t, c] of [[1, 1, GOLD], [0.8, 3, GOLD], [0.6, 1, STAR], [0.45, 3, '#ffffff'], [0.2, 5, '#ffffff']] as const) px(f > 0 ? sx - w * k : lo, sy - 22 - (t >> 1), w * k, t, c); return true; // thin behind, thick where the hero is
}
/** The figure of light left where it began, until it bursts into stardust. */
export function drawBlinkGhost(cam: number): void {
  const b = blinkFrom(W.hero); if (!b || b.gone <= 0) return;
  const x = Math.round(b.x - cam), y = Math.round(b.y - b.z), a = g.globalAlpha; g.globalAlpha = a * 0.9;
  px(x - 3, y - 39, 6, 7, STAR); px(x - 5, y - 32, 10, 14, GOLD); px(x - 4, y - 31, 7, 12, STAR); px(x - 5, y - 18, 4, 18, GOLD); px(x + 1, y - 18, 4, 18, GOLD); px(x + b.face * 7 - 1, y - 38, 2, 30, GOLD); g.globalAlpha = a;
}

/** One 飞弹: a ball of star gold with a tail bent the way it came; 大飞弹 a size bigger, dropping ever smaller points of light. */
export function drawBolt(p: BoltProj, cam: number): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z), a = g.globalAlpha;
  p.was.forEach(([wx, wy, wz], i) => { if (p.big && i % 2 === 0) return; const r = p.big ? 5 - i * 0.7 : 2.4 - i * 0.35, X = Math.round(wx - cam), Y = Math.round(wy - wz), q = Math.max(1, Math.round(r)); g.globalAlpha = a * (0.8 - i * 0.12); px(X - (q >> 1), Y - (q >> 1), q, q, i < 2 ? GOLD : GOLD_DK); });
  g.globalAlpha = a;
  if (!p.big) { px(x - 2, y - 1, 4, 2, GOLD); px(x - 1, y - 2, 2, 4, GOLD); px(x - 1, y - 1, 2, 2, STAR); return; }
  const w = Math.floor(p.t * 12) % 2; g.globalAlpha = a * 0.3; px(x - 7, y - 4 - w, 14, 8 + 2 * w, GOLD_DK); px(x - 4 - w, y - 7, 8 + 2 * w, 14, GOLD_DK); g.globalAlpha = a;
  for (const [R, c] of [[5.5, GOLD], [3.5, STAR], [1.5, '#ffffff']] as const) for (let v = -Math.floor(R); v <= Math.floor(R); v++) { const u = Math.round(Math.sqrt(Math.max(0, R * R - v * v))); if (u) px(x - u, y + v, u * 2, 1, c); }
}

/** The crystal on the HUD (docs/ART.md 水晶): 9 × 11, three faces, one star gold for each light; full, four points going round it; it jumps when a graze filled it. (`x`, `y`): its middle, logical px. */
export function drawCrystalHud(x: number, y: number): { lit: number; n: number; full: boolean } | null {
  const c = crystalNow(); if (!c) return null;
  const k = c.sinceGraze < 0.3 ? 1 + 0.5 * Math.sin((c.sinceGraze / 0.3) * Math.PI) : 1, at = (u: number, v: number): [number, number] => [(x + u * k) * S, (y + v * k) * S];
  const face = (pts: [number, number][], col: string): void => { cx.fillStyle = col; cx.beginPath(); pts.forEach(([u, v], i) => { const [X, Y] = at(u, v); if (i) cx.lineTo(X, Y); else cx.moveTo(X, Y); }); cx.closePath(); cx.fill(); };
  face([[0, -6.6], [5.4, -1], [0, 6.6], [-5.4, -1]], INK);
  face([[0, 5.5], [-4.5, -1], [0, 1]], c.lit > 0 ? GOLD_DK : TOWER_DK); face([[0, -5.5], [-4.5, -1], [0, 1], [1.4, -1.6]], c.lit > 1 ? GOLD : TOWER); face([[0, -5.5], [4.5, -1], [0, 5.5], [0, 1], [1.4, -1.6]], c.lit > 2 ? STAR : TOWER_LT);
  if (c.full) for (let i = 0; i < 4; i++) { const q = game.atime * 1.6 + (i * Math.PI) / 2, [X, Y] = at(Math.cos(q) * 6.6, Math.sin(q) * 7.4); cx.fillStyle = STAR; cx.fillRect(X - 0.6 * S, Y - 0.6 * S, 1.2 * S, 1.2 * S); }
  return { lit: c.lit, n: c.n, full: c.full };
}
/** The small lozenge on a skill's cell: the full crystal pays for it. */
export function freeMark(x: number, y: number): void {
  for (const [r, c] of [[3, INK], [2.2, GOLD], [1.1, STAR]] as const) { cx.fillStyle = c; cx.beginPath(); cx.moveTo(x * S, (y - r) * S); cx.lineTo((x + r) * S, y * S); cx.lineTo(x * S, (y + r) * S); cx.lineTo((x - r) * S, y * S); cx.closePath(); cx.fill(); }
}
