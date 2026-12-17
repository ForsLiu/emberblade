// 饮血者 (BACKLOG 135, docs/ART.md 套装和史诗的特效): the ring of blood bursting out from the hero's feet — a blood-red band on
// the floor pushing out to the size it strikes (drawn from logic/drinker.ts drinkerRing(), the same numbers the hits use);
// the drops splashing off its edge are particles (logic).
import { drinkerRing } from '../logic/drinker';
import { g } from './gfx';

const BLOOD = '#b3202a', WINE = '#6e1a2a';
/** How long the ring takes to push out, and to fade at full size (s). */
const OUT = 0.22, FADE = 0.2;

/** On the floor, under the people: the ring pushing out. */
export function drawDrinkerRing(cam: number): void {
  const w = drinkerRing(); if (w.age < 0 || w.age > OUT + FADE) return;
  const k = Math.min(1, w.age / OUT), e = 1 - (1 - k) * (1 - k), a = w.age > OUT ? 1 - (w.age - OUT) / FADE : 1;
  const x = w.x - cam, rx = Math.max(1, w.r * e), ry = Math.max(1, w.depth * e);
  g.globalAlpha = 0.3 * a; g.fillStyle = WINE; g.beginPath(); g.ellipse(x, w.y, rx, ry, 0, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.9 * a; g.strokeStyle = BLOOD; g.lineWidth = 4; g.stroke();
  g.globalAlpha = 0.6 * a; g.strokeStyle = '#e04a52'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, w.y, Math.max(1, rx - 4), Math.max(1, ry - 2), 0, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 1;
}
