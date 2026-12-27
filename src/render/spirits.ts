// The 精灵 (BACKLOG 250, docs/ART.md 精灵; the rules: logic/spirits.ts): a plump 火蜥蜴 low on the floor, flames along its back and at its
// tail; a half-grown 冰狼, ears too big, its coat of ice shards blown back. Each one picture a frame through render/figure.ts, so ten of them
// cost the canvas little. No status outline: nothing strikes them. Over the hero, or a pile on a boss: render/clearView.ts's rules.
import { SPIT, spiritsOut, type Spirit } from '../logic/spirits';
import { VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { stepBack } from './clearView';
import { figure, INK_LINE, WARM_LINE, type Frame } from './figure';
import { ell, g, px } from './gfx';
import { solidity } from './summons';

const COAL = '#6b3a3c', BACK = '#4a2a33', WINE = '#94403c', WINE_LT = '#c4684a', FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', STAR = '#fff6d8';
const FUR = '#9aa3b4', FUR_LT = '#c5ccd8', FUR_DK = '#6b7488', ICE = '#bcd7ff', ICE_DK = '#7fa3dc', FROST = '#eef5ff', DARK = '#1b1720';
const FRAME: Frame = { w: 56, h: 44, ox: 28, oy: 36 };
/** How wide and high each is drawn (render/clearView.ts crowd). */
const SIZE: Record<Spirit['M']['kind'], readonly [number, number]> = { salamander: [24, 14], wolf: [28, 20] };
export const spiritSize = (q: Spirit): readonly [number, number] => SIZE[q.M.kind];
/** From the back row to the front, for render/scene.ts to put between the actors. */
export const spiritRows = (): Spirit[] => [...spiritsOut()].sort((a, b) => a.y - b.y);

/** 火蜥蜴, 22 px long, 12 high; `puff`: how full its cheeks are, 0 to 1. */
function salamander(q: Spirit, puff: number): void {
  const go = !q.rest && !q.act, s = go ? Math.floor(q.ran / 5) % 4 : 0, f = Math.floor((game.atime + q.cast * 0.17) * 10), wag = Math.round(Math.sin(game.atime * (go ? 12 : 4) + q.cast) * 1.5);
  for (const [x, k] of [[-6, 0], [4, 2]] as const) { const a = s === k ? 2 : s === (k + 2) % 4 ? -2 : 0; px(x + a, -2, 3, 2, COAL); px(x + 1 - a, -2, 3, 2, WINE); } // stub legs, two by two
  px(-12, -4 + wag, 5, 3, WINE); px(-9, -5 + (wag >> 1), 5, 4, WINE); // the tail, and the fire at its end
  px(-15, -7 + wag - (f % 2), 4, 5, FIRE); px(-14, -8 + wag - ((f + 1) % 2), 2, 4, LAMP); px(-14, -5 + wag, 2, 2, GOLD);
  ell(-1, -5, 7, 4, COAL); px(-6, -3, 11, 2, WINE_LT); px(-5, -8, 9, 2, BACK); px(-4, -9, 7, 1, WINE); for (const x of [-4, 0]) px(x, -6, 2, 1, BACK); // the body, its warm belly
  for (let i = 0; i < 4; i++) { const h = 2 + ((f + i * 3) % 3); px(-6 + i * 3, -8 - h, 2, h + 1, i % 2 ? FIRE : LAMP); } // the little flames along its back
  const c = Math.round(puff * 4); ell(7 + c * 0.6, -6 - c * 0.5, 4 + c * 0.6, 3.5 + c * 0.6, COAL); if (c) { ell(8 + c * 0.7, -4 - c * 0.5, 2 + c * 1.1, 1 + c * 0.95, WINE); ell(8 + c * 0.7, -4 - c * 0.5, 1 + c, c * 0.85, FIRE); ell(8 + c * 0.7, -4 - c * 0.5, c * 0.7, c * 0.55, LAMP); if (c > 2) px(9 + c * 0.5, -5 - c * 0.5, 2, 2, GOLD); } else px(6, -5, 4, 2, WINE); px(8 + c * 0.5, -8 - c, 2, 2, GOLD); px(9 + c * 0.5, -8 - c, 1, 1, DARK); // the head, the cheeks, an eye
  px(1, -5, 2, 2, GOLD); px(1, -5, 1, 1, STAR); // the light it has on loan
}
/** 冰狼, 26 px long, 18 high; `crouch` 0 to 1 before it leaps; `leap`: in the air, stretched out. */
function wolf(q: Spirit, crouch: number, leap: boolean): void {
  const go = !q.rest && !q.act, s = go ? Math.floor(q.ran / 9) % 4 : 0, d = Math.round(crouch * 3), up = go && s % 2 ? 1 : 0, y = d - up, t = Math.sin(game.atime * 5 + q.cast);
  if (leap) { px(-13, -6, 7, 2, FUR_DK); px(-11, -4, 6, 2, FUR); px(6, -6, 8, 2, FUR); px(5, -4, 7, 2, FUR_DK); }
  else for (const [x, k, c] of [[-8, 0, FUR_DK], [-5, 2, FUR], [3, 2, FUR_DK], [6, 0, FUR]] as const) { const a = !go ? 0 : s === k ? 3 : s === (k + 2) % 4 ? -3 : 0; px(x + a, -6 + d, 2, 6 - d, c); px(x + a, -1, 3, 1, ICE); }
  const w = Math.round(t); px(-15, -10 + y + w, 7, 4, FUR); px(-16, -9 + y + w, 3, 3, ICE); px(-14, -11 + y + w, 5, 2, ICE_DK); px(-11, -11 + y, 4, 4, FUR); // the tail
  px(-9, -12 + y, 16, 6, FUR); px(-9, -12 + y, 16, 1, FUR_LT); px(-7, -7 + y, 12, 1, FUR_DK); // the body
  px(-10, -13 + y, 14, 1, ICE_DK); for (const x of [-7, -2, 3]) for (let k = 0; k < 5; k++) { const w = k < 2 ? 4 : k < 4 ? 3 : 2; px(x - 2 - k * 1.5, -14 - k + y, w, 1, k > 2 ? FROST : ICE); } // three big ice shards standing out of its back, blown backwards
  const h = y + d; px(5, -15 + h, 8, 6, FUR); px(5, -15 + h, 8, 1, FUR_LT); px(12, -12 + h, 4, 3, FUR_LT); px(15, -12 + h, 1, 1, DARK); if (q.act && !crouch) px(12, -9 + h, 3, 1, FROST); // the head, the muzzle, its teeth
  for (const [x, c] of [[3, FUR_DK], [8, FUR_LT]] as const) { px(x - 1, -23 + h, 2, 3, c); px(x - 1, -20 + h, 4, 3, c); px(x, -17 + h, 5, 3, c); px(x + 1, -19 + h, 1, 3, ICE); } // two wide pointed ears, too big for it, tipped back
  px(11, -13 + h, 1, 2, ICE_DK); px(1, -10 + y, 2, 2, GOLD); px(1, -10 + y, 1, 1, STAR); // an eye; the light it has on loan
}
/** The fire it spits: lumps of flame over all that it burns. */
function fire(q: Spirit, u: number): void {
  const far = q.M.reach * q.big, a = g.globalAlpha; g.globalAlpha = a * (u > 0.6 ? (1 - u) / 0.4 : 1);
  for (let i = 0; i < 7; i++) { const k = (i + 1) / 7, x = 9 + (far - 9) * k * Math.min(1, u * 3 + 0.35), s = 2 + Math.round(k * 5), w = Math.round(Math.sin(i * 2.1 + u * 20) * 2 * k); px(x - s, -6 - k * 3 + w - (s >> 1), s, s, FIRE); px(x - s + 1, -6 - k * 3 + w - (s >> 1) + 1, Math.max(1, s - 2), Math.max(1, s - 3), i < 3 ? GOLD : LAMP); } g.globalAlpha = a;
}

/** Where a 冰狼 last trod: two or three frosty paws, going out. */
export function drawPrints(cam: number): void {
  const a = g.globalAlpha;
  for (const q of spiritsOut()) for (const p of q.prints) { const u = (game.atime - p.at) / 0.8; if (u < 0 || u >= 1) continue; const x = Math.round(p.x - cam), y = Math.round(p.y); g.globalAlpha = a * 0.7 * (1 - u); px(x - 2, y - 1, 3, 2, ICE); px(x + 1, y - 2, 2, 1, FROST); px(x + 2, y, 2, 1, FROST); }
  g.globalAlpha = a;
}
/** One 精灵, stepped `back` when it is one too many on a boss. */
export function drawSpirit(q: Spirit, cam: number, back = false): void {
  const x = Math.round(q.x - cam); if (x < -50 || x > VW + 50) return;
  const a = g.globalAlpha, h = W.hero, A = q.act, wind = q.M.wind, w = A ? clamp(A.t / wind, 0, 1) : 0, on = !!A && A.t >= wind, rise = clamp(q.t / 0.18, 0.15, 1);
  g.globalAlpha = a * Math.min(h && q.y > h.y ? solidity(q.x, q.y, SIZE[q.M.kind][0] / 2) : 1, stepBack(q, back)) * (q.left < 1.5 && Math.floor(q.left * 8) % 2 ? 0.55 : 1); // its last second and a half: it flickers
  g.save(); g.translate(x, Math.round(q.y - q.z)); g.scale(q.face * q.big, q.big * rise);
  if (q.M.kind === 'salamander') { const f = Math.floor(game.atime * 8 + q.cast) % 2, o = g.globalAlpha; for (const [r, k] of [[19 + f, 0.1], [13, 0.14], [8, 0.16]] as const) { g.globalAlpha = o * k * (1 + w); ell(-1, 0, r, r * 0.3, FIRE); } g.globalAlpha = o; } // its own fire lights the floor about it, so it reads on a dark one
  if (q.M.kind === 'wolf') figure(q, () => wolf(q, on ? 0 : w, on), INK_LINE, FRAME); else { figure(q, () => salamander(q, on ? 0 : w), WARM_LINE, FRAME); if (on) { g.scale(1 / q.big, 1 / q.big); fire(q, clamp((A!.t - wind) / SPIT, 0, 1)); } }
  g.restore(); g.globalAlpha = a;
}
