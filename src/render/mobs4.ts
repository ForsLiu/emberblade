// M4 small monsters, part one (BACKLOG 106; redrawn for M6, BACKLOG 179), drawn from docs/ART.md 小怪 and 小怪的招式: 夜蝠 (a black bat with cold cyan
// wing edges, drawn at its flying height by render/scene.ts), 石像鬼 (a stone gargoyle off a church eave: stone wings, long
// horns, cracks glowing cold cyan) and 晨曦卫兵 (ivory and antique gold plate, a spear, a round shield on the left arm hung
// with an unlit small lamp; a living person who kneels and gives up). Faces right; mirrored for face −1. Also the
// gargoyle's horn-charge aim band on the floor.
import { clamp } from '../logic/util';
import { W } from '../logic/state';
import { WARN_RED } from '../logic/consts';
import { hornPath, leapPath } from '../logic/zones';
import type { Mon } from '../logic/types';
import { g, px } from './gfx';
import { bitmap, limb, WARM_LINE, type Ramp } from './figure';
import { dome, hull, poly, steps } from './bossFigure';
import { breathe, CYAN, CYAN_L, gait, jolt, kneelLegs, leg, mob, part, rod, stance, trail } from './mobFigure';

const INK = '#0b0d18', FANG = '#ece4cc', BAT: Ramp = ['#3a4068', '#20243c', '#0f1220'], TEAL = '#3a8296';
const STONE: Ramp = ['#a3a6b0', '#6f7380', '#454956'], STONE_D: Ramp = ['#6f7380', '#454956', '#2c2f3c'];
const IVORY: Ramp = ['#f0e6cc', '#c6b795', '#82745c'], IVORY_D: Ramp = ['#c6b795', '#82745c', '#544a40'], GOLD: Ramp = ['#d0a456', '#977034', '#5e4524'], WOOD: Ramp = ['#8a6440', '#6b4a2f', '#432e20'], STEEL: Ramp = ['#c2c8d0', '#868c98', '#4e525e'], CLOTH: Ramp = ['#8e2a38', '#661a28', '#40101c'], GLASS = '#3c404c';

/** One bat wing from the shoulder: `lift` −1 (down) to 1 (up), `back` sweeps it behind; skin scalloped between two finger bones, a cold cyan edge. */
function wing(x: number, y: number, side: number, lift: number, back: number): void {
  const ex = x + side * 5 - back * 3, ey = y - 1 - lift * 5, tx = x + side * 12 - back * 6, ty = y + 1 - lift * 7, fx = x + side * 9 - back * 5, fy = y + 5 - lift * 3, mx = x + side * 5 - back * 3, my = y + 5 - lift * 1.5;
  poly([[x, y - 1], [ex, ey], [tx, ty], [(tx + fx) / 2 - side, (ty + fy) / 2 - 1], [fx, fy], [(fx + mx) / 2, (fy + my) / 2 - 2], [mx, my], [x + side, y + 3]], side > 0 ? BAT[1] : BAT[2]);
  limb(ex, ey, fx, fy, 1, 1, [BAT[0], BAT[0], BAT[0]]); limb(ex, ey, mx, my, 1, 1, [BAT[0], BAT[0], BAT[0]]); limb(x, y - 1, ex, ey, 2, 1, BAT);
  limb(ex, ey, tx, ty, 1, 1, [CYAN, CYAN, CYAN]); limb(tx, ty, (tx + fx) / 2 - side, (ty + fy) / 2 - 1, 1, 1, [TEAL, TEAL, TEAL]); px(ex, ey - 1, 1, 1, CYAN);
}

