// 「独眼凯的活儿」 (BACKLOG 283, docs/ART.md 独眼凯, 物件·草人, 钱袋): 独眼凯 in a coat far too big for him, the hero's purse on a hook at its back; the two 草人;
// the purse on its way back. The yard itself: render/yard.ts, the door: render/train.ts.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { knifeData, purseFly } from '../logic/knifeYard';
import type { Mon } from '../logic/types';
import { bitmap, figure, limb, tone, WARM_LINE, type Ramp } from './figure';
import { ell, g, px, tinted } from './gfx';

/** Wood-brown coat, wine-red lining, brass and silver-grey loot, a copper coin on the patch: none of the hero's starlight. */
const COAT: Ramp = ['#8f6a46', '#664830', '#3e2a1c'], WINE: Ramp = ['#96384a', '#6e2234', '#481422'], BRASS = '#b08d57', SILVER = '#a8acb8', SKIN = '#d09a70', SKIN_D = '#9a6a4a', HAIR = '#3a322e', INK = '#1a1014', COPPER = '#c07a48', PATCH = '#33201a', BOOT = '#2a1e1a';
const PURSE = '#e0b06a', PURSE_L = '#f0d09a', PURSE_D = '#8a5a30', PATCHED = '#4a6a8a';
const now = (): number => (game.frozen ? 0 : game.atime);

/** The purse, its string at (x, y): a small leather bag with a patch sewn on. */
function purse(x: number, y: number): void { px(x - 4, y + 2, 8, 7, INK); px(x - 3, y - 1, 6, 11, INK); px(x - 2, y, 4, 2, '#e8dcc0'); px(x - 2, y + 2, 4, 1, '#b8434a'); px(x - 3, y + 3, 6, 5, PURSE); px(x - 2, y + 8, 4, 1, PURSE_D); px(x + 2, y + 3, 1, 5, PURSE_D); px(x - 3, y + 3, 2, 2, PURSE_L); px(x - 1, y + 5, 2, 2, PATCHED); }

