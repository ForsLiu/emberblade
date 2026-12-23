// M2 small monsters (BACKLOG 31), drawn from docs/ART.md 小怪 (redrawn for M6, BACKLOG 179): 星屑劫匪 (patched leather, red
// bandana, a club or a musket; living people who kneel and give up) and 灰狼 (grey, trailing black smoke, cold cyan eyes).
import { W } from '../logic/state';
import type { Mon } from '../logic/types';
import { px } from './gfx';
import { bitmap, INK_LINE, limb, WARM_LINE, type Ramp } from './figure';
import { dome, hull, STAND, tatters } from './bossFigure';
import { at, breathe, CYAN, CYAN_L, gait, jolt, kneelLegs, leg, loose, mob, part, puff, rod, stance, trail } from './mobFigure';

const LEATHER: Ramp = ['#8e6846', '#61452f', '#3e2a1f'], PANTS: Ramp = ['#61543f', '#463b30', '#2f2722'], RED: Ramp = ['#dc4a3a', '#a82c26', '#6a1a1c'], SKIN: Ramp = ['#dcaa80', '#b3805c', '#7c553e'];
const PATCH = '#a88a5c', WOOD: Ramp = ['#b07c48', '#7e5432', '#523420'], STEEL: Ramp = ['#8c919c', '#555a66', '#32353e'];
const HEAD = ['...rrrrr...', '..rRRRrrr..', '.rRRRRRrrd.', '.rRRRrrrrd.', '.drrrrdddd.', '..hSSSSSS..', '..hSSkSSk..', '..hsSSSSSs.', '...sSSSSS..', '...hhhSh...', '....hhh....'];

/** Legs, patched leather jerkin, head in its red bandana (tails blown back); `mask`: the gunner's, over the mouth too. The arms are the callers'. */
function body(bx: number, hx: number, y0: number, sw: number, mask: boolean): void {
  if (mask && y0 < 5) tatters(bx - 6, bx + 3, y0 - 11, [4, 6, 4], sw * 0.7, LEATHER);
  hull([[-26, -4, 4], [-24, -6, 6], [-18, -5, 5], [-14, -5, 5], [-10, -6, 6]], LEATHER, bx, y0); px(bx - 5, y0 - 15, 11, 2, LEATHER[2]); px(bx + 1, y0 - 15, 2, 2, STEEL[0]);
  px(bx + 1, y0 - 23, 3, 4, PATCH); px(bx + 1, y0 - 19, 3, 1, WARM_LINE); px(bx - 4, y0 - 13, 3, 2, PATCH); px(bx - 2, y0 - 26, 5, 2, SKIN[2]);
  if (mask) { limb(bx - 4, y0 - 24, bx + 4, y0 - 16, 2, 2, [PATCH, PATCH, LEATHER[2]]); for (const i of [0, 2, 4]) px(bx - 2 + i, y0 - 23 + i, 1, 1, STEEL[0]); }
  const x = Math.round(hx) - 5, y = y0 - 37; limb(x + 2, y + 4, x - 3 - sw, y + 7, 2, 1, RED); limb(x + 2, y + 5, x - 2 - sw * 1.3, y + 11, 2, 1, [RED[1], RED[2], RED[2]]);
  bitmap(x, y, HEAD, { r: RED[1], R: RED[0], d: RED[2], S: SKIN[0], s: SKIN[1], h: mask ? RED[1] : SKIN[2], k: WARM_LINE }); if (mask) { px(x + 3, y + 8, 6, 2, RED[1]); px(x + 4, y + 8, 3, 1, RED[0]); }
}
/** Sleeve to the elbow, bare forearm, a fist. */
function arm(x0: number, y0: number, x1: number, y1: number, far: boolean, bend = 2): void {
  const c: Ramp = far ? [LEATHER[1], LEATHER[2], LEATHER[2]] : LEATHER, s: Ramp = far ? [SKIN[1], SKIN[2], SKIN[2]] : SKIN, ex = (x0 + x1) / 2 - bend * 0.5, ey = (y0 + y1) / 2 + bend;
  limb(x0, y0, ex, ey, 4, 3, c); limb(ex, ey, x1, y1, 2, 2, s); px(x1 - 1, y1 - 1, 3, 3, s[0]); px(x1 - 1, y1 + 1, 3, 1, s[1]);
}
/** A gave-up bandit (docs/ART.md 认输): on one knee, the weapon on the floor in front, both hands up and shaking a little. */
function yielded(e: Mon, sx: number, sy: number, gun: boolean): void {
  const k = 1 - part(e, 0.25), f = Math.floor(e.st * 7) % 4, sh = f === 1 ? 1 : f === 3 ? -1 : 0, y0 = 8 - Math.round(8 * k);
  mob(e, sx, sy, true, () => {
    if (gun) { limb(8, -2, 30, -2, 2, 2, STEEL); limb(5, -2, 14, -2, 4, 3, WOOD); } else { limb(9, -2, 26, -2, 3, 5, WOOD); }
    arm(4, y0 - 22, 8 + sh, y0 - 34, true, 3); kneelLegs(-6 - Math.round(8 * k), 4, PANTS, [PANTS[1], PANTS[2], PANTS[2]], [LEATHER[1], LEATHER[2], WARM_LINE]);
    body(0, 1, y0, trail(e, 2), gun); arm(-4, y0 - 22, -8 - sh, y0 - 34, false, 3);
  });
}
const legs = (L: typeof STAND, near: boolean): void => { const b: Ramp = [LEATHER[1], LEATHER[2], WARM_LINE]; if (near) leg(2, -12 + L.dip, 3 + L.legA, L.liftA, 4, PANTS, b); else leg(-2, -12 + L.dip, -3 + L.legB, L.liftB, 4, [PANTS[1], PANTS[2], PANTS[2]], b); };