/** 夜蝠: a small black bat, six beats to a flap. Wind-up: it rears back, wings high; bite: the whole body swoops down and forward, fangs bared; then it flaps back up. */
export function drawBat(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.bat.attacks.bite, flat = s === 'down' || (e.dead && e.z <= 0 && e.st > 0.4);
  let dx = 0, dy = 0, flap = Math.cos(Math.floor(e.anim * 22 / (Math.PI * 2) * 6) / 6 * Math.PI * 2), back = 0, open = false, rot = 0;
  if (s === 'wind') { const k = part(e, A.wind); dx = -4 * k; dy = -4 * k; flap = 0.2 + 0.9 * k; back = 0.5 * k; open = k > 0.5; }
  if (s === 'bite') { const k = part(e, A.hitAt ?? 0.04), q = part(e, A.active ?? 0.1); dx = 10 + 11 * k + 2 * q; dy = 7 + 3 * k + q; flap = 0.9 - 0.5 * k; back = 1.6; open = true; rot = 0.35; }
  if (s === 'recover') { const k = part(e, A.recover); dx = 23 * (1 - k); dy = 11 * (1 - k); }
  if (s === 'hurt') { rot = -0.6 * (1 - part(e, 0.35)); flap = -0.6; } if (s === 'getup') { rot = -0.4 * (1 - part(e, 0.3)); flap = 1 - 1.6 * part(e, 0.3); } if (s === 'air' || (e.dead && !flat)) { rot = -0.5 - Math.min(1, e.st * 3); flap = 0.4; }
  if (flat) { flap = -0.25 + 0.25 * (1 - part(e, 0.35)); dy = 1; }
  mob(e, sx, sy, false, () => {
    g.save(); g.translate(Math.round(dx), Math.round(dy) - 4); if (rot) g.rotate(rot);
    wing(-1, 0, -1, flap, back); px(-3, 3, 1, 2, BAT[2]); px(-1, 3, 1, 2, BAT[2]);
    dome(-1, 1, 3, 3, BAT); px(1, 1, 1, 2, BAT[0]); dome(3, -2, 3, 3, BAT); px(1, -7, 1, 3, BAT[1]); px(2, -6, 1, 2, BAT[2]); px(4, -7, 1, 3, BAT[1]); px(5, -6, 1, 2, BAT[2]);
    px(3, -3, 1, 1, CYAN); px(5, -3, 1, 1, e.dead ? CYAN : CYAN_L);
    if (open) { px(4, 0, 3, 2, '#5a1a26'); px(4, 0, 1, 1, FANG); px(6, 0, 1, 1, FANG); } else px(5, -1, 1, 1, FANG);
    wing(0, 0, 1, flap, back); g.restore();
  }, { tip: false });
}

const GARG_HEAD = ['...SSSS.....', '..SSSSSSs...', '.sSSSSSSSs..', '.sskkSSkkSs.', '.dssCsSsCsss', '..dsssssssss', '..dddwdwdwd.', '...ddddddd..'];
/** One folded stone wing on its back, turned `turn` back; a cold crack runs through it. */
function stoneWing(x: number, y: number, turn: number, c: Ramp, crack: boolean): void {
  g.save(); g.translate(x, y); g.rotate(-turn); g.scale(0.78, 0.78);
  poly([[0, 2], [-3, -10], [-7, -19], [-12, -12], [-17, -9], [-15, -2], [-19, 5], [-12, 5], [-8, 10], [0, 7]], c[1]); poly([[-7, -19], [-12, -12], [-17, -9], [-15, -2], [-19, 5], [-13, 2], [-10, -6]], c[2]);
  limb(0, 2, -7, -19, 3, 2, c); limb(-7, -19, -17, -9, 1, 1, [c[0], c[0], c[0]]); limb(-7, -19, -18, 4, 1, 1, [c[0], c[0], c[0]]); limb(-6, -17, -9, 8, 1, 1, [c[0], c[0], c[0]]); px(-8, -22, 2, 3, c[0]);
  if (crack) { px(-6, -8, 1, 4, CYAN); px(-7, -5, 1, 3, TEAL); px(-8, -3, 2, 1, CYAN); } g.restore();
}
/**
 * 石像鬼: a stone beast crouched like the statue it was on a church eave: big haunch, folded stone wings raised over its
 * back, a tail, two long horns, cracks glowing cold cyan. Claw: the front claw rakes forward. Horn: it drops its head
 * until the horns point ahead, then charges horn first with the wings swept back.
 */
