// 维克多, boss form (docs/ART.md 首领·维克多 M4 一段, BACKLOG 111): a scarred bald grand inquisitor about 64 tall in
// black iron armor wound with chains; the 罪匣 (reliquary) on his back is the weak spot (bosses.json `weak`: 14 behind
// his middle, 40 up), cold cyan leaking from its seams; an executioner's greatsword reaching about 76 px with the arm.
// 横斩: the blade hauled up behind, then swept flat forward. 锁链: the chain whirled overhead (the band is on the floor),
// then the arm thrown forward (the chain in flight is render/mobs6.ts drawChain). 处刑斩 (K8): both hands raise the blade
// over his head, the reliquary on his back glowing ever brighter cold cyan, then the blade slams into the floor.
// Changing into 夜罚者 (0.8 s, super armor): the reliquary opens, the ink and cyan of the long night pour out and wrap
// him, ink-black wings grow (span about 64); after it an ink-black winged knight about 80 tall with cold cyan eyes and
// the reliquary open (the card's 夜罚者; the white-gold crack belongs to the hero's 惩戒骑士 avatar, not to him).
// 夜翼俯冲: wings raised, then spread low as he glides; 罪匣开: arms flung wide while the open box fills with light.
// Giving up: on one knee, the greatsword planted in the floor; then he runs off to the right. Faces right; mirrored by
// the caller.
import { DARK_GOLD } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted, tintColor } from './gfx';

