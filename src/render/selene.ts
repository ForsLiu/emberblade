// 守阶人赛琳娜, boss form (docs/ART.md 首领·赛琳娜 M4 一段, BACKLOG 118; redrawn for M6, BACKLOG 178): a dragon knight gone
// out, about 64 tall, in grey plate; her dragon is fused into her: a pair of grey wings on her back (about 62 px a side) and
// the spiral lance in her hands (about 84 px with the arm, bosses.json parts), its guard a dragon's head whose eye is the weak
// spot: it glows cold cyan through every wind-up but 突刺's and flashes starlight white while a wind-up can be interrupted.
// 龙息 is a cold grey-white fire with cyan (the beam itself is render/warnings.ts, `col`). Interrupted: the lance droops, the
// wings fold, she sways (a long stun). Lit up: the grey leaves from the lance tip toward her, the wings and the lance turn
// back into a red-scaled dragon (render/dragon.ts) that lands by her side; she gives a knight's salute and walks out left
// with it. Also her standing at the gate (落星镇). Faces right; mirrored by the caller.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import { greyShare } from '../logic/bossEnd';
import type { Mon } from '../logic/types';
import { g, px } from './gfx';
import { bitmap, figure, follow, INK_LINE, limb, WARM_LINE, type Ramp } from './figure';
import { batWing, bossFigure, bossLeg, breath, dome, flashing, hull, kneeAt, kneeling, LATE, lightOn, overlaySpot, poly, RISE, STAND, steps, STONE, STONE_D, tatters, VEIN, type Steps } from './bossFigure';
import { drawDragon, SCALE } from './dragon';

/** Her own colours once lit: steel plate with a crimson tabard, auburn hair, the lance red-scaled; and the grey she wears while out (灰像灰). */
const LIT = { plate: ['#b4bac6', '#7e8492', '#4c515e'], plateD: ['#7e8492', '#4c515e', '#30333f'], tabard: ['#a83c44', '#7a2430', '#48141e'], skin: ['#e6b48c', '#c08c68', '#805644'], hair: ['#b85a34', '#8a3c24', '#54221a'], lance: SCALE } satisfies Record<string, Ramp>;
type Pal = Record<keyof typeof LIT, Ramp>;
const GREY: Pal = { plate: STONE, plateD: STONE_D, tabard: ['#777984', '#565862', '#45474f'], skin: STONE, hair: ['#8d8f99', '#777984', '#565862'], lance: STONE };
/** Parts in the order the grey leaves them, the last ones first: from the lance tip toward her (docs/ART.md). */
const PEEL: (keyof Pal)[] = ['skin', 'hair', 'plateD', 'plate', 'tabard', 'lance'];
const CYAN = VEIN, CYAN_L = '#a8eef6';
function palette(e: Mon): Pal {
  const n = e.shade ? 0 : Math.ceil(PEEL.length * greyShare(e)), out: Pal = { ...LIT };
  PEEL.forEach((k, i) => { if (i < n) out[k] = GREY[k]; });
  return out;
}

/** Lance angle (0 level ahead, negative up), its hand x and height; the wings' angles (back, front), length and fold (0 open, 1 shut); lean, crouch, a breath's rise, legs, kneel, salute, the eye's glow. */
interface Pose { a: number; hx: number; hy: number; wb: number; wf: number; len: number; fold: number; lean: number; crouch: number; up: number; legs: Steps; kneel: boolean; salute: boolean; glow: number }
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

