// 拔刀术 charging (BACKLOG 87, docs/ART.md 拔刀术): at the sheath's mouth by the hip a point of white-gold light that grows
// brighter as it charges and flashes once when full; the 剑气斩 pressed into the sheath are a row of small white-gold
// notches along it (as many as there are, at most 6). M4: a thin white-gold ring at the feet closes from a wide-open arc
// into a full circle as it charges and flashes once when it closes. Drawn in the hero's own space (facing already applied).
import { chargeNow, STAR } from '../logic/draw';
import { g, px } from './gfx';

/** At most this many notches are drawn. */
const NOTCHES = 6;

/** `sheathed`: draws the sheath with the sword in it (太刀, BACKLOG 241). `held`: the sword hand and the way the blade points (BACKLOG 239): the sheath lies along it, its mouth at the fist. */
export function drawCharge(L: number, by: number, held: { hand: [number, number]; angle: number } | null = null, sheathed?: () => void): void {
  const c = chargeNow(); if (!c) return;
  const x = held ? 0 : 3 + L * 0.5, y = held ? -1 : -14 + by, a = g.globalAlpha;
  g.save(); if (held) { g.translate(held.hand[0], held.hand[1]); g.rotate(held.angle + Math.PI); }
  // the sheath along the hip, the notches on it
  if (sheathed) { g.translate(0, 1); sheathed(); g.translate(0, -1); } else px(x - 12, y, 13, 2, '#232a4a');
  for (let i = 0; i < Math.min(c.stored, NOTCHES); i++) px(x - 11 + i * 2, y - 1, 1, 2, STAR);
  // the light at its mouth: an opaque core, a halo added on top that grows with the charge and flares when full (playtest 87)
  const r = sheathed ? (c.flash ? 5 : 1 + Math.round(c.p * 2)) /* or the light hides hilt and sheath (BACKLOG 273) */ : c.flash ? 7 : 2 + Math.round(c.p * 4), k = c.flash ? 1 : 0.35 + 0.65 * c.p, op = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * k * 0.5; for (let v = -r; v < r; v++) { const w = Math.round(Math.sqrt(r * r - (v + 0.5) ** 2)); px(x + 1 - w, y + 1 + v, w * 2, 1, STAR); }
  g.globalAlpha = a * k * 0.35; px(x - r - 2, y, r * 2 + 6, 2, STAR); g.globalCompositeOperation = op;
  g.globalAlpha = a; px(x - 0.5, y - 0.5, 3, 3, STAR); g.restore();
  footRing(c.p, c.flash, a);
  g.globalAlpha = a;
}

/** Ring at the feet (docs/ART.md 拔刀术, M4): RX × RY; the gap, centred in front, shrinks from GAP0 of the circle to none at full. */
const RX = 15, RY = 4.5, GAP0 = 0.75;
export function footRing(p: number, flash: boolean, a: number): void {
  const gap = Math.PI * 2 * GAP0 * (1 - Math.min(1, p)), lw = g.lineWidth;
  g.strokeStyle = STAR; g.lineWidth = flash ? 1.6 : 0.8; g.globalAlpha = a * (flash ? 1 : 0.45 + 0.45 * p);
  g.beginPath(); g.ellipse(0, 0, RX, RY, 0, gap / 2, Math.PI * 2 - gap / 2); g.stroke();
  if (flash) { g.globalAlpha = a * 0.35; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, RX + 1, RY + 0.5, 0, 0, Math.PI * 2); g.stroke(); }
  g.lineWidth = lw;
}