const OWN = { iron: '#2a2c34', ironL: '#44474f', ironD: '#17181e', link: '#6a6e78', linkL: '#8e929c', skin: '#a88672', skinD: '#7e6252', scar: '#5e2e30', cloth: '#4a1420', clothD: '#2e0c14', blade: '#7a7e88', bladeL: '#a4a8b0', bladeD: '#4a4e58', grip: '#3a2618', box: '#24222a', boxL: '#3a3640', eye: '#1a1014', wing: '#0b0d18', wingL: '#1a1d2e' };
type Pal = typeof OWN;
/** 夜罚者: ink-black plate and wings (夜墨), the blade's edge and the eyes cold cyan (docs/ART.md: the long night's colours). */
const FORM: Pal = { iron: '#1a1d2e', ironL: '#3a4266', ironD: '#0b0d18', link: '#2e3658', linkL: '#3a4266', skin: '#1a1d2e', skinD: '#0b0d18', scar: '#0b0d18', cloth: '#12142a', clothD: '#0b0d18', blade: '#232a4a', bladeL: '#5fd0e0', bladeD: '#0b0d18', grip: '#0b0d18', box: '#0b0d18', boxL: '#232a4a', eye: '#5fd0e0', wing: '#12142a', wingL: '#232a4a' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo; the cyan rim is drawn by the caller. */
const SHADE: Pal = { iron: '#1c2148', ironL: '#232a58', ironD: '#151938', link: '#2a3266', linkL: '#2a3266', skin: '#232a58', skinD: '#151938', scar: '#151938', cloth: '#151938', clothD: '#0f1230', blade: '#232a58', bladeL: '#2a3266', bladeD: '#151938', grip: '#0f1230', box: '#151938', boxL: '#232a58', eye: '#0f1230', wing: '#151938', wingL: '#1c2148' };
/** The long night pouring from the reliquary: cold cyan and night ink. */
const CYAN = '#5fd0e0', CYAN_L = '#a8eef6', INK = '#0b0d18';
/** The weak spot's colours (docs/ART.md 弱点): dark gold, red in rage, starlight white flashing while breakable. */
const STAR = '#fff6d8'; // weak spot
/** Blade length from the hands to the tip (the reach of 76 is the arm plus this). */
const BLADE = 58;

/**
 * Hands on the grip at (hx, hy), the blade pointing `a` radians (0 straight ahead, −π/2 straight up); `one`: only the
 * back hand holds it (the front one whirls the chain `spin` or is thrown out, `out`). Lean, crouch, stride; the reliquary's
 * glow (0–1) and open; wing angles (back, front) and growth (0–1); kneeling with the blade planted; the change (0–1).
 */
interface Pose { hx: number; hy: number; a: number; one: boolean; spin: number; out: boolean; lean: number; crouch: number; stride: number; glow: number; open: boolean; wb: number; wf: number; wk: number; kneel: boolean; change: number; spread: boolean; raise: boolean; tilt: number }

/** The angle that puts the blade's tip on the floor ahead of (or, `back`, behind) hands at (hx, hy). */
const toFloor = (hy: number, back = false): number => { const a = Math.asin(clamp(-hy / BLADE, -1, 1)); return back ? Math.PI - a : a; };
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

function pose(e: Mon): Pose {
  const big = !!e.form && e.state !== 'form', up = big ? -10 : 0;
  const p: Pose = { hx: 12, hy: -30 + up, a: 0, one: false, spin: 0, out: false, lean: 0, crouch: 0, stride: 0, glow: 0, open: big, wb: -2.45, wf: -0.95, wk: big ? 1 : 0, kneel: false, change: 0, spread: false, raise: false, tilt: 0 };
  p.a = toFloor(p.hy);
  const A = bossMove(e), d = A?.do, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk') p.stride = Math.sin(e.anim * 5) * 3;
  // 横斩: the blade hauled up behind, then swept flat forward (the tip 76 ahead), then let down to the floor
  if (s === 'wind' && e.mv === 'cleave') { const u = clamp(k * 1.6, 0, 1); p.hx = lerp(12, 2, u); p.hy = lerp(-30, -50, u) + up; p.a = lerp(p.a, -2.5, u); p.lean = -2 * u; p.crouch = 2 * u; }
  if (s === 'act' && e.mv === 'cleave') { const u = clamp(e.st / (A?.hitAt || 0.06), 0, 1); p.hx = 18; p.hy = -34 + up; p.a = lerp(-1.4, 0.1, u); p.lean = 4; p.crouch = 2; }
  if (s === 'recover' && e.mv === 'cleave') { const u = clamp(e.st / 0.4, 0, 1); p.hx = 18 - 4 * u; p.hy = -34 + 4 * u + up; p.a = lerp(0.1, toFloor(p.hy), u); p.lean = 3 * (1 - u); }
  // 锁链: the blade trailing behind in the back hand, the chain whirled overhead; then the arm thrown out after it
  if (d === 'chain' && (s === 'wind' || s === 'recover')) { p.one = true; p.hx = -4; p.hy = -30 + up; p.a = toFloor(p.hy, true); }
  if (d === 'chain' && s === 'wind') { p.spin = 0.2 + e.st * 14; p.lean = -1; }
  if (d === 'chain' && s === 'recover') { p.out = true; p.lean = 3; }
  // 处刑斩: both hands bring the blade up over his head (held there, trembling), the reliquary filling with cold cyan; then it falls
  if (s === 'wind' && A?.safeBack) {
    const u = clamp(k / 0.25, 0, 1), tr = k > 0.7 ? Math.sin(e.st * 40) * 0.6 : 0;
    p.hx = lerp(12, 4, u) + tr; p.hy = lerp(-30, -80, u) + up; p.a = lerp(p.a, -1.75, u); p.lean = -1 * u; p.glow = k; p.raise = u > 0.5;
  }
  if ((s === 'act' || s === 'recover') && A?.safeBack) { const u = s === 'recover' ? clamp(e.st / 0.8, 0, 1) : 0; p.hx = 18; p.hy = -26 + up; p.a = toFloor(p.hy); p.crouch = 5 * (1 - u); p.lean = 5 * (1 - u); }
  // 夜翼俯冲: crouched, wings raised high; then gliding low with the wings spread flat, the blade trailing
  if (d === 'dash' && (s === 'wind' || s === 'act' || s === 'recover')) { p.one = true; p.hx = -2; p.hy = -34 + up; p.a = toFloor(p.hy, true); }
  if (d === 'dash' && s === 'wind') { p.crouch = 4 * k; p.lean = 3 * k; p.wb = lerp(-2.45, -1.95, k); p.wf = lerp(-0.95, -1.2, k); }
  if (d === 'dash' && s === 'act') { p.crouch = 6; p.lean = 8; p.wb = -2.95; p.wf = -0.35; p.stride = 4; }
  // 罪匣开: arms flung wide while the open box fills with light; then the ring goes out
  if (d === 'ring' && s === 'wind') { p.crouch = 3 * k; p.glow = k; p.spread = true; p.wb = -2.6; p.wf = -0.7; }
  if (d === 'ring' && s === 'recover') p.glow = clamp(1 - e.st / 0.4, 0, 1);
  if (s === 'flinch') p.lean = -3;
  if (s === 'interrupted') { p.lean = -4; p.crouch = 4; p.hx = 6; p.hy = -22 + up; p.a = toFloor(p.hy); p.tilt = -0.08; }
  // the change (logic/victor.ts formStep): the reliquary opens, the night wraps him, the wings grow
  if (s === 'form') { const F = W.D.bosses[e.bid]?.form, u = clamp(e.st / (F?.time || 1), 0, 1); p.change = u; p.open = u > 0.1; p.glow = 1; p.wk = u; p.crouch = 2; }
  if (s === 'dead' && e.end === 'yield') { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.hx = 14; p.hy = -40 + up; p.a = Math.PI / 2; }
  if (s === 'dead' && e.end === 'flee') { p.stride = Math.sin(e.st * 22) * 6; p.lean = 5; p.hx = 8; p.hy = -36 + up; p.a = -2.3; }
  if (s === 'dead' && e.end !== 'yield' && e.end !== 'flee') { p.lean = -5; p.crouch = 5; p.hx = 10; p.hy = -26 + up; p.a = toFloor(p.hy); }
  return p;
}

/** Chain links from (x0, y0) to (x1, y1): alternating iron rings every 3 px. */
function links(P: Pal, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; px(x - 1, y - (i % 2 ? 1 : 0), 2, i % 2 ? 2 : 1, i % 2 ? P.link : P.linkL); }
}
/** A thick limb from (x0, y0) to (x1, y1), `w` px wide. */
function limb(x0: number, y0: number, x1: number, y1: number, w: number, c: string, hi?: string): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
  for (let i = 0; i <= n; i++) px(x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, w, w, c);
  if (hi) for (let i = 0; i <= n; i++) px(x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, 1, 1, hi);
}
/** A filled polygon in colour `c` (or the outline / hit-flash tint). */
function poly(pts: number[][], c: string): void {
  g.fillStyle = tintColor() || c; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) g.lineTo(q[0], q[1]); g.closePath(); g.fill();
}