function pose(e: Mon): Pose {
  const f = breath(e), flap = Math.sin(e.anim * 2) * 0.06, p: Pose = { a: -0.62, hx: 12, hy: -32 - LATE[f], wb: -2.5 - flap, wf: -2.05 - flap, len: 46, fold: 0.55, lean: 0, crouch: 0, up: RISE[f], legs: STAND, kneel: false, salute: false, glow: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1), u = Math.min(1, k * 1.6);
  if (s !== 'idle') { p.up = 0; p.hy = -32; }
  if (s === 'walk' || e.end === 'leave') { p.legs = steps(e.anim * 5, 8, 3); p.crouch = p.legs.dip; }
  if (s === 'wind' || s === 'act' || s === 'recover' || s === 'chain') p.legs = { ...STAND, legA: 6, legB: -6 };
  if (s === 'wind' && mv !== 'thrust') p.glow = k; // every wind-up but 突刺's lights the dragon's eye
  // 突刺: the lance drawn back past the hip, level, then driven out (its tip 84 ahead)
  if (s === 'wind' && mv === 'thrust') { p.a = lerp(-0.62, 0, u); p.hx = lerp(12, -6, u); p.lean = -6 * u; p.crouch = 3 * u; }
  if (s === 'act' && mv === 'thrust') { p.a = 0; p.hx = 14; p.lean = 8; p.crouch = 4; p.legs = { ...STAND, legA: 13, legB: -10 }; }
  // 翼扫: both wings hauled up high, then beaten down, one ahead and one behind
  if (s === 'wind' && mv === 'wing') { p.wb = lerp(-2.5, -1.95, u); p.wf = lerp(-2.05, -1.2, u); p.len = lerp(46, 58, u); p.fold = 0.55 * (1 - u); p.crouch = 5 * k; p.a = lerp(-0.62, -1.1, u); }
  if (s === 'act' && mv === 'wing') { const v = clamp(e.st / 0.1, 0, 1); p.wb = lerp(-1.95, -3.3, v); p.wf = lerp(-1.2, 0.16, v); p.len = 66; p.fold = 0; p.crouch = 5; p.a = -1.1; p.lean = 2; p.legs = { ...STAND, legA: 9, legB: -8 }; }
  // 螺旋冲: down behind the level lance, wings laid back, then the run
  if (s === 'wind' && mv === 'charge') { p.a = lerp(-0.62, 0, u); p.hx = lerp(12, 2, u); p.lean = 7 * k; p.crouch = 8 * k; p.wb = -2.95; p.wf = -2.65; p.len = 52; p.fold = 0.4; p.legs = { ...STAND, legA: 9, legB: -9 }; }
  if (s === 'act' && mv === 'charge') { p.a = 0; p.hx = 14; p.lean = 13; p.crouch = 7; p.wb = -3.2; p.wf = -2.95; p.len = 58; p.fold = 0.5; p.legs = steps(e.st * 24, 12, 5); }
  // 龙息: the lance levelled low, the eye wide open
  if ((s === 'wind' || s === 'act') && mv === 'breath') { p.a = s === 'act' ? 0.1 : lerp(-0.62, 0.1, u); p.hx = 10; p.crouch = 5; p.lean = s === 'act' ? -3 : 3; p.glow = s === 'act' ? 1 : k; p.fold = 0.3; p.len = 50; }
  // 俯冲: down on her haunches, both wings drawn back low to leap, the lance at the sky; then down out of it lance first
  if (s === 'wind' && mv === 'dive') { p.wb = lerp(-2.5, -3.2, u); p.wf = lerp(-2.05, -2.85, u); p.len = 56; p.fold = lerp(0.55, 0.2, u); p.crouch = 11 * u; p.a = lerp(-0.62, -1.45, u); }
  if (s === 'act' && mv === 'dive') { p.wb = -2.35; p.wf = -0.9; p.len = 62; p.fold = 0; p.a = 0.5; p.hx = 8; p.hy = -38; p.glow = 1; p.lean = 4; p.legs = { legA: 4, legB: -9, liftA: 3, liftB: 6, dip: 0 }; }
  if (s === 'recover' || s === 'chain') { p.a = -0.25; p.hx = 12; p.crouch = 3; p.lean = 3; }
  if (s === 'flinch') { p.lean = -6; p.legs = { ...STAND, legA: 4, legB: -5 }; }
  if (s === 'interrupted') { p.a = 0.3; p.hx = 8; p.hy = -26; p.wb = -3.75; p.wf = -3.95; p.len = 40; p.fold = 0.9; p.crouch = 8; p.lean = Math.sin(e.st * 9) * 4 - 6; p.legs = { ...STAND, legA: 8, legB: -6 }; }
  if (s === 'dead') {
    if (e.end === 'lit' && e.st > W.D.props.light * 0.4) p.salute = true;
    else if (e.end !== 'leave') { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.a = 0.12; p.hx = 14; p.hy = -14; p.wb = -3.75; p.wf = -3.95; p.len = 38; p.fold = 0.9; p.lean = 4; }
  }
  return p;
}

