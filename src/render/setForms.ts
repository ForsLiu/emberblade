// 黄铜 5 件 and 晨曦 5 件 (BACKLOG 132, docs/ART.md 套装和史诗的特效): 黄铜's bursts are a puff of brass sparks with a few
// small cog shards flying off; 晨曦's pillar is a white-gold column rising in front of the hero (0.15 s up to its height),
// a ring of light closing in on it while it drags, then the column flaring as it strikes and fading by the move's end.
// Everything is drawn from logic/setForms.ts (the same numbers the hits use).
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { burstsNow, pillarNow } from '../logic/setForms';
import { g } from './gfx';

/** 黄铜 (docs/ART.md 颜色) and its dark edge; the hero's star white-gold and its pale core. */
const BRASS = '#c9a24a', BRASS_DK = '#7a5a22', STAR_WG = '#ffe9b0';
/** How long a burst shows (s). */
const BURST_LIFE = 0.5;

/** On the floor: the ring of light closing in on the pillar while it drags; a burst's brass ring. */
export function drawSetFloor(cam: number): void {
  const p = pillarNow();
  if (p) {
    const k = clamp((game.atime - p.at) / p.rise, 0, 1);
    if (k < 1) { const r = p.range + (p.w / 2 - p.range) * k, d = p.rangeD + (p.depth - p.rangeD) * k; g.globalAlpha = (0.6 + 0.4 * k) * p.fade; g.strokeStyle = STAR_WG; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x - cam, p.y, Math.max(1, r), Math.max(1, d), 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
    g.globalAlpha = 0.12 * p.fade; g.fillStyle = STAR_WG; g.beginPath(); g.ellipse(p.x - cam, p.y, p.w / 2, p.depth * 0.5, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; // its foot: flat and faint on the floor
  }
  for (const b of burstsNow(BURST_LIFE)) {
    const k = b.age / BURST_LIFE; g.globalAlpha = 1 - k; g.strokeStyle = BRASS; g.lineWidth = 2;
    g.beginPath(); g.ellipse(b.x - cam, b.y, b.r * (0.4 + 0.6 * k), b.r * (0.4 + 0.6 * k), 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; // as far as it strikes: a round on the floor, depth as wide
  }
}

/** A small cog (radius `r`, six teeth) turned `a`. */
function cog(x: number, y: number, r: number, a: number, col: string): void {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); g.fillStyle = col;
  for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.fillRect(-1, -r - 2, 2, 3); }
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.fillStyle = BRASS_DK; g.fillRect(-0.5, -0.5, 1, 1); g.restore();
}

/** Over the crowd: the pillar's column; each burst's sparks and cog shards (by its age, no particles to keep). */
export function drawSetForms(cam: number): void {
  const p = pillarNow();
  if (p) {
    // light, not a board (playtest 132): added onto the picture, brightest at the foot and in a narrow core, fading upward, thin enough for a boss's weak spot to be seen through it (BACKLOG 227);
    // it flares wider for a moment as it strikes, then narrows again
    const t = game.atime - p.at, up = clamp(t / p.rise, 0, 1), lit = p.hitAt > -Infinity ? clamp(1 - (game.atime - p.hitAt) / 0.25, 0, 1) : 0;
    const x = p.x - cam, hgt = Math.max(1, p.top * up), w = p.w * (0.7 + 0.3 * up) + lit * 10, top = p.y - hgt;
    g.save(); g.globalCompositeOperation = 'lighter';
    const outer = g.createLinearGradient(0, p.y, 0, top);
    outer.addColorStop(0, `rgba(255,233,176,${(0.32 + 0.3 * lit) * p.fade})`); outer.addColorStop(1, 'rgba(255,233,176,0)');
    g.fillStyle = outer; g.fillRect(Math.round(x - w / 2), Math.round(top), Math.round(w), Math.round(hgt));
    const core = g.createLinearGradient(0, p.y, 0, top);
    core.addColorStop(0, `rgba(255,251,232,${0.5 * p.fade})`); core.addColorStop(1, 'rgba(255,251,232,0.05)');
    g.fillStyle = core; g.fillRect(Math.round(x - w / 8), Math.round(top), Math.max(2, Math.round(w / 4)), Math.round(hgt));
    g.restore();
  }
  for (const b of burstsNow(BURST_LIFE)) {
    const k = b.age / BURST_LIFE, sy = b.y - b.z;
    // sparks: a fixed fan of 10, flying out and falling
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3, d = b.r * (0.2 + 0.9 * k);
      g.globalAlpha = 1 - k; g.fillStyle = i % 3 ? BRASS : STAR_WG; g.fillRect(Math.round(b.x - cam + Math.cos(a) * d), Math.round(sy + Math.sin(a) * d * 0.5 + 40 * k * k), 3, 3);
    }
    // cog shards: four small cogs thrown up and out, spinning
    for (let i = 0; i < 4; i++) {
      const dir = i < 2 ? -1 : 1, sp = 0.6 + (i % 2) * 0.5;
      g.globalAlpha = clamp(1.4 - k * 1.4, 0, 1); cog(b.x - cam + dir * b.r * sp * k, sy - 30 * sp * k + 90 * k * k, 4 + (i % 2), k * 9 * dir, i % 2 ? BRASS : BRASS_DK);
    }
    g.globalAlpha = 1;
  }
}
