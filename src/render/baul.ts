// “黄铜亲王”鲍尔, boss form (docs/ART.md 首领·“黄铜亲王”鲍尔, BACKLOG 34; redrawn for M6,
// BACKLOG 177): a plump merchant prince with gold teeth and a
// monocle, gilded brass armour over silk, riding a brass steam throne fitted with two small cannons; the boiler under the
// throne is the weak spot. The throne's front edge (its ram) reaches about 48 px ahead (bosses.json parts.蒸汽王座). Gold
// teeth, gilding and brass are brass #c9a24a and dark gold, never starlight gold; cannon blasts are lamp orange; steam is
// ivory grey. He never gets off the throne: seated at the table before the fight, hands up on it when he gives in, and it
// carries him off to the right. Faces right; mirrored by the caller. Also his cannonballs, the shells of 炮火覆盖 and the
// long table of 黄铜大厅's boss room (物件·长桌和上座).
import { LAMP_ORANGE } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import { tableData } from '../logic/seat';
import type { BombProj, Mon } from '../logic/types';
import { g, px, ell, shadeOf, tinted } from './gfx';
import { bitmap, follow, limb, tone, WARM_LINE, type Ramp } from './figure';
import { bossFigure, breath, core, dome, hull, LATE, RISE } from './bossFigure';

/** Gilded brass, the iron of boiler and guns, purple silk, his ruddy skin. */
const GILT: Ramp = ['#ecca80', '#c9a24a', '#8a6a2a'], GILT_D: Ramp = ['#c9a24a', '#8a6a2a', '#553e1c'], IRON: Ramp = ['#747884', '#464a56', '#2a2c36'], SILK: Ramp = ['#8e5aa0', '#5e2e70', '#38184a'], SKIN: Ramp = ['#ecbc96', '#cc9270', '#8e5a48'];
const HAIR = '#553e1c', GLASS = '#a8c0c8', DARK = '#1c0e14', STEAM = '#c8ccd0';

