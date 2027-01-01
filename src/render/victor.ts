// 维克多, boss form (docs/ART.md 首领·维克多 M4 一段, BACKLOG 111; redrawn for M6, BACKLOG 178): a scarred bald grand inquisitor about 64 tall in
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
import { W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import type { Mon } from '../logic/types';
import { g, px, tinted } from './gfx';
import { bitmap, follow, INK_LINE, limb, type Ramp } from './figure';
import { batWing, bossFigure, bossLeg, breath, core, dome, hull, kneeAt, kneeling, LATE, lightOn, poly, reel, RISE, STAND, steps, tatters, type Steps } from './bossFigure';

const OWN = { iron: ['#5a5e6a', '#363944', '#1e2028'], ironD: ['#363944', '#1e2028', '#14151c'], link: ['#a4a8b0', '#6a6e78', '#363944'], skin: ['#c8a48c', '#a07c68', '#6e5044'], cloth: ['#7a2434', '#4a1420', '#2e0c14'], blade: ['#c3c8d2', '#8a8e98', '#555a6a'], box: ['#5a5e6a', '#363944', '#1e2028'], wing: ['#232a4a', '#151a30', INK_LINE] } satisfies Record<string, Ramp>;
type Pal = Record<keyof typeof OWN, Ramp>;
/** 夜罚者: ink-black plate and wings (夜墨), the blade's edge and the eyes cold cyan (docs/ART.md: the long night's colours). */
const FORM: Pal = { iron: ['#39436a', '#1c223e', '#101426'], ironD: ['#1c223e', '#101426', '#090b16'], link: ['#5a6790', '#39436a', '#1c223e'], skin: ['#39436a', '#1c223e', '#101426'], cloth: ['#1c223e', '#101426', '#090b16'], blade: ['#5fd0e0', '#2a3558', '#101426'], box: ['#39436a', '#1c223e', '#090b16'], wing: ['#2a3558', '#171d34', '#0e1222'] };
/** The long night pouring from the reliquary: cold cyan and night ink. */
const CYAN = '#5fd0e0', CYAN_L = '#a8eef6', INK = '#0b0d18', SCAR = '#5e2e30';
/** Blade length from the hands to the tip (the reach of 76 is the arm plus this). */
const BLADE = 58;

/**
 * Hands on the grip at (hx, hy), the blade pointing `a` radians (0 straight ahead, −π/2 straight up); `one`: only the
 * back hand holds it (the front one whirls the chain `spin` or is thrown out, `out`). Lean, crouch, a breath's rise, legs; the reliquary's
 * glow (0–1) and open; wing angles (back, front) and growth (0–1); kneeling with the blade planted; the change (0–1); `drop` (0–1) the greatsword knocked down out of a 处刑斩, flat on the floor.
 */
interface Pose { hx: number; hy: number; a: number; one: boolean; spin: number; out: boolean; lean: number; crouch: number; up: number; legs: Steps; glow: number; open: boolean; wb: number; wf: number; wk: number; kneel: boolean; change: number; spread: boolean; raise: boolean; drop: number; /** a master in the 训练场 (BACKLOG 326): no sword, both hands behind his back, the box locked three times */ rest?: boolean }

/** The angle that puts the blade's tip on the floor ahead of (or, `back`, behind) hands at (hx, hy). */
const toFloor = (hy: number, back = false): number => { const a = Math.asin(clamp((-hy - 3) / BLADE, -1, 1)); return back ? Math.PI - a : a; };
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

function pose(e: Mon): Pose {
  const f = breath(e), big = !!e.form && e.state !== 'form', up = big ? -10 : 0;
  const p: Pose = { hx: 12, hy: -30 + up, a: 0, one: false, spin: 0, out: false, lean: 0, crouch: 0, up: RISE[f], legs: STAND, glow: 0, open: big, wb: -2.45, wf: -0.95, wk: big ? 1 : 0, kneel: false, change: 0, spread: false, raise: false, drop: 0 };
  p.a = toFloor(p.hy);
  const A = bossMove(e), d = A?.do, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s !== 'idle') p.up = 0; else { p.hy -= LATE[f]; p.a = toFloor(p.hy); }
  if (s === 'walk') { p.legs = steps(e.anim * 5, 8, 3); p.crouch = p.legs.dip; }
  if (s === 'wind' || s === 'act' || s === 'recover') p.legs = { ...STAND, legA: 6, legB: -6 };
  if (big) { const b = Math.sin(e.anim * 2) * 0.08; p.wb -= b; p.wf += b; }
  // 横斩: the blade hauled up behind, then swept flat forward (the tip 76 ahead), then let down to the floor
  if (s === 'wind' && e.mv === 'cleave') { const u = clamp(k * 1.6, 0, 1); p.hx = lerp(12, 2, u); p.hy = lerp(-30, -50, u) + up; p.a = lerp(p.a, -2.5, u); p.lean = -5 * u; p.crouch = 3 * u; }
  if (s === 'act' && e.mv === 'cleave') { const u = clamp(e.st / (A?.hitAt || 0.06), 0, 1); p.hx = 18; p.hy = -34 + up; p.a = lerp(-1.4, 0.1, u); p.lean = 7; p.crouch = 3; p.legs = { ...STAND, legA: 11, legB: -8 }; }
  if (s === 'recover' && e.mv === 'cleave') { const u = clamp(e.st / 0.4, 0, 1); p.hx = 18 - 4 * u; p.hy = -34 + 4 * u + up; p.a = lerp(0.1, toFloor(p.hy), u); p.lean = 3 * (1 - u); }
  // 锁链: the blade trailing behind in the back hand, the chain whirled overhead; then the arm thrown out after it
  if (d === 'chain' && (s === 'wind' || s === 'recover')) { p.one = true; p.hx = -4; p.hy = -30 + up; p.a = toFloor(p.hy, true); }
  if (d === 'chain' && s === 'wind') { p.spin = 0.2 + e.st * 14; p.lean = -1; }
  if (d === 'chain' && s === 'recover') { p.out = true; p.lean = 3; }
  // 处刑斩: both hands bring the blade up over his head (held there, trembling), the reliquary filling with cold cyan; then it falls
  if (s === 'wind' && A?.safeBack) {
    const u = clamp(k / 0.25, 0, 1), tr = k > 0.7 ? Math.sin(e.st * 40) * 0.6 : 0;
    p.hx = lerp(12, 4, u) + tr; p.hy = lerp(-30, big ? -74 : -80, u) + up; p.a = lerp(p.a, -1.75, u); p.lean = -3 * u; p.glow = k; p.raise = u > 0.5;
  }
  if ((s === 'act' || s === 'recover') && A?.safeBack) { const u = s === 'recover' ? clamp(e.st / 0.8, 0, 1) : 0; p.hx = 18; p.hy = -26 + up; p.a = toFloor(p.hy); p.crouch = 7 * (1 - u); p.lean = 10 * (1 - u); p.legs = { ...STAND, legA: 12 - 6 * u, legB: -9 + 3 * u }; }
  // 夜翼俯冲: crouched, wings raised high; then gliding low with the wings spread flat, the blade trailing
  if (d === 'dash' && (s === 'wind' || s === 'act' || s === 'recover')) { p.one = true; p.hx = -2; p.hy = -34 + up; p.a = toFloor(p.hy, true); }
  if (d === 'dash' && s === 'wind') { p.crouch = 4 * k; p.lean = 3 * k; p.wb = lerp(-2.45, -1.95, k); p.wf = lerp(-0.95, -1.2, k); }
  if (d === 'dash' && s === 'act') { p.crouch = 7; p.lean = 14; p.wb = -2.95; p.wf = -0.35; p.legs = { ...STAND, legA: 4, legB: -14, liftB: 5 }; }
  // 罪匣开: arms flung wide while the open box fills with light; then the ring goes out
  if (d === 'ring' && s === 'wind') { const u = Math.min(1, k * 2); p.crouch = 4 * u; p.lean = -8 * u; p.glow = k; p.spread = true; p.wb = lerp(-2.45, -2.95, u); p.wf = lerp(-0.95, -0.25, u); p.hx = 29; p.hy = -66; p.a = lerp(1.1, -0.75, u); p.legs = { ...STAND, legA: 9, legB: -9 }; } // chest thrown out, wings flat and wide, the blade held off to the side
  if (d === 'ring' && s === 'recover') p.glow = clamp(1 - e.st / 0.4, 0, 1);
  if (s === 'flinch') { p.lean = -6; p.legs = { ...STAND, legA: 5, legB: -5 }; }
  if (s === 'interrupted') {
    // knocked out of a 处刑斩 the blade crashes down flat ahead and drags him onto one knee; out of anything else he reels, the blade jarred up
    const r = reel(e), rising = r < 1 && e.st > 0.2;
    if (A?.safeBack) {
      const D = W.D.props.kneelDrop; p.lean = 9 * r; p.crouch = D * Math.min(1, r / 0.9); p.kneel = r > 0.5; p.drop = r;
      if (rising) { p.hx = lerp(p.hx, 24, r); p.hy = lerp(p.hy, -9, r); p.a = lerp(p.a, 0, r); } // the blade lifted with him, back to its rest
      else { const u = clamp(0.7 + e.st * 2, 0, 1); p.hx = lerp(4, 24, u); p.hy = lerp(-70, -9, u); p.a = lerp(-1.75, 0, u); }
    } else { p.lean = -15 * r; p.crouch = 7 * r; p.hx = lerp(p.hx, 9, r); p.hy = lerp(p.hy, p.hy - 4, r); p.a = lerp(p.a, -0.75, r); p.legs = { ...STAND, legA: 11 * r, legB: -6 * r }; } // bent back, the blade jarred up ahead of him
  }
  // the change (logic/victor.ts formStep): the reliquary opens, the night wraps him, the wings grow
  if (s === 'form') { const F = W.D.bosses[e.bid]?.form, u = clamp(e.st / (F?.time || 1), 0, 1); p.change = u; p.open = u > 0.1; p.glow = 1; p.wk = u; p.crouch = 2; }
  if (s === 'dead' && e.end === 'yield') { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.hx = 25; p.hy = -52; p.a = Math.PI / 2 - 0.1; p.lean = 4; } // most of the blade in sight, its guard over his brow
  if (s === 'dead' && e.end === 'flee') { p.legs = steps(e.st * 22, 12, 5); p.lean = 10; p.hx = 8; p.hy = -36 + up; p.a = -2.3; }
  if (s === 'dead' && e.end !== 'yield' && e.end !== 'flee') { p.lean = -5; p.crouch = 5; p.hx = 10; p.hy = -26 + up; p.a = toFloor(p.hy); }
  return p;
}

