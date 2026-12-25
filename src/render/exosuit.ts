// 天降重装 to look at (BACKLOG 217, docs/ART.md 重火器外骨骼; the rest of it is 218): the box falling out of the top of the picture and
// its boards going down on four sides; the open iron frame round 重炮手's back, its four arms with a weapon each, the two cannons in
// front, the dial on the chest, the jets underfoot. The frame is painted inside the hero's own figure (render/heroSprite.ts), so
// the ink line and the 霸体 and 无敌 outlines go round all of it. An arm that fires kicks back; the mouths are where
// logic/exosuit.ts ARM_MOUTH says.
import { game, W } from '../logic/state';
import { ARM_MOUTH, armsNow, suitLook, suitNow } from '../logic/exosuit';
import { heatLook } from '../logic/heat';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { INK_LINE, limb, tone, type Ramp } from './figure';
import { g, px } from './gfx';
import { PLATE } from './cannonOutfit';
import { heatCol } from './heat';
import { LAMP_EDGE } from './heroBody';

const FIRE = '#ff8a2a', GOLD = '#ffd36b', LAMP = '#ffb347', LIT = '#b4b4c4', DARK: Ramp = [PLATE[1], PLATE[2], INK_LINE], WOOD = '#6b4a2f', WOOD_DK = '#4a3020';
/** How far off the floor the jets hold him, px. */
export const LIFT = 4;
/** `h` wears the frame now (the hero himself, not a likeness of him). */
export const inSuit = (h: Hero): boolean => h === W.hero && !!suitNow();

/** s since an arm's weapon last went off: the kick of it. */
function kick(k: string): number {
  const r = armsNow().find((q) => q.k === k); if (!r) return 0;
  const d = r.d, t = r.t;
  if (d.hold) return t >= d.hold.from ? Math.floor(t * 28) % 2 : 0;
  if (d.multi) return t >= d.multi.from && t <= d.multi.to ? Math.floor(t * 40) % 2 : 0;
  const at = d.shots?.[0].t ?? d.barrage?.t ?? 0; return t < at ? 0 : Math.round(5 * clamp(1 - (t - at) / 0.22, 0, 1));
}
/** An arm of the frame: from the hub on the back to an elbow, on to the weapon. */
function arm(x0: number, y0: number, ex: number, ey: number, x1: number, y1: number, c: Ramp): void {
  limb(x0, y0, ex, ey, 5, 4, c); limb(ex, ey, x1, y1, 4, 4, c); px(ex - 2, ey - 2, 4, 4, LAMP_EDGE);
}

