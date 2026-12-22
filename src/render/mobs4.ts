// M4 small monsters, part one (BACKLOG 106), drawn from docs/ART.md 小怪 and 小怪的招式: 夜蝠 (a black bat with cold cyan
// wing edges, drawn at its flying height by render/scene.ts), 石像鬼 (a stone gargoyle off a church eave: stone wings, long
// horns, cracks glowing cold cyan) and 晨曦卫兵 (ivory and antique gold plate, a spear, a round shield on the left arm hung
// with an unlit small lamp; a living person who kneels and gives up). Faces right; mirrored for face −1. Also the
// gargoyle's horn-charge aim band on the floor.
import { clamp } from '../logic/util';
import { W } from '../logic/state';
import { WARN_RED, DARK_GOLD } from '../logic/consts';
import { hornPath, leapPath } from '../logic/zones';
import type { Mon } from '../logic/types';
import { g, px, ell, tintColor } from './gfx';

const INK = '#0b0d18', BAT = '#1a1d2e', BAT_L = '#2c3150', CYAN = '#5fd0e0', CYAN_L = '#a8eef6', FANG = '#e8e2cf';
const STONE = '#6a6870', STONE_D = '#4a4852', STONE_L = '#8a8890', STONE_DD = '#33323a';
const IVORY = '#efe3c8', IVORY_D = '#c8b996', GOLD = DARK_GOLD, GOLD_D = '#7e6440';
const SHAFT = '#6b4a2f', SHAFT_L = '#8a6440', IRON = '#9aa0aa', IRON_D = '#5a5e68', LAMP = '#3a3c44', GLASS = '#4a4e5a', CLOTH = '#6e1a2a';

function knockRot(s: string): number { return s === 'air' ? -0.8 : s === 'down' || s === 'dead' ? -Math.PI / 2 : s === 'getup' ? -0.6 : 0; }

/** A filled polygon in colour `c` (or the outline / hit-flash tint, like px and ell). */
function poly(pts: number[][], c: string): void {
  g.fillStyle = tintColor() || c; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
}
/** A stroked path in colour `c` (tint-aware), `w` px wide. */
function line(pts: number[][], c: string, w = 1): void {
  g.strokeStyle = tintColor() || c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke();
}

/** One bat wing from the shoulder (0, −1) toward `side`: `lift` −1 (down) to 1 (up), `back` sweeps it behind; a scalloped black membrane with a cold cyan leading edge. */
function wing(side: number, lift: number, back: number): void {
  const wx = side * 5 - back * 3, wy = -1 - lift * 6, tx = side * 11 - back * 5, ty = 1 - lift * 4;
  poly([[0, -1], [wx, wy], [tx, ty], [side * 8 - back * 4, 3 - lift * 2], [side * 6 - back * 3, 1 - lift], [side * 4 - back * 2, 3 - lift], [side * 1, 2]], BAT);
  line([[wx, wy], [tx, ty]], CYAN);
  line([[0, -1], [wx, wy]], BAT_L);
}

/**
 * 夜蝠: a small black bat, wings beating, a cold cyan glint for an eye. Wind-up: it rears back, wings high; bite: the whole
 * body swoops down and forward, fangs bared; then it flaps back up.
 */
export function drawBat(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.bat.attacks.bite;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  if (s === 'down' || (e.dead && e.z <= 0 && e.st > 0.4)) { // flat on the floor, wings spread
    g.translate(0, -2); wing(1, -0.1, 0); wing(-1, -0.1, 0); ell(0, 0, 4, 2, INK); px(3, -1, 1, 1, CYAN); g.restore(); return;
  }
  const rot = s === 'air' ? -0.9 : s === 'getup' ? -0.4 : s === 'hurt' ? -0.35 : e.dead ? -1.2 : 0;
  let dx = 0, dy = 0, flap = 0.3 + 0.7 * Math.sin(e.anim * 22), back = 0, open = false;
  if (s === 'wind') { const k = clamp(e.st / A.wind, 0, 1); dx = -3 * k; dy = -3 * k; flap = 0.9; back = 0.6 * k; }
  if (s === 'bite') { const k = clamp(e.st / (A.active ?? 0.1), 0, 1); dx = 6 + 6 * k; dy = 10; flap = 0.5; back = 1.2; open = true; }
  if (s === 'recover') { const k = clamp(e.st / A.recover, 0, 1); dx = 12 * (1 - k); dy = 10 * (1 - k); }
  g.translate(dx, dy - 4); if (rot) g.rotate(rot);
  if (s === 'bite') g.rotate(0.35); // nose down in the swoop
  wing(-1, flap, back);
  // body and head with two pointed ears
  ell(0, 0, 4, 3, INK); ell(0, -0.5, 3, 2.2, BAT); px(-2, 1, 3, 1, BAT_L);
  ell(4, -1.5, 2.6, 2.4, INK); px(3, -5, 1, 3, INK); px(5, -5, 1, 3, INK);
  px(5, -2, 1, 1, e.dead ? CYAN : CYAN_L);
  if (open) { px(5, 0, 2, 1, '#3a0d14'); px(5, 1, 1, 1, FANG); px(6, 1, 1, 1, FANG); }
  px(-1, 3, 1, 1, BAT_L); px(1, 3, 1, 1, BAT_L); // little hooked feet
  wing(1, flap, back);
  g.restore();
}