/** 劫匪喽啰: heaves a knotted club up behind his head, steps in and brings it down. */
export function drawBandit(e: Mon, sx: number, sy: number): void {
  if (e.dead && e.end === 'yield') { yielded(e, sx, sy, false); return; }
  const s = e.state, A = W.D.monsters.bandit.attacks.club, b = breathe(e); let a = 0.36, L = gait(e, 9, 5, 2), lean = jolt(e, 5), r = 7;
  if (s === 'wind') { const k = part(e, A.wind * 0.8); a = 0.36 - 2.76 * k; lean = -4 * k; L = stance(2 + 2 * k, 4); }
  if (s === 'club') { const k = part(e, A.hitAt ?? 0.04); a = -2.4 + 2.55 * k; lean = 11 * k; L = stance(4 + 7 * k, 7); r = 9; }
  if (s === 'recover') { const k = part(e, A.recover); a = 0.15 + 0.21 * k; lean = 8 * (1 - k); L = stance(11 - 8 * k, 7 - 5 * k); }
  if (s === 'hurt') a = -0.2; if (s === 'air' || s === 'down' || e.dead) { a = -0.6 + 1.1 * part(e, 0.4); L = stance(5, 1); }
  const y0 = L.dip - b.up, bx = Math.round(lean * 0.6), sh: [number, number] = [bx - 3, y0 - 22], h = at(sh[0], sh[1] + (s === 'idle' || s === 'walk' ? 7 : 0), a, r);
  mob(e, sx, sy, true, () => {
    arm(bx + 4, y0 - 22, s === 'wind' ? bx + 9 : bx + 6 - L.legA * 0.4, y0 - (s === 'wind' ? 22 : 13) - b.late, true); legs(L, false); legs(L, true); body(bx, bx + lean * 0.4, y0, trail(e), false);
    rod(h[0], h[1], a, -3, 25, 3, 5, WOOD); for (const d of [14, 20]) { const [u, v] = at(h[0], h[1], a, d); px(u, v - 1, 2, 2, STEEL[0]); px(u + 1, v, 1, 1, STEEL[2]); } rod(h[0], h[1], a, 5, 6, 4, 4, RED);
    arm(sh[0], sh[1], h[0], h[1], false, s === 'club' ? 0 : 2);
  });
}