export function drawGargoyle(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.gargoyle.attacks, horn = e.mv === 'horn', A = horn ? M.horn : M.claw, b = breathe(e); let L = gait(e, 7, 4, 3);
  let lean = jolt(e, 8), crouch = 0, nod = 0, cx = 12, cy = -3, wb = 0; const act = s === 'wind' || s === 'claw' || s === 'lunge';
  if (s === 'wind' && !horn) { const k = part(e, A.wind * 0.8); cx = 12 - 10 * k; cy = -3 - 23 * k; lean = -5 * k; wb = -0.25 * k; }
  if (s === 'claw') { const k = part(e, 0.06); cx = 2 + 29 * k; cy = -26 + 15 * k; lean = 8 * k; L = stance(4, 5); wb = 0.3 * k; }
  if (s === 'recover' && !horn) { const k = part(e, A.recover); cx = 31 - 19 * k; cy = -11 + 8 * k; lean = 8 * (1 - k); }
  if (s === 'wind' && horn) { const k = part(e, A.wind * 0.7); nod = k; lean = 3 * k; crouch = 4 * k; wb = 0.7 * k; if (k >= 1) L = stance(Math.floor(e.st * 8) % 2 * 2, 2); }
  if (s === 'lunge') { nod = 1.1; lean = 7; crouch = 4; wb = 1.1; L = steps(e.st * 26, 6, 4); }
  if (s === 'recover' && horn) { const k = 1 - part(e, A.recover); nod = k; lean = 4 * k; crouch = 3 * k; wb = 0.7 * k; }
  if (s === 'air' || s === 'down' || e.dead) { cx = 13; cy = -12 + 3 * part(e, 0.4); wb = -0.9; }
  const y0 = Math.round(crouch) + L.dip - b.up, bx = Math.round(lean * 0.7), sw = Math.round(Math.sin(e.anim * 2) * 1.5);
  mob(e, sx, sy, false, () => {
    if (s !== 'air' && s !== 'down' && !e.dead) { limb(-8, -6, -15, -3, 3, 2, STONE_D); limb(-15, -3, -19, -8 + sw, 2, 1, STONE_D); poly([[-22, -8 + sw], [-19, -13 + sw], [-16, -8 + sw]], STONE[1]); }
    stoneWing(bx - 1, y0 - 21, wb - 0.35, STONE_D, false);
    limb(-6 + L.legB, -8, -7 + L.legB, -2 - L.liftB, 4, 4, STONE_D); px(-9 + L.legB, -2 - L.liftB, 7, 2, STONE_D[1]);
    limb(bx + 6, y0 - 17, bx + 9 - L.legA * 0.5, -2, 4, 3, STONE_D); px(bx + 7 - L.legA * 0.5, -2, 6, 2, STONE_D[1]);
    dome(-4, -9 + Math.round(y0 * 0.4), 7, 7, STONE); hull([[-24, -5, 7], [-19, -8, 9], [-12, -9, 8], [-8, -7, 5]], STONE, bx, y0); stoneWing(bx - 4, y0 - 22, wb, STONE, true);
    limb(-3 + L.legA * 0.6, -8, 0 + L.legA, -2 - L.liftA, 5, 4, STONE); px(-2 + L.legA, -2 - L.liftA, 7, 2, STONE[1]); px(3 + L.legA, -2 - L.liftA, 2, 1, STONE[0]);
    // cracks with the cold in them
    const c = act ? CYAN_L : CYAN; for (const [x, y, w, h] of [[-4, -18, 1, 4], [-3, -15, 4, 1], [1, -14, 1, 3], [5, -20, 1, 4], [4, -17, 1, 2]]) px(bx + x, y0 + y, w, h, c); px(-7, -11, 1, 4, CYAN); px(-6, -8, 2, 1, CYAN);
    // the head on its neck, dropping until the horns point ahead
    limb(bx + 4, y0 - 21, bx + 8 + nod * 2, y0 - 23 + nod * 7, 6, 5, STONE); g.save(); g.translate(bx + 6 + Math.round(nod * 4), y0 - 24 + Math.round(nod * 9)); if (nod) g.rotate(nod * 0.9);
    limb(4, -6, 1, -11, 2, 2, STONE_D); limb(1, -11, 6, -15, 2, 1, STONE_D); bitmap(-3, -8, GARG_HEAD, { S: STONE[0], s: STONE[1], d: STONE[2], k: INK, C: CYAN, w: FANG });
    limb(0, -6, -5, -11, 3, 2, STONE); limb(-5, -11, -2, -16, 2, 2, STONE); limb(-2, -16, 3, -18, 1, 1, [STONE[0], STONE[0], STONE[0]]); g.restore();
    // the near arm: elbow out, three stone claws
    const X = bx + cx, Y = s === 'idle' || s === 'walk' ? cy : y0 * 0.5 + cy, ax = bx + 2, ay = y0 - 18, ex = (ax + X) / 2 - (cx > 25 ? 0 : 2), ey = (ay + Y) / 2 + (cx > 25 ? 0 : 2); limb(ax, ay, ex, ey, 6, 4, STONE); limb(ex, ey, X, Y, 4, 4, STONE); dome(ax, ay, 4, 4, STONE); px(X - 1, Y - 3, 4, 5, STONE[1]); px(X - 1, Y - 3, 4, 1, STONE[0]);
    for (const i of [-1, 0, 1]) { px(X + 3, Y + i * 2 - 1, 3, 1, STONE[0]); px(X + 6, Y + i * 2 - (s === 'claw' ? 1 : 0), 1, 1, FANG); }
  }, { pivot: 19 });
}

