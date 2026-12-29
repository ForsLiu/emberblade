// What an 元素师's own gear looks like at work (BACKLOG 266, docs/ART.md 套装和史诗的特效·魔法师的; the rules: logic/elementGear.ts): 天气房's wall gone up
// in a rolling bank of steam (its pieces fly as 冰锥 do: render/element.ts), a paler ring round its wider reactions; 避雷针's rod in a head, which
// shines before the bolt is down on it; 三相's thin edge of three colours round what the third skill sends out. No random number is asked for.
import { mistsNow, pinOf, reactWide, ROD_BOLT, rodBolts, allThree } from '../logic/elementGear';
import { POP, popsNow } from '../logic/reaction';
import { ROOM } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { flyLift } from '../logic/fx';
import { leapDip } from '../logic/hudDodge';
import type { Mon } from '../logic/types';
import { onHead } from './clearView';
import { MARK_COL } from './elementOutfit';
import { g, px } from './gfx';
import { stamp } from './stamp';

const HOT = '#f4e8dc', WARM = '#ffc890', STAR = '#fff6d8', INK = '#10142a', STONE = '#6a6a7a', STONE_LT = '#9494a4', THUNDER = MARK_COL.thunder;
const RINGS = { steam: MARK_COL.fire, shatter: MARK_COL.ice, overload: MARK_COL.thunder } as const;
const hash = (i: number, s: number): number => { const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5453; return v - Math.floor(v); };
/** A lump of whole pixels, `r` px about (x, y): three bars across one another. */
function lump(q: Path2D, x: number, y: number, r: number): void { const X = Math.round(x), Y = Math.round(y), R = Math.max(1, Math.round(r)), a = Math.round(R * 0.75), b = Math.round(R * 0.4); q.rect(X - R, Y - b, R * 2, b * 2); q.rect(X - a, Y - a, a * 2, a * 2); q.rect(X - b, Y - R, b * 2, R * 2); }

