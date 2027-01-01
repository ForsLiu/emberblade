// 格挡 (BACKLOG 112, docs/ART.md 格挡): held, a line of white-gold light along the blade and a very faint white-gold arc in
// front (only in front); a blocked hit makes the arc flare for a moment (the sparks and the slide come from logic/guard.ts).
// 完美格挡: the blade flashes star white (the burst of white-gold shards is in logic/guard.ts) and, while the game is slowed,
// the edges of the screen darken one step. The white outline of the first 0.2 s is render/outline.ts (status.statusOf).
import { guardNow } from '../logic/guard';
import { W } from '../logic/state';
import { VH } from '../logic/consts';
import { g, px } from './gfx';
import { acrossGun } from './gunner';

const STAR = '#fff6d8', GOLD = '#e8c872';
/** How long a block's flare and a 完美格挡's blade flash last (game s). */
const FLARE = 0.15;

/** The sword hand (hero space, facing applied) and the blade's angle; drawn after the sword. `gun`: the 枪手's, held across. `along`: draws in the sword's own frame where it is not simply turned at the shoulder (BACKLOG 238). */
export function drawGuard(hx: number, hy: number, arm: number, arms: 'sword' | 'gun' | 'staff' | 'knives' | 'shield' = 'sword', along?: (f: () => void) => void): void {
  const G = guardNow(W.hero); if (!G.on && G.sincePerfect > FLARE) return;
  const a = g.globalAlpha, flash = G.sincePerfect <= FLARE, flare = G.sinceBlock <= FLARE;
  // the line of light along the blade (11 to 37 px out from the hand, as render/heroSprite.ts draws it)
  g.globalAlpha = a * (flash ? 1 : 0.75); const blade = (): void => (arms === 'staff' ? px(-2, -2, 25, flash ? 4 : 1, STAR) : px(11, -2, 26, flash ? 4 : 1, STAR));
  if (arms === 'shield') { /* the shield stands there itself; a 完美 one sends a small ripple out from its middle (BACKLOG 316) */ if (flash) { const k = G.sincePerfect / FLARE, lw = g.lineWidth; g.strokeStyle = STAR; g.lineWidth = 1; g.globalAlpha = a * (1 - k); for (const d of [0, 5]) { g.beginPath(); g.arc(19, -23, 6 + 14 * k + d, 0, Math.PI * 2); g.stroke(); } g.lineWidth = lw; } } else if (arms === 'knives') { /* the two of them are drawn crossed (KNIFE_GUARD, render/knifeCards.ts): only the arc */ } else if (along) along(blade); else { g.save(); g.translate(hx, hy); g.rotate(arm); if (arms === 'gun') { acrossGun(); px(-6, -2, 15, flash ? 4 : 1, STAR); } else blade(); g.restore(); }
  if (!G.on) { g.globalAlpha = a; return; }
  // the arc in front: faint, brighter for a moment when a hit is blocked
  const lw = g.lineWidth;
  g.strokeStyle = flare ? STAR : GOLD; g.lineWidth = flare ? 2 : 1; g.globalAlpha = a * (flare ? 0.8 : 0.3);
  g.beginPath(); g.ellipse(8, -20, 12, 20, 0, -Math.PI / 2.4, Math.PI / 2.4); g.stroke();
  g.lineWidth = lw; g.globalAlpha = a;
}

/** 完美格挡's slow-down: the edges of the visible part of the buffer (`x0`, `w`) darken one step. */
export function drawGuardSlow(x0: number, w: number): void {
  const G = guardNow(W.hero);
  // the whole screen flashes star white at two tenths for 2 frames (docs/ART.md 格挡, M5)
  if (G.flash > 0) { const a = g.globalAlpha; g.globalAlpha = 0.2; g.fillStyle = STAR; g.fillRect(x0, 0, w, VH); g.globalAlpha = a; }
  if (!(G.slow > 0)) return;
  const cx = x0 + w / 2, cy = VH / 2, r = Math.hypot(w, VH) / 2;
  const grd = g.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
  grd.addColorStop(0, 'rgba(10,10,20,0)'); grd.addColorStop(1, 'rgba(10,10,20,0.6)');
  g.fillStyle = grd; g.fillRect(x0, 0, w, VH);
}