/**
 * 石像鬼: a stone beast crouched like the statue it was on a church eave: big haunch, folded stone wings raised over its
 * back, a tail, two long horns curling back from the head, cracks glowing cold cyan. Claw: the front claw rakes forward.
 * Horn: it drops its head until the horns point ahead, then charges horn first with the wings swept back.
 */
export function drawGargoyle(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.gargoyle, horn = e.mv === 'horn', A = horn ? M.attacks.horn : M.attacks.claw;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = knockRot(s) * 0.8; if (rot) { g.translate(0, -8); g.rotate(rot); g.translate(0, 8); }
  const stride = s === 'walk' ? Math.sin(e.anim * 7) * 2 : 0, k = s === 'wind' ? clamp(e.st / A.wind, 0, 1) : 0;
  let lean = 0, crouch = 0, nod = 0, arm = 0, wb = 0;
  if (s === 'wind' && !horn) { arm = -5 * k; lean = -2 * k; }
  if (s === 'claw') { arm = 22; lean = 4; }
  if (s === 'recover' && !horn) { arm = 12; lean = 2; }
  if (s === 'wind' && horn) { nod = 1.1 * k; lean = 3 * k; crouch = 4 * k; wb = 0.8 * k; }
  if (s === 'lunge') { nod = 1.15; lean = 5; crouch = 4; wb = 1.2; }
  if (s === 'recover' && horn) { const r = 1 - clamp(e.st / A.recover, 0, 1); nod = 1.1 * r; lean = 3 * r; crouch = 3 * r; wb = 0.8 * r; }
  if (s === 'hurt') { lean = -3; nod = -0.3; }
  // tail with an arrow tip
  line([[-8, -7], [-14, -4], [-18, -6]], STONE_D, 2); poly([[-17, -9], [-22, -6], [-17, -4]], STONE_D);
  // the far hind leg
  px(-7 + stride, -8, 5, 8, STONE_DD); px(-8 + stride, -2, 7, 2, STONE_DD);
  // stone wings, folded and raised behind the shoulders; swept back for the charge
  g.save(); g.translate(lean - 3, -22 + crouch); g.rotate(-wb);
  poly([[0, 0], [-5, -15], [-9, -12], [-13, -6], [-11, -3], [-15, 2], [-9, 1], [-7, 6], [2, 4]], STONE_D);
  line([[0, 0], [-5, -15]], STONE_L); line([[-1, 0], [-11, -3]], STONE); line([[-1, 1], [-9, 1]], STONE);
  px(-6, -8, 1, 3, CYAN); px(-7, -6, 2, 1, CYAN); // a crack in the wing
  g.restore();
  // haunch, torso, the near front leg
  ell(-4, -8, 7, 7, STONE_D); ell(-4, -9, 6, 6, STONE);
  const bx = lean * 0.6, by = -16 + crouch;
  ell(bx, by, 9, 8, STONE_DD); ell(bx, by - 1, 8, 7, STONE); ell(bx - 2, by - 5, 5, 2, STONE_L);
  // cold cyan in the cracks (brighter while it winds up and charges)
  const a0 = g.globalAlpha; g.globalAlpha = a0 * (s === 'wind' || s === 'lunge' ? 1 : 0.8);
  px(bx - 4, by - 3, 1, 4, CYAN); px(bx - 3, by, 3, 1, CYAN); px(bx + 3, by - 4, 1, 3, CYAN); px(bx + 2, by - 1, 1, 2, CYAN); px(bx - 2, by + 4, 4, 1, CYAN); px(-6, -9, 1, 3, CYAN);
  g.globalAlpha = a0;
  px(4 - stride, -10, 4, 10, STONE); px(3 - stride, -2, 8, 2, STONE_D); px(9 - stride, -2, 2, 1, STONE_L); px(9 - stride, -1, 1, 1, STONE_L);
  // head on the neck: drops (nods) for the horn charge
  g.save(); g.translate(bx + 6 + nod * 3, by - 6 + nod * 5); g.rotate(nod);
  line([[0, -6], [-3, -12], [-1, -16], [3, -18]], STONE_D, 2); // the far horn
  px(-1, -7, 9, 7, STONE_D); px(0, -7, 7, 2, STONE_L); px(6, -5, 5, 4, STONE); px(7, -1, 4, 2, STONE_D);
  px(8, 0, 1, 1, FANG); px(10, 0, 1, 1, FANG); px(4, -5, 2, 1, INK); px(5, -5, 1, 1, CYAN);
  line([[1, -6], [-2, -12], [0, -16], [5, -18]], STONE_L, 2); // the near horn: up, back and curling forward at the tip
  g.restore();
  // the front arm and its stone claw
  const ax = bx + 4, ay = by + 1, cx = ax + 4 + arm, cy = ay + (arm > 8 ? 0 : 4);
  line([[ax, ay], [cx, cy]], STONE_D, 3);
  px(cx - 1, cy - 2, 4, 4, STONE); px(cx + 3, cy - 3, 3, 1, STONE_L); px(cx + 3, cy - 1, 4, 1, STONE_L); px(cx + 3, cy + 1, 3, 1, STONE_L);
  if (s === 'claw') { g.globalAlpha = a0 * 0.45; px(cx + 6, cy - 7, 2, 12, STONE_L); g.globalAlpha = a0; }
  g.restore();
}