/** Under everybody: the wet strip across the room where the steam stands; a ring wider and paler round each reaction (天气房 3 件). */
export function drawGearFloor(cam: number): void {
  const a = g.globalAlpha;
  for (const c of mistsNow()) { g.globalAlpha = a * 0.09 * clamp((c.M.time - c.t) / 0.4, 0, 1); g.fillStyle = WARM; for (const k of [1, 0.75]) { g.beginPath(); g.ellipse(c.x - cam, (ROOM.top + ROOM.bot) / 2, c.r * 1.15 * k, (ROOM.bot - ROOM.top) * 0.56 * k, 0, 0, Math.PI * 2); g.fill(); } }
  if (reactWide() > 1) for (const p of popsNow()) { const u = p.t / POP; if (u >= 0.7 || p.n > 2) continue; /* a whole row of them is a tangle (playtest 266) */ g.globalAlpha = a * 0.3 * (1 - u / 0.7); g.strokeStyle = RINGS[p.k]; g.lineWidth = 1; g.beginPath(); g.ellipse(p.x - cam, p.y, p.r * (0.6 + 0.5 * Math.min(1, u * 4)), p.r * 0.35 * (0.6 + 0.5 * Math.min(1, u * 4)), 0, 0, Math.PI * 2); g.stroke(); }
  g.globalAlpha = a;
}
/** Over everybody. */
export function drawGearFx(cam: number): void {
  const a = g.globalAlpha;
  const winding = mistsNow().length ? W.ents.filter((m) => m.state === 'wind' && !m.dead).map((m) => [m.x - cam, feetY(m), m.w / 2 + 6, m.h + 4] as const) : []; // a blow on its way is seen through it
  for (const c of mistsNow()) { // the whole row of it at once: thin enough to see who stands in it
    const on = clamp(c.t / 0.15, 0, 1) * clamp((c.M.time - c.t) / 0.5, 0, 1), s = Math.round(c.x) % 89, body = [new Path2D(), new Path2D()], lit = new Path2D();
    for (let i = 0; i < 26; i++) {
      const u = (c.t * (0.4 + 0.25 * hash(i, s)) + hash(i, s + 1)) % 1, x = c.x - cam + (hash(i, s + 2) * 2 - 1) * c.r * 0.85 + Math.sin(u * 5 + i) * 6, y = ROOM.top + ((ROOM.bot - ROOM.top) * (i + 0.5)) / 26 - u * 44, r = (5 + 7 * u) * Math.sin(Math.PI * Math.min(1, u + 0.15));
      if (r < 1 || onHead(x, y) || winding.some(([X, Y, w, h]) => Math.abs(x - X) < w + r && y - r < Y && y + r > Y - h)) continue; lump(body[i % 3 ? 0 : 1], x, y, r); lump(lit, x - 1, y - 2, r * 0.5);
    }
    g.globalAlpha = a * on * 0.3; g.fillStyle = HOT; g.fill(body[0]); g.fillStyle = WARM; g.fill(body[1]); g.globalAlpha = a * on * 0.32; g.fillStyle = '#ffffff'; g.fill(lit);
    if (c.t < 0.14) { g.globalAlpha = a * 0.7 * (1 - c.t / 0.14); g.fillStyle = '#ffffff'; const q = new Path2D(); for (let i = 0; i < 9; i++) { const y = ROOM.top + ((ROOM.bot - ROOM.top) * i) / 8, x = c.wall - cam + (i % 2 ? 4 : -4), tall = i % 2 ? 26 : 40; q.moveTo(x - 6, y); q.lineTo(x - 4, y - tall * 0.8); q.lineTo(x + 1, y - tall); q.lineTo(x + 5, y - tall * 0.7); q.lineTo(x + 6, y); q.closePath(); } g.fill(q); } // the pillars white all at once
    g.globalAlpha = a;
  }
  for (const m of W.ents) { const p = pinOf(m); if (p && !m.dead) needle(m.x - cam, feetY(m) - m.h, p.struck < 0.14, p.left < 1 && Math.floor(game.atime * 8) % 2 === 0); }
  const lit = new Map<number, Path2D>(); // all that came down at one moment are one stroke
  for (const b of rodBolts()) {
    const t = game.atime - b.at, x = b.x - cam, y = b.y - b.top; if (t < 0.03 || t > ROD_BOLT) continue; const q = lit.get(b.at) ?? new Path2D(); lit.set(b.at, q); // the rod shines first
    const X = x + 5, Y = y - 2; for (let i = 0; i <= 5; i++) { const v = Y - 58 + (58 * i) / 5, u = X + (i === 5 ? 0 : (i % 2 ? 4 : -4) + (hash(i, b.seed) - 0.5) * 3); if (i) q.lineTo(u, v); else q.moveTo(u, v); } // called down by the rod: short, thin, out of the air over it (雷击's comes from the top of the picture, thick, and forks)
    for (const [dx, dy] of [[-9, -3], [9, -3], [-6, 5], [7, 5]]) { q.moveTo(X + dx * 0.4, Y + dy * 0.4); q.lineTo(X + dx, Y + dy); } // and a burr of light at its tip
  }
  for (const [at, q] of lit) { g.globalAlpha = a * (1 - (game.atime - at - 0.03) / (ROD_BOLT - 0.03)); for (const [w, c] of [[3, THUNDER], [1, STAR]] as const) { g.strokeStyle = c; g.lineWidth = w; g.stroke(q); } }
  g.globalAlpha = a;
}
/** Where `m`'s feet are drawn (render/scene.ts): up with one that flies or is held. */
const feetY = (m: Mon): number => m.y - m.z - (m.held ?? 0) - flyLift(m) + leapDip(m);
/** The rod, 12 px, stuck in slantwise at (`x`, `y`), the top of the head, its tip straw yellow; the row of ailments is over it. Painted once (render/stamp.ts). */
function needle(x: number, y: number, lit: boolean, faint: boolean): void {
  g.save(); g.translate(Math.round(x) - 1, Math.round(y)); if (faint) g.globalAlpha *= 0.45;
  stamp(lit ? 'rodLit' : 'rod', 'kept', [-2, -14, 12, 16], () => {
    for (let i = 0; i < 12; i++) px((i >> 1) - 1, -i, 4, 1, INK); px(5, -12, 3, 1, INK);
    for (let i = 0; i < 12; i++) { px(i >> 1, -i, 1, 1, lit ? '#ffffff' : i > 8 ? THUNDER : STONE_LT); px((i >> 1) + 1, -i, 1, 1, lit ? STAR : i > 8 ? THUNDER : STONE); }
  }); g.restore();
}
/** Cast `cast` is 三相's: two thin edges of three colours wound about (`x`, `y`), `rx` by `ry` px. */
export function threeEdges(cast: number, x: number, y: number, rx: number, ry: number, t: number): void {
  if (!allThree(cast)) return; const cols = [MARK_COL.fire, MARK_COL.ice, MARK_COL.thunder];
  const n = rx > 40 ? 54 : 18; for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const q = (i / n) * Math.PI * 2 + (j ? -t : t) * 9, k = j ? 3 : 0; px(Math.round(x + Math.cos(q) * (rx + k)), Math.round(y + Math.sin(q) * (ry + k)), rx > 40 ? 4 : 2, rx > 40 ? 2 : 1, cols[Math.floor(i / 2 + j) % 3]); }
}