/** Where the eye sits along the lance from the hand, and the lance's length ahead of it. */
const EYE = 30, REACH = 71;
/** The spiral lance from the hand at (x, y), angle `a`: the shaft behind, the dragon's head for a guard, the drill of twisted scales out of its jaws. */
function lance([lt, mid, dk]: Ramp, grip: Ramp, x: number, y: number, a: number): void {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a);
  px(-24, -1, 46, 3, grip[1]); px(-24, -1, 46, 1, grip[0]); px(-24, 1, 46, 1, grip[2]); for (const b of [-18, -4, 8]) px(b, -2, 3, 5, grip[2]); px(-28, -2, 4, 5, grip[1]);
  // the drill, twisted: a cone with dark grooves running round it
  for (let i = 36; i < REACH; i++) { const w = Math.max(1, Math.round(6 * (1 - (i - 36) / (REACH - 36)) + 0.6)), n = (i - 36) % 7; px(i, -w, 1, w * 2 + 1, mid); px(i, -w, 1, Math.max(1, w >> 1), lt); if (w > 1) { px(i, w - (w >> 1), 1, (w >> 1) + 1, dk); px(i, Math.round(-w + (n / 6) * w * 2), 1, 2, dk); } if (n === 0) px(i, -w - 1, 2, 1, mid); }
  // the head: horns swept back, open jaws round the drill
  poly([[18, -2], [22, -8], [33, -9], [42, -5], [40, -3], [36, -2], [36, 3], [41, 5], [33, 9], [22, 7]], mid); poly([[22, -8], [33, -9], [42, -5], [33, -6]], lt); poly([[24, 7], [33, 9], [41, 5], [32, 4]], dk);
  limb(24, -7, 14, -12, 3, 1, [lt, mid, dk]); limb(24, 6, 15, 10, 3, 1, [mid, dk, dk]); px(39, -5, 1, 2, dk); px(26, -5, 9, 1, dk);
  g.restore();
}
/** The dragon's eye (weak spot), its middle at (x, y): cold cyan with a slit, brighter through a wind-up; starlight white while breakable ; in rage a thin red ring round it (BACKLOG 183c: the scales turn red with her HP, not with her rage). */
function eye(e: Mon, x: number, y: number, glow: number): void {
  if (glow > 0 && !e.dead) lightOn(e, x, y, 5 + 7 * glow, 5 + 6 * glow, CYAN, 0.25 + 0.4 * glow);
  overlaySpot(e, x - 5, y - 5, 11, 11, (c) => {
    if (e.dead && !e.shade) { px(x - 3, y, 6, 1, STONE_D[2]); return; }
    const on = flashing(e); if (e.phase === 2 && !on) { const r = '#ff6b6b'; px(x - 4, y - 4, 9, 9, INK_LINE); px(x - 3, y - 3, 7, 1, r); px(x - 3, y + 3, 7, 1, r); px(x - 4, y - 2, 1, 5, r); px(x + 4, y - 2, 1, 5, r); } // weak spot, raging
    px(x - 3, y - 2, 7, 5, INK_LINE); px(x - 2, y - 2, 5, 5, on ? c[0] : CYAN); px(x - 3, y - 1, 7, 3, on ? c[0] : glow > 0.5 ? CYAN_L : CYAN); if (!on) px(x, y - 2, 1, 5, INK_LINE);
  });
}

