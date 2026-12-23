// The first dungeons' small monsters, drawn from docs/ART.md 小怪 (redrawn for M6, BACKLOG 179): 夜泥怪 (ink-black mud under a
// cracked crust, two cold cyan eyes), 骷髅兵 (bones the night put together, black smoke at the joints, a rusty sword) and
// 炸弹小鬼 (a little imp of fire hugging a lit bomb, grinning). Faces right; mirrored for face −1.
import { LAMP_ORANGE } from '../logic/consts';
import { fxRandom } from '../logic/rng';
import { W } from '../logic/state';
import type { Mon } from '../logic/types';
import { clamp } from '../logic/util';
import { px } from './gfx';
import { bitmap, limb, type Ramp } from './figure';
import { dome, hull, tatters } from './bossFigure';
import { at, breathe, CYAN, CYAN_L, gait, jolt, leg, loose, mob, part, puff, rod, stance, trail } from './mobFigure';

const MUD: Ramp = ['#343b60', '#1d2138', '#0b0d18'], CRUST: Ramp = ['#9a8b74', '#665a4a', '#3c342c'];

/** 夜泥怪: hops squashed and stretched; before the pounce it flattens, then the whole lump flies at the hero with its crust gaping. */
export function drawSlime(e: Mon, sx: number, sy: number): void {
  const s = e.state, t = e.anim, idle = Math.floor(t * 5) % 4;
  let w = 10 + [0, 1, 1, 0][idle], h = 14 - [0, 0, 1, 1][idle], skew = 0, gape = 0;
  if (s === 'wind') { const k = part(e, W.D.monsters.slime.attacks.bite.wind); w = 10 + 4 * k; h = 14 - 5 * k; skew = -2 * k; }
  else if (s === 'lunge') { w = 9; h = 16; skew = 4; gape = 3; }
  else if (s === 'air') { const q = Math.sin(e.st * 22); w = 10 + 2 * q; h = 14 - 3 * q; skew = -2 * q; }
  else if (e.z > 0) { const up = clamp(e.vz / 150, -1, 1); w = 9 + (1 - Math.abs(up)); h = 16 - 2 * (1 - Math.abs(up)); skew = up * 2; }
  else if (s === 'hurt') { const k = 1 - part(e, 0.3); w = 10 + 3 * k; h = 14 - 3 * k; skew = -4 * k; }
  else if (s === 'down' || s === 'dead') { const k = part(e, 0.2); w = 10 + 4 * k; h = 14 - 6 * k; }
  else if (s === 'getup') { const k = part(e, 0.3); w = 14 - 4 * k; h = 8 + 6 * k; }
  const top = -Math.round(h), R = Math.round(w), dx = (y: number): number => Math.round(skew * (y / top));
  mob(e, sx, sy, false, () => {
    // mud: a slumped lump, runs of it hanging off when it is off the floor
    const low = e.z > 2 ? tatters : null; low?.(-R + 2, R - 2, -2, [2, 4, 3, 5, 2], skew * 0.4, MUD);
    hull([[top + 1, dx(top) - R + 5, dx(top) + R - 5], [top + 4, dx(top + 4) - R + 2, dx(top + 4) + R - 2], [-3, -R, R], [-1, -R - (e.z > 0 ? -2 : 1), R + (e.z > 0 ? -2 : 1)], [0, -R + 1, R - 1]], MUD, 0, 0, 2, 0.36);
    for (const [u, v] of [[-0.6, 0.35], [-0.2, 0.2], [0.35, 0.28]]) { const y = Math.round(top * v), x = Math.round(R * u + dx(y)); px(x, y, 3, 1, MUD[0]); px(x + 1, y - 1, 1, 1, MUD[0]); }
    // the crust: three plates, cracked apart; they lift off the mouth in the pounce
    const cy = top - gape, cx = dx(top) - 1;
    dome(cx - 5, cy + 3, 4, 3, CRUST); dome(cx + 5, cy + 3, 4, 2, CRUST); dome(cx, cy + 1, 5, 3, CRUST); px(cx - 3, cy + 1, 1, 4, MUD[2]); px(cx + 3, cy, 1, 4, MUD[2]); px(cx - 2, cy + 5, 1, 1, CRUST[1]); px(cx + 7, cy + 5, 2, 1, CRUST[2]);
    const ey = Math.round(top * 0.52), ex = dx(ey);
    if (gape) { px(ex + 1, ey + 3, 8, 3, '#0b0d18'); for (let i = 0; i < 4; i++) px(ex + 1 + i * 2, ey + (i % 2 ? 5 : 3), 1, 1, CRUST[0]); }
    const shut = s === 'dead' || s === 'down' || (s === 'idle' && t % 2.6 < 0.12); if (shut) { px(ex + 1, ey + 1, 3, 1, CYAN); px(ex + 6, ey + 1, 2, 1, CYAN); }
    else { px(ex + 1, ey, 3, 2, CYAN); px(ex + 6, ey, 2, 2, CYAN); px(ex + 2, ey, 1, 1, CYAN_L); px(ex + 7, ey, 1, 1, CYAN_L); }
  }, { tip: false });
}