/** Chain links from (x0, y0) to (x1, y1): iron rings seen in turn flat and on edge, hanging `sag` px in the middle. */
function links(P: Pal, x0: number, y0: number, x1: number, y1: number, sag = 0): void {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
  for (let i = 0; i <= n; i++) { const k = i / n, x = Math.round(x0 + (x1 - x0) * k), y = Math.round(y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag); if (i % 2) px(x - 1, y, 3, 1, P.link[1]); else { px(x - 1, y - 1, 3, 3, P.link[0]); px(x, y, 1, 1, P.ironD[2]); px(x + 1, y + 1, 1, 1, P.link[2]); } }
}

/** The executioner's greatsword with the hands at (x, y), pointing `a`: long grip and pommel, a plain cross, a broad flat-tipped blade `len` px long from the hands (shorter: its end is in the floor) with a hole near the tip. */
function sword(P: Pal, x: number, y: number, a: number, len = BLADE): void {
  const [lt, mid, dk] = P.blade;
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a);
  px(-10, -1, 14, 3, P.cloth[1]); for (let i = 0; i < 5; i++) px(-9 + i * 3, -1, 1, 3, P.cloth[2]); px(-14, -2, 4, 5, P.iron[0]); px(-14, 1, 4, 2, P.iron[1]);
  px(4, -8, 4, 17, P.iron[1]); px(4, -8, 1, 17, P.iron[0]); px(4, -8, 4, 2, P.iron[0]); px(4, 7, 4, 2, P.iron[0]);
  px(8, -5, len - 8, 10, mid); px(8, -5, len - 8, 2, lt); px(8, 3, len - 8, 2, dk); px(8, -1, Math.min(34, len - 8), 2, dk); px(8, -2, Math.min(34, len - 8), 1, lt);
  if (len === BLADE) { px(len - 9, -1, 3, 3, INK_LINE); px(len - 1, -5, 1, 10, lt); }
  g.restore();
}

