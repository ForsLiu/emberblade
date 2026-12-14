// M4 small monsters, part three (BACKLOG 110), drawn from docs/ART.md 小怪 and 小怪的招式: 审判官 (black iron armor with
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

const IRON = '#2a2c34', IRON_L = '#44474f', IRON_D = '#17181e', LINK = '#6a6e78', LINK_L = '#8e929c';
const HOOD = '#1c1a22', HOOD_L = '#2e2b36', SKIN = '#8a7a6c', SKIN_D = '#5e5248', MACE = '#3a3c44', HAFT = '#4a3424';
const INK = '#0b0d18', INK_L = '#1a1d2e', INK_M = '#12142a', CYAN = '#5fd0e0', CYAN_L = '#a8eef6';

function knockRot(s: string): number { return s === 'air' ? -0.8 : s === 'down' || s === 'dead' ? -Math.PI / 2 : s === 'getup' ? -0.6 : 0; }
/** A filled polygon in colour `c` (or the outline / hit-flash tint, like px and ell). */
function poly(pts: number[][], c: string): void {
  g.fillStyle = tintColor() || c; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
}

/** Chain links from (x0, y0) to (x1, y1): alternating iron rings every 3 px. */
function links(x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; px(x - 1, y - (i % 2 ? 1 : 0), 2, i % 2 ? 2 : 1, i % 2 ? LINK : LINK_L); }
}

/** The short mace from the hand at (x, y), `a` radians from pointing straight up (positive brings it forward and down). */
function mace(x: number, y: number, a: number): void {
  const L = 10, hx = x + Math.sin(a) * L, hy = y - Math.cos(a) * L;
  g.strokeStyle = tintColor() || HAFT; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(hx, hy); g.stroke();
  ell(hx, hy, 3.5, 3.5, MACE); px(hx - 1, hy - 4, 2, 1, LINK_L); px(hx + 3, hy - 1, 1, 2, LINK_L); px(hx - 4, hy - 1, 1, 2, LINK_L);
}

/** The inquisitor's body: legs, black iron plate wound with chain, the hood low over the eyes. Returns the head's corner. */
function inqBody(stride: number, lean: number, crouch: number): { hx: number; hy: number } {
  px(-5 + stride, -12 + crouch, 4, 12 - crouch, IRON_D); px(1 - stride, -12 + crouch, 4, 12 - crouch, IRON);
  px(-6 + stride * 0.4, -2, 5, 2, IRON_D); px(-stride * 0.4, -2, 6, 2, IRON_D);
  const bx = -5 + lean * 0.5, by = -30 + crouch;
  px(bx, by, 11, 18, IRON_D); px(bx + 1, by, 9, 16, IRON); px(bx + 1, by, 9, 1, IRON_L);
  // chains wound round the chest and the belt
  links(bx, by + 3, bx + 11, by + 9); links(bx, by + 10, bx + 11, by + 15); px(bx, by + 16, 11, 2, IRON_L);
  px(bx - 1, by, 4, 4, IRON_L); // pauldron
  const hx = -4 + lean, hy = by - 10;
  // hood pulled down to the eyes: only the jaw shows beneath it
  poly([[hx - 1, hy + 10], [hx + 1, hy - 1], [hx + 7, hy - 2], [hx + 10, hy + 3], [hx + 10, hy + 10]], HOOD);
  px(hx + 1, hy, 6, 1, HOOD_L); px(hx + 5, hy + 6, 4, 4, SKIN); px(hx + 5, hy + 9, 4, 1, SKIN_D); px(hx + 4, hy + 5, 6, 1, HOOD_L);
  return { hx, hy };
}

/**
 * 审判官: long chain hanging from the right hand to the floor, short mace in the left. Chain: winds it round overhead (the
 * band already on the floor), then the arm drives forward and the chain flies out (drawn as its own projectile). Mace:
 * raised high, then brought down in front. Gave up: kneels, hands up, chain and mace on the floor.
 */
