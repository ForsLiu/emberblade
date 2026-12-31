// 被看准 (BACKLOG 312, docs/ART.md 被看准): the cut in the floor about the hero's feet, as wide as he has to walk to be out of it, a square ring more drawn in for each second he stands
// on; it stays while he walks, goes along when a blow carries him, and falls to pieces as he shakes it off. Under every warning, no outline. And its little target on the HUD.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { eyedBroke, eyedNow, eyedUp } from '../logic/eyed';
import { g } from './gfx';
import { flush, rect } from './batch';
import { arc } from './imprint';
import { R } from './hud';

const COLD = '#5fd0e0', INK = '#0b0d18';
/** How long the pieces are seen, s; how many there are; the most rings drawn inside. */
const FALLS = 0.4, PIECES = 6, RINGS = 4;

/** On the floor, under the warnings. */
export function drawEyed(cam: number): void {
  const R0 = W.D.hero.eyed, q = eyedNow(), b = eyedBroke();
  if (q) {
    const x = q.x - cam, y = q.y, n = q.up / R0.per, rx = R0.ring, ry = rx * R0.deep, seen = clamp(n / 0.25, 0, 1);
    g.globalAlpha = seen * 0.75; arc(x, y + 1, rx, ry, 0, Math.PI * 2, INK, 2);
    g.globalAlpha = seen * clamp(0.6 + n * 0.1, 0, 1); arc(x, y, rx, ry, 0, Math.PI * 2, COLD, 1);
    for (let i = 0; i < Math.min(RINGS, Math.floor(n)); i++) { // one a second, closing in from the ring as it comes
      const in0 = clamp((n - 1 - i) / 0.3, 0, 1), k = 1 - in0 * (0.2 + i * 0.17); g.globalAlpha = 0.35 + 0.1 * (RINGS - i);
      arc(x, y, rx * k, ry * k, 0, Math.PI * 2, COLD, 1);
    }
    g.globalAlpha = seen; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (let i = 0; i < 4; i++) rect(COLD, Math.round(x + dx * (rx - i - 1)), Math.round(y + dy * (ry - i * 0.6 - 1)), dx ? 1 : 2, 1); flush(g); // the four notches
    g.globalAlpha = 1;
  }
  const t = b ? game.atime - b.at : -1;
  if (b && t >= 0 && t < FALLS) {
    const k = t / FALLS, rx = R0.ring + k * 14, ry = rx * R0.deep, x = b.x - cam; g.globalAlpha = 1 - k;
    for (let i = 0; i < PIECES; i++) { const a = (i / PIECES) * Math.PI * 2 + k * (i % 2 ? 0.25 : -0.2); arc(x, b.y + k * 3, rx, ry, a, a + (Math.PI * 2 / PIECES) * 0.62 * (1 - k * 0.6), COLD, 1); }
    g.globalAlpha = 1;
  }
}

/** The mark among the hero's buffs (9×9, its middle at (x, y)): square rings closing in on a point; returns what is written after it, null when it is not on. */
export function drawEyedHud(x: number, y: number): string | null {
  const up = eyedUp(); if (up <= 0) return null;
  const box = (r: number, c: string): void => { R(x - r, y - r, r * 2, 1, c); R(x - r, y + r - 1, r * 2, 1, c); R(x - r, y - r, 1, r * 2, c); R(x + r - 1, y - r, 1, r * 2, c); };
  R(x - 5, y - 5, 10, 10, INK); box(4.5, COLD); box(2.5, COLD); R(x - 0.5, y - 0.5, 1, 1, '#d8f8ff');
  return `+${Math.round(up * 100)}%`;
}
