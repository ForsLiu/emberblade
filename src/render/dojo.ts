// 修炼场's three training posts (BACKLOG 41, docs/ART.md 木桩; the yard they stand in: render/yard.ts): a post with one crossbar arm,
// straw padding and a red cloth (小怪); a thicker one with two arms and an iron band (精英); a massive pillar with two
// arms and a dark gold iron knot on the chest (首领), the weak spot, flashing starlight white while the sweep can be
// interrupted. The arm swings back, then sweeps forward, drawn exactly as long as the attack reaches (40 / 52 / 70 px).
import { DARK_GOLD } from '../logic/consts';
import { game, W } from '../logic/state';
import { postAttack, postBreakable } from '../logic/dojo';
import { turnWide } from '../logic/trainKnife';
import type { Mon } from '../logic/types';
import { drawStraw } from './knifeYard'; import { drawQuintain } from './shieldYard';
import { g, px } from './gfx';

const WOOD = '#6b4a2e', WOOD_L = '#8a6340', WOOD_D = '#4a321e', STRAW = '#a8894a', STRAW_L = '#c4a560', STRAW_D = '#8a6f3a', CLOTH = '#a83232', IRON = '#4a4a55', IRON_L = '#6a6a78';

/**
 * The arm seen from the side as it sweeps round flat: `ext` how far it reaches forward (negative: behind the post),
 * `tilt` how far it is raised. At rest a short crossbar; winding up it twists back and up; sweeping it comes round to
 * the front at full reach (the attack box's far edge); recovering it drops back.
 */
function armPose(e: Mon): { ext: number; tilt: number; out: boolean } {
  const A = postAttack(e), reach = A.box![1];
  if (e.state === 'wind') { const k = Math.min(1, e.st / A.wind); return { ext: -reach * k, tilt: 0.35 * k, out: true }; }
  if (e.state === 'swing') { const k = Math.min(1, e.st / Math.max(0.01, A.hitAt ?? 0.01)); return { ext: reach * (2 * k - 1), tilt: 0.35 * (1 - k), out: true }; }
  if (e.state === 'recover') { const k = Math.min(1, e.st / A.recover); return { ext: reach * (1 - k * 0.7), tilt: -0.2 * k, out: true }; }
  return { ext: 0, tilt: 0, out: false };
}

/** One arm from the pivot at (0, y): `ext` px forward (or behind when negative), raised by `tilt`, `t` thick. */
function arm(y: number, ext: number, tilt: number, t: number): void {
  g.save(); g.translate(0, y); g.rotate(ext >= 0 ? -tilt : tilt);
  const x0 = Math.min(0, ext), len = Math.max(2, Math.abs(ext));
  px(x0, -t / 2, len, t, WOOD); px(x0, -t / 2, len, 1, WOOD_L);
  g.restore();
}

