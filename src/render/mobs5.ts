// M4 small monsters, part two (BACKLOG 108), drawn from docs/ART.md 小怪 and 小怪的招式: 星塔傀儡 (a construct of brass
// and crystal; the forehead crystal gathers 星塔蓝 light touched with 奇术紫 and lets go a slow orb; a brass fist) and 时之残影
// (a translucent 奇术紫 figure with a short staff, moving in reverse after each strike). Faces right; mirrored for face −1.
// Also the orb in flight and the floor strip 倒放 strikes a second time.
import { clamp } from '../logic/util';
import { W } from '../logic/state';
import { rewindPose } from '../logic/mobs5';
import type { Mon, OrbProj } from '../logic/types';
import { g, px, ell, tintColor } from './gfx';

const BRASS = '#a07a3a', BRASS_L = '#c49a52', BRASS_D = '#6e5228', BRASS_DD = '#4a361c', RIVET = '#d8b46a';
const TOWER = '#3a4a8a', TOWER_L = '#5a6cc0', ARCANE = '#9b6bff', ARCANE_L = '#c4a8ff', INK = '#0b0d18';
const ROBE = '#6a48b8', ROBE_D = '#46307e', ROBE_L = '#8c6ad8', FACE = '#b8a2ee', STAFF = '#a58ae0';

function knockRot(s: string): number { return s === 'air' ? -0.8 : s === 'down' || s === 'dead' ? -Math.PI / 2 : s === 'getup' ? -0.6 : 0; }
/** A stroked path in colour `c` (tint-aware), `w` px wide. */
function line(pts: number[][], c: string, w = 1): void {
  g.strokeStyle = tintColor() || c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke();
}

/** The brass fist on its forearm, `reach` px ahead of the shoulder at (x, y). */
function fist(x: number, y: number, reach: number): void {
  px(x, y - 2, reach, 4, BRASS_D); px(x, y - 2, reach, 1, BRASS_L);
  px(x + reach - 1, y - 4, 7, 8, BRASS); px(x + reach - 1, y - 4, 7, 2, BRASS_L); px(x + reach + 5, y - 3, 1, 6, BRASS_DD);
  px(x + reach + 1, y - 1, 4, 1, BRASS_DD);
}

/**
 * 星塔傀儡: squat brass legs, a riveted brass barrel of a body with crystal plates set in it, a domed brass head with a
 * crystal in the forehead. Aim: the crystal gathers light, brighter and brighter, then flares as the orb goes. Punch: the
 * brass fist drawn back, then driven its full reach forward.
 */
export function drawConstruct(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.construct, O = M.attacks.orb, P = M.attacks.punch;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = e.dead ? -Math.PI / 2 : knockRot(s); if (rot) { g.translate(0, -8); g.rotate(rot); g.translate(0, 8); }
  const stride = s === 'walk' ? Math.sin(e.anim * 6) * 3 : 0, bob = s === 'walk' ? Math.abs(Math.sin(e.anim * 6)) : 0;
  let reach = 4, lean = 0, glow = 0.25;
  if (s === 'wind') { const k = clamp(e.st / P.wind, 0, 1); reach = 4 - 8 * k; lean = -2 * k; }
  if (s === 'punch') { reach = P.box![1] - 10; lean = 3; }
  if (s === 'recover' && e.mv === 'punch') { reach = 4 + (P.box![1] - 14) * (1 - clamp(e.st / P.recover, 0, 1)); lean = 2; }
  if (s === 'aim') glow = e.hitDone ? Math.max(0.25, 1 - (e.st - O.wind) / 0.25) : 0.3 + 0.7 * clamp(e.st / O.wind, 0, 1);
  if (s === 'hurt') lean = -3;
  const by = -30 + bob;
  // the far arm (behind the body), then the legs
  px(-6 + lean, by + 6, 4, 10, BRASS_DD);
  px(-6 + stride, -12, 5, 12, BRASS_D); px(-7 + stride, -3, 7, 3, BRASS_DD);
  px(1 - stride, -12, 5, 12, BRASS); px(0 - stride, -3, 8, 3, BRASS_D); px(2 - stride, -8, 3, 2, RIVET);
  // body: a riveted brass barrel with two crystal plates
  const bx = -8 + lean * 0.5;
  px(bx, by, 16, 19, BRASS_D); px(bx + 1, by, 14, 17, BRASS); px(bx + 1, by, 14, 2, BRASS_L); px(bx, by + 17, 16, 2, BRASS_DD);
  for (const [rx, ry] of [[1, 3], [13, 3], [1, 14], [13, 14]]) px(bx + rx, by + ry, 1, 1, RIVET);
  px(bx + 4, by + 5, 3, 7, TOWER); px(bx + 4, by + 5, 1, 7, TOWER_L); px(bx + 9, by + 5, 3, 7, TOWER); px(bx + 9, by + 5, 1, 7, TOWER_L);
  // head: a brass dome with a forehead crystal and a slit of a visor
  const hx = -5 + lean, hy = by - 9;
  ell(hx + 5, hy + 5, 6, 5, BRASS_D); ell(hx + 5, hy + 4, 5.5, 4.5, BRASS); px(hx + 1, hy + 2, 8, 1, BRASS_L);
  px(hx + 5, hy + 6, 5, 1, INK);
  // the forehead crystal: a diamond of 星塔蓝 set in a brass rim with a lit facet; the light it gathers sits above the visor
  const cx = hx + 8, cy = hy + 1;
  if (glow > 0.3 && !tintColor()) { const a0 = g.globalAlpha; g.globalAlpha = a0 * 0.45 * glow; ell(cx + 1, cy - 2, 2 + 5 * glow, 2 + 4 * glow, TOWER_L); g.globalAlpha = a0 * 0.6 * glow; ell(cx + 1, cy - 2, 1.5 + 3 * glow, 1.5 + 2.5 * glow, ARCANE); g.globalAlpha = a0; }
  px(cx - 2, cy - 1, 6, 3, BRASS_DD); px(cx, cy - 3, 2, 7, BRASS_DD);
  px(cx - 1, cy - 1, 4, 3, TOWER); px(cx, cy - 2, 2, 5, TOWER); px(cx, cy - 1, 1, 2, glow > 0.6 ? ARCANE_L : TOWER_L); px(cx + 1, cy, 1, 1, ARCANE);
  // the near arm and its brass fist
  fist(3 + lean, by + 8, reach);
  g.restore();
}

