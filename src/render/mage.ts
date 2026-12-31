// 魔法师's looks so far (BACKLOG 247, docs/ART.md M9 落地, 魔法师的技能特效): the 法杖 in hand with its crystal, how the arms hold it, the 飞弹,
// 闪现's light, the thin shield of a full crystal, the crystal on the HUD. The robe is mageOutfit.ts, how he moves staffCards.ts (BACKLOG 251).
import { boltEcho, halfMark } from './chronoGear';
import { game, W } from '../logic/state';
import { crystalNow } from '../logic/crystal';
import { blinkFrom } from '../logic/mage';
import type { BoltProj, Hero } from '../logic/types';
import { g, px, setShades, shadesNow } from './gfx';
import { heroPose } from './heroPose';
import { drawHero } from './heroSprite';
import { STAFF } from './staffCards';
import { drawEpicStaff } from './epicStaffs';
import { MARK_COL } from './elementOutfit';
import { heldAt } from './swordArm';
import { FLAT, pose } from './swordCards';
import { cx, S } from './screen';

const WOOD = '#6b4a2f', WOOD_LT = '#94693f', WOOD_DK = '#4a3020', TOWER = '#4a78c8', TOWER_LT = '#8fb4ff', TOWER_DK = '#2d3f7c', GOLD = '#ffd36b', GOLD_DK = '#b08d57', STAR = '#fff6d8', INK = '#0b0d18';
/** The staff along +x from the shoulder: the hand at 9, the butt behind it, the crystal's middle this far out. */
export const HEAD = 27;

/** The 法杖 along +x (the caller turns it): 24 px of wood, a cloth round the grip, a gold band, a crystal of three faces, one gold for each light. */
export function drawStaff(): void {
  if (drawEpicStaff()) return; // a 史诗 (BACKLOG 257)
  px(-2, -1, 26, 2, WOOD); px(-2, -1, 26, 1, WOOD_LT); px(-3, -1, 1, 2, WOOD_DK); px(7, -1, 5, 2, '#cfc8cc'); px(8, 0, 1, 1, WOOD_DK); px(22, -2, 2, 4, GOLD_DK);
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

/** 闪现 (docs/ART.md): between its two ends the hero is one bright line; true: that is drawn, and nothing else of the hero. */
export function drawBlinking(h: Hero, sx: number, sy: number): boolean {
  const b = blinkFrom(h); if (!b || b.gone <= 0 || b.gone >= 1) return false;
  const x0 = Math.round(sx - (h.x - b.x) * 0.6), lo = Math.min(x0, sx), w = Math.max(10, Math.abs(sx - x0)); const f = Math.sign(sx - x0) || h.face;
  for (const [k, t, c] of [[1, 1, GOLD], [0.8, 3, GOLD], [0.6, 1, STAR], [0.45, 3, '#ffffff'], [0.2, 5, '#ffffff']] as const) px(f > 0 ? sx - w * k : lo, sy - 22 - (t >> 1), w * k, t, c); return true; // thin behind, thick where the hero is
}
/** How it stood as it went. */
const GONE = pose('握11,-22 竖-1.1 倾3 沉1 扭0.3 腿9/-8 手-10,-24');
/** All of the hero in light: dark cloth gold, the pale parts nearly white. */
const LIGHT = (c: string): string => { const n = parseInt(c.slice(1), 16), l = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; return l > 0.62 ? '#fffaf0' : l > 0.36 ? STAR : l > 0.2 ? '#ffe9b0' : l > 0.11 ? GOLD : '#e0b050'; };
const ghost = { is: {} as object, cast: -1 };
/** The figure of light left where it began, the hero's own outline in light, until it bursts into stardust. */
export function drawBlinkGhost(cam: number): void {
  const h = W.hero, b = blinkFrom(h); if (!h || !b || b.gone <= 0) return; if (ghost.cast !== h.cast) Object.assign(ghost, { is: {}, cast: h.cast });
  const was = shadesNow(); setShades(LIGHT);
  try { drawHero({ ...h, face: b.face, state: 'idle', move: null, mkey: null, flash: 0 }, Math.round(b.x - cam), Math.round(b.y - b.z), undefined, { pose: { lean: 3, bob: 0, crouch: 1, legA: 9, legB: -8, arm: 0, rot: 0, spin: false, speed: 1, twist: 0.3, far: GONE.far, cut: GONE, reach: FLAT }, hand: 'great', scarf: true, of: ghost.is }, true); } finally { setShades(was); }
}
/** 擦过去: for a moment a ring of stardust thrown off the head of the staff, a star where it is; of a hero rolled up, off the middle of him. Drawn once he is done (render/scene.ts): his 无敌 outline takes none of it in, his head shows through it. */
export function drawGraze(h: Hero, sx: number, sy: number): void {
  const c = crystalNow(); if (!c || c.sinceGraze >= GRAZE) return; const p = heroPose(h), s = p.ball ? null : heldAt(p, STAFF.head), x = Math.round(sx + h.face * (s ? s.hand[0] + Math.cos(s.angle) * STAFF.head : 2)), y = Math.round(sy + (s ? s.hand[1] + Math.sin(s.angle) * STAFF.head : -8)), u = c.sinceGraze / GRAZE, a = g.globalAlpha, r = (s ? 7 : 19) + (s ? 27 : 17) * (1 - (1 - u) ** 2), k = 1 - u * u; // (rolled up, it opens round him: he is never under it)
  g.globalAlpha = a * k * 0.9; g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, r * 0.8, r * 0.8, 0, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 16; i++) { const q = i * Math.PI / 8 + u * 2.2, d = r * (i % 2 ? 1 : 1.25), s = i % 4 ? 2 : 3; g.globalAlpha = a * k; px(x + Math.cos(q) * d - 1, y + Math.sin(q) * d - 1, s, s, i % 3 ? STAR : GOLD); }
  const l = Math.round(13 * (1 - u)); if (l > 0 && s) { px(x - l, y - 1, l * 2 + 1, 2, STAR); px(x - 1, y - l, 2, l * 2 + 1, STAR); px(x - 2, y - 2, 5, 5, '#ffffff'); } g.globalAlpha = a;
}
const GRAZE = 0.36;

