// 守阶人赛琳娜, boss form (docs/ART.md 首领·赛琳娜 M4 一段, BACKLOG 118): a dragon knight gone out, about 64 tall, in grey
// plate; her dragon is fused into her: a pair of grey wings on her back (about 62 px a side) and the spiral lance in her
// hands (about 84 px with the arm, bosses.json parts). On the lance head sits the dragon's eye, the weak spot: it glows
// cold cyan through every wind-up but 突刺's and flashes starlight white while a wind-up can be interrupted. 龙息 is a cold
// grey-white fire with cyan (the beam itself is render/warnings.ts, `col`). Interrupted: the lance droops, the wings fold,
// she sways (a long stun). Lit up: the grey leaves from the lance tip toward her, the wings and the lance turn back into a
// red-scaled dragon that lands by her side; she gives a knight's salute and walks out left with it. Also her dragon asleep
// on the town gate (赛琳娜的龙) and her standing at the gate (落星镇), and 星阶's rooms (docs/ART.md 第二章的房间).
// Faces right; mirrored by the caller.
import { ROOM, VH, VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import { greyShare } from '../logic/bossEnd';
import { STATUE_GREY } from '../logic/props';
import type { Mon } from '../logic/types';
import { inHole } from './hole';
import { g, px, ell, tinted, tintColor } from './gfx';

/** Her own colours once lit: steel plate with crimson tabard and trim, auburn hair. */
const LIT = { plate: '#8a909c', plateD: '#5e6470', tabard: '#7a2430', skin: '#d0a07c', hair: '#8a3c24', boot: '#3a3036', lance: '#9a8a7a', wing: '#8d8f99', wingD: '#6c6e78' };
/** The grey she wears while out (灰像灰), with the wings and the lance. */
const GREY: typeof LIT = { plate: STATUE_GREY, plateD: '#6c6e78', tabard: '#7d7f89', skin: '#a3a5ae', hair: '#7d7f89', boot: '#45474f', lance: '#a4a6b0', wing: '#8d8f99', wingD: '#6c6e78' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo; the cyan rim is drawn by the caller. */
const SHADE: typeof LIT = { plate: '#1c2148', plateD: '#151938', tabard: '#232a58', skin: '#232a58', hair: '#151938', boot: '#0f1230', lance: '#2a3266', wing: '#1c2148', wingD: '#151938' };
type Pal = typeof LIT;
/** Parts in the order the grey leaves them: from the lance tip toward her (docs/ART.md). */
const PEEL: (keyof Pal)[] = ['skin', 'hair', 'plateD', 'plate', 'boot', 'tabard', 'lance'];
const CYAN = '#5fd0e0', CYAN_L = '#a8eef6', STAR = '#fff6d8', VEIN = '#5fd0e0';
/** Her dragon: red scales, a paler belly, an old scar over one eye, an ember glow at the throat (docs/ART.md 赛琳娜的龙). */
const RED = '#a8323a', RED_D = '#6e1e26', RED_L = '#c85048', BELLY = '#d08a5a', SCAR = '#e8c8a8', EMBER = '#ff9a3a';

function palette(e: Mon): Pal {
  if (e.shade) return SHADE;
  const n = Math.ceil(PEEL.length * greyShare(e)), out = { ...LIT };
  PEEL.forEach((k, i) => { if (i < n) out[k] = GREY[k]; });
  return out;
}

/** Lance angle (0 level ahead, negative up), its hand x, wing spread (0 folded, 1 open) and sweep (−1 back, 1 forward), lean, crouch, stride, kneel, salute, eye glow. */
interface Pose { a: number; hx: number; spread: number; sweep: number; lean: number; crouch: number; stride: number; kneel: boolean; salute: boolean; glow: number }

function pose(e: Mon): Pose {
  const p: Pose = { a: -0.5, hx: 10, spread: 0.3, sweep: 0, lean: 0, crouch: 0, stride: 0, kneel: false, salute: false, glow: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk' || e.end === 'leave') p.stride = Math.sin(e.anim * 5) * 4;
  if (s === 'wind' && mv !== 'thrust') p.glow = k; // every wind-up but 突刺's lights the dragon's eye
  if (s === 'wind' && mv === 'thrust') { p.a = -0.1 * (1 - k); p.hx = 10 - 10 * k; p.lean = -2 * k; }
  if (s === 'act' && mv === 'thrust') { p.a = 0; p.hx = 14; p.lean = 4; p.crouch = 2; }
  if (s === 'wind' && mv === 'wing') { p.spread = 0.3 + 0.7 * k; p.sweep = -k; p.crouch = 2 * k; }
  if (s === 'act' && mv === 'wing') { p.spread = 1; p.sweep = -1 + 2 * clamp(e.st / 0.12, 0, 1); p.crouch = 2; }
  if (s === 'wind' && mv === 'charge') { p.a = 0; p.hx = 6; p.lean = 4 * k; p.crouch = 4 * k; p.spread = 0.6 * k; p.sweep = -0.8 * k; }
  if (s === 'act' && mv === 'charge') { p.a = 0; p.hx = 14; p.lean = 6; p.crouch = 4; p.spread = 0.6; p.sweep = -1; p.stride = Math.sin(e.st * 24) * 5; }
  if ((s === 'wind' || s === 'act') && mv === 'breath') { p.a = 0.12; p.hx = 12; p.crouch = 3; p.glow = s === 'act' ? 1 : k; }
  if (s === 'wind' && mv === 'dive') { p.spread = 0.4 + 0.6 * k; p.crouch = 6 * k; p.a = -0.9; }
  if (s === 'act' && mv === 'dive') { p.spread = 1; p.a = 0.9; p.hx = 8; p.glow = 1; }
  if (s === 'recover' || s === 'chain') { p.a = -0.2; p.hx = 12; p.crouch = 1; }
  if (s === 'flinch') p.lean = -3;
  if (s === 'interrupted') { p.a = 1.1; p.hx = 6; p.spread = 0; p.crouch = 4; p.lean = Math.sin(e.st * 9) * 3 - 3; }
  if (s === 'dead') {
    if (e.end === 'lit' && e.st > W.D.props.light * 0.4) p.salute = true;
    else if (e.end !== 'leave') { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.a = 1.3; p.spread = 0; }
  }
  return p;
}

/** One wing from the shoulder: `side` 1 the near one; grey membrane over long bones, cold cyan veins while she is out. */
function wing(P: Pal, side: number, q: Pose, lit: boolean): void {
  const span = 22 + 40 * q.spread, rise = 14 + 20 * q.spread, sw = q.sweep * 0.9 + (side < 0 ? -0.25 : 0);
  g.save(); g.rotate(-0.9 + sw + (1 - q.spread) * 0.6);
  const c = side > 0 ? P.wing : P.wingD;
  g.fillStyle = tintColor() ?? c; g.beginPath(); g.moveTo(0, 0); g.lineTo(-span * 0.3, -rise); g.lineTo(-span, -rise * 0.7);
  g.lineTo(-span * 0.85, -rise * 0.2); g.lineTo(-span * 0.6, -rise * 0.05); g.lineTo(-span * 0.4, rise * 0.15); g.closePath(); g.fill();
  px(-span * 0.3, -rise, 2, 2, P.plateD);
  if (!lit) { px(-span * 0.5, -rise * 0.55, 6, 1, VEIN); px(-span * 0.7, -rise * 0.4, 1, 5, VEIN); }
  g.restore();
}

/** The spiral lance from the hand at (x, y), angle `a`: shaft, a dragon-head socket with its eye at 30 along, the spiral blade to 70. */
function lance(e: Mon, P: Pal, x: number, y: number, a: number, glow: number): void {
  g.save(); g.translate(x, y); g.rotate(a);
  px(-12, -1, 42, 3, P.lance); px(-12, -1, 42, 1, P.plateD);
  // the dragon-head socket and its eye (the weak spot), 30 px along the lance: 44 ahead of her middle when level
  px(26, -4, 8, 8, P.plateD); px(27, -3, 6, 6, P.lance);
  // the spiral blade
  for (let i = 0; i < 6; i++) { const t = 34 + i * 6; px(t, -3 + (i % 2), 6, 5 - (i % 2) * 2, P.lance); px(t + 2, i % 2 ? -2 : 1, 3, 1, P.plateD); }
  g.fillStyle = tintColor() ?? P.lance; g.beginPath(); g.moveTo(70, -2); g.lineTo(76, 0.5); g.lineTo(70, 3); g.fill();
  eye(e, 30, 0, glow);
  g.restore();
}

/** The dragon's eye on the lance: cold cyan, brighter through a wind-up; starlight white flashing while breakable. */
function eye(e: Mon, x: number, y: number, glow: number): void {
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual
  if (e.dead) { px(x - 1, y - 1, 3, 2, '#55575f'); g.globalAlpha = a0; return; }
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0;
  if (glow > 0 && !tinted()) { g.globalAlpha *= 0.25 + 0.45 * glow; ell(x, y, 4 + 5 * glow, 3 + 4 * glow, CYAN); g.globalAlpha = a0; if (e.shade) g.globalAlpha = 1; }
  if (blink) { g.globalAlpha *= 0.4; px(x - 6, y - 6, 13, 13, STAR); g.globalAlpha /= 0.4; }
  px(x - 2, y - 1, 5, 3, blink ? STAR : glow > 0.5 ? CYAN_L : CYAN); px(x, y - 1, 1, 3, '#0b0d18');
  g.globalAlpha = a0;
}

/** Her body with the feet at (0, 0), facing right; `armed` false once the wings and the lance are a dragon again. */
function body(e: Mon | null, P: Pal, q: Pose, armed: boolean, lit: boolean): void {
  const c = q.crouch, bx = q.lean * 0.6, by = c;
  if (armed) { g.save(); g.translate(bx - 2, by - 44); wing(P, -1, q, lit); g.restore(); }
  // legs: greaves; one knee down when kneeling
  if (q.kneel) { px(-8, -8, 12, 5, P.plateD); px(-10, -4, 5, 4, P.boot); px(3, -14, 5, 14, P.plate); px(0, -14, 9, 4, P.plate); px(3, -2, 8, 2, P.boot); }
  else {
    px(-5 + q.stride * 0.4, -22 + c * 0.5, 5, 22 - c * 0.5, P.plateD); px(-6 + q.stride * 0.4, -2, 7, 2, P.boot);
    px(1 - q.stride * 0.4, -22 + c * 0.5, 5, 22 - c * 0.5, P.plate); px(1 - q.stride * 0.4, -2, 8, 2, P.boot);
  }
  // breastplate and the tabard down the front; pauldrons shaped like scales
  px(bx - 7, by - 48, 14, 28, P.plate); px(bx + 4, by - 48, 3, 28, P.plateD);
  px(bx - 3, by - 40, 6, 26, P.tabard); px(bx - 7, by - 24, 14, 2, P.plateD);
  px(bx - 9, by - 49, 6, 5, P.plateD); px(bx + 4, by - 49, 6, 5, P.plateD); px(bx - 8, by - 47, 2, 1, P.plate); px(bx + 6, by - 47, 2, 1, P.plate);
  if (!lit && !e?.shade) { px(bx - 5, by - 44, 1, 6, VEIN); px(bx + 2, by - 34, 3, 1, VEIN); } // cold cyan veins while she is out
  // head: an open helm with a crest, hair falling out behind
  const hx = bx + 1, hy = by - 54;
  px(hx - 2, hy + 3, 4, 3, P.skin); ell(hx, hy, 5, 5, P.skin);
  px(hx - 7, hy - 2, 4, 12, P.hair); px(hx - 5, hy - 6, 10, 4, P.plateD); px(hx - 6, hy - 9, 3, 4, P.plateD); px(hx + 2, hy - 1, 1, 1, '#2a1a14');
  if (armed) { g.save(); g.translate(bx - 2, by - 44); wing(P, 1, q, lit); g.restore(); }
  // arms: both on the lance (the back one behind), or the right fist on the chest for the salute
  if (q.salute) { px(bx + 2, by - 44, 4, 10, P.plateD); px(bx - 1, by - 40, 6, 3, P.plate); px(bx - 2, by - 41, 3, 3, P.skin); return; }
  if (!armed) { px(bx + 3, by - 44, 3, 16, P.plateD); return; }
  const ly = by - 34;
  px(bx + 2, by - 44, 4, 8, P.plateD); px(bx + 4, ly - 2, Math.max(2, q.hx - bx - 2), 4, P.plateD);
  if (e) lance(e, P, bx + q.hx - 14, ly, q.a, q.glow);
}

/** 赛琳娜 with her feet at (0, 0), facing right (the caller has translated and mirrored); her dragon by her once lit. */
export function drawSelene(e: Mon): void {
  const lit = e.end === 'lit' || e.end === 'leave', P = palette(e), q = pose(e);
  if (lit) drawDragon(-34, 0, e.end === 'leave' ? Math.sin(e.anim * 5) : 0, clamp(e.st / 0.4, 0, 1), e.end !== 'leave' && e.st < 0.4);
  body(e, P, q, !lit, lit);
}

/**
 * Her red dragon standing by her, feet at (x, y), facing right: `step` the walk cycle, `land` 0→1 as it comes down
 * (it rises out of the lance and wings, so it starts a little up), `fresh` the light still on it.
 */
export function drawDragon(x: number, y: number, step: number, land = 1, fresh = false): void {
  const up = (1 - land) * 18;
  g.save(); g.translate(x, y - up);
  // tail behind, legs, body, neck and head (the scar over the eye), folded wings
  g.fillStyle = tintColor() ?? RED_D; g.beginPath(); g.moveTo(-12, -10); g.lineTo(-30, -4); g.lineTo(-28, -2); g.lineTo(-10, -6); g.fill();
  px(-8 + step, -8, 4, 8, RED_D); px(6 - step, -8, 4, 8, RED_D); px(-9 + step, -1, 6, 1, RED_D); px(5 - step, -1, 6, 1, RED_D);
  ell(0, -12, 13, 7, RED); ell(0, -9, 10, 3, BELLY);
  px(9, -24, 5, 12, RED); ell(16, -25, 6, 4, RED); px(20, -25, 6, 3, RED_L); px(15, -27, 2, 1, '#1a0a0a'); px(15, -31, 2, 6, SCAR);
  px(12, -30, 2, 3, RED_D); px(9, -29, 2, 3, RED_D);
  g.fillStyle = tintColor() ?? RED_L; g.beginPath(); g.moveTo(-4, -18); g.lineTo(-14, -30); g.lineTo(-10, -20); g.lineTo(4, -17); g.fill();
  if (fresh && !tinted()) { const a = g.globalAlpha; g.globalAlpha = a * 0.5; ell(0, -14, 18, 12, STAR); g.globalAlpha = a; }
  g.restore();
}

/** 赛琳娜 at the town gate, lit (落星镇, docs/ART.md): her plate and tabard, no wings, no lance. Feet at (x, y). */
export function drawTownSelene(x: number, y: number): void {
  g.save(); g.translate(x, y); body(null, LIT, { a: 0, hx: 10, spread: 0, sweep: 0, lean: 0, crouch: 0, stride: 0, kneel: false, salute: false, glow: 0 }, false, true); g.restore();
}

/**
 * Her dragon asleep on the street at her feet (docs/ART.md 赛琳娜的龙): curled, its middle at x, the head at the left end
 * facing into town (the scar over its eye), the tail over the threshold on the right; the throat glows lamp orange with
 * each snore (town.json sound 12's cycle).
 */
export function drawStreetDragon(x: number, y: number): void {
  const t = game.frozen ? 0 : game.atime, breath = (Math.sin(t * Math.PI * 2 / W.D.town.sounds['12'].every) + 1) / 2;
  g.globalAlpha = 0.32; ell(x, y, 22, 3, '#000'); g.globalAlpha = 1;
  // the tail over the threshold (right), the curled body, a folded wing on top
  g.fillStyle = tintColor() ?? RED_D; g.beginPath(); g.moveTo(x + 10, y - 4); g.lineTo(x + 22, y - 2); g.lineTo(x + 22, y); g.lineTo(x + 8, y); g.fill();
  ell(x + 2, y - 6, 14, 6 + breath, RED); ell(x + 2, y - 3, 11, 2, BELLY);
  g.fillStyle = tintColor() ?? RED_L; g.beginPath(); g.moveTo(x - 2, y - 10 - breath); g.lineTo(x + 10, y - 16 - breath); g.lineTo(x + 8, y - 8); g.fill();
  // the head resting on the street at the left end: scar over the eye (closed), nostrils, the throat's ember glow
  ell(x - 15, y - 4, 7, 4, RED); px(x - 22, y - 5, 4, 3, RED_L); px(x - 16, y - 7, 3, 1, '#1a0a0a'); px(x - 17, y - 10, 2, 5, SCAR); px(x - 23, y - 4, 1, 1, '#1a0a0a');
  px(x - 12, y - 10, 2, 3, RED_D);
  const a = g.globalAlpha; g.globalAlpha = a * (0.3 + 0.6 * breath); ell(x - 9, y - 2, 4, 2, EMBER); g.globalAlpha = a;
}

/** 星阶's floor of crystal and the land far below (docs/ART.md 第二章的房间): a sky hole bigger the further up. */
const CRYSTAL = '#3a4a6a', CRYSTAL_L = '#6a82a8', CRYSTAL_D = '#222c44', SKY = '#0b0d18';
/** This dungeon is 星阶 (its boss is 赛琳娜). */
const onStairs = (): boolean => !game.dojo && !game.train && !game.lake && W.D.dungeons[game.dungeon]?.boss === 'selene' && !inHole(); // 天洞's stand-in boss is her 星影 for now (BACKLOG 162)

/**
 * 星阶's rooms: the night opens up over a spiral of crystal stairs; far below, the whole land with a few lamp lights;
 * overhead the sky hole, bigger in each room. Drawn over the wall layer, behind everyone.
 */
export function drawStairs(cam: number): void {
  if (!onStairs()) return;
  const top = ROOM.top - 2, par = cam * 0.3, n = W.D.dungeons[game.dungeon].rooms.length, k = (game.room + 1) / n;
  px(0, 0, VW, top, SKY);
  // the sky hole: ink dripping, wider each room
  const hx = 240 - par * 0.2, hr = 30 + 50 * k;
  ell(hx, 18, hr + 6, hr * 0.45 + 3, '#141a3a'); ell(hx, 18, hr, hr * 0.42, '#050509');
  for (let i = 0; i < 5; i++) px(hx - hr * 0.6 + i * hr * 0.3, 18 + hr * 0.38, 1, 6 + (i % 3) * 4, '#141a3a');
  // the land far below: a dark band with scattered lamp lights (fire is lamp orange)
  px(0, top - 30, VW, 30, '#141220');
  if (!game.well) for (let i = 0; i < 14; i++) { const lx = ((i * 97 + 31) % 560) - (par % 560); px(lx < -10 ? lx + 560 : lx, top - 22 + (i * 7) % 18, 1, 1, '#ff9a3a'); }
  // the crystal stairs rising in a spiral, step by step, behind the floor
  for (let i = 0; i < 9; i++) {
    const sx = i * 70 + 20 - (par * 1.5) % 70, sy = top - 8 - i * 10;
    px(sx, sy, 46, 6, CRYSTAL); px(sx, sy, 46, 1, CRYSTAL_L); px(sx + 4, sy + 6, 38, 2, CRYSTAL_D);
  }
  // the floor: one wide crystal platform
  px(0, top, VW, VH - top, CRYSTAL_D);
  for (let x = -(cam % 48); x < VW; x += 48) px(x, top + 2, 1, VH - top, CRYSTAL);
  px(0, top, VW, 2, CRYSTAL_L);
}