/** The reliquary (weak spot) at bosses.json `weak`, its middle at (x, y): an iron shrine with a pitched lid, cold cyan in its seams; open (lid flung back, the night pouring out) as 夜罚者. */
function reliquary(P: Pal, x: number, y: number, open: boolean, dark: boolean): void {
  const c = P.box, light = dark ? c[2] : CYAN;
  if (open) { limb(x - 7, y - 9, x - 15, y - 18, 5, 4, c); limb(x - 8, y - 8, x - 16, y - 16, 1, 1, [light, light, light]); }
  px(x - 8, y - 9, 16, 20, c[1]); px(x - 8, y - 9, 2, 20, c[0]); px(x + 5, y - 9, 3, 20, c[2]);
  if (open) { px(x - 7, y - 10, 13, 6, light); if (!dark) { px(x - 4, y - 10, 7, 3, CYAN_L); for (const [u, h] of [[-6, 4], [-2, 7], [2, 5]]) px(x + u, y - 10 - h, 2, h, light); } }
  else { bitmap(x - 10, y - 17, ['.........aa.........', '........abbc........', '......aabbbbcc......', '....aabbbbbbbbcc....', '..aabbbbbbbbbbbbcc..', 'aabbbbbbbbbbbbbbbbcc', 'cccccccccccccccccccc'], { a: c[0], b: c[1], c: c[2] }); px(x - 7, y - 10, 14, 1, light); }
  for (const u of [-9, 6]) for (const v of [-8, 0, 8]) { px(x + u, y + v, 4, 3, P.link[1]); px(x + u, y + v, 3, 1, P.link[0]); }
  px(x - 6, y + 7, 12, 1, light); px(x + 4, y - 4, 1, 10, light); px(x - 9, y + 10, 18, 2, c[0]); px(x - 5, y - 5, 10, 10, INK_LINE);
}