/** The executioner's greatsword with the hands at (x, y), pointing `a`: long grip and pommel, a plain cross, a broad flat-tipped blade with a hole near the tip. */
function sword(P: Pal, x: number, y: number, a: number): void {
  g.save(); g.translate(x, y); g.rotate(a);
  px(-8, -1, 12, 3, P.grip); px(-11, -2, 3, 5, P.ironL); px(4, -6, 3, 13, P.ironL);
  px(7, -4, BLADE - 7, 8, P.blade); px(7, -4, BLADE - 7, 1, P.bladeL); px(7, 3, BLADE - 7, 1, P.bladeD);
  px(10, -1, 30, 1, P.bladeD); px(BLADE - 6, -1, 2, 2, P.bladeD);
  g.restore();
}

/** One wing from its root at (x, y), `ang` radians along it, `len` px long: ink membrane with scalloped trailing edge, bony leading edge. */
function wing(P: Pal, x: number, y: number, ang: number, len: number): void {
  if (len < 2) return;
  const c = Math.cos(ang), s = Math.sin(ang), at = (u: number, v: number): number[] => [x + (u * c - v * s) * len, y + (u * s + v * c) * len];
  const side = ang < -Math.PI / 2 ? -1 : 1; // the trailing edge hangs below the wing either way
  poly([at(0, 0), at(0.5, -0.1 * side), at(1, 0), at(0.88, 0.3 * side), at(0.7, 0.2 * side), at(0.56, 0.46 * side), at(0.38, 0.3 * side), at(0.22, 0.5 * side), at(0.04, 0.3 * side)], P.wing);
  poly([at(0.05, 0.05 * side), at(0.5, -0.04 * side), at(0.9, 0.06 * side), at(0.5, 0.16 * side)], P.wingL);
  // the finger bones from the elbow to each scallop, the bony leading edge with a cold cyan rim
  const [mx, my] = at(0.5, -0.1 * side);
  for (const [u, v] of [[0.88, 0.3], [0.56, 0.46], [0.22, 0.5]]) { const [fx, fy] = at(u, v * side); limb(mx, my, fx, fy, 1, P.ironL); }
  const [ex, ey] = at(1, 0); limb(x, y, mx, my, 2, P.ironL); limb(mx, my, ex, ey, 1.5, P.ironL);
  if (!tinted() && P.eye === CYAN) { g.strokeStyle = CYAN; g.lineWidth = 1; g.globalAlpha *= 0.7; g.beginPath(); g.moveTo(mx, my - 1); g.lineTo(ex, ey - 1); g.stroke(); g.globalAlpha /= 0.7; }
}