/** One 飞弹: a ball of star gold with a tail bent the way it came; 大飞弹 a size bigger, dropping ever smaller points of light. */
export function drawBolt(p: BoltProj, cam: number): void {
  const out = Math.max(0, 1 - p.t / 0.09), x = Math.round(p.x - cam + Math.cos(p.dir) * 16 * out), y = Math.round(p.y - p.z + (p.big ? 9 : 5) * out), a = g.globalAlpha, col = p.mark ? MARK_COL[p.mark] : null; boltEcho(p, cam); halfMark(p, x, y); /* BACKLOG 268 */ // off the crystal, which is further out than the shot begins; `col`: 元素师's colour round a heart of star gold (BACKLOG 252)
  p.was.forEach(([wx, wy, wz], i) => { if (p.big && i % 2 === 0) return; const r = p.big ? 7.5 - i * 0.9 : 2.4 - i * 0.35, X = Math.round(wx - cam), Y = Math.round(wy - wz), q = Math.max(1, Math.round(r)); g.globalAlpha = a * (0.8 - i * 0.12); px(X - (q >> 1), Y - (q >> 1), q, q, col ?? (i < 2 ? GOLD : GOLD_DK)); });
  const z1 = p.was[5], z0 = p.was[4]; if (p.big && z1) for (const k of [2, 4]) { g.globalAlpha = a * (0.32 - k * 0.05); px(Math.round(z1[0] + (z1[0] - z0[0]) * k - cam) - 1, Math.round(z1[1] - z1[2] - (z1[2] - z0[2]) * k) - 1, 3 - k / 2, 3 - k / 2, col ?? GOLD_DK); } // two more links of its tail, farther out than it is remembered (BACKLOG 308)
  g.globalAlpha = a;
  if (col && !p.big) { px(x - 3, y - 2, 6, 4, col); px(x - 2, y - 3, 4, 6, col); }
  if (!p.big) { px(x - 2, y - 1, 4, 2, GOLD); px(x - 1, y - 2, 2, 4, GOLD); px(x - 1, y - 1, 2, 2, STAR); return; }
  const w = Math.floor(p.t * 12) % 2; g.globalAlpha = a * (col ? 0.75 : 0.3); px(x - 7, y - 4 - w, 14, 8 + 2 * w, col ?? GOLD_DK); px(x - 4 - w, y - 7, 8 + 2 * w, 14, col ?? GOLD_DK); g.globalAlpha = a;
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