/** A knight's face under an open helm with a dragon's crest, the hair falling down her back. */
const HEAD: readonly string[] = [
  '.PP................', '..PPP..............', '...PQPPPPPP........', '....PPPPQQQQ.......', '...PPPQQQQQQR......', '..PPPQQQQQQQRR.....', '..PPQQQRRRRRRR.....', '..HPQQRSSSSSSR.....', '.HHPQQRskkSkkS.....', '.HIPQQRsveSveS.....', '.HIIPQRsSSSSSSs....', 'HHIIPQQsSSSSSS.....', 'HIIIPQQ.sSSccs.....', 'HIIIJPQ.ssSSS......', 'HIIIJ....sss.......', 'HIIIJ....css.......', '.HIIJ..............', '.HIIJJ.............', '.HHIIJ.............', '..HIIJ.............', '..HIJJ.............', '...HIJ.............', '...HJ..............', '....J..............',
];
/** Cyan veins over a part while it is grey: thin branching cracks. */
function veins(on: boolean, pts: readonly (readonly [number, number, number, number])[], x: number, y: number): void { if (on) for (const [u, v, w, h] of pts) px(x + u, y + v, w, h, VEIN); }
function arm(x0: number, y0: number, ex: number, ey: number, hx: number, hy: number, c: Ramp): void { limb(x0, y0, ex, ey, 6, 6, c); limb(ex, ey, hx, hy, 6, 5, c); px(ex - 2, ey - 2, 5, 3, c[0]); px(hx - 3, hy - 3, 6, 6, c[1]); px(hx - 3, hy - 3, 5, 1, c[0]); px(hx - 3, hy + 2, 6, 1, c[2]); }