/** The whirled chain: a spiral of links from the hand at (x, y) turning by `spin`, a hooked weight at its end. */
function whirl(P: Pal, x: number, y: number, spin: number): void {
  let lx = x, ly = y;
  for (let i = 1; i <= 16; i++) { const r = 3 + i * 1.1, a = spin - i * 0.38, nx = x + Math.cos(a) * r, ny = y - 8 + Math.sin(a) * r * 0.5; if (i % 2 === 0) { links(P, lx, ly, nx, ny); lx = nx; ly = ny; } }
  px(lx - 2, ly - 2, 5, 5, P.link[1]); px(lx - 2, ly - 2, 4, 1, P.link[0]); px(lx + 2, ly - 5, 2, 4, P.link[0]);
}

/** A bald heavy head, brow drawn down, a scar from the scalp across the eye; and 夜罚者's horned helm, two cold cyan eyes in the slit. */
const HEAD: readonly string[] = ['....aaaaaa....', '..aaaaaaaabb..', '.baaaaaraaaab.', '.baaaaaaraaaab', 'bbaaaaaarraaab', 'bbbaaaaaaraaab', 'bcbbccccarcccc', 'bcabbkkbaarkkb', '.cbbbaabaaraab', '.ccbbbaaaacaab', '..cbbbaaaacca.', '..ccbbccccccb.', '...ccbbbaaab..', '....cccbbbb...', '....cccccc....'];
const HELM: readonly string[] = ['c...............c...', 'cc.............cc...', '.bc...........cb....', '.abc.........cba....', '..abcc.....ccba.....', '..aabbccccccbba.....', '...aabbbbbbbbbc.....', '..aabbbbbbbbbbbc....', '..abbbbbbbbbbbbc....', '..abbbbbbbbbbbbcc...', '..abbbbkkkkkkkkkk...', '..abbbkkeekkkeekk...', '..abbbbkkkkkkkkk....', '..abbbbbbckcbbcc....', '..aabbbbbbkcbbc.....', '...aabbbbbkcbbc.....', '....accbbbkcbc......', '......cccccc........'];
/** An arm in plate from the shoulder to the gauntlet, the elbow `ex`, `ey`. */
function arm(x0: number, y0: number, ex: number, ey: number, hx: number, hy: number, w: number, c: Ramp): void { limb(x0, y0, ex, ey, w, w - 1, c); limb(ex, ey, hx, hy, w - 1, w - 1, c); px(ex - 3, ey - 2, 6, 4, c[0]); px(ex - 3, ey + 1, 6, 1, c[2]); }
const fist = (x: number, y: number, c: Ramp): void => { x = Math.round(x); y = Math.round(y); px(x - 4, y - 4, 7, 7, c[1]); px(x - 4, y - 4, 6, 2, c[0]); px(x - 4, y + 2, 7, 1, c[2]); px(x - 1, y - 2, 1, 4, c[2]); };

