// M4 small monsters, part one (BACKLOG 106), drawn from docs/ART.md 小怪 and 小怪的招式: 夜蝠 (a black bat with cold cyan
// wing edges, drawn at its flying height by render/scene.ts), 石像鬼 (a stone gargoyle off a church eave: stone wings, long
// horns, cracks glowing cold cyan) and 晨曦卫兵 (ivory and antique gold plate, a spear, a round shield on the left arm hung
// with an unlit small lamp; a living person who kneels and gives up). Faces right; mirrored for face −1. Also the
// gargoyle's horn-charge aim band on the floor.
import { clamp } from '../logic/util';
import { W } from '../logic/state';
import { WARN_RED, DARK_GOLD } from '../logic/consts';
import { hornPath } from '../logic/zones';
import type { Mon } from '../logic/types';
import { g, px, ell } from './gfx';

const INK = '#0b0d18', BAT = '#1a1d2e', BAT_L = '#2c3150', CYAN = '#5fd0e0', CYAN_L = '#a8eef6', FANG = '#e8e2cf';
const STONE = '#6a6870', STONE_D = '#4a4852', STONE_L = '#8a8890', STONE_DD = '#33323a';
const IVORY = '#efe3c8', IVORY_D = '#c8b996', GOLD = DARK_GOLD, GOLD_D = '#7e6440';
const SHAFT = '#6b4a2f', SHAFT_L = '#8a6440', IRON = '#9aa0aa', IRON_D = '#5a5e68', LAMP = '#3a3c44', GLASS = '#4a4e5a', CLOTH = '#6e1a2a';

function knockRot(s: string): number { return s === 'air' ? -0.8 : s === 'down' || s === 'dead' ? -Math.PI / 2 : s === 'getup' ? -0.6 : 0; }

/** One bat wing from the shoulder at (x, y): `lift` −1 (down) to 1 (up), `back` sweeps it behind the body; a cold cyan edge. */
function wing(x: number, y: number, side: number, lift: number, back: number): void {
  const tx = x + side * 10 - back * 4, ty = y - lift * 7, mx = x + side * 6 - back * 3, my = y - lift * 5 + 3;
  g.fillStyle = BAT; g.beginPath(); g.moveTo(x, y - 1); g.lineTo(tx, ty); g.lineTo(mx, my); g.lineTo(x + side * 3, y + 3); g.closePath(); g.fill();
  g.strokeStyle = CYAN; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 1); g.lineTo(tx, ty); g.lineTo(mx, my); g.stroke();
}

/**
 * 夜蝠: a small black bat, wings beating, a cold cyan glint for an eye. Wind-up: it rears back, wings high; bite: the whole
 * body swoops down and forward, fangs bared; then it flaps back up.
 */
export function drawBat(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.bat.attacks.bite;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  if (s === 'down' || (e.dead && e.z <= 0 && e.st > 0.4)) { // flat on the floor, wings spread
    wing(0, -2, 1, -0.2, 0); wing(0, -2, -1, -0.2, 0); ell(0, -2, 4, 2, INK); px(2, -3, 1, 1, CYAN); g.restore(); return;
  }
  const rot = s === 'air' ? -0.9 : s === 'getup' ? -0.4 : s === 'hurt' ? -0.35 : e.dead ? -1.2 : 0;
  let dx = 0, dy = 0, flap = Math.sin(e.anim * 22), back = 0, open = false;
  if (s === 'wind') { const k = clamp(e.st / A.wind, 0, 1); dx = -3 * k; dy = -3 * k; flap = 0.9; back = 0.5 * k; }
  if (s === 'bite') { const k = clamp(e.st / (A.active ?? 0.1), 0, 1); dx = 6 + 6 * k; dy = 10; flap = -0.4; back = 1; open = true; }
  if (s === 'recover') { const k = clamp(e.st / A.recover, 0, 1); dx = 12 * (1 - k); dy = 10 * (1 - k); }
  g.translate(dx, dy - 4); if (rot) g.rotate(rot);
  wing(-1, -1, -1, flap, back);
  // body and head with two pointed ears
  ell(0, 0, 4.5, 3.2, INK); ell(0, -0.5, 3.5, 2.4, BAT); px(-2, 1, 3, 1, BAT_L);
  ell(4, -1.5, 2.6, 2.4, INK); px(3, -5, 1, 3, INK); px(5, -5, 1, 3, INK);
  px(5, -2, 1, 1, CYAN); if (!e.dead) px(5, -2, 1, 1, CYAN_L);
  if (open) { px(5, 0, 2, 1, '#3a0d14'); px(5, 1, 1, 1, FANG); px(6, 1, 1, 1, FANG); }
  // little hooked feet
  px(-1, 3, 1, 1, BAT_L); px(1, 3, 1, 1, BAT_L);
  wing(1, -1, 1, flap, back);
  g.restore();
}

