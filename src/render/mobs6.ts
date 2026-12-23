// M4 small monsters, part three (BACKLOG 110; redrawn for M6, BACKLOG 179), drawn from docs/ART.md 小怪 and 小怪的招式: 审判官 (black iron armor with
// chains wound round it, a long chain dragging from the right hand, a short mace in the left, a hood pulled down to the
// eyes; a living person who kneels and gives up) and the elite 夜魇 (a shapeless shadow, ink dripping, a single cold cyan
// eye that is its weak spot; two shadow claws reach out of the body). Faces right; mirrored for face −1. Also the chain in
// flight and the inquisitor's aim band on the floor.
import { clamp } from '../logic/util';
import { W } from '../logic/state';
import { WARN_RED } from '../logic/consts';
import { blastZone, shotLane } from '../logic/zones';
import { statusOf } from '../logic/status';
import type { BombProj, ChainProj, Mon } from '../logic/types';
import { g, px, ell, tintColor } from './gfx';
import { limb, type Ramp } from './figure';
import { dome, hull, lightOn, tatters } from './bossFigure';
import { at, breathe, CYAN, CYAN_L, gait, jolt, kneelLegs, leg, mob, part, rod, stance, trail } from './mobFigure';

const IRON: Ramp = ['#5c606c', '#343740', '#1b1c24'], IRON_D: Ramp = ['#343740', '#22242c', '#14151c'], LINK = '#6f747f', LINK_L = '#a3a8b3';
const HOOD: Ramp = ['#4a3440', '#2e2029', '#1b1219'], WINE: Ramp = ['#7a2434', '#561624', '#340d18'], SKIN = '#b08a70', SKIN_D = '#76584a', HAFT: Ramp = ['#6b4a2f', '#4a3424', '#2e2018'];
const INK = '#0b0d18', MURK: Ramp = ['#48528e', '#222850', '#0f1226'];

/** Chain links from (x0, y0) to (x1, y1): alternating iron rings every 3 px. */
function links(x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; px(x - 1, y - (i % 2 ? 1 : 0), 2, i % 2 ? 2 : 1, i % 2 ? LINK : LINK_L); }
}
/** The short flanged mace from the hand at (x, y), `a` radians from pointing straight up (positive brings it forward and down). */
function mace(x: number, y: number, a: number): void {
  const t = a - Math.PI / 2, [hx, hy] = at(x, y, t, 12); rod(x, y, t, -3, 10, 2, 2, HAFT); dome(hx, hy, 4, 4, IRON); for (const q of [-1.2, 0, 1.2]) { const [u, v] = at(hx, hy, t + q, 5); px(u - 1, v - 1, 2, 2, LINK_L); }
}
const armIron = (x0: number, y0: number, x1: number, y1: number, c: Ramp, bend = 2): void => { const ex = (x0 + x1) / 2 - bend * 0.5, ey = (y0 + y1) / 2 + bend; limb(x0, y0, ex, ey, 4, 4, c); limb(ex, ey, x1, y1, 3, 3, c); px(x1 - 1, y1 - 1, 3, 3, SKIN); px(x1 - 1, y1 + 1, 3, 1, SKIN_D); };
/** Black iron plate wound with chain over a wine-dark cassock, the hood low over the eyes, only the jaw under it. */
function inqBody(bx: number, hx: number, y0: number, sw: number): void {
  const kneel = y0 > 4; hull([[-16, -6, 6], [kneel ? -y0 : -5, -8 - sw * 0.7, 6]], WINE, bx, y0); if (!kneel) tatters(bx - 8 - sw * 0.7, bx + 5, y0 - 5, [2, 3, 2, 3], sw * 0.4, WINE);
  hull([[-31, -4, 5], [-28, -7, 7], [-21, -6, 7], [-15, -5, 6]], IRON, bx, y0); px(bx - 6, y0 - 16, 12, 2, IRON[2]); px(bx, y0 - 16, 3, 2, LINK_L);
  links(bx - 5, y0 - 28, bx + 6, y0 - 21); links(bx + 6, y0 - 27, bx - 5, y0 - 19);
  const x = Math.round(hx); hull([[-42, 0, 4], [-39, -4, 6], [-34, -6, 7], [-30, -7, 6]], HOOD, x, y0); limb(x - 1, y0 - 41, x - 5 - sw * 0.5, y0 - 39, 2, 1, HOOD); px(x + 1, y0 - 37, 6, 6, HOOD[2]); px(x + 2, y0 - 34, 5, 3, SKIN); px(x + 2, y0 - 32, 5, 1, SKIN_D); px(x, y0 - 38, 7, 2, HOOD[0]);
}