export function drawInquisitor(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.inquisitor, C = M.attacks.chain, B = M.attacks.mace;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  if (e.dead && e.end === 'yield') {
    links(-16, -1, 6, -1); mace(16, -1, 1.5);
    px(-9, -3, 10, 3, IRON_D); px(0, -8, 8, 4, IRON); px(5, -8, 3, 8, IRON_D);
    const { hx, hy } = inqBody(0, 0, 12);
    px(hx - 4, hy + 3, 3, 6, IRON); px(hx - 4, hy, 3, 3, SKIN); px(hx + 10, hy + 3, 3, 6, IRON); px(hx + 10, hy, 3, 3, SKIN);
    g.restore(); return;
  }
  const rot = e.dead ? -Math.PI / 2 : knockRot(s); if (rot) { g.translate(0, -6); g.rotate(rot); g.translate(0, 6); }
  const stride = s === 'walk' ? Math.sin(e.anim * 7) * 4 : 0, chain = e.mv === 'chain';
  let lean = 0, ma = -0.3;
  const aiming = s === 'aim' && !e.hitDone, thrown = s === 'aim' && e.hitDone;
  if (s === 'wind' && !chain) { const k = clamp(e.st / B.wind, 0, 1); ma = -0.3 - 0.6 * k; lean = -2 * k; }
  if (s === 'mace') { ma = 2.2; lean = 4; }
  if (s === 'recover' && !chain) { ma = -0.3 + 2.5 * (1 - clamp(e.st / B.recover, 0, 1)); lean = 2; }
  if (aiming) lean = -1;
  if (thrown) lean = 3;
  if (s === 'hurt') lean = -3;
  // the mace in the left hand, at its side (head up beside the shoulder at rest)
  mace(-6 + lean, -17, ma); px(-8 + lean, -19, 4, 4, IRON_L);
  inqBody(stride, lean, 0);
  // the chain hand in front of the body: the chain is the move, so it is never hidden
  if (aiming) {
    // the arm raised, the chain swung round overhead in a ring that grows and spins faster as the throw nears
    const k = clamp(e.st / C.wind, 0, 1), sp = e.st * (8 + 14 * k), r = 9 + 4 * k, hx = 3 + lean, hy = -34, cx = hx + 2, cy = hy - 8;
    px(hx - 1, -24, 3, 10, IRON_L); px(hx - 1, hy - 1, 3, 3, SKIN);
    const n = 12; for (let i = 0; i < n; i++) { const a = sp + i * Math.PI * 2 / n; px(cx + Math.cos(a) * r - 1, cy + Math.sin(a) * r * 0.45 - 1, 2, 2, i === 0 ? LINK_L : LINK); }
    links(hx, hy, cx + Math.cos(sp) * r, cy + Math.sin(sp) * r * 0.45);
    poly([[cx + Math.cos(sp) * r - 2, cy + Math.sin(sp) * r * 0.45 - 2], [cx + Math.cos(sp) * r + 3, cy + Math.sin(sp) * r * 0.45], [cx + Math.cos(sp) * r - 2, cy + Math.sin(sp) * r * 0.45 + 2]], LINK_L);
  } else {
    const hx = thrown ? 8 + lean : 4 + lean, hy = thrown ? -22 : -16;
    px(hx - 2, hy - 1, 3, 3, SKIN);
    // hanging from the hand and dragging a long way along the floor behind (none left in hand once thrown)
    if (!thrown) { links(hx, hy, hx + 2, -1); links(hx + 2, -1, hx - 22 - stride, 0); }
  }
  g.restore();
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

/** One shadow claw from the body at (x, y): `out` px forward, three ink talons. */
function claw(x: number, y: number, out: number, up: number): void {
  poly([[x, y - 4], [x + out * 0.6, y - 4 - up * 0.6], [x + out, y - up], [x + out * 0.6, y + 3 - up * 0.4], [x, y + 4]], INK_L);
  g.strokeStyle = tintColor() || CYAN; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + out * 0.6, y - 4 - up * 0.6); g.lineTo(x + out, y - up); g.stroke();
  // three talons fanned apart, cold cyan at the tips
  for (let i = -1; i <= 1; i++) {
    const tx = x + out + 8 - Math.abs(i) * 2, ty = y - up + i * 5 - 2;
    poly([[x + out - 2, y - up + i * 2 - 1], [tx, ty], [x + out - 2, y - up + i * 2 + 2]], INK);
    px(tx - 2, ty - 1, 3, 2, CYAN);
  }
}

/**
 * 夜魇: a tall shapeless shadow, its edges wavering, ink dripping to the floor; one cold cyan eye. Claw: the shadow rears
 * and two claws grow out of it, then sweep forward. Pool: the eye narrows (the spot is marked under the hero). The eye lights up while armored.
 */