const HELM = ['.....r.r..', '....rrrrr.', '...ggggr..', '..IIIIIi..', '.IIIIIIIi.', '.IIIIIIIii', '.Iikkkkkkk', '.IiigIIgii', '.diiiIIiid', '..diiiiid.', '...ddddd..'];
/** Ivory plate, gold belt, a wine tabard blown back, the crested helm with its visor slit. */
function guardBody(bx: number, hx: number, y0: number, sw: number): void {
  limb(bx - 4, y0 - 28, bx - 7 - sw, y0 - 11, 5, 4, CLOTH); limb(bx - 6 - sw, y0 - 11, bx - 7 - sw * 1.2, y0 - 8, 3, 1, CLOTH);
  hull([[-31, -4, 5], [-28, -6, 7], [-22, -6, 7], [-17, -4, 5]], IVORY, bx, y0); hull([[-17, -5, 6], [-12, -7, 7]], IVORY_D, bx, y0); px(bx - 5, y0 - 18, 11, 2, GOLD[1]); px(bx - 5, y0 - 18, 6, 1, GOLD[0]);
  hull([[-16, -1, 4], [-8, -2, 4]], CLOTH, bx, y0); px(bx + 1, y0 - 29, 2, 9, GOLD[1]); px(bx - 2, y0 - 26, 8, 1, GOLD[1]); px(bx, y0 - 27, 4, 3, GOLD[0]);
  bitmap(Math.round(hx) - 4, y0 - 41, HELM, { I: IVORY[0], i: IVORY[1], d: IVORY[2], g: GOLD[0], r: CLOTH[0], k: WARM_LINE });
}
/** The round shield, its middle at (x, y): ivory boards in an antique gold rim, an unlit lamp hung on its boss. */
function shield(x: number, y: number, thin = 0): void {
  x = Math.round(x); y = Math.round(y); const r = 8 - thin; dome(x, y, r + 1, 9, [WARM_LINE, WARM_LINE, WARM_LINE]); dome(x, y, r, 8, GOLD); dome(x, y, r - 2, 6, IVORY); px(x, y - 6, 1, 12, IVORY[2]); px(x - r + 2, y, r * 2 - 3, 1, IVORY[2]);
  px(x - 1, y - 3, 3, 1, GOLD[1]); px(x - 2, y - 2, 5, 6, GOLD[2]); px(x - 1, y - 1, 3, 4, GLASS); px(x - 1, y - 1, 1, 1, STEEL[1]); px(x - 2, y + 4, 5, 1, GOLD[1]);
}
/** A spear held level or slanted `a`, its butt `d0` behind and its point `d1` ahead of the hand. */
function spear(x: number, y: number, a: number, d0: number, d1: number): void {
  rod(x, y, a, d0, d1 - 7, 2, 2, WOOD); rod(x, y, a, d1 - 9, d1 - 7, 4, 4, GOLD); rod(x, y, a, d1 - 7, d1, 4, 1, STEEL); rod(x, y, a, d1 - 12, d1 - 10, 3, 3, CLOTH);
}
const plateArm = (x0: number, y0: number, x1: number, y1: number, c: Ramp, bend = 2): void => { const ex = (x0 + x1) / 2 - bend * 0.5, ey = (y0 + y1) / 2 + bend; limb(x0, y0, ex, ey, 4, 4, c); limb(ex, ey, x1, y1, 3, 3, c); px(x1 - 1, y1 - 1, 3, 3, c[0]); px(ex - 1, ey - 1, 2, 2, GOLD[1]); };