const BONE: Ramp = ['#ece4cc', '#b9ae92', '#776c5c'], BONE_D: Ramp = ['#b9ae92', '#776c5c', '#4c443e'], HELM: Ramp = ['#8d939f', '#5d626e', '#3a3e49'], RUST: Ramp = ['#b8713c', '#7e4a2c', '#4a2818'], RAG: Ramp = ['#5c4456', '#3c2c3c', '#261c2a'];
const SMOKE = '#5a6080', PIT = '#15111f';
const SKULL = ['..hhhhh...', '.hiiiiij..', 'hiiiiiiijj', 'jjjjjjjjjj', '.BBBBBBb..', '.BkkBkkb..', '.BkcBkcb..', '.bBBkBBb..', '..BkBkB...'];

/** 骷髅兵: draws the rusty sword up over its shoulder, steps in and cuts down. */
export function drawSkeleton(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.skeleton.attacks.slash, b = breathe(e);
  let arm = 0.6, lean = jolt(e, 5), L = gait(e, 9, 5, 2), jaw = 0;
  if (s === 'wind') { const k = part(e, A.wind * 0.8); arm = 0.6 - 2.75 * k; lean = -3 * k; L = stance(2 + 2 * k, 4); jaw = 1; }
  if (s === 'slash') { const k = part(e, A.hitAt ?? 0.04); arm = -2.15 + 2.3 * k; lean = 9 * k; L = stance(4 + 9 * k, 7); jaw = 2; }
  if (s === 'recover') { const k = part(e, A.recover); arm = 0.15 + 0.45 * k; lean = 9 * (1 - k); L = stance(13 - 10 * k, 7 - 5 * k); }
  if (s === 'hurt') arm = 0.6 - 1.4 * (1 - part(e, 0.4)); if (s === 'air' || s === 'down' || s === 'dead') { arm = 0.2 + 1.2 * part(e, 0.4); L = stance(4, 1); jaw = 1; }
  const y0 = L.dip - b.up, bx = Math.round(lean * 0.5), sw = trail(e);
  mob(e, sx, sy, false, () => {
    leg(-2, -14 + L.dip, -3 + L.legB, L.liftB, 2, BONE_D, BONE_D);
    // the far arm, hanging
    limb(bx + 3, y0 - 25, bx + 5 - lean * 0.2, y0 - 19, 2, 2, BONE_D); limb(bx + 5 - lean * 0.2, y0 - 19, bx + 7 - lean * 0.4, y0 - 13 - b.late, 2, 1, BONE_D);
    // a strip of old cloth at the hips; pelvis, spine, ribs over the dark inside
    limb(-3, -14 + L.dip, -5 - sw * 0.7, -7, 4, 2, RAG); px(-4, -15 + L.dip, 8, 3, BONE[1]); px(-4, -15 + L.dip, 5, 1, BONE[0]); px(-1, -13 + L.dip, 3, 1, PIT);
    limb(bx, y0 - 26, 0, -14 + L.dip, 2, 2, BONE_D);
    // three ribs far enough apart that the night shows between them past the ink line, one flat colour too (BACKLOG 183c)
    for (let i = 0; i < 3; i++) { const w = [6, 7, 5][i], y = y0 - 28 + i * 5; px(bx - w, y, w * 2, 1, BONE[1]); px(bx - w, y, 5, 1, BONE[0]); px(bx - w, y + 1, 1, 1, BONE[1]); px(bx + w - 1, y + 1, 1, 1, BONE[2]); }
    leg(2, -14 + L.dip, 3 + L.legA, L.liftA, 2, BONE, BONE); px(-4, -13 + L.dip, 7, 1, RAG[1]);
    // skull in an old iron cap
    const hx = Math.round(lean) - 4, hy = y0 - 38; px(hx + 2, hy + 9 + jaw, 5, 1, BONE[1]); px(hx + 3, hy + 8 + jaw, 3, 1, PIT); px(hx + 3, hy + 10, 2, 2, BONE[2]);
    bitmap(hx, hy, SKULL, { h: HELM[0], i: HELM[1], j: HELM[2], B: BONE[0], b: BONE[1], k: PIT, c: CYAN });
    // the sword arm: shoulder guard, two bones, the rusty blade with bites out of its edge
    const x = bx - 1 + lean * 0.25, y = y0 - 24, [ex, ey] = at(x, y, arm + 0.35, 5), [hx2, hy2] = at(ex, ey, arm - 0.2, 5);
    limb(x, y, ex, ey, 2, 2, BONE); limb(ex, ey, hx2, hy2, 2, 2, BONE); dome(x, y - 1, 3, 2, HELM);
    rod(hx2, hy2, arm, 2, 28, 4, 2, RUST); rod(hx2, hy2, arm, 24, 29, 2, 1, RUST); for (const d of [9, 16, 21]) { const [u, v] = at(hx2, hy2, arm, d); px(u, v, 2, 1, RUST[2]); } rod(hx2, hy2, arm + Math.PI / 2, -3, 3, 2, 2, HELM); rod(hx2, hy2, arm, -3, 1, 2, 2, RAG);
  }, { over: () => { if (loose(e)) for (const [x, y, k] of [[-8, y0 - 13, 0], [bx - 9, y0 - 24, 1.7], [bx + 8, y0 - 18, 3.1]]) { const f = (e.anim * 1.2 + k) % 1; puff(x + Math.sin((e.anim + k) * 4) * 2, y - f * 9, 4 - 2 * f, SMOKE, 0.85 * (1 - f)); } } });
}

