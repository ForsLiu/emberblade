// 剑术院 5 件's hint (BACKLOG 137, docs/ART.md 套装和史诗的特效): while the cut back can be pressed, a very faint white-gold
// afterimage of the hero stays where the cut ended, fading over the window. Looks only.
import { W } from '../logic/state';
import { backNow, STAR } from '../logic/draw';
import { g } from './gfx';

/** The afterimage (render/scene.ts, over the actors). */
export function drawSaintGear(cam: number): void {
  const h = W.hero, b = backNow(); if (!h || h.dead || !b) return;
  const k = b.left / b.within, x = Math.round(h.x - cam - h.face * 3), y = Math.round(h.y - h.z);
  g.save(); g.globalAlpha = 0.38 * k; g.fillStyle = STAR;
  // a narrow body-sized glow: head, torso, legs, and the blade held low behind
  g.beginPath(); g.arc(x, y - 35, 4, 0, Math.PI * 2); g.fill();
  g.fillRect(x - 5, y - 30, 10, 16); g.fillRect(x - 4, y - 14, 3, 14); g.fillRect(x + 1, y - 14, 3, 14);
  g.globalAlpha = 0.5 * k; g.strokeStyle = STAR; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x + h.face * 5, y - 20); g.lineTo(x - h.face * 18, y - 8); g.stroke();
  g.restore();
}
