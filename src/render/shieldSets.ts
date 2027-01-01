// The 通用防具套 on a 骑士 (BACKLOG 327, docs/ART.md 套装和史诗的特效·骑士; the rules: logic/shieldSets.ts): 巡夜者's light running along the crack like a burning fuse, each one higher; 灰烬's ash
// drawn out behind him in a band; 黄铜's three small kegs on the face of the shield, one the less with each blast. (晨曦's pillar: render/setForms.ts.)
import { boomsNow, kegNow, SEAM_FADE, seamAt, seamsNow, type KegMove } from '../logic/shieldSets';
import { finishOf, setFxOf } from '../logic/setMoves';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { INK_LINE } from './figure';
import { g, px } from './gfx';

const STAR = '#fff6d8', WARM = '#ffe9b0', GOLD = '#ffd36b', BRASS = '#c9a24a', BRASS_DK = '#7a5a22', ASH = ['#efe3c8', '#b9b0a0', '#7a7a8c'] as const;
/** How high the light of each press stands, px; how far apart its tongues are. */
const TALL = [38, 56] as const, STEP = 8;
/** s each tongue burns. */
const BURN = 0.24;
/** On the floor: the glow in the crack; the band of ash behind his feet; a keg's ring. */
export function drawShieldSetFloor(cam: number): void {
  for (const q of seamsNow()) { const fade = 1 - clamp((q.age - q.grow) / SEAM_FADE, 0, 1), far = seamAt(q); for (let d = q.from, i = 0; d < far; d += 6, i++) { const w = Math.min(6, far - d), x = Math.round(q.x - cam + (q.face > 0 ? q.face * d : q.face * d - w)), y = Math.round(q.y + 2 * Math.sin(i * 1.3)); g.globalAlpha = 0.35 * fade; px(x, y - 4, w, 8, GOLD); g.globalAlpha = 0.9 * fade; px(x, y - 1, w, 2, WARM); } }
  const h = W.hero; if (h && h.state === 'move' && h.mkey === 'swath' && finishOf('swath') && !setFxOf(h.move)) { // going round with him, and left lying where he came from
    const t = game.atime; for (let i = 0; i < 44; i++) { const a = -t * 9 + (i / 44) * Math.PI * 2, s = Math.sin(a), d = 46 * (0.82 + 0.2 * Math.sin(i * 2.1)), late = (i % 5) / 5; g.globalAlpha = 0.85 - 0.5 * late; px(Math.round(h.x - cam + Math.cos(a) * d - h.vx * 0.2 * late), Math.round(h.y - 1 + s * d * 0.3 - (i % 4) * 2), i % 3 ? 3 : 2, 2, ASH[i % 3]); }
  }
  for (const b of boomsNow(0.3)) { const k = b.age / 0.3; g.globalAlpha = 1 - k; g.strokeStyle = BRASS; g.lineWidth = 3; g.beginPath(); g.ellipse(b.x - cam, b.y, b.r * (0.4 + 0.6 * k), b.ry * (0.4 + 0.6 * k), 0, 0, Math.PI * 2); g.stroke(); }
  g.globalAlpha = 1;
}
/** A round of whole pixels. */
function disc(x: number, y: number, r: number, c: string): void { for (let v = -Math.round(r); v <= r; v += 2) { const w = Math.round(Math.sqrt(Math.max(0, r * r - v * v))); if (w > 0) px(x - w, y + v, w * 2, 2, c); } }
/** Over the crowd: the tongues of light out of the crack; the blast before the shield, its cog teeth flying. */
export function drawShieldSets(cam: number): void {
  for (const q of seamsNow()) {
    const far = seamAt(q), tall = TALL[Math.min(q.i, 1)], run = (q.to - q.from) / q.grow;
    for (let d = q.from, i = 0; d <= far; d += STEP, i++) {
      const age = q.age - (d - q.from) / run, k = 1 - age / BURN; if (k <= 0) continue; // each burns up as the front passes it, and sinks at once: high at its head, low behind
      const up = Math.round(tall * (0.5 + 0.5 * Math.abs(Math.sin(i * 1.7))) * k ** 1.5 + 4), x = Math.round(q.x - cam + q.face * d), y = Math.round(q.y + ((i * 5) % 7) - 3), lean = (u: number): number => Math.round(q.face * up * 0.28 * u * u);
      g.globalAlpha = Math.min(1, 0.3 + k); for (const [a, b, w, c] of [[0, 0.45, 8, GOLD], [0.3, 0.7, 5, GOLD], [0, 0.5, 4, WARM], [0.45, 0.85, 3, WARM], [0.1, 0.4, 2, STAR], [0.8, 1, 1, STAR]] as const) px(x - (w >> 1) + lean((a + b) / 2), y - Math.round(up * b), w, Math.max(1, Math.round(up * (b - a))), c);
    }
  }
  for (const b of boomsNow(0.35)) {
    const k = b.age / 0.35, x = Math.round(b.x - cam), y = Math.round(b.y - 26);
    if (b.age < 0.07) { const r = 13 + 90 * b.age; g.globalAlpha = 0.95; disc(x, y, r, BRASS); disc(x, y, r * 0.72, GOLD); disc(x, y, r * 0.42, STAR); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3 + b.i, q = r * (i % 2 ? 1.5 : 1.25); px(Math.round(x + Math.cos(a) * q) - 1, Math.round(y + Math.sin(a) * q) - 1, 3, 3, i % 2 ? STAR : GOLD); } } // a flash, and gone
    else for (let i = 0; i < 9; i++) { const a = i * 0.7 + b.i, d = 12 + 26 * k, r = (6 - (i % 3)) * (1 - k); g.globalAlpha = 0.7 * (1 - k); disc(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.8 - 10 * k), r, i % 2 ? BRASS : BRASS_DK); } // … puffs of brass smoke
    for (let i = 0; i < 7; i++) { const a = -2.6 + i * 0.38 + b.i, d = 16 + 46 * k * (0.7 + 0.1 * (i % 4)), X = Math.round(x + Math.cos(a) * d), Y = Math.round(y + Math.sin(a) * d * 0.8 + 46 * k * k); g.globalAlpha = clamp(1.5 - k * 1.5, 0, 1); px(X - 2, Y - 1, 5, 3, i % 2 ? BRASS : BRASS_DK); px(X - 1, Y - 2, 3, 5, i % 2 ? BRASS : BRASS_DK); px(X, Y, 1, 1, INK_LINE); }
  }
  g.globalAlpha = 1;
}
/** On the face of his shield (its middle at `x`, `y`, `wide` of it seen) while he runs: the kegs that have not gone off yet. */
export function shieldKegs(h: Hero, x: number, y: number, wide: number, tilt: number): void {
  const n = h.state === 'move' && h.mkey === 'dash' ? (h.move as KegMove | null)?.kegs?.n : undefined; if (!n) return; const left = n - 1 - (kegNow(h) ?? -1); if (left <= 0) return;
  g.save(); g.translate(Math.round(x), Math.round(y)); if (tilt) g.rotate(tilt);
  for (let i = 0; i < left; i++) { const a = Math.round((i === 2 ? 0 : i ? 4 : -4) * wide), b = i === 2 ? 0 : 7; px(a - 3, b - 3, 7, 6, INK_LINE); px(a - 2, b - 4, 5, 8, INK_LINE); px(a - 2, b - 3, 5, 6, BRASS); px(a - 2, b - 2, 5, 1, BRASS_DK); px(a - 2, b + 1, 5, 1, BRASS_DK); px(a - 1, b - 3, 1, 6, WARM); px(a + 1, b - 6, 1, 2, INK_LINE); px(a + 1, b - 8, 2, 2, Math.floor(game.atime * 24 + i) % 2 ? STAR : '#e07a2a'); }
  g.restore();
}