/** How he stands: looking at whoever he faces, his back turned to show it (shoulders shaking), or his nose in the air. */
export type KaiPose = 'stand' | 'show' | 'sky';
/** 独眼凯 (about 37), facing right. `bag`: the purse is on its hook; `sway`: how far it swings; `face`: the way the caller has turned him (his feet stay as they are). */
export function kai(pose: KaiPose = 'stand', bag = true, sway = 0, face = 1): void {
  const t = now(), b = pose === 'show' ? (Math.floor(t * 14) % 2 ? 1 : 0) : Math.round(Math.sin(t * 1.7) * 0.6), flip = pose === 'stand' ? (t % 1.9) / 0.6 : 2;
  // feet turned to the door on the right, whichever way he faces
  for (const x of [-4, 3]) { px(x - 1, -7, 3, 6, BOOT); px(face > 0 ? x - 1 : x - 4, -2, 6, 2, INK); }
  // the coat: too big, open in front, down to his shins
  for (let i = 0; i < 23; i++) { const w = 13 + Math.round(i * 0.3), x = -7 - Math.round(i * 0.18); px(x, -28 + b + i, w, 1, COAT[1]); px(x, -28 + b + i, 2, 1, COAT[0]); px(x + w - 3, -28 + b + i, 3, 1, COAT[2]); }
  px(-9, -6 + b, 4, 2, COAT[2]); px(-4, -20 + b, 1, 14, COAT[2]);
  const back = pose !== 'stand'; if (back) { px(-6, -26 + b, 11, 20, COAT[1]); px(-1, -25 + b, 1, 19, COAT[2]); px(-6, -15 + b, 11, 2, COAT[2]); px(-2, -15 + b, 3, 2, BRASS); } // his back: a seam, a half belt with a button
  // the lining and what hangs in it: a watch, a spoon, somebody's door knob
  else for (let i = 0; i < 20; i++) px(1 - Math.round(i * 0.05), -26 + b + i, 5 + Math.round(i * 0.12), 1, WINE[i % 5 === 4 ? 2 : 1]); if (!back) px(1, -26 + b, 1, 20, WINE[0]);
  const s = Math.round(Math.sin(t * 2.3)); if (!back) { px(2, -23 + b, 1, 2, BRASS); ell(3, -19 + b, 2, 2, BRASS); px(3, -20 + b, 1, 2, '#efe6d8'); px(6, -22 + b, 1, 4, SILVER); px(5, -18 + b, 2, 2, SILVER); px(2, -14 + b, 1, 2, BRASS); ell(3 + s * 0.5, -11 + b, 2, 1.6, '#d9b45c'); px(6, -13 + b, 1, 4, SILVER); px(6 - (s > 0 ? 1 : 0), -9 + b, 2, 1, SILVER); }
  // the sleeve hanging, the near hand tossing a coin, or both hands behind him
  if (pose === 'stand') { limb(-3, -25 + b, -4, -16 + b, 4, 4, COAT); limb(-4, -16 + b, 5, -17 + b, 4, 3, COAT); px(6, -19 + b, 3, 3, SKIN); const u = clamp(flip, 0, 1), z = flip < 1 ? Math.sin(u * Math.PI) * 13 : 0; px(7, -20 + b - Math.round(z), flip < 1 && Math.floor(t * 20) % 2 ? 1 : 2, flip < 1 ? 2 : 1, COPPER); }
  else { limb(5, -25 + b, 7, -17 + b, 4, 4, COAT); limb(-7, -25 + b, -8, -18 + b, 3, 3, COAT); if (pose === 'sky') { limb(7, -17 + b, 2, -13 + b, 3, 3, COAT); px(0, -14 + b, 3, 3, SKIN); } }
  // the head, the collar up round it
  const up = pose === 'sky', hx = up ? -1 : pose === 'show' ? -1 : 1, hy = -33 + b;
  g.save(); if (pose === 'show') { g.translate(hx, 0); g.scale(-1, 1); g.translate(-hx, 0); } else if (up) { g.translate(hx, hy + 3); g.rotate(-0.7); g.translate(-hx, -hy - 3); } // over his shoulder at the hero; or his nose in the air
  ell(hx, hy, 4, 4.4, SKIN); px(hx - 4, hy - 1, 2, 4, SKIN_D); px(hx - 4, hy - 5, 7, 3, HAIR); px(hx - 5, hy - 4, 3, 6, HAIR); px(hx + 2, hy - 5, 2, 1, HAIR);
  if (up) { px(hx + 1, hy - 3, 3, 2, PATCH); px(hx + 2, hy - 3, 1, 1, COPPER); px(hx + 4, hy - 1, 1, 2, SKIN); px(hx + 3, hy + 1, 2, 2, '#7a3a34'); const w = (t * 0.8) % 1; if (!tinted()) { g.globalAlpha = 1 - w; px(hx + 7 + w * 5, hy - 2 - w * 9, 1, 3, '#d8c8a0'); px(hx + 5 + w * 5, hy + w * -9, 2, 2, '#d8c8a0'); g.globalAlpha = 1; } } // whistling at the sky
  else { px(hx - 4, hy - 2, 7, 1, PATCH); bitmap(hx - 1, hy - 3, ['.kkk.', 'kCckk', 'kcckk', '.kkk.'], { k: PATCH, C: COPPER, c: COPPER }); px(hx + 4, hy, 1, 2, SKIN); px(hx + 1, hy + 2, 3, 1, '#7a3a34'); px(hx + 4, hy + 1, 1, 1, '#7a3a34'); }
  g.restore();
  px(-6, -31 + b, 3, 5, COAT[0]); px(-5, -32 + b, 2, 1, COAT[0]); px(-5, -30 + b, 3, 4, COAT[1]); px(3, -29 + b, 3, 3, COAT[1]); px(5, -30 + b, 1, 3, COAT[2]);
  // the hook at his back, the purse on it
  px(-12, -21 + b, 6, 1, '#d8dce4'); px(-12, -20 + b, 1, 3, '#d8dce4'); if (bag) purse(-11 + Math.round(sway), -18 + b);
}

const him = {};
/** Draws him with his foot at (sx, sy); false for any other prop. */
export function drawKai(e: Mon, sx: number, sy: number): boolean {
  const p = e.prop, r = game.yard?.knife; if (p?.kind !== 'master' || p.who !== 'kai') return false;
  const pose = r?.phase === 'show' ? 'show' : r?.phase === 'sky' ? 'sky' : 'stand', wide = r?.phase === 'show' ? 3 : 1.6;
  g.save(); g.translate(sx, sy); figure(him, () => { g.save(); g.scale(e.face, 1); kai(pose, !r || r.fly < 0, Math.sin(now() * 5) * wide, e.face); g.restore(); }, WARM_LINE); g.restore();
  return true;
}
/** The purse in the air, from the hook to the hero's belt. */
export function drawPurseFly(cam: number): void {
  const k = purseFly(), h = W.hero, m = W.ents.find((e) => e.prop?.who === 'kai'); if (k === null || !h || !m) return;
  const x0 = m.x - m.face * knifeData().purse.back, x = x0 + (h.x - x0) * k, y = m.y + (h.y - m.y) * k, z = 18 + (h.z + 18 - 18) * k + Math.sin(k * Math.PI) * 26;
  purse(Math.round(x - cam), Math.round(y - z));
}