/**
 * 晨曦卫兵: spear upright in the right hand, round shield on the left arm. Thrust: draws the spear back level, then drives
 * it its full reach forward. Shove: hunkers behind the shield, then slams it forward. Gave up: kneels, spear and shield on the floor.
 */
export function drawGuard(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.guard.attacks, shove = e.mv === 'shove', A = shove ? M.shove : M.spear, b = breathe(e), greaves = [IVORY, GOLD] as const, far = [IVORY_D, IVORY_D] as const;
  if (e.dead && e.end === 'yield') {
    const k = 1 - part(e, 0.25), f = Math.floor(e.st * 7) % 4, sh = f === 1 ? 1 : f === 3 ? -1 : 0, y0 = 9 - Math.round(9 * k);
    mob(e, sx, sy, true, () => {
      spear(2, -1, 0, -6, 36); dome(-16, -4, 7, 3, GOLD); dome(-16, -5, 5, 2, IVORY); px(-18, -7, 4, 2, GOLD[2]);
      plateArm(5, y0 - 27, 9 + sh, y0 - 38, IVORY_D, 3); kneelLegs(-7 - Math.round(8 * k), 4, IVORY, IVORY_D, GOLD); guardBody(0, 1, y0, trail(e, 2)); plateArm(-4, y0 - 27, -8 - sh, y0 - 38, IVORY, 3);
    }); return;
  }
  let L = gait(e, 8, 5, 2), lean = jolt(e, 5), crouch = 0, a = -1.35, hx = 9, hy = -20 - b.late, d1 = 33, shx = 7, shy = -21 - b.late, thin = 1;
  if (s === 'wind' && !shove) { const k = part(e, A.wind * 0.75); a = -1.35 * (1 - k); hx = 9 - 13 * k; hy = -20 - 4 * k; lean = -4 * k; L = stance(3, 4); d1 = 33 - 3 * k; }
  if (s === 'spear') { const k = part(e, 0.05); a = 0; hx = -4 + 22 * k; hy = -24; lean = 9 * k; L = stance(5 + 7 * k, 8); d1 = 32; }
  if (s === 'recover' && !shove) { const k = part(e, A.recover); a = -1.35 * k * k; hx = 18 - 9 * k; hy = -24 + 4 * k; lean = 9 * (1 - k); L = stance(12 - 9 * k, 8 - 5 * k); d1 = 32 + k; }
  if (s === 'wind' && shove) { const k = part(e, A.wind * 0.75); shx = 7 - 6 * k; shy = -21 - 2 * k; crouch = 4 * k; lean = -5 * k; L = stance(3, 5); thin = 1 - k; }
  if (s === 'shove') { const k = part(e, 0.05); shx = 1 + 17 * k; shy = -23; crouch = 3; lean = 9 * k; L = stance(5 + 6 * k, 8); thin = 0; }
  if (s === 'recover' && shove) { const k = part(e, A.recover); shx = 18 - 11 * k; crouch = 3 * (1 - k); lean = 9 * (1 - k); L = stance(11 - 8 * k, 8 - 5 * k); }
  if (s === 'air' || s === 'down' || e.dead) { a = -1.35 + 1.1 * part(e, 0.5); shx = 7; shy = -17; L = stance(5, 1); }
  const y0 = Math.round(crouch) + L.dip - b.up, bx = Math.round(lean * 0.6);
  mob(e, sx, sy, true, () => {
    // the spear arm is on the far side: behind the body
    spear(bx + hx, y0 + hy, a, Math.max(-20, (y0 + hy + 1) / Math.max(0.1, Math.sin(-a))), d1); plateArm(bx + 5, y0 - 27, bx + hx, y0 + hy, IVORY_D);
    leg(-2, -13 + L.dip + crouch * 0.6, -3 + L.legB, L.liftB, 4, ...far); leg(3, -13 + L.dip + crouch * 0.6, 3 + L.legA, L.liftA, 4, ...greaves); px(4 + L.legA * 0.5, -9 - L.liftA * 0.5, 3, 2, GOLD[0]);
    guardBody(bx, bx + lean * 0.4, y0, trail(e)); plateArm(bx - 4, y0 - 27, bx + shx - 3, y0 + shy + 1, IVORY); shield(bx + shx, y0 + shy, Math.round(thin)); dome(bx - 4, y0 - 28, 4, 3, IVORY); px(bx - 7, y0 - 26, 6, 1, GOLD[1]);
  });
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
