// 剑术院 5 件's hint (BACKLOG 137, docs/ART.md 套装和史诗的特效): while the cut back can be pressed, a very faint white-gold
// afterimage of the hero stays just behind them (pulsing outline), fading over the window. Looks only.
import { W } from '../logic/state';
import { backNow, STAR } from '../logic/draw';
import { g } from './gfx';

/** The afterimage (render/scene.ts, over the actors). */
export function drawSaintGear(cam: number): void {
  const h = W.hero, b = backNow(); if (!h || h.dead || !b) return;
  const k = b.left / b.within, x = Math.round(h.x - cam - h.face * 16), y = Math.round(h.y - h.z), pulse = 0.5 + 0.5 * Math.sin(b.left * 24);
  g.save(); g.globalAlpha = 0.55 * k; g.fillStyle = STAR;
  // a narrow body-sized glow: head, torso, legs, and the blade held low behind
  g.beginPath(); g.arc(x, y - 35, 4, 0, Math.PI * 2); g.fill();
  g.fillRect(x - 5, y - 30, 10, 16); g.fillRect(x - 4, y - 14, 3, 14); g.fillRect(x + 1, y - 14, 3, 14);
  // an outline that pulses while it can be pressed
  g.globalAlpha = (0.35 + 0.45 * pulse) * k; g.strokeStyle = STAR; g.lineWidth = 1;
  g.beginPath(); g.arc(x, y - 35, 6, 0, Math.PI * 2); g.stroke(); g.strokeRect(x - 7, y - 31, 14, 31);
  g.globalAlpha = 0.6 * k;
  g.beginPath(); g.moveTo(x + h.face * 5, y - 20); g.lineTo(x - h.face * 18, y - 8); g.stroke();
  g.restore();
}