/** Cold cyan light in the stone's cracks (docs/ART.md 石像鬼). */
function cracks(x: number, y: number, k: number): void {
  const a = g.globalAlpha; g.globalAlpha = a * (0.7 + 0.3 * k);
  px(x + 3, y + 4, 1, 4, CYAN); px(x + 4, y + 7, 3, 1, CYAN); px(x + 10, y + 2, 1, 3, CYAN); px(x + 9, y + 5, 1, 2, CYAN); px(x + 6, y + 12, 4, 1, CYAN);
  g.globalAlpha = a;
}

/**
 * 石像鬼: a crouched stone beast, folded stone wings raised over its back, two long horns sweeping forward from the head.
 * Claw: the front claw rakes forward. Horn: it lowers its head, scraping, then charges horn first with its wings swept back.
 */
export function drawGargoyle(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.gargoyle, horn = e.mv === 'horn', A = horn ? M.attacks.horn : M.attacks.claw;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = knockRot(s) * 0.8; if (rot) { g.translate(0, -8); g.rotate(rot); g.translate(0, 8); }
  const stride = s === 'walk' ? Math.sin(e.anim * 7) * 3 : 0, k = s === 'wind' ? clamp(e.st / A.wind, 0, 1) : 0;
  let lean = 0, crouch = 0, head = 0, arm = 0, wingBack = 0;
  if (s === 'wind' && !horn) { arm = -6 * k; lean = -2 * k; }
  if (s === 'claw') { arm = 18; lean = 4; }
  if (s === 'recover' && !horn) { arm = 10; lean = 2; }
  if (s === 'wind' && horn) { head = 7 * k; lean = 3 * k; crouch = 4 * k; wingBack = k; }
  if (s === 'lunge') { head = 8; lean = 6; crouch = 4; wingBack = 1.4; }
  if (s === 'recover' && horn) { head = 6 * (1 - clamp(e.st / A.recover, 0, 1)); lean = head * 0.6; crouch = head * 0.4; }
  if (s === 'hurt') lean = -3;
  // back leg, wings (behind the body), body, front leg
  px(-9 + stride * 0.4, -9, 6, 9, STONE_D); px(-11 + stride * 0.4, -2, 8, 2, STONE_DD);
  const bx = -10 + lean, by = -26 + crouch;
  g.fillStyle = STONE_D; g.beginPath(); // stone wings, folded and raised; swept flat behind in the charge
  g.moveTo(bx + 4, by + 4); g.lineTo(bx - 6 - wingBack * 6, by - 8 + wingBack * 10); g.lineTo(bx - 2 - wingBack * 6, by - 2 + wingBack * 8);
  g.lineTo(bx - 10 - wingBack * 4, by + 2 + wingBack * 6); g.lineTo(bx - 3, by + 8); g.lineTo(bx - 8 - wingBack * 2, by + 12 + wingBack * 2); g.lineTo(bx + 6, by + 12); g.closePath(); g.fill();
  px(bx - 5 - wingBack * 6, by - 7 + wingBack * 10, 2, 2, STONE_L);
  // hunched torso
  ell(bx + 10, by + 12, 11, 10, STONE_DD); ell(bx + 10, by + 11, 10, 9, STONE); ell(bx + 8, by + 6, 6, 3, STONE_L);
  cracks(bx + 3, by + 4, s === 'lunge' || s === 'wind' ? 1 : 0);
  px(3 - stride * 0.4, -10, 7, 10, STONE); px(2 - stride * 0.4, -2, 10, 2, STONE_D); px(9 - stride * 0.4, -2, 2, 2, STONE_L); // front leg and toe claws
  // head (lowered for the horn) with long horns sweeping forward
  const hx = bx + 16 + head * 0.7, hy = by - 4 + head;
  px(hx, hy, 9, 8, STONE_D); px(hx + 1, hy, 7, 2, STONE_L); px(hx + 7, hy + 4, 4, 3, STONE_D);
  px(hx + 5, hy + 2, 2, 2, INK); px(hx + 6, hy + 2, 1, 1, CYAN);
  px(hx + 7, hy + 6, 3, 1, FANG);
  g.strokeStyle = STONE_L; g.lineWidth = 2; g.beginPath(); // the horns: up and over, then forward (straight ahead in the charge)
  const tip = head > 4 ? [hx + 22, hy + 2] : [hx + 14, hy - 8];
  g.moveTo(hx + 2, hy + 1); g.quadraticCurveTo(hx + 4, hy - 8, tip[0], tip[1]); g.stroke();
  g.strokeStyle = STONE; g.beginPath(); g.moveTo(hx + 1, hy + 2); g.quadraticCurveTo(hx, hy - 7, tip[0] - 5, tip[1] - 2); g.stroke();
  // the front arm and its stone claw
  const ax = bx + 15, ay = by + 10;
  px(ax, ay, 4 + Math.max(0, arm), 4, STONE_D);
  const cx = ax + 4 + arm, cy = ay + (arm > 8 ? 1 : 3);
  px(cx, cy - 1, 4, 5, STONE); px(cx + 4, cy - 2, 3, 1, STONE_L); px(cx + 4, cy + 1, 4, 1, STONE_L); px(cx + 4, cy + 3, 3, 1, STONE_L);
  if (s === 'claw') { const a = g.globalAlpha; g.globalAlpha = a * 0.5; px(cx + 6, cy - 6, 2, 12, STONE_L); g.globalAlpha = a; }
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
  g.fillStyle = IRON; g.beginPath(); g.moveTo(x1, y - 2); g.lineTo(x1 + 7, y + 1); g.lineTo(x1, y + 4); g.closePath(); g.fill();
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
    px(-5, -7, 10, 7, IVORY_D); px(-6, -2, 6, 2, GOLD_D);
    const { hx, hy } = guardBody(0, 0, 12);
    px(hx - 3, hy - 6, 2, 12, IVORY_D); px(hx + 9, hy - 6, 2, 12, IVORY); px(hx - 4, hy - 8, 3, 3, IVORY); px(hx + 9, hy - 8, 3, 3, IVORY);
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
  if (e.kind !== 'gargoyle' || e.mv !== 'horn' || e.dead || !((e.state === 'wind') || (e.state === 'lunge' && !e.hitDone))) return;
  const A = W.D.monsters.gargoyle.attacks.horn, L = hornPath(e, A).lane, k = e.state === 'wind' ? clamp(e.st / A.wind, 0, 1) : 1;
  g.globalAlpha = 0.1 + 0.18 * k; g.fillStyle = WARN_RED; g.fillRect(L.x0 - cam, L.y - L.depth, L.x1 - L.x0, L.depth * 2);
  g.globalAlpha = 0.5 + 0.4 * k; g.fillRect(L.x0 - cam, L.y - 0.5, L.x1 - L.x0, 1);
  g.strokeStyle = WARN_RED; g.lineWidth = 1; g.strokeRect(L.x0 - cam + 0.5, L.y - L.depth + 0.5, L.x1 - L.x0 - 1, L.depth * 2 - 1); g.globalAlpha = 1;
}