/** Behind the body: the hub and the frame on the back, the far arms: 加农炮 past the head, 火焰喷射器 low. */
export function suitBack(x: number, by: number): void {
  x = Math.round(x); const c = kick('bigShot'), f = kick('flamer'), [cx, cz] = ARM_MOUTH.bigShot, [fx, fz] = ARM_MOUTH.flamer;
  arm(x - 9, -33 + by, x - 1, -46 + by, x + 11 - c, -cz + by, DARK);
  const u = cx - 25 - c, v = -cz - 4 + by; tone(u, v, 20, 8, PLATE); px(u, v, 20, 1, LIT); px(u + 6, v - 1, 3, 10, LAMP_EDGE); px(u + 20, v - 2, 5, 12, PLATE[1]); px(u + 20, v - 2, 5, 1, LIT); px(u + 24, v + 1, 1, 6, INK_LINE);
  arm(x - 9, -20 + by, x + 2, -9 + by, fx - 18 - f, -fz - 1, DARK);
  const p = fx - 22 - f, q = -fz - 3; px(p, q, 9, 7, LAMP_EDGE); px(p, q, 9, 1, GOLD); px(p + 9, q + 1, 9, 4, PLATE[1]); px(p + 9, q + 1, 9, 1, LIT); px(p + 18, q, 4, 6, LAMP_EDGE); px(p + 21, q + 1, 1, 4, INK_LINE);
  // the frame: a spine, three ribs out behind, the tank they hang on
  tone(x - 14, -40 + by, 6, 28, PLATE); px(x - 14, -40 + by, 6, 1, LIT); for (const y of [-37, -27, -17]) { px(x - 16, y + by, 10, 3, PLATE[1]); px(x - 16, y + by, 10, 1, LIT); px(x - 15, y + 1 + by, 1, 1, LAMP_EDGE); }
  for (const y of [-31, -14]) { px(x - 20, y + by, 6, 6, PLATE[2]); px(x - 21, y + 1 + by, 2, 5, INK_LINE); } // two of the four jets
}
/** Before the body: ribs round the chest and the hips with the mark left free, the dial, the near arm with 迫击炮 up over the back. */
export function suitFront(x: number, by: number): void {
  x = Math.round(x); const m = kick('mortar'), [mx, mz] = ARM_MOUTH.mortar;
  // the mortar: short and fat, aslant up behind the shoulder
  arm(x - 10, -36 + by, x - 19, -38 + by, mx + 1, -mz + 16 + by + m, PLATE);
  limb(mx + 1, -mz + 17 + by + m, mx, -mz + 1 + by + m, 10, 10, PLATE); px(mx - 6, -mz + 9 + by + m, 12, 2, LAMP_EDGE); px(mx - 7, -mz + by + m, 13, 3, PLATE[1]); px(mx - 7, -mz + by + m, 13, 1, LIT); px(mx - 4, -mz + by + m, 7, 1, INK_LINE);
  // bars round him, the dial of the heat between them, its hand going round
  px(x - 8, -31 + by, 4, 2, PLATE[0]); px(x - 8, -15 + by, 15, 2, PLATE[1]); px(x - 8, -15 + by, 15, 1, LIT); px(x + 6, -29 + by, 2, 15, PLATE[0]); px(x + 6, -29 + by, 1, 15, LIT);
  dial(x + 3, -18 + by);
}
/** 加特林's arm, low in front: under the hands, or it would hide the two cannons and the fist (playtest 217). */
export function suitGatling(x: number, by: number): void {
  x = Math.round(x); const n = kick('gatling'), [gx, gz] = ARM_MOUTH.gatling, on = armsNow().some((r) => r.k === 'gatling'), spin = on ? Math.floor(game.atime * 40) % 3 : 0;
  // 加特林: six barrels in a bundle, turning as it fires
  const u = gx - 31 - n, v = -gz - 4; arm(x - 8, -24 + by, x - 1, -13 + by, u + 3, v + 3, PLATE);
  tone(u, v - 1, 10, 10, PLATE); px(u + 2, v + 8, 7, 5, LAMP_EDGE); px(u + 10, v, 19, 8, INK_LINE); for (let i = 0; i < 3; i++) px(u + 10, v + i * 3, 19, 2, [LIT, PLATE[0], PLATE[1]][(i + spin) % 3]); px(u + 14, v, 2, 8, LAMP_EDGE); px(u + 25, v, 3, 8, LAMP_EDGE); if (on) px(u + 29, v + 1, 2, 6, FIRE);
}
/** The dial on the chest: brass, its hand and its face as hot as the bar. */
function dial(x: number, y: number): void {
  const H = heatLook(), a = -Math.PI * 0.85 + H.k * Math.PI * 0.7; px(x - 2, y - 3, 5, 7, LAMP_EDGE); px(x - 3, y - 2, 7, 5, LAMP_EDGE); px(x - 2, y - 2, 5, 5, H.locked ? INK_LINE : heatCol(H.k));
  px(x, y, 1, 1, INK_LINE); px(Math.round(x + Math.cos(a) * 2), Math.round(y + Math.sin(a) * 2), 1, 1, INK_LINE);
}
/** In the hero's hands instead of the revolver, from the shoulder's frame: two short cannons one over the other; `fist`: the iron one. */
export function suitGuns(h: Hero): void {
  const t = h.state === 'move' && (h.mkey ?? '').startsWith('atk') ? h.mt : -1;
  if (t >= 0 && h.move?.hits) { tone(8, -5, 13, 11, PLATE); px(8, -5, 13, 1, LIT); px(19, -6, 6, 13, PLATE[1]); for (const v of [-5, -2, 1, 4]) px(24, v, 3, 2, LAMP_EDGE); return; }
  const lit = (i: number): boolean => { const s = h.move?.shots?.[i]; return t >= 0 && !!s && t >= s.t && t < s.t + 0.05; };
  for (const [i, v] of [[0, -4], [1, 2]] as const) { const b = lit(i) ? 2 : 0; tone(7 - b, v, 15, 5, PLATE); px(7 - b, v, 15, 1, LIT); px(12 - b, v, 2, 5, LAMP_EDGE); px(22 - b, v - 1, 3, 7, PLATE[1]); px(24 - b, v, 1, 5, INK_LINE); }
}