/** The reliquary (weak spot) at bosses.json `weak`: iron box, cold cyan in its seams, the seal in the weak-spot colours; open (lid up, the night pouring out) as 夜罚者. */
function reliquary(e: Mon, P: Pal, q: Pose): void {
  const [wx, wy] = W.D.bosses[e.bid]?.weak ?? [-14, 40], x = wx + q.lean * 0.6, y = -wy + q.crouch;
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0, rage = e.phase === 2, dark = e.dead && !e.shade;
  if (q.glow > 0 && !tinted() && !dark) { g.globalAlpha *= 0.15 + 0.4 * q.glow; ell(x, y, 9 + 9 * q.glow, 12 + 9 * q.glow, CYAN); ell(x, y, 6 + 4 * q.glow, 8 + 4 * q.glow, CYAN_L); g.globalAlpha = e.shade && !e.dead ? 1 : a0; }
  if (blink) { g.globalAlpha *= 0.4; px(x - 11, y - 13, 22, 26, STAR); g.globalAlpha /= 0.4; } // weak spot
  // the chain strap over the shoulder
  links(P, x + 4, y - 8, x + 12, y - 14);
  px(x - 6, y - 9, 12, 18, P.box); px(x - 6, y - 9, 1, 18, P.boxL); px(x - 7, y + 8, 14, 2, P.boxL);
  for (const [cx, cy] of [[-6, -9], [4, -9], [-6, 6], [4, 6]]) px(x + cx, y + cy, 2, 3, P.ironL);
  if (q.open) {
    // the lid flung up and back, the inside full of the night's light
    g.save(); g.translate(x - 6, y - 9); g.rotate(-2.2); px(0, -1, 14, 3, P.boxL); g.restore();
    px(x - 5, y - 8, 10, 5, dark ? P.boxL : CYAN); if (!dark) px(x - 3, y - 8, 6, 2, CYAN_L);
  } else {
    px(x - 7, y - 11, 14, 3, P.boxL);
    if (!dark) { px(x - 6, y - 8, 12, 1, CYAN); px(x + 2, y + 4, 1, 4, CYAN); px(x - 5, y + 6, 3, 1, CYAN); }
  }
  // the seal: dark gold, red in rage, starlight white flashing while a wind-up can be interrupted; dark once he gives up
  px(x - 3, y - 2, 6, 6, '#1a1014');
  px(x - 2, y - 1, 4, 4, dark ? '#3a3440' : blink ? STAR : brk ? '#7a6440' : rage ? '#c8323a' : DARK_GOLD); // weak spot
  g.globalAlpha = a0;
}

/** The whirled chain: a spiral of links from the hand at (x, y) turning by `spin`, a hooked weight at its end. */
function whirl(P: Pal, x: number, y: number, spin: number): void {
  let lx = x, ly = y;
  for (let i = 1; i <= 16; i++) { const r = 2 + i * 0.8, a = spin - i * 0.38, nx = x + Math.cos(a) * r, ny = y - 8 + Math.sin(a) * r * 0.55; links(P, lx, ly, nx, ny); lx = nx; ly = ny; }
  ell(lx, ly, 2.5, 2.5, P.ironL); px(lx + 1, ly - 3, 2, 2, P.linkL);
}