/** Her figure painted with the feet at (0, 0), facing right; `armed` false once the wings and the lance are a dragon again. */
function knight(cloth: (on: boolean) => void, P: Pal, q: Pose, armed: boolean, out: (k: keyof Pal) => boolean, sway: number): void {
  const c = Math.round(q.crouch), bx = Math.round(q.lean * 0.6), by = c - q.up, hip = Math.min(-10, -24 + by), wing: Ramp = STONE, bone: Ramp = STONE_D;
  if (armed) batWing(bx - 3, by - 45, q.wb, q.len, [wing[1], wing[2], bone[2]], bone, q.fold);
  // the tabard's tail behind the legs
  const tail = q.kneel ? -18 : Math.min(-9, -6 - by);
  hull([[-30, -8, 4], [tail, -11 - sway, 1]], [P.tabard[1], P.tabard[2], P.tabard[2]], bx, by, 1, 0.5); if (!q.kneel) tatters(bx - 11 - sway, bx + 1, by + tail, [3, 5, 3, 4], sway * 0.4, [P.tabard[1], P.tabard[2], P.tabard[2]]);
  if (q.kneel) kneeling(bx - 2, hip, 7, false, P.plateD, P.plateD);
  else for (const [far, x, f, l] of [[true, bx - 3, -5 + q.legs.legB, q.legs.liftB], [false, bx + 3, 4 + q.legs.legA, q.legs.liftA]] as const) {
    bossLeg(x, hip, f, l, 7, far ? P.plateD : P.plate, far ? P.plateD : P.plate); const [kx, ky] = kneeAt(x, hip, f, l); poly([[kx - 2, ky - 3], [kx + 3, ky - 5], [kx + 3, ky + 1], [kx - 2, ky + 2]], far ? P.plateD[0] : P.plate[0]);
  }
  // near wing behind her arm and body: it springs from the shoulder blade
  if (armed) { batWing(bx - 5, by - 44, q.wf, q.len, wing, bone, q.fold); if (out('lance') || out('plate')) { const x = bx - 5 + Math.cos(q.wf) * q.len * 0.45, y = by - 44 + Math.sin(q.wf) * q.len * 0.45; limb(x, y + 4, x - 3, y + 10, 1, 1, [VEIN, VEIN, VEIN]); limb(x - 3, y + 10, x + 1, y + 13, 1, 1, [VEIN, VEIN, VEIN]); } }
  const ax = armed ? q.hx + Math.cos(q.a) * 12 : 0, ay = armed ? q.hy + c * 0.5 + Math.sin(q.a) * 12 : 0, hx = bx + q.hx, hy = q.kneel ? q.hy : q.hy + c * 0.5;
  if (armed) arm(bx + 6, by - 44, (bx + 6 + bx + ax) / 2 + 1, (by - 44 + ay) / 2 + 5, bx + ax, q.kneel ? q.hy + 1 : ay, P.plateD); else arm(bx + 7, by - 44, bx + 10, by - 35, bx + 10, by - 27, P.plateD);
  // a fitted breastplate over scale faulds, the tabard down the front
  hull([[-49, -5, 5], [-46, -8, 8], [-40, -9, 9], [-34, -7, 7], [-29, -7, 7]], P.plate, bx, by, 2, 0.32);
  hull([[-29, -8, 8], [-24, -10, 10], [q.kneel ? -18 : -19, -11, 11]], P.plate, bx, by, 2, 0.4); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) px(bx - 9 + i * 4 + (j % 2) * 2, by - 27 + j * 3, 2, 1, P.plate[2]);
  const hem = q.kneel ? -15 : Math.min(-10, -7 - by); hull([[-43, -2, 4], [-30, -2, 4], [hem, -3 - sway * 0.4, 6 - sway * 0.4]], P.tabard, bx, by, 1, 0.3); if (!q.kneel) tatters(bx - 3 - sway * 0.4, bx + 6 - sway * 0.4, by + hem, [2, 4, 2], sway * 0.3, P.tabard);
  px(bx - 8, by - 31, 16, 2, P.plateD[1]); px(bx - 8, by - 31, 11, 1, P.plateD[0]); px(bx, by - 32, 4, 4, P.plate[0]);
  veins(out('plate'), [[-7, -43, 1, 5], [-6, -39, 2, 1], [-5, -38, 1, 4], [6, -42, 1, 6], [-8, -26, 1, 5]], bx, by); veins(out('tabard'), [[2, -28, 1, 6], [3, -23, 1, 5]], bx, by);
  if (q.kneel) kneeling(bx + 3, hip, 8, true, P.plate, P.plate);
  dome(bx + 8, by - 46, 4, 4, P.plateD);
  cloth(false); const HX = bx - 9 + Math.round(q.lean * 0.2), HY = by - 65;
  bitmap(HX, HY, HEAD, { P: P.plate[0], Q: P.plate[1], R: P.plate[2], H: P.hair[0], I: P.hair[1], J: P.hair[2], S: P.skin[0], s: P.skin[1], c: P.skin[2], k: P.skin[2], e: out('skin') ? VEIN : INK_LINE, v: P.skin[0] }); veins(out('skin'), [[9, 10, 1, 2], [10, 12, 1, 2]], HX, HY); cloth(true);
  const pauldron = (): void => { dome(bx - 7, by - 45, 6, 5, P.plate); for (const [x, y] of [[-11, -46], [-7, -44], [-4, -46], [-9, -42], [-5, -42]]) px(bx + x, by + y, 2, 1, P.plate[2]); };
  if (q.salute) { arm(bx - 7, by - 44, bx - 8, by - 34, bx + 3, by - 41, P.plate); pauldron(); return; } // the right fist on her heart
  if (!armed) { arm(bx - 7, by - 44, bx - 10, by - 35, bx - 8, by - 27, P.plate); pauldron(); return; }
  cloth(false); lance(P.lance, P.plateD, hx, hy, q.a); cloth(true);
  arm(bx - 7, by - 44, (bx - 7 + hx) / 2 - 3, (by - 44 + hy) / 2 + 5, hx, hy, P.plate); pauldron();
}