/** The jets, light only, under the figure in the hero's own frame: four tongues of lamp fire blown down and back, longer the quicker he goes. */
export function suitJets(h: Hero, x: number, by: number): void {
  const go = Math.min(1, Math.abs(h.vx) / 200), t = game.atime, a = g.globalAlpha;
  [[-3, 0], [3, 0], [x - 18, -25 + by], [x - 18, -8 + by]].forEach(([u, v], i) => {
    const n = 4 + Math.round(go * 6 + Math.abs(Math.sin(t * 31 + i * 1.9)) * 2);
    for (let j = 0; j < n; j++) { const q = j / n; g.globalAlpha = a * (1 - q * 0.7); px(u - (i < 2 ? go * j * 0.9 : go * j) - (1 - q) * 1.5, v + (i < 2 ? Math.min(j, LIFT) : j * (1 - go * 0.6)), Math.max(1, Math.round(4 * (1 - q))), 1, q < 0.25 ? GOLD : q < 0.6 ? LAMP : FIRE); }
  });
  g.globalAlpha = a;
}

/** The box on its way down over the hero, whistling, a tail of fire above it; landed, its four boards fall outward and are gone. */
export function drawSuitBox(cam: number): void {
  const h = W.hero, L = suitLook(); if (!h || !L) return;
  const x = Math.round(h.x - cam), y = Math.round(h.y), OPEN = 0.45;
  if (L.fall !== null) {
    const z = Math.round((1 - L.fall) * 270), a = g.globalAlpha; g.globalAlpha = a * 0.35 * L.fall; px(x - 22, y - 2, 44, 4, '#000000'); g.globalAlpha = a;
    for (let i = 0; i < 7; i++) { g.globalAlpha = a * (0.8 - i * 0.1); px(x - 12 + i + ((i + Math.floor(game.atime * 40)) % 2) * 2, y - z - 62 - i * 9, 24 - i * 3, 9, i < 2 ? GOLD : i < 4 ? FIRE : '#8a4a24'); } g.globalAlpha = a;
    crate(x, y - z); return;
  }
  if (L.age >= OPEN) return;
  const u = clamp(L.age / 0.16, 0, 1), a = g.globalAlpha; g.globalAlpha = a * clamp((OPEN - L.age) / 0.15, 0, 1);
  for (const s of [-1, 1]) { g.save(); g.translate(x + s * 20, y); g.rotate(s * u * Math.PI * 0.48); board(s < 0 ? 0 : -5, -52, 5, 52); g.restore(); } // the sides
  const f = Math.round(52 * (1 - u)); if (f > 4) board(x - 20, y - f, 40, f); else board(x - 20, y + 2, 40, 7); // the front, flat on the floor before him
  g.globalAlpha = a;
}
function board(x: number, y: number, w: number, h: number): void { px(x, y, w, h, INK_LINE); px(x + 1, y + 1, w - 2, h - 2, WOOD); if (w > h) for (let i = 8; i < w; i += 10) px(x + i, y + 1, 1, h - 2, WOOD_DK); else for (let i = 8; i < h; i += 10) px(x + 1, y + i, w - 2, 1, WOOD_DK); if (h > 6 && w > 6) { px(x + 1, y + 3, w - 2, 2, PLATE[1]); px(x + 1, y + h - 5, w - 2, 2, PLATE[1]); } }
/** A big riveted chest, 奥托's pipe painted on it. */
function crate(x: number, y: number): void {
  px(x - 22, y - 54, 44, 54, INK_LINE); px(x - 21, y - 53, 42, 52, WOOD); for (let i = 1; i < 5; i++) px(x - 21 + i * 8, y - 53, 1, 52, WOOD_DK);
  for (const v of [-53, -30, -7]) { px(x - 21, y + v, 42, 5, PLATE[1]); px(x - 21, y + v, 42, 1, LIT); for (const u of [-19, -7, 5, 17]) px(x + u, y + v + 2, 2, 2, LAMP_EDGE); }
  px(x - 21, y - 53, 3, 52, PLATE[0]); px(x + 18, y - 53, 3, 52, PLATE[2]);
  px(x - 9, y - 19, 11, 2, LAMP); px(x + 2, y - 23, 7, 7, LAMP); px(x + 4, y - 23, 3, 3, WOOD_DK); // the pipe
}
