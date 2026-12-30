// M4 small monsters, part two (BACKLOG 108; redrawn for M6, BACKLOG 179), drawn from docs/ART.md 小怪 and 小怪的招式: 星塔傀儡 (a construct of brass
// and crystal; the forehead crystal gathers 星塔蓝 light touched with 奇术紫 and lets go a slow orb; a brass fist) and 时之残影
// (a translucent 奇术紫 figure with a short staff, moving in reverse after each strike). Faces right; mirrored for face −1.
// Also the orb in flight and the floor strip 倒放 strikes a second time.
import { W } from '../logic/state';
import { rewindPose } from '../logic/mobs5';
import type { Mon, OrbProj } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { limb, type Ramp } from './figure';
import { dome, hull, STAND, tatters } from './bossFigure';
import { at, breathe, gait, jolt, leg, loose, mob, part, puff, rod, stance, trail } from './mobFigure';

const BRASS: Ramp = ['#cfa65a', '#8c6a38', '#4e3a22'], BRASS_D: Ramp = ['#8c6a38', '#4e3a22', '#33261a'], TOWER = '#3a4a8a', TOWER_L = '#5a6cc0', GLASS: Ramp = ['#8ea2f0', TOWER_L, TOWER], ARCANE = '#9b6bff', ARCANE_L = '#c4a8ff', INK = '#0b0d18';
/** 时之残影: violet gone grey, a step darker than an 奇术师's robe (BACKLOG 306b). */
const ROBE: Ramp = ['#8d7cb8', '#6a5a96', '#43396a'], ROBE_D: Ramp = ['#6a5a96', '#43396a', '#2a2348'], FACE = '#d4c4fa', STAFF: Ramp = ['#d4c4fa', '#8d7cb8', '#6a5a96'];
/** Half a clock's marks standing over its head, going backwards (BACKLOG 306b). */
function backTicks(hx: number, hy: number, t: number): void {
  const u = 1 - (t * 0.6) % 1, a0 = g.globalAlpha, at = (r: number): [number, number] => [r, r * 0.95];
  for (let i = 0; i < 7; i++) {
    const k = (i + u) / 7, q = Math.PI * (1 + k), long = (i + Math.floor(t * 0.6)) % 3 === 0; g.globalAlpha = a0 * Math.min(1, k * 6, (1 - k) * 6);
    for (const [grow, c] of [[1, INK], [0, FACE]] as const) for (let r = 12; r < (long ? 16 : 14); r++) { const [u1, v1] = at(r); px(Math.round(hx + Math.cos(q) * u1) - grow, Math.round(hy + Math.sin(q) * v1) - grow, 2 + 2 * grow, (long ? 2 : 1) + 2 * grow, c); }
  }
  g.globalAlpha = a0;
}

/** A long crystal standing in its brass: `w` × `h` with a pointed top, one lit facet. */
const crystal = (x: number, y: number, w: number, h: number): void => { px(x + 1, y - 1, w - 2, 1, GLASS[0]); px(x, y, w, h, GLASS[1]); px(x, y, 1, h, GLASS[0]); px(x + w - 1, y, 1, h, GLASS[2]); px(x + 1, y + h - 2, w - 2, 1, GLASS[2]); };

/**
 * 星塔傀儡: tall and narrow, a brass cage of a body round one great blue crystal, hoops like an astrolabe's, a domed head with
 * a crystal in the forehead, crystal shoulders. Aim: the crystal gathers light, brighter and brighter, then flares as the
 * orb goes. Punch: the brass fist drawn back, then driven its full reach forward.
 */