/** 火枪劫匪: aims a long musket at shoulder height (`aim`), kicks back as it fires, and drives the stock forward up close (`butt`). */
export function drawGunner(e: Mon, sx: number, sy: number): void {
  if (e.dead && e.end === 'yield') { yielded(e, sx, sy, true); return; }
  const s = e.state, M = W.D.monsters.gunner.attacks, b = breathe(e); let L = gait(e, 8, 5, 2), lean = jolt(e, 5);
  // the musket: its middle, its angle, turned stock first
  let x = 3, y = -17, a = -0.75, turned = false;
  if (s === 'aim') {
    const k = part(e, 0.25), kick = e.hitDone ? Math.max(0, 1 - (e.st - M.shot.wind) / 0.22) : 0; L = stance(5, 4);
    x = 3 + 8 * k - kick * 5; y = -17 - 7 * k; a = -0.75 * (1 - k) - kick * 0.45; lean = 2 * k - kick * 6;
  }
  if (s === 'wind') { const k = part(e, M.butt.wind * 0.8); turned = true; x = 3 - 6 * k; y = -19; a = -0.5 * (1 - k); lean = -4 * k; L = stance(2, 5); }
  if (s === 'butt') { const k = part(e, 0.06); turned = true; x = -3 + 21 * k; y = -20; a = 0; lean = 8 * k; L = stance(4 + 7 * k, 7); }
  if (s === 'recover') { const k = part(e, M.butt.recover); turned = k < 0.5; x = 18 - 15 * k; y = -20 + 3 * k; a = -0.75 * k; lean = 8 * (1 - k); L = stance(11 - 8 * k, 7 - 5 * k); }
  if (s === 'air' || s === 'down' || e.dead) { a = -0.75 + 0.6 * part(e, 0.4); L = stance(5, 1); }
  const y0 = L.dip - b.up, bx = Math.round(lean * 0.6); y += y0; x += bx; const d = turned ? -1 : 1, hold = a;
  mob(e, sx, sy, true, () => {
    const f = at(x, y, hold, 5), n = at(x, y, hold, turned ? 3 : -5); legs(L, false); legs(L, true); arm(bx + 4, y0 - 22, f[0], f[1] + 1, true); body(bx, bx + lean * 0.4, y0, trail(e), true);
    // lock, barrel with its bands, then the stock over it
    rod(x, y, a, -3 * d, 17 * d, 2, 2, STEEL); for (const u of [5, 12]) { const [p, q] = at(x, y, a, u * d); px(p, q - 1, 1, 3, PATCH); } rod(x, y, a, -2 * d, 7 * d, 2, 2, WOOD); rod(x, y, a, -3 * d, -14 * d, 3, 5, WOOD); { const [p, q] = at(x, y, a, -2 * d); px(p, q - 3, 2, 2, STEEL[0]); }
    arm(bx - 4, y0 - 22, n[0], n[1] + 1, false);
  }, { over: () => { if (s === 'aim' && !e.hitDone && loose(e)) { const k = part(e, M.shot.wind); px(x - 3, y - 5, 2, 2, Math.floor(e.st * 10) % 2 ? '#ff8a2a' : '#ffb347'); puff(x - 3 + Math.sin(e.st * 9), y - 7 - ((e.st * 14) % 7), 2, '#6a6e78', 0.4 + 0.3 * k); } } });
}