/** 赛琳娜 with her feet at (0, 0), facing right (the caller has translated and mirrored); her dragon by her once lit. */
export function drawSelene(e: Mon): void {
  const lit = e.end === 'lit' || e.end === 'leave', P = palette(e), q = pose(e), sway = clamp(follow(e, e.vx * e.face, 0).x / 14, -3, 6) + Math.sin(e.anim * 1.8);
  if (lit) drawDragon(e, -40, 0, e.end === 'leave' ? e.anim * 5 : null, clamp(e.st / 0.4, 0, 1), e.end !== 'leave' && e.st < 0.4);
  bossFigure(e, (pix) => knight((on) => { pix.cloth = on; }, P, q, !lit, (k) => !e.shade && P[k] === GREY[k], sway));
  if (!lit) { const bx = Math.round(q.lean * 0.6), hy = q.kneel ? q.hy : q.hy + Math.round(q.crouch) * 0.5; eye(e, Math.round(bx + q.hx) + Math.round(Math.cos(q.a) * EYE + Math.sin(q.a) * 2), Math.round(hy) + Math.round(Math.sin(q.a) * EYE - Math.cos(q.a) * 2), q.glow); }
}

/** 赛琳娜 in 落星镇, lit (docs/ART.md 落星镇（M4 起）): as tall as the others there (about 42, not the 64 of the fight, so the menu never covers her head; BACKLOG 181), her plate, tabard and auburn hair, no wings, no lance. Feet at (x, y). */
export const townOf = {};
const TOWN_HEAD: readonly string[] = ['..hhhh...', '.hhhhhi..', 'hhhSSSh..', 'hhSSkSk..', 'ihsSSSSs.', 'ihhsSSS..', 'ijh.ss...', '.ij.ss...', '..i.ss...', '....ss...'];
export function drawTownSelene(x: number, y: number): void {
  const t = game.frozen ? 0 : game.atime, up = RISE[Math.floor(t * 2) % 4], sway = Math.sin(t * 1.8), { plate: P, plateD: D, tabard: C, hair: H, skin: S } = LIT;
  g.save(); g.translate(x, y); figure(townOf, (pix) => {
    const b = -up; for (const [q, c] of [[-4, D], [2, P]] as const) { limb(q + 1, -15 + b, q + 1, -2, 4, 4, c); px(q - 1, -2, 6, 2, c[2]); px(q - 1, -9, 5, 2, c[0]); }
    hull([[-17, -6, 3], [-7, -8 - sway, 0]], [C[1], C[2], C[2]], 0, b, 1, 0.5); hull([[-31, -6, 6], [-26, -6, 6], [-19, -5, 5], [-14, -7, 7]], P, 0, b, 1, 0.3); hull([[-28, -1, 3], [-18, -1, 3], [-7, -2 - sway * 0.4, 4 - sway * 0.4]], C, 0, b, 1, 0.3); px(-5, -19 + b, 10, 1, D[0]);
    limb(5, -29 + b, 7, -20 + b, 3, 3, D); limb(-6, -29 + b, -7, -19 + b, 4, 3, P); px(-9, -18 + b, 3, 3, P[0]); dome(-6, -30 + b, 4, 3, P); dome(6, -30 + b, 3, 3, D); px(-3, -33 + b, 6, 2, D[1]);
    pix.cloth = false; bitmap(-5, -42 + b, TOWN_HEAD, { h: H[0], i: H[1], j: H[2], S: S[0], s: S[1], k: INK_LINE }); pix.cloth = true;
  }, WARM_LINE); g.restore();
}