/** The short staff from the hand at (0, 0), `a` radians from pointing straight ahead (negative raises it), with a violet gem. */
function staff(a: number): void {
  const L = 17, tx = Math.cos(a) * L, ty = Math.sin(a) * L;
  line([[-Math.cos(a) * 3, -Math.sin(a) * 3], [tx, ty]], STAFF, 2);
  ell(tx, ty, 2, 2, ARCANE); px(Math.round(tx) - 1, Math.round(ty) - 1, 1, 1, ARCANE_L);
}
/** The robed figure, hood and staff arm; `a` is the staff angle, `lean` px forward. */
function figure(a: number, lean: number, stride: number): void {
  px(-3 + stride, -6, 3, 6, ROBE_D); px(1 - stride, -6, 3, 6, ROBE_D);
  g.fillStyle = tintColor() || ROBE; g.beginPath(); g.moveTo(-7 + lean * 0.3, -3); g.lineTo(-3 + lean, -27); g.lineTo(4 + lean, -27); g.lineTo(7 + lean * 0.3, -3); g.closePath(); g.fill();
  px(-1 + lean * 0.7, -24, 2, 18, ROBE_L); px(-6, -5, 13, 2, ROBE_D);
  ell(1 + lean, -31, 4.5, 5, ROBE_D); ell(1.5 + lean, -30.5, 3.5, 4, FACE); px(1 + lean, -36, 4, 3, ROBE_D);
  px(3 + lean, -31, 1, 1, ARCANE_L); px(1 + lean, -31, 1, 1, ARCANE_L);
  g.save(); g.translate(3 + lean, -20); staff(a); g.restore();
  px(1 + lean, -22, 4, 4, ROBE_L);
}

/**
 * 时之残影: a translucent violet mage with a short staff, faint afterimages trailing. Wind-up: the staff raised high behind;
 * strike: it knocks forward; then the whole move plays back in reverse (`again` s, the staff rising back, the afterimages
 * running ahead of it) and strikes the same spot again before it settles.
 */
export function drawEcho(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.echo.attacks.rewind, up = -2.3, down = 0.45, again = A.again ?? 0;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = e.dead ? -Math.PI / 2 : knockRot(s); if (rot) { g.translate(0, -8); g.rotate(rot); g.translate(0, 8); }
  const a0 = g.globalAlpha, stride = s === 'walk' ? Math.sin(e.anim * 8) * 2 : 0;
  let a = -0.6, lean = 0, ghosts: number[] = [];
  if (s === 'wind') { const k = clamp(e.st / A.wind, 0, 1); a = -0.6 + (up + 0.6) * k; lean = -2 * k; }
  if (s === 'rewind') { a = down; lean = 3; ghosts = [up, (up + down) / 2]; }
  if (s === 'recover') {
    // the same clock as the second strike (logic/mobs5.ts rewindPose): played back in reverse, then the same spot struck again
    const pose = rewindPose(e);
    if (pose && 'back' in pose) { const k = pose.back; a = down + (up - down) * k; lean = 3 - 5 * k; ghosts = [down, down + (up - down) * k * 0.5]; }
    else if (pose) { a = down; lean = 3; ghosts = [up]; }
    else { const k = clamp((e.st - again) / Math.max(0.01, A.recover - again), 0, 1); a = down + (-0.6 - down) * k; lean = 3 * (1 - k); }
  }
  if (s === 'hurt') lean = -3;
  if (!tintColor()) {
    // afterimages: the poses just behind it in time, fainter
    ghosts.forEach((ga, i) => { g.globalAlpha = a0 * (0.18 - i * 0.06); figure(ga, lean - 3 - i * 2, 0); });
    if (s === 'walk') { g.globalAlpha = a0 * 0.15; g.save(); g.translate(-4, 0); figure(a, lean, -stride); g.restore(); }
  }
  g.globalAlpha = a0 * (e.dead ? 0.45 : 0.68);
  figure(a, lean, stride);
  g.globalAlpha = a0;
  g.restore();
}

/** A 星塔傀儡 orb: a slow ball of 星塔蓝 light with a 奇术紫 heart, a short fading trail behind it. */
export function drawOrb(p: OrbProj, sx: number): void {
  const sy = Math.round(p.y - p.z), d = Math.sign(p.vx) || 1, r = p.A.radius ?? 0, pulse = 1 + 0.12 * Math.sin(p.t * 20);
  const a0 = g.globalAlpha;
  for (let i = 1; i <= 3; i++) { g.globalAlpha = a0 * (0.3 - i * 0.07); ell(sx - d * i * 5, sy, r * 0.6, r * 0.5, TOWER_L); }
  g.globalAlpha = a0 * 0.35; ell(sx, sy, r * pulse, r * pulse, TOWER_L);
  g.globalAlpha = a0; ell(sx, sy, r * 0.6, r * 0.6, TOWER); ell(sx, sy, r * 0.35, r * 0.35, ARCANE); px(sx - 1, sy - 2, 2, 2, ARCANE_L);
}