/**
 * 审判官: long chain hanging from the right hand to the floor, short mace in the left. Chain: winds it round overhead (the
 * band already on the floor), then the arm drives forward and the chain flies out (drawn as its own projectile). Mace:
 * raised high, then brought down in front. Gave up: kneels, hands up, chain and mace on the floor.
 */
export function drawInquisitor(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.inquisitor.attacks, C = M.chain, B = M.mace, chain = e.mv === 'chain', b = breathe(e);
  if (e.dead && e.end === 'yield') {
    const k = 1 - part(e, 0.25), f = Math.floor(e.st * 7) % 4, sh = f === 1 ? 1 : f === 3 ? -1 : 0, y0 = 9 - Math.round(9 * k);
    mob(e, sx, sy, true, () => {
      links(-20, -1, 8, -1); mace(12, -2, 1.5); armIron(5, y0 - 27, 9 + sh, y0 - 38, IRON_D, 3); kneelLegs(-7 - Math.round(8 * k), 4, IRON, IRON_D, IRON); inqBody(0, 1, y0, trail(e, 2)); armIron(-4, y0 - 27, -8 - sh, y0 - 38, IRON, 3);
    }); return;
  }
  const aiming = s === 'aim' && !e.hitDone, thrown = s === 'aim' && e.hitDone; let L = gait(e, 7, 5, 2), lean = jolt(e, 5), ma = -0.5, mx = -8, my = -17 - b.late;
  if (s === 'wind' && !chain) { const k = part(e, B.wind * 0.8); ma = -0.5 - 0.7 * k; mx = -8 + 3 * k; my = -17 - 17 * k; lean = -4 * k; L = stance(3, 4); }
  if (s === 'mace') { const k = part(e, 0.06); ma = -1.2 + 3.0 * k; mx = -5 + 21 * k; my = -34 + 13 * k; lean = 9 * k; L = stance(5 + 6 * k, 7); }
  if (s === 'recover' && !chain) { const k = part(e, B.recover); ma = 1.8 - 2.3 * k; mx = 16 - 24 * k; my = -21 + 4 * k; lean = 9 * (1 - k); L = stance(11 - 8 * k, 7 - 5 * k); }
  if (aiming) { lean = -3; L = stance(4, 4); } if (thrown) { const k = part(e, 0.06); lean = 8 * k * (1 - 0.6 * clamp((e.st - C.wind) / C.recover, 0, 1)); L = stance(8, 6); }
  if (s === 'air' || s === 'down' || e.dead) { ma = -0.5 + 1.2 * part(e, 0.4); L = stance(5, 1); }
  const y0 = L.dip - b.up, bx = Math.round(lean * 0.6), k = part(e, C.wind), sp = e.st * (8 + 14 * k), r = 9 + 4 * k, low = s !== 'air' && s !== 'down' && s !== 'getup' && !e.dead;
  mob(e, sx, sy, true, () => {
    const far = s === 'mace' || (s === 'recover' && !chain) || (s === 'wind' && !chain); // the mace arm swings in front of him, hangs behind him
    const club = (): void => { armIron(bx - 4, y0 - 27, bx + mx, y0 + my, IRON, mx > 8 ? 0 : 2); mace(bx + mx, y0 + my, ma); };
    if (!far) club();
    leg(-2, -12 + L.dip, -3 + L.legB, L.liftB, 4, IRON_D, IRON_D); leg(3, -12 + L.dip, 3 + L.legA, L.liftA, 4, IRON, IRON); inqBody(bx, bx + lean * 0.4, y0, trail(e)); if (far) club(); else dome(bx - 4, y0 - 28, 4, 3, IRON);
    // the chain hand in front of the body: the chain is the move, so it is never hidden
    if (aiming) {
      // the arm raised, the chain swung round overhead in a ring that grows and spins faster as the throw nears
      const hx = bx + 7, hy = y0 - 36, cx = hx, cy = hy - 9, at1 = (q: number): [number, number] => [cx + Math.cos(q) * r, cy + Math.sin(q) * r * 0.45];
      armIron(bx + 5, y0 - 27, hx, hy, IRON, -1); const n = 14; for (let i = 0; i < n; i++) { const [u, v] = at1(sp + i * Math.PI * 2 / n); px(u - 1, v - 1, 2, 2, i % 2 ? LINK_L : LINK); }
      const [u, v] = at1(sp); links(hx, hy, u, v); limb(u, v - 2, u + 3, v, 2, 2, [LINK_L, LINK_L, LINK]);
    } else if (thrown) armIron(bx + 5, y0 - 27, bx + 15, y0 - 23, IRON, 0);
    else {
      // hanging from the hand and dragging a long way along the floor behind; coiled in his lap when he is knocked down
      const hx = bx + 8, hy = y0 - 15 - b.late; armIron(bx + 5, y0 - 27, hx, hy, IRON); if (low) { const w = trail(e, 5); links(hx, hy, hx + 2, -1); links(hx + 2, -1, hx - 12, -1); links(hx - 12, -1, hx - 26 - w, -1); } else links(hx, hy, hx + 3, hy + 14);
    }
  }, { pivot: 14 });
}