const FIRE: Ramp = ['#ee7a3c', '#b8452a', '#74261c'], FLAME = '#ffb347', IRON_B: Ramp = ['#59607a', '#282c3c', '#14161f'], ROPE = '#a07c4c';
const IMP_HEAD = ['r..........r.', 'Rr........Rr.', '.Rr......Rr..', '..RRRRRRRRr..', '.RRRRRRRRRrd.', 'RRRooRRRoorrd', 'RRRokRRRokrrd', '.RRRRRRRRRrd.', '.rRwkwkwkwrd.', '..rrkkkkkrd..', '...ddddddd...'];

/** 炸弹小鬼: the bomb hugged to its belly; lifted over its head to throw it or bring it down at its feet; empty hands for a moment after. */
export function drawImp(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.imp.attacks, b = breathe(e), L = gait(e, 14, 4, 3), lit = Math.floor(e.anim * 9) % 3, t = e.anim;
  let lean = jolt(e, 4), up = 0, bx = 5, by = -8 - b.late, bomb = true, legs = L; const after = (w: number): number => clamp((e.st - w) / 0.25, 0, 1);
  if (s === 'throw' || s === 'smash') {
    const A = s === 'throw' ? M.throw : M.smash, k = part(e, A.wind * 0.7); legs = stance(2, 3); up = Math.round(2 * k); bx = 5 - (s === 'throw' ? 9 : 5) * k; by = -8 - 23 * k; lean = -3 * k;
    if (e.hitDone) { const r = after(A.wind); bomb = false; up = 0; lean = 5 * (1 - r); bx = 12 - 6 * r; by = (s === 'throw' ? -17 : -5) + (s === 'throw' ? 7 : -3) * r; }
  }
  if (e.dead) bomb = false;
  const y0 = L.dip - b.up - up, cx = Math.round(lean * 0.4);
  mob(e, sx, sy, false, () => {
    // tail with a flame at its end, hooved legs, the little round belly glowing from inside
    const sw = trail(e, 4); const lie = s === 'down' || (e.dead && e.z <= 0) ? part(e, 0.1) : s === 'getup' ? 1 - part(e, 0.25) : 0, u = (a: number, b: number): number => a + (b - a) * lie; // on its back the tail runs out along the floor past its feet, not into it
    limb(-4, y0 - 6, u(-9 - sw, -7), y0 + u(-5, 1), 2, 1, FIRE); limb(u(-9 - sw, -7), y0 + u(-5, 1), u(-11 - sw, -6), y0 + u(-9, 6), 1, 1, FIRE); px(u(-12 - sw, -8), y0 + u(-12 - lit % 2, 6), 3, 3, LAMP_ORANGE); px(u(-11 - sw, -7), y0 + u(-11, 7), 1, 2, FLAME);
    leg(-2, -6 + L.dip - up, -3 + legs.legB, legs.liftB, 2, [FIRE[1], FIRE[2], FIRE[2]], [FIRE[2], FIRE[2], IRON_B[2]]);
    limb(cx + 3, y0 - 11, bx + 2, by + (bomb ? 1 : 0), 2, 2, [FIRE[1], FIRE[2], FIRE[2]]);
    dome(cx, y0 - 8, 5, 5, FIRE); dome(cx + 1, y0 - 7, 3, 3, [FLAME, LAMP_ORANGE, FIRE[0]]);
    leg(2, -6 + L.dip - up, 2 + legs.legA, legs.liftA, 2, FIRE, [FIRE[1], FIRE[2], IRON_B[2]]);
    // head: horns, a crest of fire, a wide toothy grin
    const hx = Math.round(lean * 0.8) - 6, hy = y0 - 25; for (let i = 0; i < 4; i++) { const h = [1, 3, 2, 1][(i + lit) % 4]; limb(hx + 4 + i, hy + 4, hx + 3 + i - sw * 0.3, hy + 2 - h, 1, 1, [FLAME, LAMP_ORANGE, FIRE[0]]); }
    bitmap(hx, hy, IMP_HEAD, { R: FIRE[0], r: FIRE[1], d: FIRE[2], o: FLAME, k: '#2a0f12', w: '#ece4cc' }); px(cx - 3, y0 - 15, 7, 3, FIRE[1]); px(cx - 3, y0 - 13, 7, 1, FIRE[2]);
    if (bomb) { dome(bx, by, 4, 4, IRON_B); px(bx - 2, by - 3, 2, 1, '#8c94b0'); px(bx, by - 6, 2, 2, IRON_B[1]); limb(bx + 1, by - 7, bx + 3, by - 9, 1, 1, [ROPE, ROPE, ROPE]); }
    limb(cx - 3, y0 - 11, (cx - 3 + bx) / 2 - 2, (y0 - 11 + by) / 2 + (up ? 0 : 3), 2, 2, FIRE); limb((cx - 3 + bx) / 2 - 2, (y0 - 11 + by) / 2 + (up ? 0 : 3), bx - 2, by + (bomb ? 2 : 0), 2, 2, FIRE); px(bx - 3, by + (bomb ? 2 : -1), 3, 2, FIRE[0]);
  }, { pivot: 9, over: () => { if (bomb && loose(e)) { const f = fxRandom() < 0.7; px(bx + 3, by - 11, 2, 2, LAMP_ORANGE); if (f) { px(bx + 3, by - 12, 1, 1, FLAME); px(bx + 5, by - 10 - Math.round(t * 20) % 3, 1, 1, FLAME); } } } });
}