export function drawConstruct(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.construct, O = M.attacks.orb, P = M.attacks.punch, b = breathe(e); let L = gait(e, 6, 5, 2), lean = jolt(e, 7), fx = 8, fy = -14 - b.late, glow = 0.25;
  if (s === 'wind') { const k = part(e, P.wind * 0.8); fx = 8 - 22 * k; fy = -14 - 17 * k; lean = -8 * k; L = stance(2 + 5 * k, 4 + 3 * k); } // the fist cocked high behind the shoulder, clear of the body
  if (s === 'punch') { const k = part(e, 0.05); fx = -14 + 43 * k; fy = -31 + 8 * k; lean = -8 + 16 * k; L = stance(5 + 5 * k, 6); }
  if (s === 'recover' && e.mv === 'punch') { const k = part(e, P.recover); fx = 29 - 21 * k; fy = -23 + 9 * k; lean = 8 * (1 - k); L = stance(10 - 8 * k, 6 - 5 * k); }
  if (s === 'aim') { glow = e.hitDone ? Math.max(0.25, 1 - (e.st - O.wind) / 0.25) : 0.3 + 0.7 * part(e, O.wind); lean = e.hitDone ? -5 * Math.max(0, 1 - (e.st - O.wind) / 0.3) : 3 * part(e, 0.3); L = stance(3, 3); fx = 6; fy = -11; }
  if (s === 'air' || s === 'down' || e.dead) { fx = 10; fy = -20 + 4 * part(e, 0.4); L = stance(4, 1); glow = 0; }
  const y0 = L.dip - b.up, bx = Math.round(lean * 0.6), hx = Math.round(bx + lean * 0.3), cx = hx + 4, cy = y0 - 37;
  mob(e, sx, sy, false, () => {
    limb(bx + 7, y0 - 26, bx + 10, y0 - 18, 3, 3, BRASS_D); limb(bx + 10, y0 - 18, bx + 9, y0 - 11, 3, 3, BRASS_D); px(bx + 7, y0 - 11, 5, 4, BRASS_D[1]);
    leg(-3, -11 + L.dip, -4 + L.legB, L.liftB, 4, BRASS_D, BRASS_D); leg(3, -11 + L.dip, 4 + L.legA, L.liftA, 4, BRASS, BRASS); px(3 + L.legA * 0.6, -8, 3, 2, GLASS[1]);
    // the cage: shoulders, two ribs, the waist, with the crystal showing between them
    hull([[-29, -7, 8], [-25, -9, 10], [-15, -6, 7], [-11, -7, 8]], BRASS, bx, y0, 2, 0.34); px(bx - 3, y0 - 26, 8, 13, INK); crystal(bx - 2, y0 - 25, 6, 11); px(bx - 8, y0 - 22, 17, 1, BRASS[0]); px(bx - 8, y0 - 21, 17, 1, BRASS[2]); px(bx - 6, y0 - 16, 14, 1, BRASS[0]);
    for (const [x, y] of [[-6, -27], [6, -27], [-5, -13], [6, -13]]) px(bx + x, y0 + y, 1, 1, BRASS[0]);
    // head: a brass dome, a visor slit, the forehead crystal in its setting, a ring standing off the crown
    px(hx - 2, y0 - 31, 5, 3, BRASS[2]); dome(hx, y0 - 35, 6, 5, BRASS); px(hx - 1, y0 - 34, 8, 2, INK); px(hx + 3, y0 - 34, 2, 1, TOWER_L); px(hx - 5, y0 - 31, 11, 1, BRASS[1]);
    const r = Math.floor(e.anim * 3) % 4, w = [5, 4, 2, 4][r]; px(hx - w, y0 - 43, w * 2, 1, BRASS[0]); px(hx - w - 1, y0 - 42, 1, 2, BRASS[1]); px(hx + w, y0 - 42, 1, 2, BRASS[2]); px(hx, y0 - 42, 1, 2, BRASS[1]);
    px(cx - 2, cy - 2, 5, 5, BRASS[2]); px(cx - 1, cy - 2, 3, 5, GLASS[1]); px(cx - 2, cy - 1, 5, 3, GLASS[1]); px(cx - 1, cy - 1, 2, 2, glow > 0.6 ? ARCANE_L : ARCANE);
    // the near arm: a crystal shoulder, the piston, the heavy fist
    const X = bx + fx, Y = y0 + fy, ax = bx - 5, ay = y0 - 26, ex = (ax + X) / 2 - (fx > 20 ? 0 : 3), ey = (ay + Y) / 2 + (fx > 20 ? 0 : 2); limb(ax, ay, ex, ey, 4, 3, BRASS); limb(ex, ey, X, Y, 3, 3, [BRASS[0], BRASS[0], BRASS[2]]); dome(ax, ay, 4, 4, BRASS); crystal(ax - 1, ay - 5, 4, 5);
    dome(X + 3, Y, 5, 5, BRASS); px(X - 1, Y - 4, 2, 8, BRASS[2]); for (const i of [-3, 0, 3]) px(X + 5, Y + i - 1, 3, 1, BRASS[2]);
  }, { pivot: 8, over: () => { if (glow > 0.3 && loose(e)) { const a0 = g.globalAlpha; g.globalAlpha = a0 * 0.35 * glow; ell(cx, cy, 3 + 7 * glow, 3 + 7 * glow, TOWER_L); g.globalAlpha = a0 * 0.7 * glow; ell(cx, cy, 1 + 3 * glow, 1 + 3 * glow, ARCANE_L); g.globalAlpha = a0; for (let i = 0; i < 4; i++) { const f = 1 - ((e.st * 2.2 + i / 4) % 1), a = i * 1.7 + e.st * 2; if (!e.hitDone) puff(cx + Math.cos(a) * 11 * f, cy + Math.sin(a) * 9 * f, 2, i % 2 ? ARCANE_L : TOWER_L, 0.9 * glow); } } } });
}