export function drawWraith(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.wraith, C = M.attacks.claw, P = M.attacks.pool, pool = e.mv === 'pool';
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = e.dead ? -Math.PI / 2 : knockRot(s); if (rot) { g.translate(0, -8); g.rotate(rot); g.translate(0, 8); }
  const a0 = g.globalAlpha, t = e.anim;
  let lean = 0, rear = 0, out = 0, up = 0, eye = 1;
  if (s === 'wind' && !pool) { const k = clamp(e.st / C.wind, 0, 1); rear = 4 * k; lean = -3 * k; out = 8 * k; up = 10 * k; }
  if (s === 'act') { lean = 5; out = C.box![1] - 16; up = 0; }
  if (s === 'recover' && !pool) { const k = 1 - clamp(e.st / C.recover, 0, 1); lean = 5 * k; out = (C.box![1] - 16) * k; }
  if (s === 'wind' && pool) eye = 1 - 0.6 * clamp(e.st / P.wind, 0, 1);
  // the weak spot lights up while the armor is on (statusOf: the same check the hits use), so the window for a heavy hit shows
  const lit = statusOf(e) === 'armor' && !e.dead;
  if (s === 'hurt') lean = -3;
  if (e.dead) g.globalAlpha = a0 * 0.6;
  // body: a wavering column of shadow, wider at the bottom, its hem breaking into drips
  const top = -44 - rear, w0 = 15, w1 = 10;
  const pts: number[][] = [[-w0, 0]];
  for (let i = 0; i <= 6; i++) { const y = -i * (44 + rear) / 6, w = w0 + (w1 - w0) * i / 6; pts.push([-w + Math.sin(t * 3 + i) * 1.5 + lean * i / 6, y]); }
  pts.push([lean + 2, top - 4]);
  for (let i = 6; i >= 0; i--) { const y = -i * (44 + rear) / 6, w = w0 + (w1 - w0) * i / 6; pts.push([w + Math.sin(t * 3 + i + 2) * 1.5 + lean * i / 6, y]); }
  poly(pts, INK_M);
  poly([[-w0 + 4, 0], [lean - 4, top + 8], [lean + 6, top + 6], [w0 - 3, 0]], INK_L);
  // drips of ink at the hem
  for (let i = 0; i < 6; i++) { const dx = -13 + i * 5 + (i % 2), d = 3 + ((t * 1.5 + i * 0.37) % 1) * 8; px(dx, -2, 2, d, INK); px(dx, d - 2, 2, 1, INK_L); }
  // claws (wind-up and sweep)
  if (out > 0) { claw(4 + lean, -26 - rear * 0.5, out, up); claw(2 + lean, -16, out * 0.85, up * 0.6); }
  // the single cold cyan eye (narrowing to a slit for the ink pool)
  const ex = 3 + lean, ey = top + 12, eh = Math.max(1, Math.round(4 * eye));
  if (!tintColor()) { const pulse = lit ? 0.6 + 0.3 * Math.sin(e.st * 30) : 0.35; g.globalAlpha = a0 * pulse; ell(ex + 1, ey, lit ? 9 : 6, lit ? 6 : 4, CYAN); g.globalAlpha = e.dead ? a0 * 0.6 : a0; }
  px(ex - 2, ey - eh / 2, 6, eh, lit ? CYAN_L : CYAN); px(ex, ey - Math.min(eh, 2) / 2, 2, Math.min(eh, 2), CYAN_L);
  g.globalAlpha = a0;
  g.restore();
}

/** 夜魇's ink pool: the marked spot fills with ink as the moment comes (the red circle is drawn by render/warnings.ts). */
export function drawInk(p: BombProj, cam: number): void {
  const z = blastZone(p.tx, p.ty, p.A), k = clamp(p.t / p.T, 0, 1), x = z.x - cam, a0 = g.globalAlpha;
  g.globalAlpha = a0 * (0.25 + 0.5 * k); ell(x, z.y, z.rx * (0.3 + 0.6 * k), z.ry * (0.3 + 0.6 * k), INK);
  g.globalAlpha = a0 * 0.5 * k; ell(x, z.y, z.rx * 0.3 * k, z.ry * 0.3 * k, CYAN);
  g.globalAlpha = a0;
}