/** A filled polygon in colour `c` (or the outline / hit-flash tint, like px and ell). */
function poly(pts: number[][], c: string): void {
  g.fillStyle = tintColor() || c; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
}
/** The chain in flight: links from the hand to the tip (an iron hook), along the row it was thrown. */
export function drawChain(p: ChainProj, cam: number): void {
  const o = p.owner, hand = o.x + Math.sign(p.vx) * 4 - cam, sy = Math.round(p.y - p.z), tx = p.x - cam;
  links(hand, sy, tx, sy);
  const d = Math.sign(p.vx) || 1;
  poly([[tx, sy - 3], [tx + d * 4, sy], [tx, sy + 3]], LINK_L);
}

/** 审判官's chain aim band (docs/ART.md: 地上先画瞄准带): the exact strip the chain hits (logic/zones.ts shotLane), from the first frame of the wind-up until the chain flies. */
export function drawChainBand(e: Mon, cam: number): void {
  if (e.kind !== 'inquisitor' || e.state !== 'aim' || e.hitDone || e.dead) return;
  const A = W.D.monsters.inquisitor.attacks.chain, L = shotLane(e, A), k = clamp(e.st / A.wind, 0, 1);
  g.globalAlpha = 0.12 + 0.18 * k; g.fillStyle = WARN_RED; g.fillRect(L.x0 - cam, L.y - L.depth, L.x1 - L.x0, L.depth * 2);
  g.globalAlpha = 0.5 + 0.5 * k; g.fillRect(L.x0 - cam, L.y - 0.5, L.x1 - L.x0, 1); g.globalAlpha = 1;
}

/** One shadow claw from the body at (x, y): an arm of murk `out` px forward and `up`, a wrist, three hooked talons, cold cyan along the top and at the tips. */
function claw(x: number, y: number, out: number, up: number): void {
  const mx = x + out * 0.55, my = y - up * 0.8 - 4, wx = x + out, wy = y - up; limb(x, y, mx, my, 7, 5, MURK); limb(mx, my, wx, wy, 5, 5, MURK); limb(x, y - 4, mx, my - 3, 1, 1, [CYAN_D, CYAN_D, CYAN_D]); limb(mx, my - 3, wx, wy - 3, 1, 1, [CYAN, CYAN, CYAN]);
  for (const i of [-1, 0, 1]) { const tx = wx + 9 - Math.abs(i) * 2, ty = wy + i * 5 + (i < 0 ? 0 : 1); limb(wx, wy + i * 2, wx + 5, wy + i * 5 - 1, 3, 2, MURK); limb(wx + 5, wy + i * 5 - 1, tx, ty, 2, 1, [CYAN, CYAN, CYAN]); }
}
const CYAN_D = '#43a0b6';

/**
 * 夜魇: a tall shapeless shadow, its edges wavering, ink dripping to the floor; one cold cyan eye. Claw: the shadow rears
 * and two claws grow out of it, then sweep forward. Pool: the eye narrows (the spot is marked under the hero). The eye lights up while armored.
 */