/** The hooded mage and the staff arm; `a` is the staff's angle from straight ahead (negative raises it). */
function mage(a: number, lean: number, L: typeof STAND, y0: number, sw: number): void {
  const bx = Math.round(lean * 0.6), hx = Math.round(bx + lean * 0.4), x = bx + 3, y = y0 - 22, h = at(x, y, Math.min(0.6, a * 0.7), 6 + Math.max(0, lean) * 0.4);
  px(-4 + L.legB, -2 - L.liftB, 5, 2, ROBE_D[2]); px(1 + L.legA, -2 - L.liftA, 6, 2, ROBE_D[1]); limb(bx + 4, y0 - 24, bx + 8, y0 - 15, 4, 5, ROBE_D);
  hull([[-29, -3, 4], [-26, -5, 6], [-16, -5, 5], [-5, -7 - sw * 0.6, 7]], ROBE, bx * 0.6, y0, 2, 0.36); tatters(-7 - sw, 7, y0 - 5, [3, 4, 2, 4, 3], sw * 0.5, ROBE); px(bx - 4, y0 - 17, 10, 2, ROBE_D[2]); px(bx + 1, y0 - 26, 1, 20, ROBE[0]); px(bx + 2, y0 - 15, 2, 6, ROBE_D[1]);
  // hood with its point blown back, the pale face, two violet eyes
  limb(hx - 3, y0 - 35, hx - 7 - sw, y0 - 33, 4, 1, ROBE_D); dome(hx + 1, y0 - 33, 5, 5, ROBE); px(hx + 1, y0 - 35, 5, 6, ROBE[2]); px(hx + 2, y0 - 34, 4, 5, FACE); px(hx + 3, y0 - 33, 1, 2, ROBE_D[2]); px(hx + 5, y0 - 33, 1, 2, ROBE_D[2]);
  rod(h[0], h[1], a, -8, 17, 2, 2, STAFF); const [u, v] = at(h[0], h[1], a, 19); dome(u, v, 2, 2, [FACE, ARCANE, ROBE[1]]); limb(x - 5, y - 2, h[0], h[1], 5, 4, ROBE); px(h[0] - 1, h[1] - 1, 3, 3, FACE);
}
/** Whose picture each afterimage of an echo is. */
const ghostOf = new WeakMap<Mon, object[]>();