/** 维克多 (or 夜罚者, `big`) in palette P with his feet at (0, 0), facing right. */
function body(e: Mon, P: Pal, q: Pose, big: boolean): void {
  const c = q.crouch, L = q.lean * 0.6, s = q.stride, H = big ? 1.25 : 1; // H: 夜罚者 stands 80 to his 64
  const S = -47 * H + c, bs = -3 + L, fs = 6 + L; // the shoulders
  // wings behind everything (夜罚者 and the change)
  if (q.wk > 0) { wing(P, -6 + L, -58 * H + c + 8, q.wb, 40 * q.wk); wing(P, -4 + L, -58 * H + c + 6, q.wf, 40 * q.wk); }
  // back arm to the grip (or the trailing blade)
  const bhx = q.hx - 4 * Math.cos(q.a), bhy = q.hy - 4 * Math.sin(q.a);
  if (q.spread) { limb(bs, S + 2, bs - 14, S - 10, 5, P.ironD); px(bs - 18, S - 14, 5, 5, P.ironD); }
  else { limb(bs, S + 2, q.one ? q.hx : bhx, q.one ? q.hy : bhy, 5, P.ironD); px((q.one ? q.hx : bhx) - 3, (q.one ? q.hy : bhy) - 3, 5, 5, P.ironD); }
  // legs (one knee down when kneeling)
  const lt = -24 * H;
  if (q.kneel) { px(-9, -9, 14, 5, P.ironD); px(-11, -4, 5, 4, P.ironD); px(4, -16, 6, 16, P.iron); px(1, -16, 10, 5, P.iron); px(3, -3, 9, 3, P.ironD); }
  else {
    px(-8 * H + s * 0.4, lt + c * 0.5, 7 * H, -lt - c * 0.5, P.ironD); px(-9 * H + s * 0.4, -3, 9 * H, 3, P.ironD);
    px(1 - s * 0.4, lt + c * 0.5, 7 * H, -lt - c * 0.5, P.iron); px(1 - s * 0.4, lt + c * 0.5, 1, -lt - c * 0.5, P.ironL); px(1 - s * 0.4, -3, 10 * H, 3, P.ironD);
    px(1 - s * 0.4, -14 * H + c * 0.5, 7 * H, 3, P.ironL);
  }
  // iron tassets over the hips; a narrow wine-dark tabard hanging in front (夜罚者: ragged ink plates instead)
  const tx = -11 * H + L, tw = 22 * H, top = -50 * H + c, belt = -27 * H + c;
  px(tx + 1, belt, tw - 2, 7 * H, P.ironD); px(tx + 1, belt + 7 * H - 1, tw - 2, 1, P.ironL);
  if (big) for (let i = 0; i < 6; i++) px(tx + 2 + i * 4.5, belt + 7 * H, 3, i % 2 ? 9 : 5, P.cloth);
  else { px(-2 + L, belt, 8, 20, P.cloth); px(-2 + L, belt + 18, 8, 2, P.clothD); px(5 + L, belt, 1, 20, P.clothD); }
  // the breastplate wound with chains, the belt
  px(tx, top, tw, belt - top, P.iron); px(tx, top, tw, 1, P.ironL); px(tx + 2, top + 2, 2, belt - top - 4, P.ironL); px(tx + tw - 3, top, 3, belt - top, P.ironD);
  px(tx, belt, tw, 3, P.ironD); px(tx + tw / 2 - 1, belt, 3, 3, P.linkL);
  links(P, tx, top + 4, tx + tw, top + 14); links(P, tx, top + 12, tx + tw, top + 20);
  if (big && !tinted()) { px(tx + 6, top + 6, 1, 8, CYAN); px(tx + 13, top + 10, 1, 6, CYAN); } // the night in the plate's seams
  // the reliquary on his back, seen as he turns
  reliquary(e, P, q);
  // pauldrons and gorget
  px(bs - 10, S - 4, 11, 8, P.ironD); px(-5 + L, S - 5, 11, 4, P.ironL);
  px(fs - 4, S - 4, 12, 8, P.iron); px(fs - 4, S - 4, 12, 2, P.ironL); px(fs - 4, S + 3, 12, 1, P.ironD); links(P, fs - 4, S + 5, fs + 8, S + 1);
  // the head: bald and scarred (夜罚者: a horned helm, cold cyan eyes); over the arms while they hold the blade up
  if (!q.raise) head(P, 1 + L, S - 10, big);
  // the greatsword, then the front arm over its grip (or whirling the chain, thrown out, or flung wide)
  if (q.kneel) { g.save(); g.beginPath(); g.rect(-60, -120, 160, 120); g.clip(); sword(P, q.hx, q.hy, q.a); g.restore(); }
  else sword(P, q.hx, q.hy, q.a);
  if (q.spin) { const wx = fs + 2, wy = -70 * H + c; limb(fs, S + 2, wx, wy, 5, P.iron, P.ironL); px(wx - 3, wy - 3, 5, 5, P.ironL); whirl(P, wx, wy, q.spin); }
  else if (q.out) { limb(fs, S + 2, fs + 14, -30 * H + c, 5, P.iron, P.ironL); px(fs + 12, -33 * H + c, 5, 5, P.ironL); links(P, fs + 15, -30 * H + c, fs + 22, -26 * H + c); }
  else if (q.spread) { limb(fs, S + 2, fs + 14, S - 10, 5, P.iron, P.ironL); px(fs + 12, S - 14, 5, 5, P.ironL); }
  else { limb(fs, S + 2, q.hx, q.hy, 5, P.iron, P.ironL); px(q.hx - 3, q.hy - 3, 5, 5, P.ironL); }
  if (q.raise) head(P, 1 + L, S - 10, big);
}