/** 维克多 (or 夜罚者, `big`) in palette P with his feet at (0, 0), facing right. `of`: whose picture (two are laid over each other through the change); `ink`: how thick the night lies on him then, under the box's light. */
function body(e: Mon, P: Pal, q: Pose, big: boolean, of: object = e, ink = 0): void {
  const c = Math.round(q.crouch), L = Math.round(q.lean * 0.6), by = c - q.up, H = big ? 1.25 : 1, w = big ? 9 : 8; // H: 夜罚者 stands 80 to his 64
  const Y = (y: number): number => Math.round(y * H) + by, S = Y(-46), bs = L - 7, fs = L + 8, sway = clamp(follow(of, e.vx * e.face, 0).x / 12, -4, 8) + Math.sin(e.anim * 1.8) * 1.2;
  const [wx, wy] = W.D.bosses[e.bid]?.weak ?? [-14, 40], rx = wx + L - (big ? 5 : 3), ry = -wy + by, dark = !!e.dead && !e.shade;
  bossFigure(e, (pix) => {
    const hip = Math.min(-10, Y(-25)), edge = P === FORM ? CYAN : null;
    if (q.wk > 0) { batWing(L - 2, S - 2, q.wb, 46 * q.wk, P.wing, P.iron, 0, edge); batWing(L + 2, S - 4, q.wf, 40 * q.wk, P.wing, P.iron, 0, edge); }
    // the back of the coat between the legs, wine dark (夜罚者: ragged ink)
    hull([[Y(-27) - by, -11, 6], [q.kneel ? -17 : Y(-7) - by, -14 - sway, 2]], [P.cloth[1], P.cloth[2], P.cloth[2]], L, by, 1, 0.5); if (!q.kneel) tatters(L - 14 - sway, L + 2, Y(-7), big ? [6, 3, 7, 4] : [2, 4, 2, 3], sway * 0.4, [P.cloth[1], P.cloth[2], P.cloth[2]]);
    // the far arm to the grip, trailing the blade, or flung wide
    const grip = q.raise ? 10 : 5, bhx = q.hx - grip * Math.cos(q.a), bhy = q.hy - grip * Math.sin(q.a), far = (x: number, y: number, ex: number, ey: number): void => { arm(fs, S + 2, ex, ey, x, y, w - 1, P.ironD); fist(x, y, P.ironD); };
    if (q.rest) { /* (behind him) */ } else if (q.spread) far(L + q.hx, q.hy, fs + 12, S - 1); else if (q.raise) far(bhx, bhy, fs + 9, S - 15); else if (!q.one) far(bhx, bhy, (fs + bhx) / 2 + 4, (S + bhy) / 2 + 4);
    if (q.kneel) kneeling(L - 3, hip, w, false, P.ironD, P.ironD);
    else {
      for (const [bk, x, f, l] of [[true, L - 5, -7 * H + q.legs.legB, q.legs.liftB], [false, L + 4, 5 * H + q.legs.legA, q.legs.liftA]] as const) {
        bossLeg(x, hip, f, l, w, bk ? P.ironD : P.iron, bk ? P.ironD : P.iron); const [kx, ky] = kneeAt(x, hip, f, l); poly([[kx - 3, ky - 4], [kx + 3, ky - 5], [kx + 4, ky + 1], [kx - 2, ky + 3]], P.iron[bk ? 1 : 0]); px(kx - 2, ky + 2, 5, 1, P.iron[2]);
      }
    }
    // the breastplate, barrel-chested over a narrow belt; tassets; the tabard in front
    const R = (y: number, l: number, r: number): [number, number, number] => [Y(y) - by, l * H, r * H];
    hull([R(-49, -8, 8), R(-45, -13, 13), R(-38, -14, 13), R(-31, -11, 11), R(-27, -10, 10)], P.iron, L, by, 2, 0.34); px(L + 2, S, 1, Y(-30) - S, P.iron[0]); px(L + 3, S, 1, Y(-30) - S, P.iron[2]);
    hull([R(-27, -11, 11), R(-22, -13, 13), R(q.kneel ? -17.5 : -18, -13, 13)], P.ironD, L, by, 2, 0.4); for (const x of [-7, 7]) px(L + x, Y(-27), 1, Y(-18) - Y(-27), P.ironD[2]);
    const hem = q.kneel ? Math.min(-4, Y(-14)) : Y(-8); hull([[Y(-27) - by, -3, 5], [hem - by, -4 - sway * 0.3, 6 - sway * 0.3]], P.cloth, L, by, 1, 0.3); if (!q.kneel) tatters(L - 4 - sway * 0.3, L + 6 - sway * 0.3, hem, [2, 4, 2], sway * 0.3, P.cloth);
    px(L - 11 * H, Y(-28), 22 * H, 3, P.link[1]); px(L - 11 * H, Y(-28), 15 * H, 1, P.link[0]); bitmap(L - 2, Y(-28) - 2, ['.aaaaa.', 'aabbbaa', 'abkkkba', 'abkkkba', 'aabbbbb', '.bbbbb.'], { a: P.link[0], b: P.link[1], k: INK_LINE });
    // wound with chains: two across the chest, one round the hips, a loose end swinging
    links(P, L - 12 * H, Y(-43), L + 12 * H, Y(-33), 2); links(P, L - 11 * H, Y(-33), L + 11 * H, Y(-42), 2); links(P, L - 12 * H, Y(-24), L + 11 * H, Y(-23), 3); if (!q.kneel) links(P, L + 9, Y(-24), L + 10 - sway * 0.6, Y(-13));
    if (big) for (const [x, y, h] of [[-8, -41, 6], [6, -39, 8], [-5, -33, 4]]) px(L + x, Y(y), 1, h, CYAN); // the night in the plate's seams
    reliquary(P, rx, ry, q.open, dark); links(P, rx + 7, ry - 6, L + 4, S - 2);
    if (q.kneel) kneeling(L + 4, hip, w + 1, true, P.iron, P.iron);
    // gorget and the far pauldron, the head
    px(L - 7, S - 5, 15, 4, P.iron[1]); px(L - 7, S - 5, 10, 1, P.iron[0]); dome(fs + 2, S + 1, 6, 5, P.ironD);
    if (!q.raise) head(P, L + 2 + Math.round(q.lean * 0.15), S - 4, big);
    // the greatsword, then the near arm over its grip (or whirling the chain, thrown out, flung wide)
    if (q.rest) { const hx = L - 12, hy = Y(-25); arm(bs, S + 2, bs - 7, S + 11, hx, hy, w, P.iron); fist(hx - 1, hy, P.ironD); fist(hx - 3, hy + 2, P.iron); for (const v of [-6, 1, 8]) { px(rx - 3, ry + v - 3, 5, 1, P.link[0]); px(rx - 4, ry + v - 2, 7, 5, '#8a6a2a'); px(rx - 4, ry + v - 2, 7, 1, '#c9a24a'); px(rx - 1, ry + v, 1, 2, INK_LINE); } }
    else if (q.one) { arm(bs, S + 2, (bs + q.hx) / 2 - 4, (S + q.hy) / 2 + 2, q.hx, q.hy, w, P.ironD); sword(P, q.hx, q.hy, q.a); fist(q.hx, q.hy, P.ironD); }
    else { pix.cloth = false; if (q.kneel && !q.drop) sword(P, q.hx, q.hy, q.a, -q.hy); else sword(P, q.spread ? L + q.hx : q.hx, q.hy, q.a); if (q.spread) fist(L + q.hx, q.hy, P.ironD); pix.cloth = true; }
    const near = (x: number, y: number, ex: number, ey: number): void => { arm(bs, S + 2, ex, ey, x, y, w, P.iron); fist(x, y, P.iron); }, X = fs + 2;
    if (q.rest) { /* done */ } else if (q.spin) { arm(X, S + 1, X + 5, S - 8, X + 2, S - 21, w - 1, P.iron); fist(X + 2, S - 22, P.iron); whirl(P, X + 2, S - 24, q.spin); }
    else if (q.out) { arm(X, S + 1, X + 8, S + 6, X + 17, S + 9, w - 1, P.iron); fist(X + 18, S + 9, P.iron); links(P, X + 21, S + 9, X + 29, S + 13, 2); }
    else if (q.spread) near(bs - 20, S - 14, bs - 12, S - 2); else if (q.raise) near(q.hx + 1, q.hy, bs - 8, S - 15); else if (!q.one) near(q.hx, q.hy, (bs + q.hx) / 2 - 2, (S + q.hy) / 2 + 5);
    if (q.raise) head(P, L + 2, S - 4, big);
    if (!q.spread) { dome(bs - 2, S + 1, big ? 9 : 8, 6, P.iron); px(bs - 10, S + 6, big ? 18 : 16, 1, P.link[1]); for (const x of [-7, -2, 3]) px(bs + x, S + 4, 1, 1, P.link[0]); if (big) for (const x of [-7, 0]) limb(bs + x, S - 4, bs + x - 3, S - 10, 3, 1, P.iron); }
  }, INK_LINE, of);
  if (q.rest) return; if (dark || tinted()) { core(e, rx - 3, ry - 3, 6, 6); return; }
  if (ink > 0) lightOn(e, 0, big ? -42 : -36, 36, big ? 52 : 44, INK, ink, of);
  if (q.glow > 0) { lightOn(e, rx, ry, 9 + 11 * q.glow, 12 + 12 * q.glow, CYAN, 0.12 + 0.38 * q.glow, of); lightOn(e, rx, ry, 5 + 6 * q.glow, 7 + 6 * q.glow, CYAN_L, 0.3 * q.glow, of); }
  core(e, rx - 3, ry - 3, 6, 6);
}