const STRAW: Ramp = ['#d0b068', '#a8894a', '#6e5630'], APRON: Ramp = ['#b8a890', '#8a7a68', '#5a4e46'], ROPE = '#5a4228', RED = '#a83232', IVORY = '#e8dcc0';
/** A 草人 (about 34) on its stake: a head of straw tied off, arms out, a torn apron with a crooked target on it. `lean`: how it rocks. */
export function straw(lean = 0): void {
  px(-1, -8, 3, 8, '#4a321e'); px(-1, -8, 1, 8, '#6b4a2e');
  g.save(); g.rotate(lean);
  for (const s of [-1, 1]) { limb(s * 3, -24, s * 12, -22 + (s > 0 ? -2 : 1), 4, 3, STRAW); px(s * 9 - 1, -25 + (s > 0 ? -1 : 1), 2, 5, ROPE); for (const [i, j] of [[13, -25], [14, -22], [13, -20]]) px(s * i - (s < 0 ? 2 : 0), j + (s > 0 ? -1 : 1), 3, 1, STRAW[0]); }
  tone(-6, -26, 12, 19, STRAW); for (const [i, j] of [[-7, -8], [-4, -6], [0, -7], [3, -6], [5, -8], [-6, -6]]) px(i, j, 2, 3, STRAW[j % 2 ? 0 : 1]);
  px(-5, -24, 10, 14, APRON[1]); px(-5, -24, 2, 14, APRON[0]); px(3, -24, 2, 12, APRON[2]); px(-4, -10, 3, 2, APRON[1]); px(1, -10, 2, 1, APRON[2]); px(-3, -26, 1, 2, ROPE); px(2, -26, 1, 2, ROPE);
  bitmap(-4, -22, ['..RRR...', '.RiiiRR.', 'RiiRiiR.', 'RiRRRiiR', '.RiRiiR.', '.RiiiiR.', '..RRRR..'], { R: RED, i: IVORY }); // painted by somebody in a hurry
  ell(0, -30, 4.5, 4, STRAW[1]); px(-4, -32, 2, 4, STRAW[0]); px(2, -31, 2, 4, STRAW[2]); px(-4, -27, 8, 2, ROPE); for (const [i, h] of [[-3, 3], [-1, 4], [1, 3], [3, 2]]) px(i, -33 - h + 1, 1, h, STRAW[i % 3 ? 0 : 1]);
  px(0, -31, 1, 1, INK); px(3, -31, 1, 1, INK); px(1, -29, 2, 1, INK);
  g.restore();
}
/** One of them in the room: rocking as it is struck, a heap once knocked apart, pulling itself together again. */
export function drawStraw(e: Mon, sx: number, sy: number): void {
  const heap = e.state === 'fallen' ? clamp(e.st / 0.18, 0, 1) * clamp((knifeData().up - e.st) / 0.25, 0, 1) : 0, hit = e.flash > 0 || e.state === 'hurt';
  g.save(); g.translate(sx, sy);
  if (heap > 0.5) figure(e, () => { px(-1, -8, 3, 8, '#4a321e'); tone(-13, -6, 26, 6, STRAW); tone(-8, -10, 15, 5, STRAW); px(-6, -9, 8, 5, APRON[1]); px(-4, -8, 3, 3, RED); px(-3, -7, 1, 1, IVORY); for (let i = 0; i < 12; i++) px(-15 + i * 2.6, -3 - ((i * 5) % 8), 3, 1, STRAW[i % 3]); ell(9, -4, 4, 3.5, STRAW[0]); px(9, -5, 1, 1, INK); px(11, -4, 1, 1, INK); }, WARM_LINE);
  else { const lean = hit ? Math.sin(e.st * 40) * 0.12 * Math.exp(-e.st * 5) : Math.sin(now() * 1.3 + e.x) * 0.015; g.scale(1, 1 - heap * 0.8); figure(e, () => { g.save(); g.scale(e.face, 1); straw(lean); g.restore(); }, WARM_LINE); }
  g.restore();
}
