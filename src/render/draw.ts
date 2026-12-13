// 拔刀术 charging (BACKLOG 87, docs/ART.md 拔刀术): at the sheath's mouth by the hip a point of white-gold light that grows
// brighter as it charges and flashes once when full; the 剑气斩 pressed into the sheath are a row of small white-gold
// notches along it (as many as there are, at most 6). Drawn in the hero's own space (facing already applied).
import { chargeNow, STAR } from '../logic/draw';
import { g, px } from './gfx';

/** At most this many notches are drawn. */
const NOTCHES = 6;

export function drawCharge(L: number, by: number): void {
  const c = chargeNow(); if (!c) return;
  const x = 3 + L * 0.5, y = -14 + by, a = g.globalAlpha;
  // the sheath along the hip, the notches on it
  px(x - 12, y, 13, 2, '#232a4a');
  for (let i = 0; i < Math.min(c.stored, NOTCHES); i++) px(x - 11 + i * 2, y - 1, 1, 2, STAR);
  // the light at its mouth: an opaque core, a halo added on top that grows with the charge and flares when full (playtest 87)
  const r = c.flash ? 9 : 2 + Math.round(c.p * 4), k = c.flash ? 1 : 0.35 + 0.65 * c.p, op = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * k * 0.5; px(x + 1 - r, y + 1 - r, r * 2, r * 2, STAR);
  g.globalAlpha = a * k * 0.35; px(x - r - 2, y, r * 2 + 6, 2, STAR); g.globalCompositeOperation = op;
  g.globalAlpha = a; px(x - 0.5, y - 0.5, 3, 3, STAR);
  g.globalAlpha = a;
}
