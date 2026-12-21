// “黄铜亲王”鲍尔, boss form (docs/ART.md 首领·“黄铜亲王”鲍尔, BACKLOG 34): a plump merchant prince with gold teeth and a
// monocle, gilded brass armour over silk, riding a brass steam throne fitted with two small cannons; the boiler under the
// throne is the weak spot. The throne's front edge (its ram) reaches about 48 px ahead (bosses.json parts.蒸汽王座). Gold
// teeth, gilding and brass are brass #c9a24a and dark gold, never starlight gold; cannon blasts are lamp orange; steam is
// ivory grey. He never gets off the throne: seated at the table before the fight, hands up on it when he gives in, and it
// carries him off to the right. Faces right; mirrored by the caller. Also his cannonballs, the shells of 炮火覆盖 and the
// long table of 黄铜大厅's boss room (物件·长桌和上座).
import { LAMP_ORANGE } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import { tableData } from '../logic/seat';
import type { BombProj, Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';

const OWN = { brass: '#c9a24a', brassL: '#e2c27a', brassD: '#8a6a2a', iron: '#34363e', ironL: '#5a5e68', silk: '#5a2a6a', silkL: '#7a4a8a', silkD: '#3a1a48', skin: '#d0a07c', skinD: '#a87858', boot: '#2a1c14', glass: '#9ab0b8' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo; the cyan rim is drawn by the caller. */
const SHADE: typeof OWN = { brass: '#1c2148', brassL: '#232a58', brassD: '#151938', iron: '#151938', ironL: '#232a58', silk: '#1c2148', silkL: '#232a58', silkD: '#151938', skin: '#232a58', skinD: '#151938', boot: '#0f1230', glass: '#5fd0e0' };
type Pal = typeof OWN;
const STEAM = '#c8ccd0';

/** Pose: cannon angle (0 level, negative up) and recoil, body lean, steam from the back (0–1), hands up, the throne rolling. */
interface Pose { gun: number; recoil: number; lean: number; steam: number; hands: boolean; roll: boolean; glow: number }
function pose(e: Mon): Pose {
  const p: Pose = { gun: -0.15, recoil: 0, lean: 0, steam: 0, hands: false, roll: false, glow: 0 };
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
  if (s === 'interrupted') { p.lean = -5; p.gun = 0.3; }
  if (s === 'dead' && e.end === 'flee') { p.roll = true; p.steam = 1; p.hands = true; }
  else if (s === 'dead' && e.end === 'yield') p.hands = true;
  else if (s === 'dead') p.lean = -6;
  return p;
}

/** The boiler under the seat is the weak spot: dark gold behind its grate, red in rage, starlight white flashing while a wind-up can be interrupted. */
function boiler(e: Mon, P: Pal): void {
  const x = -6, y = -14; // bosses.json weak [-6, 14]
  ell(x, y, 15, 9, P.iron); ell(x, y - 1, 13, 7, P.ironL); px(x - 15, y - 1, 30, 2, P.brassD);
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual (docs/ART.md 星影)
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0, rage = e.phase === 2;
  if (blink) { g.globalAlpha *= 0.4; px(x - 8, y - 7, 16, 14, '#fff6d8'); g.globalAlpha /= 0.4; } // weak spot
  px(x - 5, y - 3, 10, 7, e.dead && !e.shade ? '#3a3440' : blink ? '#fff6d8' : brk ? '#7a6440' : rage ? '#c8323a' : '#b08d57'); // weak spot
  for (let i = 0; i < 3; i++) px(x - 4 + i * 4, y - 3, 1, 7, P.iron); // the grate
  g.globalAlpha = a0;
}

/** One small cannon on an armrest, pivoting at (x, y). */
function cannon(x: number, y: number, a: number, recoil: number, glow: number, P: Pal): void {
  g.save(); g.translate(x, y); g.rotate(a);
  px(-6 - recoil, -3, 20, 6, P.iron); px(-6 - recoil, -3, 20, 1, P.ironL); px(12 - recoil, -4, 4, 8, P.brass);
  px(-8 - recoil, -2, 3, 4, P.brassD);
  if (glow > 0 && !tinted()) { g.globalAlpha *= 0.4 + 0.6 * glow; ell(16 - recoil, 0, 2 + glow * 2, 2 + glow * 2, LAMP_ORANGE); g.globalAlpha /= 0.4 + 0.6 * glow; }
  g.restore();
}

/** 鲍尔 on his throne, wheels at (0, 0), facing right (the caller has translated and mirrored). */
export function drawBaul(e: Mon): void {
  const P = e.shade ? SHADE : OWN, q = pose(e), spin = q.roll ? e.anim * 12 : 0, bob = q.roll ? Math.abs(Math.sin(e.anim * 14)) : 0;
  // steam blown out behind (ivory grey, never starlight white)
  if (q.steam > 0 && !tinted()) {
    g.globalAlpha *= 0.55;
    for (let i = 0; i < 4; i++) { const t = (game.atime * 3 + i * 0.25) % 1; ell(-38 - t * 26 * q.steam, -12 - i * 4 - t * 8, 4 + t * 6 * q.steam, 3 + t * 4, STEAM); }
    g.globalAlpha /= 0.55;
  }
  // wheels and the throne's base; the front edge (its ram) about 48 px ahead
  for (const wx of [-26, 22]) { ell(wx, -6, 6, 6, P.iron); ell(wx, -6, 2, 2, P.brass); px(wx + Math.cos(spin) * 4 - 1, -6 + Math.sin(spin) * 4 - 1, 2, 2, P.brassD); }
  const y0 = -bob;
  px(-36, y0 - 26, 72, 8, P.brass); px(-36, y0 - 26, 72, 2, P.brassL); px(-36, y0 - 19, 72, 1, P.brassD);
  // the prow: a brass ram plate sloping forward to x 48
  g.fillStyle = tinted() ? (g.fillStyle as string) : P.brassD; g.beginPath(); g.moveTo(34, y0 - 26); g.lineTo(48, y0 - 12); g.lineTo(34, y0 - 4); g.closePath(); g.fill();
  px(34, y0 - 16, 12, 2, P.brassL);
  boiler(e, P);
  // a high back with gilded scrolls and a chimney puffing behind it
  px(-38, y0 - 68, 10, 44, P.brass); px(-38, y0 - 68, 10, 2, P.brassL); px(-30, y0 - 66, 2, 40, P.brassD);
  ell(-33, y0 - 70, 7, 4, P.brass); ell(-33, y0 - 70, 3, 2, P.brassD); ell(-33, y0 - 50, 3, 3, P.brassD);
  px(-44, y0 - 52, 5, 22, P.iron); px(-45, y0 - 54, 7, 3, P.ironL);
  // the merchant: plump, silk under gilded brass armour, seated
  const lx = q.lean, by = y0 - 26;
  px(-8 + lx * 0.3, by - 6, 22, 7, P.silkD); px(12 + lx * 0.3, by - 6, 5, 8, P.silkD); px(12 + lx * 0.3, by + 1, 8, 4, P.boot); // thighs and boots
  ell(-6 + lx * 0.6, by - 18, 16, 14, P.silk); ell(-6 + lx * 0.6, by - 20, 14, 11, P.brass); // round belly in a gilded cuirass
  px(-18 + lx * 0.6, by - 22, 24, 2, P.brassD); px(-8 + lx * 0.6, by - 30, 4, 22, P.brassL);
  ell(-14 + lx * 0.6, by - 30, 6, 4, P.brass); ell(4 + lx * 0.6, by - 30, 6, 4, P.brass); // pauldrons
  // head: round face, monocle on the right eye, a grin of brass teeth, a small hat
  const hx = -4 + lx, hy = by - 42;
  ell(hx, hy, 8, 8, P.skin); px(hx - 8, hy + 2, 3, 4, P.skinD);
  px(hx - 7, hy - 9, 14, 3, P.silkD); px(hx - 4, hy - 13, 8, 5, P.silkD); px(hx - 4, hy - 10, 8, 1, P.brass);
  px(hx + 1, hy - 3, 2, 2, P.iron); g.strokeStyle = tinted() ? (g.strokeStyle as string) : P.brass; g.lineWidth = 1; g.beginPath(); g.arc(hx + 4, hy - 2, 2.5, 0, Math.PI * 2); g.stroke();
  px(hx + 4, hy + 1, 1, 6, P.brassD); // monocle chain
  px(hx, hy + 3, 6, 2, P.skinD); px(hx + 1, hy + 3, 4, 1, P.brass); // the grin, brass teeth
  // arms: folded on the belly, or both up when he gives in
  if (q.hands) { px(hx - 14, hy - 4, 5, 16, P.silk); px(hx - 15, hy - 9, 6, 5, P.skin); px(hx + 9, hy - 4, 5, 16, P.silk); px(hx + 9, hy - 9, 6, 5, P.skin); }
  else { px(-16 + lx * 0.6, by - 22, 22, 5, P.silk); px(4 + lx * 0.6, by - 23, 5, 5, P.skin); }
  // the two cannons on the armrests: one behind him, one in front
  cannon(-14, by - 6, q.gun, q.recoil, q.glow, P);
  cannon(20, by - 4, q.gun, q.recoil, q.glow, P);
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
  for (let x = x0 + 14; x < x1 - 10; x += 34) { ell(x, top - 1, 5, 2, OWN.brass); ell(x, top - 1, 3, 1, OWN.brassD); px(x + 7, top - 5, 2, 4, OWN.brassL); } // plates and goblets
  for (const f of [0.3, 0.72]) {
    const cx = Math.round(x0 + (x1 - x0) * f);
    px(cx - 1, top - 16, 2, 16, OWN.brass); px(cx - 7, top - 12, 14, 2, OWN.brass); px(cx - 4, top - 12, 8, 1, OWN.brassD);
    for (const d of [-7, 0, 6]) { px(cx + d - 1, top - 18 + (d ? 4 : 0), 2, 3, '#efe6d8'); if (!tinted() && !game.well) ell(cx + d, top - 20 + (d ? 4 : 0), 1.2, 2, LAMP_ORANGE); }
  }
}