const FUR: Ramp = ['#a29c9c', '#6d6b73', '#403f4b'], FUR_D: Ramp = ['#6d6b73', '#403f4b', '#2a2a36'], SMOKE = '#23273c', HAZE = '#5a6080', FANG = '#ece4cc', MAW = '#5a1a26';
const WOLF_SHUT = ['...d.d.......', '..dfdF.......', '..dfFFf......', '.ffFFFFff....', 'fFFFcCFFFff..', 'ffFFFFFFFFFkk', 'dffffFFFFFFf.', '.dffffwfwfd..', '..ddffffd....'];
const WOLF_OPEN = ['..d.d........', '.dfdFf.......', '.dfFFFfff....', 'ffFFcCFFFFff.', 'ffFFFFFFFFFkk', 'dfffffFFFFFf.', 'dfffmwmwmww..', '.dfffmmmm....', '..dfffwfwff..', '...ddffff....'];
/** 灰狼: a lean grey wolf, hackles up, black smoke streaming off its back and tail; crouches with bared teeth, then stretches out in the air. */
export function drawWolf(e: Mon, sx: number, sy: number): void {
  const s = e.state, t = e.anim, b = breathe(e), A = W.D.monsters.wolf.attacks.pounce; let crouch = 0, len = 0, nod = 0, open = false, spread = 0;
  const c = Math.floor((t * 16 / (Math.PI * 2)) * 6) / 6 * Math.PI * 2, run = s === 'walk';
  if (s === 'wind') { const k = part(e, A.wind * 0.7); crouch = 4 * k; nod = 3 * k; len = -2 * k; open = k > 0.4; }
  if (s === 'lunge') { const k = part(e, 0.12); len = 5 * k; spread = 6 * k; nod = -2; open = true; }
  if (s === 'recover') { const k = part(e, A.recover); crouch = 3 * (1 - k); len = 2 * (1 - k); nod = 2 * (1 - k); }
  if (s === 'hurt') { nod = -4 * (1 - part(e, 0.4)); crouch = 1; } if (s === 'air' || s === 'down' || e.dead) { spread = 3 * (1 - 0.5 * part(e, 0.5)); open = true; }
  const flat = s === 'down' || s === 'dead' || s === 'getup' ? 1 - (s === 'getup' ? part(e, 0.3) : 0) : 0; if (flat) { crouch = 6 * flat; nod = 4 * flat; spread = 6 * flat; len = 2 * flat; } // on its side, legs out
  const y = Math.round(crouch - b.up - (run ? Math.max(0, Math.sin(c)) * 1.5 : 0)), back = -9 - len, front = 7 + len * 0.6, sw = trail(e, 5);
  const foot = (x: number, ph: number, c1: Ramp): void => {
    const off = run ? Math.cos(c + ph) * 5 : (x < 0 ? -spread : spread), up = run ? Math.max(0, Math.sin(c + ph)) * 3 : spread * 0.5, kx = x + off * 0.4 + (x < 0 ? -2 : 1);
    limb(x, y - 9, kx, Math.min(-4, y - 5) - up * 0.5, 4, 2, c1); limb(kx, Math.min(-4, y - 5) - up * 0.5, x + off, -1 - up, 2, 2, c1); px(x + off - 1, -1 - up, 4, 1, c1[2]);
  };
  mob(e, sx, sy, false, () => {
    // tail streaming into smoke, far legs, belly drawn up to the hips, chest and hackles, near legs, head
    limb(back, y - 12, back - 6 - sw * 0.4, y - 12 + (s === 'lunge' ? -1 : 2), 4, 3, FUR_D); limb(back - 6 - sw * 0.4, y - 12 + (s === 'lunge' ? -1 : 2), back - 10 - sw, y - 13, 2, 1, [SMOKE, SMOKE, INK_LINE]);
    foot(back + 2, 2.4, FUR_D); foot(front - 1, 5.2, FUR_D);
    dome(back + 2, y - 10, 5, 4, FUR); limb(back + 2, y - 11, front - 2, y - 11, 7, 9, FUR); dome(front - 2, y - 10, 6, 5, FUR);
    for (let i = 0; i < 6; i++) { const x = front - i * 3, h = [4, 5, 4, 3, 2, 2][i]; limb(x, y - 14, x - 3 - sw * 0.3, y - 14 - h, 3, 1, i % 2 ? FUR_D : [SMOKE, SMOKE, SMOKE]); }
    for (const [u, v] of [[-3, -8], [1, -9], [-6, -10]]) px(u, y + v, 2, 1, FUR[2]);
    foot(back, 0, FUR); foot(front - 3, 3, FUR); limb(front - 1, y - 13, front + 3, y - 15 + nod * 0.5, 7, 6, FUR);
    bitmap(front + 1, y - 21 + nod, open ? WOLF_OPEN : WOLF_SHUT, { F: FUR[0], f: FUR[1], d: FUR[2], c: CYAN, C: e.dead ? CYAN : CYAN_L, k: INK_LINE, w: FANG, m: MAW });
  }, { pivot: 9, tip: s === 'air' || e.z > 0, over: () => { if (loose(e)) for (let i = 0; i < 5; i++) { const f = (t * 1.4 + i * 0.2) % 1; puff(back - 9 - f * 14, y - 13 - f * 6 + Math.sin((t + i) * 5), 5 - f * 2, HAZE, 0.9 * (1 - f)); } } });
}