/** Pose: cannon angle (0 level, negative up) and recoil, body lean, a breath's rise, steam from the back (0–1), hands up, the throne rolling, or rocked back on its rear wheel (`tilt`, rad). */
interface Pose { gun: number; recoil: number; lean: number; up: number; late: number; steam: number; hands: boolean; roll: boolean; glow: number; tilt: number }
function pose(e: Mon): Pose {
  const f = breath(e), p: Pose = { gun: -0.15, recoil: 0, lean: 0, up: e.state === 'idle' ? RISE[f] : 0, late: e.state === 'idle' ? LATE[f] : 0, steam: 0, hands: false, roll: false, glow: 0, tilt: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk') p.roll = true;
  // 双炮齐射: both barrels swing up and their muzzles glow; they kick back as they fire
  if (s === 'wind' && mv === 'volley') { p.gun = -0.15 - 0.55 * Math.min(1, k * 1.3); p.glow = k; p.lean = -2 * k; }
  if (s === 'recover' && mv === 'volley') { p.gun = -0.7; p.recoil = Math.max(0, 4 - e.st * 10); }
  // 王座冲撞: steam builds up behind, he leans into it, then the throne rolls hard straight ahead
  if (s === 'wind' && mv === 'ram') { p.steam = k; p.lean = 4 * k; }
  if (s === 'act' && mv === 'ram') { p.steam = 1; p.lean = 5; p.roll = true; }
  // 炮火覆盖: barrels straight up, firing again and again over the whole floor
  if ((s === 'wind' || s === 'act') && mv === 'barrage') { p.gun = -1.25; p.glow = s === 'wind' ? k : 1; p.recoil = s === 'act' ? (Math.floor(e.st * 12) % 2) * 2 : 0; }
  if (s === 'flinch') p.lean = -3;
  if (s === 'interrupted') { const u = clamp(e.st / 0.12, 0, 1), back = clamp((e.st - 0.5) / 0.6, 0, 1); p.tilt = -0.26 * u + 0.12 * back; p.lean = -9 * u; p.gun = -0.15 + 0.75 * u; } // rocked back, thrown into the cushion, the guns hanging
  if (s === 'dead' && e.end === 'flee') { p.roll = true; p.steam = 1; p.hands = true; }
  else if (s === 'dead' && e.end === 'yield') p.hands = true;
  else if (s === 'dead') p.lean = -6;
  return p;
}

/** One small cannon on its cradle, pivoting at (x, y): a ringed iron barrel, a flared brass muzzle, the touch-hole knob behind. */
function cannon(x: number, y: number, a: number, recoil: number): void {
  dome(x, y + 3, 4, 4, GILT_D);
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); const r = -Math.round(recoil);
  px(-8 + r, -4, 21, 8, IRON[1]); px(-8 + r, -4, 21, 2, IRON[0]); px(-8 + r, 2, 21, 2, IRON[2]); for (const b of [-5, 5]) { px(b + r, -5, 2, 10, GILT[1]); px(b + r, -5, 2, 3, GILT[0]); px(b + r, 3, 2, 2, GILT[2]); }
  px(12 + r, -5, 4, 10, GILT[1]); px(12 + r, -5, 4, 2, GILT[0]); px(12 + r, 3, 4, 2, GILT[2]); px(15 + r, -3, 1, 6, DARK); px(-11 + r, -2, 3, 4, GILT[2]);
  g.restore();
}
/** Its muzzle glowing before and as it fires. */
function muzzle(x: number, y: number, a: number, recoil: number, glow: number): void {
  if (glow <= 0 || tinted()) return;
  g.save(); g.translate(x, y); g.rotate(a); const a0 = g.globalAlpha; g.globalAlpha = a0 * 0.35 * glow; ell(16 - recoil, 0, 5 + glow * 4, 5 + glow * 4, LAMP_ORANGE); g.globalAlpha = a0 * (0.4 + 0.6 * glow); ell(16 - recoil, 0, 1 + glow * 3, 1 + glow * 3, LAMP_ORANGE); ell(16 - recoil, 0, 1 + glow, 1 + glow, '#ffd9a0'); g.globalAlpha = a0; g.restore();
}
/** A spoked brass-rimmed wheel turned by `spin`. */
function wheel(x: number, spin: number): void {
  dome(x, -8, 8, 8, GILT_D); dome(x, -8, 6, 6, [IRON[2], IRON[2], DARK]);
  for (let i = 0; i < 4; i++) { const a = spin + (i / 4) * Math.PI; limb(x - Math.cos(a) * 6, -8 - Math.sin(a) * 6, x + Math.cos(a) * 6, -8 + Math.sin(a) * 6, 1, 1, [GILT[1], GILT[1], GILT[1]]); }
  px(x - 1, -9, 3, 3, GILT[0]);
}

/** A round face under a plumed velvet cap: brass-ringed monocle, curled moustache, a grin of brass teeth, two chins. */
const HEAD: readonly string[] = [
  '......vvvvvvv..........', '....vvVVVVVVVww........', '...vVVVVVVVVVVww.......', '...vVVVVVVVVVwww.......', '..gggggggggggggggg.....', '..GGGGGGGGGGGGGGGG.....', '..HHHSSSSSSSSSSs.......', '.HHHSSSkkSSSkkkSs......',
  '.HHSSSSSSSSgqqqgSs.....', '.HsSSSSSkSSgqqqgSs.....', '.HsSSsSSkSSgqqqgSSs....', '..sSsSSSSSSSgggSSSs....', '..sSSsSSSsSSSgSSSss....', '..sSSSHHHHHHHgHHss.....', '..csSHSkkkkkkgkkHs.....', '...csSSkggkggGgkss.....',
  '...cssSSkkkkkkkss......', '....cssSSSSSSsssc......', '.....ccssssssscc.......', '......ccccccccc........',
];
/** The plume on the cap, nodding after the ride. */
function plume(x: number, y: number, back: number, t: number): void {
  let sx = x, sy = y; for (let i = 0; i < 9; i++) { const a = 1.0 - i * 0.24 - back * 0.5 + Math.sin(t * 2.4 - i * 0.4) * 0.12, w = [2, 3, 4, 5, 5, 4, 4, 3, 2][i]; px(sx, sy - (w >> 1), 3, w, SILK[1]); px(sx, sy - (w >> 1), 3, 1, SILK[0]); if (i % 2) px(sx + 1, sy + (w >> 1), 1, 1, SILK[2]); sx -= Math.cos(a) * 2.2; sy -= Math.sin(a) * 2.2; }
}
const hand = (x: number, y: number): void => { x = Math.round(x); y = Math.round(y); px(x - 3, y - 3, 6, 6, SKIN[1]); px(x - 3, y - 3, 5, 2, SKIN[0]); px(x - 3, y + 2, 6, 1, SKIN[2]); px(x, y, 2, 1, GILT[0]); };