/** Legs, ivory plate body, cloth tabard and helm; returns where the head sits. */
function guardBody(stride: number, lean: number, crouch: number): { hx: number; hy: number } {
  px(-4 + stride * 0.4, -15 + crouch, 4, 15 - crouch, IVORY_D); px(1 - stride * 0.4, -15 + crouch, 4, 15 - crouch, IVORY);
  px(-5 + stride * 0.4, -2, 5, 2, GOLD_D); px(-stride * 0.4, -2, 6, 2, GOLD_D);
  px(1 - stride * 0.4, -9 + crouch, 4, 2, GOLD); // knee cop
  const bx = -5 + lean * 0.5, by = -30 + crouch;
  px(bx, by, 11, 16, IVORY_D); px(bx + 1, by, 9, 14, IVORY); px(bx, by + 14, 11, 2, GOLD); // breastplate and gold belt
  px(bx + 3, by + 16, 5, 5, CLOTH); px(bx + 4, by + 3, 3, 1, GOLD); px(bx + 5, by + 2, 1, 4, GOLD); // tabard and a gold cross-mark
  px(bx - 1, by, 4, 4, IVORY_D); px(bx - 1, by + 3, 4, 1, GOLD); // pauldron
  const hx = -4 + lean, hy = by - 9;
  px(hx, hy, 9, 9, IVORY); px(hx, hy + 7, 9, 2, IVORY_D); px(hx + 4, hy + 4, 5, 1, INK); // helm with a visor slit
  px(hx + 3, hy - 3, 3, 3, GOLD); px(hx - 1, hy + 1, 1, 5, GOLD_D); // gold crest, cheek guard trim
  return { hx, hy };
}

/** The round shield (ivory, antique gold rim) on the left arm, with an unlit lamp hanging off it (dark glass, no glow). */
function shield(x: number, y: number): void {
  ell(x, y, 6.5, 7.5, GOLD_D); ell(x, y, 5.5, 6.5, IVORY); ell(x, y, 2, 2, GOLD);
  px(x - 1, y + 6, 1, 3, LAMP); px(x - 3, y + 9, 5, 1, LAMP); px(x - 3, y + 10, 5, 4, GLASS); px(x - 3, y + 10, 1, 4, LAMP); px(x + 1, y + 10, 1, 4, LAMP); px(x - 3, y + 14, 5, 1, LAMP);
}

/** A spear held level: wooden shaft from `x0` to `x1`, an iron head at the front. */
function spear(x0: number, x1: number, y: number): void {
  px(x0, y, x1 - x0, 2, SHAFT); px(x0, y, x1 - x0, 1, SHAFT_L);
  poly([[x1, y - 2], [x1 + 7, y + 1], [x1, y + 4]], IRON);
  px(x1, y, 1, 2, IRON_D); px(x1 - 2, y - 1, 2, 4, GOLD_D);
}