/** The head on a neck whose foot is at (x, y): bald and scarred, or 夜罚者's horned helm with cold cyan eyes. */
function head(P: Pal, x: number, y: number, big: boolean): void {
  if (big) bitmap(x - 9, y - 17, HELM, { a: P.iron[0], b: P.iron[1], c: P.link[0], k: INK, e: CYAN });
  else { bitmap(x - 6, y - 14, HEAD, { a: P.skin[0], b: P.skin[1], c: P.skin[2], r: SCAR, k: INK_LINE }); px(x - 2, y - 7, 1, 1, P.skin[2]); }
}

/** Whose picture 夜罚者 is while the man still fades. */
const forms = new WeakMap<Mon, object>();
/** The change (0–1): the man fades into 夜罚者 inside a cloak of night ink and cold cyan pouring from the box. */
function changing(e: Mon, q: Pose): void {
  let of = forms.get(e); if (!of) forms.set(e, of = {});
  const a0 = g.globalAlpha, f = clamp((q.change - 0.35) / 0.5, 0, 1), k = Math.sin(Math.PI * q.change), solid = tinted();
  if (f < 1) { g.globalAlpha = a0 * (solid ? 1 : 1 - f); body(e, OWN, { ...q, wk: 0 }, false, e, 0.75 * k); }
  if (f > 0) { g.globalAlpha = a0 * (solid ? 1 : f); body(e, FORM, q, true, of, 0.6 * k); }
  g.globalAlpha = a0; if (solid) return;
  // the ink wraps whatever of him is there (never the red and yellow outline round him); cold cyan rises off the box
  for (let i = 0; i < 6; i++) { const t = (q.change * 2 + i / 6) % 1; lightOn(e, -20 + i * 6, -34 - t * 40, 1.5, 5, CYAN, 0.8 * (1 - t) * k, f > 0.5 ? of : e); }
}

/** 维克多 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawVictor(e: Mon, rest = false): void {
  const q = pose(e); if (rest) q.rest = true;
  if (e.state === 'form' && !e.shade) { changing(e, q); return; }
  const big = !!e.form && e.state !== 'form'; body(e, big ? FORM : OWN, q, big);
}