/**
 * 时之残影: a translucent violet mage with a short staff, faint afterimages trailing. Wind-up: the staff raised high behind;
 * strike: it knocks forward; then the whole move plays back in reverse (`again` s, the staff rising back, the afterimages
 * running ahead of it) and strikes the same spot again before it settles.
 */
export function drawEcho(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.echo.attacks.rewind, up = -2.3, down = 0.25, again = A.again ?? 0, a0 = g.globalAlpha, b = breathe(e); let L = gait(e, 8, 4, 2);
  let a = -0.9, lean = jolt(e, 5), ghosts: number[] = [];
  if (s === 'wind') { const k = part(e, A.wind); a = -0.9 + (up + 0.9) * k; lean = -4 * k; L = stance(2, 3); }
  if (s === 'rewind') { a = down; lean = 13; ghosts = [up, (up + down) / 2]; L = stance(6, 3); }
  if (s === 'recover') {
    // the same clock as the second strike (logic/mobs5.ts rewindPose): played back in reverse, then the same spot struck again
    const pose = rewindPose(e);
    if (pose && 'back' in pose) { const k = pose.back; a = down + (up - down) * k; lean = 13 - 17 * k; ghosts = [down, down + (up - down) * k * 0.5]; L = stance(6 - 4 * k, 3); }
    else if (pose) { a = down; lean = 13; ghosts = [up]; L = stance(6, 3); }
    else { const k = part({ ...e, st: e.st - again }, A.recover - again); a = down + (-0.9 - down) * k; lean = 13 * (1 - k); L = stance(6 * (1 - k), 3 * (1 - k)); }
  }
  if (s === 'air' || s === 'down' || e.dead) { a = -0.9 + 0.8 * part(e, 0.4); L = stance(4, 1); }
  const y0 = L.dip - b.up, sw = trail(e, 4);
  if (loose(e)) {
    // afterimages: the poses just behind it in time, fainter (none over a status outline)
    const of = ghostOf.get(e) ?? [{}, {}]; ghostOf.set(e, of); const near = lean;
    ghosts.forEach((ga, i) => { g.globalAlpha = a0 * (0.32 - i * 0.12); mob(e, sx - e.face * (4 + i * 4), sy, false, () => mage(ga, near * 0.4 - 2, L, y0, sw), { of: of[i] }); });
    if (s === 'walk') { g.globalAlpha = a0 * 0.25; mob(e, sx - e.face * 6, sy, false, () => mage(a, lean, STAND, y0, sw), { of: of[0] }); }
  }
  g.globalAlpha = a0 * (tinted() ? 1 : e.dead ? 0.5 : 0.78); mob(e, sx, sy, false, () => mage(a, lean, L, y0, sw), { pivot: 8, over: () => { if (loose(e)) backTicks(Math.round(lean) + 2, y0 - 33, e.anim); } }); g.globalAlpha = a0;
}

/** A 星塔傀儡 orb: a slow ball of 星塔蓝 light with a 奇术紫 heart, a short fading trail behind it. */
export function drawOrb(p: OrbProj, sx: number): void {
  const sy = Math.round(p.y - p.z), d = Math.sign(p.vx) || 1, r = p.A.radius ?? 0, pulse = 1 + 0.12 * Math.sin(p.t * 20);
  const a0 = g.globalAlpha;
  for (let i = 1; i <= 3; i++) { g.globalAlpha = a0 * (0.3 - i * 0.07); ell(sx - d * i * 5, sy, r * 0.6, r * 0.5, TOWER_L); }
  g.globalAlpha = a0 * 0.35; ell(sx, sy, r * pulse, r * pulse, TOWER_L);
  g.globalAlpha = a0; ell(sx, sy, r * 0.6, r * 0.6, TOWER); ell(sx, sy, r * 0.35, r * 0.35, ARCANE); px(sx - 1, sy - 2, 2, 2, ARCANE_L);
}