export function drawWraith(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.wraith.attacks, C = M.claw, P = M.pool, pool = e.mv === 'pool', t = e.anim, full = C.box![1] - 16;
  let lean = jolt(e, 7), rear = 0, out = 0, up = 0, eye = 1, melt = 0;
  if (s === 'wind' && !pool) { const k = part(e, C.wind * 0.85); rear = 6 * k; lean = -6 * k; out = 12 * k; up = 14 * k; }
  if (s === 'act' && !pool) { const k = part(e, 0.06); lean = -6 + 14 * k; out = 12 + (full - 12) * k; up = 14 - 12 * k; rear = 6 * (1 - k); }
  if (s === 'recover' && !pool) { const k = 1 - part(e, C.recover); lean = 8 * k; out = full * k; up = 2; }
  if (s === 'wind' && pool) { const k = part(e, P.wind); eye = 1 - 0.7 * k; rear = -5 * k; lean = 4 * k; } if (s === 'act' && pool) { eye = 0.3; rear = -5; lean = 4; }
  if (s === 'air') rear = 6; if (s === 'down' || (e.dead && e.z <= 0)) melt = 26 * part(e, 0.18); if (s === 'getup') melt = 26 * (1 - part(e, 0.3)); if (s === 'interrupted') { const k = part(e, 0.12) * (1 - 0.3 * part(e, 1)); rear = -9 * k; melt = 7 * k; lean = -21 * k; eye = 1 + 0.6 * k; } // blown back, sagging, the eye wide
  // the weak spot lights up while the armor is on (statusOf: the same check the hits use), so the window for a heavy hit shows
  const lit = statusOf(e) === 'armor' && !e.dead, H = Math.round(45 + rear - melt), f = Math.floor(t * 6), wob = (i: number): number => Math.round(Math.sin(f * 0.8 + i * 1.3) * 1.4);
  const ex = Math.round(lean) + 3, ey = -H + Math.round(H * 0.26), eh = Math.max(1, Math.round(5 * eye)), walk = s === 'walk' ? Math.round(Math.sin(t * 5) * 2) : 0;
  mob(e, sx, sy, false, () => {
    // torn ends streaming off behind the head and the back
    for (let i = 0; i < 4; i++) { const y = -H + 6 + i * H * 0.17, x = lean * (1 - i * 0.2) - 8 - i; limb(x + 3, y, x - 5 - ((f + i * 2) % 4), y + 5 + wob(i) + (s === 'air' ? 5 : 0), 5, 1, [MURK[1], MURK[2], MURK[2]]); }
    if (out > 0) claw(6 + lean, -H * 0.66, out * 0.92, up);
    // a column of murk, wider at the foot, its edge never still
    hull([[-H - 4, lean - 1, lean + 3], [-H, lean - 5 + wob(0), lean + 7], [-H + 9, lean - 9 + wob(1), lean + 10 + wob(5)], [-H * 0.55, lean * 0.6 - 11 + wob(2), lean * 0.6 + 11 + wob(6)], [-H * 0.25, -13 + wob(3) - walk, 13 + wob(7) - walk], [-9, -15 - melt * 0.2 + wob(4), 15 + melt * 0.2 + wob(8)], [-7, -13 - melt * 0.2, 14 + melt * 0.2]].map(([y, l, r]) => [Math.round(y), l, r] as const), MURK, 0, 0, 2, 0.42);
    // folds running down it, and the light of the night down its back
    for (const [u, k] of [[-5, 1], [1, 2], [6, 3]]) limb(lean * 0.7 + u, -H * 0.6, u * 1.6 + wob(k), -4, 1, 1, [k === 2 ? MURK[2] : MURK[0], MURK[0], MURK[0]]); limb(lean - 8 + wob(1), -H + 10, lean * 0.6 - 10 + wob(2), -H * 0.55, 1, 1, [CYAN_D, CYAN_D, CYAN_D]);
    // the hem breaking into drips
    for (let i = 0; i < 6; i++) { const d = Math.floor((t * 1.5 + i * 0.37) % 1 * 4), x = -13 + i * 5 + (i % 2) + wob(i) * 0.5, long = [3, 0, 2, 0, 3, 1][i]; limb(x, -9, x, -Math.max(0, long - d) - 1, 4, 1, i % 2 ? MURK : [MURK[1], MURK[2], MURK[2]]); }
    // the one eye in its hollow, narrowing to a slit for the ink pool
    dome(ex, ey, 6, 4, [INK, INK, INK]); for (let j = 0; j < eh; j++) { const w = eh > 2 && (j === 0 || j === eh - 1) ? 2 : 4; px(ex - w, ey - (eh >> 1) + j, w * 2 + 1, 1, e.dead ? CYAN_D : lit ? CYAN_L : CYAN); } if (!e.dead) px(ex + 1, ey - Math.min(1, eh >> 1), 2, Math.min(3, eh), lit ? '#e6fbff' : INK);
    if (out > 0) claw(3 + lean, -H * 0.42, out, up * 0.6);
  }, { tip: false, over: () => { if (!e.dead) lightOn(e, ex, ey, lit ? 10 : 7, lit ? 7 : 5, CYAN, lit ? 0.3 + 0.15 * Math.sin(e.st * 30) : 0.14); } });
}

/** 夜魇's ink pool: the marked spot fills with ink as the moment comes (the red circle is drawn by render/warnings.ts). */
export function drawInk(p: BombProj, cam: number): void {
  const z = blastZone(p.tx, p.ty, p.A), k = clamp(p.t / p.T, 0, 1), x = z.x - cam, a0 = g.globalAlpha;
  g.globalAlpha = a0 * (0.25 + 0.5 * k); ell(x, z.y, z.rx * (0.3 + 0.6 * k), z.ry * (0.3 + 0.6 * k), INK);
  g.globalAlpha = a0 * 0.5 * k; ell(x, z.y, z.rx * 0.3 * k, z.ry * 0.3 * k, CYAN);
  g.globalAlpha = a0;
}