/** Where the rear wheel stands. */
const REAR = -27;
/** 鲍尔 on his throne, wheels at (0, 0), facing right (the caller has translated and mirrored). */
export function drawBaul(e: Mon): void {
  const q = pose(e), spin = q.roll ? Math.floor(e.anim * 14) * 0.4 : 0, bob = q.roll ? (Math.floor(e.anim * 9) % 2) : 0, y0 = -bob, back = clamp(follow(e, e.vx * e.face, 0).x / 120, -0.4, 1);
  const lx = Math.round(q.lean), mx = Math.round(lx * 0.6), by = y0 - 28 - q.up, hx = -5 + lx, hy = by - 46;
  // steam blown out behind (ivory grey, never starlight white)
  if (q.steam > 0 && !tinted()) {
    const a = g.globalAlpha; for (let i = 0; i < 6; i++) { const t = (game.atime * 3 + i / 6) % 1; g.globalAlpha = a * 0.6 * (1 - t * 0.6); ell(-44 - t * 30 * q.steam, -14 - (i % 3) * 5 - t * 9, 4 + t * 7 * q.steam, 3 + t * 5, STEAM); } g.globalAlpha = a;
  }
  bossFigure(e, (pix) => {
    // a chimney behind, a high back of scrolled brass with a silk cushion and a finial
    hull([[-56, -46, -40], [-28, -47, -39]], IRON, 0, y0, 1, 0.4); px(-49, y0 - 59, 12, 3, GILT[1]); px(-49, y0 - 59, 12, 1, GILT[0]); limb(-43, y0 - 30, -34, y0 - 24, 5, 5, IRON);
    hull([[-76, -36, -28], [-72, -40, -23], [-64, -38, -22], [-50, -36, -22], [-26, -37, -20]], GILT, 0, y0, 2, 0.35);
    dome(-39, y0 - 72, 5, 5, GILT); px(-41, y0 - 73, 3, 3, GILT[2]); dome(-24, y0 - 73, 4, 4, GILT); px(-25, y0 - 74, 2, 2, GILT[2]); dome(-32, y0 - 80, 3, 3, GILT); px(-33, y0 - 85, 2, 4, GILT[0]);
    hull([[-68, -32, -25], [-64, -34, -22], [-30, -33, -20]], SILK, 0, y0, 1, 0.3); for (const y of [-60, -50, -40]) px(-28, y0 + y, 1, 1, GILT[0]);
    for (const y of [-58, -46, -36]) { px(-37, y0 + y, 2, 2, GILT[2]); px(-36, y0 + y + 2, 2, 2, GILT[0]); }
    // wheels, the throne's chassis with its row of studs, and the prow: a ribbed brass ram sloping to x 48
    wheel(-27, spin); wheel(23, spin);
    pix.beginPath(); pix.moveTo(33, y0 - 29); pix.lineTo(48, y0 - 12); pix.lineTo(47, y0 - 9); pix.lineTo(33, y0 - 3); pix.closePath(); g.fillStyle = shadeOf(GILT[1]); pix.fill();
    limb(34, y0 - 28, 47, y0 - 13, 2, 2, [GILT[0], GILT[0], GILT[0]]); limb(34, y0 - 17, 46, y0 - 12, 2, 1, GILT_D); limb(34, y0 - 5, 46, y0 - 10, 2, 2, [GILT[2], GILT[2], GILT[2]]); px(37, y0 - 21, 2, 2, GILT[2]); px(38, y0 - 9, 2, 1, GILT[2]);
    // the boiler slung under the seat, hoops and door
    dome(-6, -14, 17, 10, IRON); for (const x of [-18, 5]) px(x, -20, 2, 13, GILT_D[1]); px(-13, -20, 14, 12, IRON[2]); px(-13, -20, 14, 1, GILT[1]); px(-13, -20, 1, 12, GILT[1]); px(0, -19, 1, 11, GILT[2]); px(-12, -9, 12, 1, GILT[2]);
    px(-39, y0 - 28, 74, 8, GILT[1]); px(-39, y0 - 28, 74, 2, GILT[0]); px(-39, y0 - 21, 74, 1, GILT[2]); for (let x = -36; x < 32; x += 6) { px(x, y0 - 25, 3, 2, GILT[2]); px(x, y0 - 25, 2, 1, GILT[0]); }
    for (let i = 0; i < 9; i++) px(-35 + i * 8, y0 - 20, 4, 2, GILT[2]); // a scalloped apron
    // the merchant, plump, seated: silk breeches, buckled shoes
    limb(mx * 0.4 + 2, by - 6, mx * 0.4 + 16, by - 6, 9, 8, SILK); limb(mx * 0.4 + 16, by - 6, mx * 0.4 + 17, by + 3, 7, 6, [SILK[1], SILK[2], SILK[2]]); px(mx * 0.4 + 14, by + 4, 11, 4, DARK); px(mx * 0.4 + 14, by + 4, 9, 1, GILT_D[2]); px(mx * 0.4 + 18, by + 4, 2, 2, GILT[0]);
    // a silk coat spilling over the seat, the round gilded cuirass over it, engraved
    hull([[-36, -18, 6], [-28, -23, 10], [-12, -25, 12], [0, -23, 9]], SILK, mx, by, 2, 0.35);
    dome(mx - 5, by - 17, 15, 14, GILT); px(mx - 5, by - 30, 1, 26, GILT[2]); px(mx - 4, by - 30, 1, 26, GILT[0]); for (const [x, y] of [[-14, -22], [4, -22], [-13, -12], [3, -12]]) { bitmap(mx + x, by + y, ['.kk.', 'k..k', '..k.', '.k..'], { k: GILT[2] }); }
    px(mx - 18, by - 7, 27, 3, SILK[1]); px(mx - 18, by - 7, 27, 1, SILK[0]); px(mx - 7, by - 8, 6, 5, GILT[0]); px(mx - 5, by - 6, 2, 2, GILT[2]);
    // the head: a lace ruff, then the cap with its plume
    plume(hx - 7, hy - 5, back, e.anim);
    pix.cloth = false; for (let i = 0; i < 6; i++) { px(hx - 9 + i * 3.4, hy + 13, 3, 3, i % 2 ? '#efe3c8' : '#c9bca4'); px(hx - 8 + i * 3.4, hy + 16, 2, 1, '#c9bca4'); }
    bitmap(hx - 10, hy - 8, HEAD, { v: SILK[0], V: SILK[1], w: SILK[2], g: GILT[1], G: GILT[2], H: HAIR, S: SKIN[0], s: SKIN[1], c: SKIN[2], k: DARK, q: GLASS }); px(hx + 4, hy + 6, 1, 1, GILT[0]); px(hx + 3, hy + 8, 1, 4, GILT[1]);
    pix.cloth = true;
    // arms: hands resting on the belly, or both up when he gives in; gilded pauldrons over the shoulders
    const lift = q.late;
    if (q.hands) { limb(mx - 17, by - 29, mx - 24, by - 40, 9, 8, SILK); limb(mx - 24, by - 40, mx - 21, by - 53, 7, 6, SILK); limb(mx + 6, by - 29, mx + 15, by - 40, 9, 8, SILK); limb(mx + 15, by - 40, mx + 13, by - 53, 7, 6, SILK); px(mx - 25, by - 54, 8, 2, GILT[1]); px(mx + 9, by - 54, 8, 2, GILT[1]); hand(mx - 21, by - 57); hand(mx + 13, by - 57); }
    else { limb(mx - 17, by - 27, mx - 20, by - 17 - lift, 9, 8, SILK); limb(mx - 20, by - 17 - lift, mx - 4, by - 15 - lift, 8, 6, SILK); px(mx - 6, by - 18 - lift, 2, 7, GILT[1]); hand(mx - 1, by - 15 - lift); limb(mx + 7, by - 27, mx + 13, by - 17 - lift, 7, 6, SILK); limb(mx + 13, by - 17 - lift, mx + 7, by - 13 - lift, 6, 5, SILK); hand(mx + 5, by - 13 - lift); }
    dome(mx - 16, by - 29, 7, 5, GILT); px(mx - 22, by - 26, 13, 1, GILT[2]); dome(mx + 7, by - 29, 6, 5, GILT); px(mx + 2, by - 26, 11, 1, GILT[2]);
    cannon(-15, by - 3 + q.up, q.gun, q.recoil); // one gun at each armrest
    tone(16, by - 1 + q.up, 9, 3, GILT_D); cannon(20, by - 4 + q.up, q.gun, q.recoil); pix.turn(q.tilt, REAR, 0);
  }, WARM_LINE);
  const s = Math.sin(q.tilt), c = Math.cos(q.tilt), ox = Math.round(REAR + (-6 - REAR) * c + 14 * s) + 6, oy = Math.round((-6 - REAR) * s - 14 * c) + 14; // the boiler door, carried along by the tilt
  core(e, ox - 11, oy - 18, 10, 8); if (!tinted()) for (let i = 0; i < 3; i++) px(ox - 9 + i * 3, oy - 18, 1, 8, IRON[2]); // the boiler door's grate over the weak spot (bosses.json weak)
  muzzle(-15, y0 - 31, q.gun, q.recoil, q.glow); muzzle(20, y0 - 32, q.gun, q.recoil, q.glow);
}