/** A stuffed sack for a head, a face painted on the side it looks to and a tuft of straw at the back: which way it has turned is seen from afar (渡鸦夫人's, BACKLOG 290). */
function sackHead(y: number): void {
  px(-6, y + 1, 12, 9, '#2a1e14'); px(-5, y, 10, 11, '#2a1e14'); px(-5, y + 1, 10, 9, '#c8b48c'); px(-5, y + 1, 3, 9, '#94805c'); px(-4, y + 9, 8, 2, CLOTH);
  px(0, y + 3, 2, 3, '#1a1014'); px(3, y + 3, 2, 3, '#1a1014'); px(5, y + 5, 4, 2, '#a83232'); px(1, y + 7, 4, 1, '#1a1014'); for (const [i, j] of [[-9, 2], [-8, 5], [-10, 7]] as const) px(i, y + j, 4, 1, STRAW_L);
}
/** A 修炼场 post (kind 'post'): size from its settings; lying down once its HP ran out. */
export function drawPost(e: Mon, sx: number, sy: number): void {
  if (e.post!.straw) { drawStraw(e, sx, sy); return; } // a 草人 (BACKLOG 283)
  if (e.post!.sack) { drawQuintain(e, sx, sy); return; } // the 转靶 (BACKLOG 317)
  const P = e.post!, H = e.h, W2 = e.w / 2, wob = e.flash > 0 ? Math.round(Math.sin(e.flash * 90)) : 0;
  g.save(); g.translate(sx + wob, sy); g.scale(e.face * Math.max(0.12, turnWide(e)), 1);
  if (e.state === 'fallen') g.rotate(-Math.min(Math.PI / 2, e.st * 8) * Math.sign(e.vx || -1) * e.face);
  px(-W2 - 2, -2, e.w + 4, 2, '#2a1e14'); // base in the sand
  const pose = armPose(e);
  if (P.size === 'mob') {
    px(-2, -H, 4, H, WOOD); px(-2, -H, 1, H, WOOD_L);
    if (pose.out) arm(-H + 10, pose.ext, pose.tilt, 3); else { px(-11, -H + 9, 22, 3, WOOD); px(-11, -H + 9, 22, 1, WOOD_L); }
    px(-5, -H + 6, 10, 20, STRAW); px(-5, -H + 6, 2, 20, STRAW_L); px(3, -H + 6, 2, 20, STRAW_D);
    for (let i = 0; i < 4; i++) px(-5, -H + 9 + i * 5, 10, 1, STRAW_D);
    px(-5, -H + 15, 10, 3, CLOTH); px(4, -H + 16, 3, 5, CLOTH); if (P.face) sackHead(-H - 3);
  } else if (P.size === 'elite') {
    px(-5, -H, 10, H, WOOD); px(-5, -H, 2, H, WOOD_L); px(3, -H, 2, H, WOOD_D);
    if (pose.out) { arm(-H + 12, pose.ext, pose.tilt, 4); arm(-H + 22, pose.ext * 0.8, pose.tilt, 3); }
    else { for (const y of [-H + 11, -H + 21]) { px(-16, y, 32, 4, WOOD); px(-16, y, 32, 1, WOOD_L); } }
    px(-9, -H + 6, 18, 26, STRAW); px(-9, -H + 6, 3, 26, STRAW_L); px(6, -H + 6, 3, 26, STRAW_D);
    for (let i = 0; i < 5; i++) px(-9, -H + 9 + i * 5, 18, 1, STRAW_D);
    px(-9, -H + 18, 18, 3, CLOTH);
    px(-7, -18, 14, 4, IRON); px(-7, -18, 14, 1, IRON_L); // the iron band round the waist
  } else {
    px(-10, -H, 20, H, WOOD); px(-10, -H, 3, H, WOOD_L); px(7, -H, 3, H, WOOD_D);
    for (let y = -H + 4; y < -4; y += 9) px(-10, y, 20, 1, WOOD_D);
    if (pose.out) { arm(-H + 14, pose.ext, pose.tilt, 5); arm(-H + 26, pose.ext * 0.85, pose.tilt, 4); }
    else { for (const y of [-H + 12, -H + 24]) { px(-22, y, 44, 5, WOOD); px(-22, y, 44, 1, WOOD_L); } }
    px(-10, -H + 34, 20, 3, CLOTH);
    // the iron knot on the chest (data/dojo.json `weak`): dark gold; starlight white and flashing while it can be interrupted
    const D = W.D.dojo, wy = -D.weak[1], wx = D.weak[0], lit = postBreakable(e), blink = lit && Math.floor(game.atime * 12) % 2 === 0;
    if (blink) { g.globalAlpha *= 0.4; px(wx - 7, wy - 7, 14, 14, '#fff6d8'); g.globalAlpha /= 0.4; } // weak spot
    px(wx - 4, wy - 4, 8, 8, '#1a1014'); px(wx - 3, wy - 3, 6, 6, blink ? '#fff6d8' : lit ? '#7a6440' : DARK_GOLD); // weak spot
    if (!lit) px(wx - 2, wy - 2, 2, 2, '#d8b878');
  }
  g.restore();
}