/** The head at (hx, hy): bald and scarred, or 夜罚者's horned helm with cold cyan eyes. */
function head(P: Pal, hx: number, hy: number, big: boolean): void {
  if (big) {
    px(hx - 5, hy - 7, 12, 14, P.iron); px(hx - 5, hy - 7, 12, 1, P.ironL); px(hx - 4, hy - 12, 2, 5, P.ironL); px(hx + 2, hy - 13, 2, 6, P.ironL);
    px(hx + 1, hy - 2, 7, 3, '#05060c'); px(hx + 2, hy - 1, 2, 1, P.eye); px(hx + 5, hy - 1, 2, 1, P.eye);
    if (P.eye === CYAN && !tinted()) { const a0 = g.globalAlpha; g.globalAlpha *= 0.35; ell(hx + 4, hy - 1, 5, 3, CYAN); g.globalAlpha = a0; }
  } else {
    ell(hx, hy, 5, 6, P.skin); px(hx - 5, hy - 1, 3, 5, P.skinD); px(hx + 1, hy + 3, 5, 3, P.skinD);
    px(hx + 3, hy - 1, 2, 1, P.eye); px(hx + 2, hy - 2, 4, 1, P.skinD);
    for (let i = 0; i < 4; i++) px(hx - 3 + i, hy - 5 + i, 1, 1, P.scar); // the scar across the scalp
  }
}

/** The change (0–1): the man fades into 夜罚者 inside a cloak of night ink and cold cyan pouring from the box. */
function changing(e: Mon, q: Pose): void {
  const a0 = g.globalAlpha, f = clamp((q.change - 0.35) / 0.5, 0, 1);
  if (f < 1) { g.globalAlpha = a0 * (tinted() ? 1 : 1 - f); body(e, OWN, q, false); }
  if (f > 0) { g.globalAlpha = a0 * (tinted() ? 1 : f); body(e, FORM, { ...q, wk: q.change }, true); }
  g.globalAlpha = a0;
  if (tinted()) return;
  const k = Math.sin(Math.PI * q.change);
  g.globalAlpha = a0 * 0.6 * k; ell(0, -42, 18 + 10 * q.change, 40, INK);
  for (let i = 0; i < 6; i++) { const t = (q.change * 2 + i / 6) % 1; g.globalAlpha = a0 * 0.8 * (1 - t) * k; px(-14 + i * 5 - 8, -40 - t * 50, 2, 6, CYAN); }
  g.globalAlpha = a0;
}

/** 维克多 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawVictor(e: Mon): void {
  const q = pose(e);
  if (q.tilt) { g.save(); g.rotate(q.tilt); drawVictorPose(e, q); g.restore(); } else drawVictorPose(e, q);
}
function drawVictorPose(e: Mon, q: Pose): void {
  if (e.shade) { body(e, SHADE, q, !!e.form && e.state !== 'form'); return; }
  if (e.state === 'form') { changing(e, q); return; }
  body(e, e.form ? FORM : OWN, q, !!e.form);
}