/** A cannonball in the air (its blast circle is drawn by render/warnings.ts): an iron ball with a glint. */
export function drawBall(p: BombProj, sx: number, sy: number): void {
  ell(sx, sy - 4, 4, 4, '#24262c'); px(sx - 2, sy - 7, 2, 2, '#7a7e88');
  if (Math.floor(p.t * 20) % 2) px(sx - 1, sy - 1, 2, 2, LAMP_ORANGE);
}

/** The shells of 炮火覆盖 in their last 0.3 s, falling onto their spots. */
export function drawShells(cam: number): void {
  const FALL = 0.3;
  for (const e of W.ents) {
    const A = e.kind === 'boss' ? bossMove(e) : undefined;
    if (!A || A.do !== 'marks' || A.part !== '小炮' || e.state !== 'act') continue;
    for (const m of e.mk) {
      const left = m.at - e.st; if (m.done || left > FALL) continue;
      const x = Math.round(m.x - cam), y = Math.round(m.y - (left / FALL) * 220);
      ell(x, y - 4, 4, 4, '#24262c'); px(x - 2, y - 7, 2, 2, '#7a7e88'); px(x - 1, y - 12, 2, 6, '#5a5e68');
    }
  }
}

/** The long table of 黄铜大厅's boss room behind the seat (scenery: it stays on a replay, the seat does not) (docs/ART.md 物件·长桌和上座): wine-red cloth, brass plates, candelabra with lamp-orange flames. */
export function drawTable(cam: number): void {
  const s = tableData();
  if (!s) return;
  const [a, b] = W.D.props.table, x0 = Math.round(s.x + a - cam), x1 = Math.round(s.x + b - cam), y = Math.round((s.y ?? W.D.props.y) - 8);
  if (x1 < -10 || x0 > 500) return;
  const top = y - 22;
  g.globalAlpha = 0.35; ell((x0 + x1) / 2, y + 1, (x1 - x0) / 2 + 6, 4, '#000'); g.globalAlpha = 1;
  px(x0 + 4, top + 6, 3, 22, '#3a2214'); px(x1 - 7, top + 6, 3, 22, '#3a2214'); // legs
  px(x0, top, x1 - x0, 4, '#8a1e2e'); px(x0, top + 4, x1 - x0, 12, '#6a1424'); px(x0, top + 15, x1 - x0, 2, '#4a0e1a'); // the cloth
  for (let x = x0 + 8; x < x1 - 4; x += 14) px(x, top + 4, 1, 12, '#4a0e1a');
  for (let x = x0 + 14; x < x1 - 10; x += 34) { ell(x, top - 1, 5, 2, GILT[1]); ell(x, top - 1, 3, 1, GILT[2]); px(x + 7, top - 5, 2, 4, GILT[0]); } // plates and goblets
  for (const f of [0.3, 0.72]) {
    const cx = Math.round(x0 + (x1 - x0) * f);
    px(cx - 1, top - 16, 2, 16, GILT[1]); px(cx - 7, top - 12, 14, 2, GILT[1]); px(cx - 4, top - 12, 8, 1, GILT[2]);
    for (const d of [-7, 0, 6]) { px(cx + d - 1, top - 18 + (d ? 4 : 0), 2, 3, '#efe6d8'); if (!tinted() && !game.well) ell(cx + d, top - 20 + (d ? 4 : 0), 1.2, 2, LAMP_ORANGE); }
  }
}