/**
 * 晨曦卫兵: spear level in the right hand, round shield on the left arm. Thrust: draws the spear back, then drives it its
 * full reach forward. Shove: hunkers behind the shield, then slams it forward. Gave up: kneels, spear and shield on the floor.
 */
export function drawGuard(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.guard, shove = e.mv === 'shove', A = shove ? M.attacks.shove : M.attacks.spear;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  if (e.dead && e.end === 'yield') {
    spear(-4, 20, -2); ell(-14, -5, 5, 5, GOLD_D); ell(-14, -5, 4, 4, IVORY);
    // folded legs: the back shin flat on the floor, the front thigh forward with its knee up
    px(-9, -3, 10, 3, IVORY_D); px(-10, -2, 3, 2, GOLD_D); px(0, -8, 8, 4, IVORY); px(5, -8, 3, 8, IVORY_D); px(5, -1, 4, 1, GOLD_D);
    const { hx, hy } = guardBody(0, 0, 12);
    // hands up, open, beside the head (bent elbows, not raised straight up)
    px(hx - 4, hy + 2, 3, 6, IVORY_D); px(hx - 4, hy - 2, 3, 4, IVORY); px(hx + 9, hy + 2, 3, 6, IVORY); px(hx + 9, hy - 2, 3, 4, IVORY);
    g.restore(); return;
  }
  const rot = e.dead ? -Math.PI / 2 : knockRot(s); if (rot) { g.translate(0, -6); g.rotate(rot); g.translate(0, 6); }
  const stride = s === 'walk' ? Math.sin(e.anim * 8) * 4 : 0, k = s === 'wind' ? clamp(e.st / A.wind, 0, 1) : 0;
  let lean = 0, crouch = 0, sp = 0, sh = 0;
  if (s === 'wind' && !shove) { sp = -10 * k; lean = -2 * k; }
  if (s === 'spear') { sp = 30; lean = 4; }
  if (s === 'recover' && !shove) { sp = 20 * (1 - clamp(e.st / A.recover, 0, 1)); lean = 2; }
  if (s === 'wind' && shove) { sh = -3 * k; crouch = 3 * k; lean = -1 * k; }
  if (s === 'shove') { sh = 12; lean = 5; crouch = 2; }
  if (s === 'recover' && shove) { sh = 6 * (1 - clamp(e.st / A.recover, 0, 1)); lean = 2; }
  if (s === 'hurt') lean = -3;
  // the spear arm is on the far side: drawn first, behind the body
  const sy0 = -22 + crouch;
  spear(-14 + sp + lean, 18 + sp + lean, sy0);
  px(2 + lean * 0.6, sy0 - 1, 4, 4, IVORY_D);
  guardBody(stride, lean, crouch);
  shield(5 + lean * 0.6 + sh, -19 + crouch);
  g.restore();
}

/**
 * 石像鬼's 角冲 aim band (docs/ART.md: 地上先画瞄准带): the exact strip the charge hits (logic/zones.ts hornPath), from the
 * first frame of the wind-up until the charge ends, brighter as it comes.
 */
export function drawHornBand(e: Mon, cam: number): void {
  // 晶甲虫's ram (BACKLOG 118) runs the same way and shows the same band
  const A = e.kind === 'gargoyle' && e.mv === 'horn' ? W.D.monsters.gargoyle.attacks.horn : e.kind === 'beetle' && e.mv === 'ram' ? W.D.monsters.beetle.attacks.ram
    : e.kind === 'inkshade' && e.mv === 'leap' ? W.D.monsters.inkshade.attacks.leap : null; // 墨影's 影跃 (BACKLOG 162): its own strip
  if (!A || e.dead || !((e.state === 'wind') || (e.state === 'lunge' && !e.hitDone))) return;
  const L = (e.kind === 'inkshade' ? leapPath : hornPath)(e, A).lane, k = e.state === 'wind' ? clamp(e.st / A.wind, 0, 1) : 1;
  g.globalAlpha = 0.1 + 0.18 * k; g.fillStyle = WARN_RED; g.fillRect(L.x0 - cam, L.y - L.depth, L.x1 - L.x0, L.depth * 2);
  g.globalAlpha = 0.5 + 0.4 * k; g.fillRect(L.x0 - cam, L.y - 0.5, L.x1 - L.x0, 1);
  g.strokeStyle = WARN_RED; g.lineWidth = 1; g.strokeRect(L.x0 - cam + 0.5, L.y - L.depth + 0.5, L.x1 - L.x0 - 1, L.depth * 2 - 1); g.globalAlpha = 1;
}
