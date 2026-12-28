// What an 元素师's own gear looks like at work (BACKLOG 266, docs/ART.md 套装和史诗的特效·魔法师的; the rules: logic/elementGear.ts): 天气房's wall gone up
// in a rolling bank of steam (its pieces fly as 冰锥 do: render/element.ts), a paler ring round its wider reactions; 避雷针's rod in a head, which
// shines before the bolt is down on it; 三相's thin edge of three colours round what the third skill sends out. No random number is asked for.
import { mistsNow, pinOf, reactWide, ROD_BOLT, rodBolts, allThree } from '../logic/elementGear';
import { POP, popsNow } from '../logic/reaction';
import { ROOM } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { onHead } from './clearView';
import { MARK_COL } from './elementOutfit';
import { g, px } from './gfx';

const HOT = '#f4e8dc', WARM = '#ffc890', STAR = '#fff6d8', INK = '#10142a', STONE = '#6a6a7a', STONE_LT = '#9494a4', THUNDER = MARK_COL.thunder;
const RINGS = { steam: MARK_COL.fire, shatter: MARK_COL.ice, overload: MARK_COL.thunder } as const;
const hash = (i: number, s: number): number => { const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5453; return v - Math.floor(v); };
/** A lump of whole pixels, `r` px about (x, y): three bars across one another. */
function lump(q: Path2D, x: number, y: number, r: number): void { const X = Math.round(x), Y = Math.round(y), R = Math.max(1, Math.round(r)), a = Math.round(R * 0.75), b = Math.round(R * 0.4); q.rect(X - R, Y - b, R * 2, b * 2); q.rect(X - a, Y - a, a * 2, a * 2); q.rect(X - b, Y - R, b * 2, R * 2); }

/** Under everybody: the wet strip across the room where the steam stands; a ring wider and paler round each reaction (天气房 3 件). */
export function drawGearFloor(cam: number): void {
  const a = g.globalAlpha;
  for (const c of mistsNow()) { g.globalAlpha = a * 0.16 * clamp((c.M.time - c.t) / 0.4, 0, 1); px(c.x - cam - c.r, ROOM.top, c.r * 2, ROOM.bot - ROOM.top, WARM); }
  if (reactWide() > 1) for (const p of popsNow()) { const u = p.t / POP; if (u >= 0.7) continue; g.globalAlpha = a * 0.45 * (1 - u / 0.7); g.strokeStyle = RINGS[p.k]; g.lineWidth = 1; g.beginPath(); g.ellipse(p.x - cam, p.y, p.r * (0.6 + 0.5 * Math.min(1, u * 4)), p.r * 0.35 * (0.6 + 0.5 * Math.min(1, u * 4)), 0, 0, Math.PI * 2); g.stroke(); }
  g.globalAlpha = a;
}
/** Over everybody. */
export function drawGearFx(cam: number): void {
  const a = g.globalAlpha;
  for (const c of mistsNow()) { // the whole row of it at once: thin enough to see who stands in it
    const on = clamp(c.t / 0.15, 0, 1) * clamp((c.M.time - c.t) / 0.5, 0, 1), s = Math.round(c.x) % 89, body = [new Path2D(), new Path2D()], lit = new Path2D();
    for (let i = 0; i < 26; i++) {
      const u = (c.t * (0.4 + 0.25 * hash(i, s)) + hash(i, s + 1)) % 1, x = c.x - cam + (hash(i, s + 2) * 2 - 1) * c.r * 0.85 + Math.sin(u * 5 + i) * 6, y = ROOM.top + ((ROOM.bot - ROOM.top) * (i + 0.5)) / 26 - u * 44, r = (5 + 7 * u) * Math.sin(Math.PI * Math.min(1, u + 0.15));
      if (r < 1 || onHead(x, y)) continue; lump(body[i % 3 ? 0 : 1], x, y, r); lump(lit, x - 1, y - 2, r * 0.5);
    }
    g.globalAlpha = a * on * 0.3; g.fillStyle = HOT; g.fill(body[0]); g.fillStyle = WARM; g.fill(body[1]); g.globalAlpha = a * on * 0.32; g.fillStyle = '#ffffff'; g.fill(lit);
    if (c.t < 0.14) { g.globalAlpha = a * 0.7 * (1 - c.t / 0.14); for (let i = 0; i < 9; i++) { const y = ROOM.top + ((ROOM.bot - ROOM.top) * i) / 8; px(c.x - cam - 6, y - 38, 12, 38, '#ffffff'); } } // the pillars white all at once
    g.globalAlpha = a;
  }
  for (const m of W.ents) { const p = pinOf(m); if (p && !m.dead) needle(m.x - cam, m.y - m.z - m.h, p.struck < 0.14, p.left < 1 && Math.floor(game.atime * 8) % 2 === 0); }
  for (const b of rodBolts()) {
    const t = game.atime - b.at, x = b.x - cam, y = b.y - b.top; if (t < 0.03 || t > ROD_BOLT) continue; g.globalAlpha = a * (1 - (t - 0.03) / (ROD_BOLT - 0.03)); // the rod shines first
    for (const [w, c] of [[5, THUNDER], [2, STAR]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 6; i++) { const X = x + 5 + (i === 6 ? 0 : (hash(i, b.seed) - 0.5) * 18), Y = (y * i) / 6; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); }
    g.globalAlpha = a;
  }
}
/** The rod, 12 px, stuck in slantwise at (`x`, `y`), the top of the head; over the row of ailments, its tip straw yellow. */
function needle(x: number, y: number, lit: boolean, faint: boolean): void {
  const a = g.globalAlpha, X = Math.round(x) - 1, Y = Math.round(y); if (faint) g.globalAlpha = a * 0.45;
  for (let i = 0; i < 12; i++) { const v = Y - i, u = X + (i >> 1); px(u - 1, v, 4, 1, INK); } px(X + 5, Y - 12, 3, 1, INK);
  for (let i = 0; i < 12; i++) { const v = Y - i, u = X + (i >> 1); px(u, v, 1, 1, lit ? '#ffffff' : i > 8 ? THUNDER : STONE_LT); px(u + 1, v, 1, 1, lit ? STAR : i > 8 ? THUNDER : STONE); }
  g.globalAlpha = a;
}
/** Cast `cast` is 三相's: two thin edges of three colours wound about (`x`, `y`), `rx` by `ry` px. */
export function threeEdges(cast: number, x: number, y: number, rx: number, ry: number, t: number): void {
  if (!allThree(cast)) return; const cols = [MARK_COL.fire, MARK_COL.ice, MARK_COL.thunder];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 18; i++) { const q = (i / 18) * Math.PI * 2 + (j ? -t : t) * 9, k = j ? 3 : 0; px(Math.round(x + Math.cos(q) * (rx + k)), Math.round(y + Math.sin(q) * (ry + k)), 2, 1, cols[Math.floor(i / 2 + j) % 3]); }
}
