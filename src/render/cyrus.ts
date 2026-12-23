// 赛勒斯, boss form (docs/ART.md 首领·赛勒斯 M4 一段, BACKLOG 109; redrawn for M6, BACKLOG 178): a tall thin archmage about
// 62 tall in a robe of star charts; one half of his face, hair and beard old and white, the other young and dark; a
// hourglass engine about 40 px tall floating behind him, a little up (the weak spot: its frame from 30 px behind his middle;
// a figure of its own, so it can turn right over). His spells' light is 星塔蓝 touched with 奇术紫 (never starlight white,
// never cold cyan). The robe's rips follow the HP he has lost, so they close again when 倒转 winds his wounds back. 倒转: the
// hourglass turns right over through the wind-up, the sand flowing up; interrupted, it jams askew and the sand spills on
// the floor. Giving up: sitting in a heap of spilt sand, the engine cracked on the floor beside him. Also the boss room's
// wall (docs/ART.md 第二章的房间·星塔: a huge astronomical clock, its hands hanging on the wall) and the clock hands falling
// on 时针's spots. Faces right; mirrored by the caller.
import { ROOM } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove, bossWarning } from '../logic/boss';
import { bossId, bossRoom } from '../logic/rooms';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { bitmap, follow, INK_LINE, limb, type Ramp } from './figure';
import { bootAt, bossFigure, breath, flashing, hull, LATE, lightOn, poly, RISE, spotRamp, steps, tatters, type Steps, STAND } from './bossFigure';

const ROBE: Ramp = ['#4a5390', '#2e3668', '#1c2146'], MANTLE: Ramp = ['#6a78b8', '#424c86', '#2a3160'], CHART = '#8d9ad8', TRIM: Ramp = ['#b89a5a', '#8a7040', '#584626'];
const SKIN: Ramp = ['#e0b08a', '#b88462', '#7c5140'], OLD_SKIN: Ramp = ['#d8c4b4', '#ab9486', '#7c5140'], OLD: Ramp = ['#e4e0d4', '#b4afa6', '#7d7a80'], YOUNG: Ramp = ['#54444a', '#32262c', '#1c1519'];
/** The engine's glass, its sand (raging: 奇术紫), and a crack. */
const GLASS: Ramp = ['#7d8cd0', '#3a4470', '#262c50'], SAND: Ramp = ['#c4b080', '#9b8a62', TRIM[2]], VIOLET: Ramp = ['#b894ff', '#9b6bff', '#6440b0'];
/** 星塔蓝 and 奇术紫 (docs/ART.md 赛勒斯: his spells' light). */
const TOWER = '#5a6cc0', ARCANE = '#9b6bff';

/** Hourglass turn (0 upright → 1 upside down), jammed askew, the hand raised (0–1), the clock hand call (0–1), arms wide (0–1; under 0: the near hand held up before his chest), the far one alone (0–1), lean, crouch, a breath's rise, legs, sitting, the engine's glow. */
interface Pose { turn: number; jam: boolean; hand: number; call: number; wide: number; far: number; lean: number; crouch: number; up: number; legs: Steps; sit: boolean; glow: number }

function pose(e: Mon): Pose {
  const f = breath(e), p: Pose = { turn: 0, jam: false, hand: 0, call: 0, wide: 0, far: 0, lean: 0, crouch: 0, up: RISE[f], legs: STAND, sit: false, glow: 0 };
  const A = bossMove(e), s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s !== 'idle') p.up = 0;
  if (s === 'walk') { p.legs = steps(e.anim * 5, 6, 2); p.crouch = p.legs.dip; p.lean = 2; }
  if (s === 'wind' && A?.do === 'orb') { p.hand = Math.min(1, k * 1.5); p.glow = k; p.lean = -2 * k; }
  if (s === 'recover' && A?.do === 'orb') { p.hand = clamp(1 - e.st / 0.3, 0, 1); p.lean = 4 * p.hand; }
  if ((s === 'wind' || s === 'act') && A?.do === 'marks') { p.call = s === 'act' ? 1 : Math.min(1, k * 1.5); p.lean = s === 'act' ? 3 : -3 * k; }
  if (s === 'wind' && A?.do === 'rewind') { p.turn = k; p.glow = k; p.far = Math.min(1, k * 4); p.wide = -p.far; p.lean = 2; } // the near arm stays clear of the hourglass that is to be struck
  if (s === 'wind' && A?.do === 'ring') { p.crouch = 6 * k; p.glow = k; p.wide = -Math.min(1, k * 2); p.lean = 2 * k; }
  if ((s === 'act' || s === 'recover') && A?.do === 'ring') p.wide = s === 'act' ? 1 : clamp(1 - e.st / 0.5, 0, 1);
  if (s === 'flinch') p.lean = -5;
  if (s === 'interrupted') { p.crouch = 6; p.lean = -7; if (A?.do === 'rewind') p.jam = true; }
  if (s === 'dead' && e.end !== 'shatter') p.sit = true;
  return p;
}

/** Robe rips: one for every eighth of the HP lost (they close as 倒转 winds the wounds back). */
const rips = (e: Mon): number => (e.dead ? 0 : Math.floor(8 * (1 - clamp(e.hp / (e.maxHp || 1), 0, 1))));

/** Whose picture the engine is (he has one of his own in the same frame). */
const engines = new WeakMap<Mon, object>();
/** The hourglass engine (weak spot) centred at (0, 0) of the figure: a frame in the weak-spot colours, two glass bulbs, the sand between them, a gear on its side. */
function hourglass(c: Ramp, sand: Ramp, lit: boolean, q: Pose, cracked: boolean): void {
  const G: Ramp = lit ? c : GLASS; if (lit) c = spotRamp(null); // flashing, the glass is what lights up
  for (let j = -16; j <= 16; j++) { const w = Math.abs(j) < 2 ? 1 : Math.min(8, Math.round((Math.abs(j) - 1) * 0.85)); px(-w, j, w * 2 + 1, 1, G[2]); px(-w, j, Math.min(2, w), 1, G[0]); if (w > 4) px(w - 3, j, 2, 1, G[1]); }
  if (!lit) { // the sand: mostly in the bottom bulb; while it turns, it runs up (the bulbs swap as it turns over)
    const top = q.jam || cracked ? 0.3 : 0.3 + 0.5 * q.turn, fill = (j: number, w: number): void => { px(-w, j, w * 2 + 1, 1, sand[1]); px(-w, j, Math.min(2, w), 1, sand[0]); if (w > 2) px(w - 1, j, 2, 1, sand[2]); };
    for (let j = 2; j < 2 + 14 * top; j++) fill(-j, Math.min(7, Math.round(j * 0.8) - 1));
    for (let j = 16 - Math.round(12 * (1 - top)); j <= 16; j++) fill(j, Math.min(7, Math.round(j * 0.8) - 1));
    if (!q.jam && !cracked) px(0, -3, 1, 16, sand[1]); // the stream through the waist
  }
  for (const s of [-1, 1]) { px(-12, s < 0 ? -20 : 17, 25, 4, c[1]); px(-12, s < 0 ? -20 : 17, 25, 1, c[0]); px(-12, s < 0 ? -17 : 20, 25, 1, c[2]); px(-5, s < 0 ? -22 : 21, 11, 2, c[1]); }
  px(-11, -16, 3, 33, c[1]); px(-11, -16, 1, 33, c[0]); px(9, -16, 3, 33, c[1]); px(11, -16, 1, 33, c[2]); for (const y of [-9, 7]) { px(-12, y, 5, 3, c[2]); px(8, y, 5, 3, c[2]); }
  // the toothed ring round the waist
  px(-13, -2, 6, 5, c[2]); px(-12, -1, 4, 3, c[0]); px(8, -2, 6, 5, c[2]); px(9, -1, 4, 3, c[0]);
  if (cracked) for (const [x, y, w, h] of [[-3, -14, 1, 4], [-2, -10, 3, 1], [1, -9, 1, 4], [4, 5, 1, 5], [2, 10, 3, 1], [-4, 7, 1, 4]]) px(x, y, w, h, INK_LINE);
}
function engine(e: Mon, x: number, y: number, q: Pose): void {
  let of = engines.get(e); if (!of) engines.set(e, of = {});
  const lit = flashing(e), c = q.sit ? TRIM : spotRamp(e), a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual
  g.save(); g.translate(Math.round(x), Math.round(y));
  bossFigure(e, () => { g.rotate(q.sit ? Math.PI / 2 + 0.12 : q.jam ? 0.5 : q.turn * Math.PI); hourglass(c, e.phase === 2 && !q.sit ? VIOLET : SAND, lit, q, q.sit); }, INK_LINE, of);
  if (q.glow > 0 && !lit) lightOn(e, 0, 0, 10 + 6 * q.glow, 14 + 10 * q.glow, q.turn > 0 ? ARCANE : TOWER, 0.15 + 0.35 * q.glow, of);
  g.restore(); g.globalAlpha = a0;
}

/** The head: swept back and long at the nape on the old side, dark and full on the young one, the beard parted in two colours down the middle. */
const HEAD: readonly string[] = [
  '.....AAABBdd......', '...AAAABBddeed....', '..AABBBBdddeeed...', '.AABBBBBddeeddee..', '.ABBCOOOSSSSdee...', '.ABBCOOOSSSSSde...', 'ABBCAAAoSkkkkSe...', 'ABBCokmoSSkmSSe...', 'ABBCoooSSSSSSS....',
  'ABBBCoooSSSSSs....', 'ABBBCCooSSccS.....', 'AABBAAAAddddde....', '.ABBAABBddeede....', '.ABBAABBddeee.....', '..ABAABBddeee.....', '..AB.ABBddee......', '...A.AABBdee......', '......ABBde.......', '......ABBde.......', '.......ABe........', '.......AB.........',
];
function head(x: number, y: number): void {
  bitmap(x - 8, y, HEAD, { A: OLD[0], B: OLD[1], C: OLD[2], O: OLD_SKIN[0], o: OLD_SKIN[1], d: YOUNG[0], e: YOUNG[1], S: SKIN[0], s: SKIN[1], c: SKIN[2], k: YOUNG[2], m: INK_LINE });
}
/** A wide sleeve from the shoulder to the hand, its mouth hanging `drop` px, the hand showing `fingers` up or ahead. */
function sleeve(x0: number, y0: number, x1: number, y1: number, drop: number, c: Ramp, near: boolean): void {
  limb(x0, y0, x1, y1, 7, 7, c); poly([[x1 - 7, y1], [x1 + 2, y1 - 2], [x1 + 1, y1 + drop], [x1 - 5, y1 + drop + 2]], c[1]); limb(x1 + 1, y1 - 3, x1 + 1, y1 + drop, 2, 2, [TRIM[1], TRIM[1], TRIM[2]]); if (near) px(x1 - 4, y1 + 2, 1, drop, c[2]);
}
const hand = (x: number, y: number, up: boolean): void => { x = Math.round(x); y = Math.round(y); if (up) { px(x - 2, y - 3, 4, 5, SKIN[1]); px(x - 2, y - 5, 1, 3, SKIN[0]); px(x, y - 6, 1, 4, SKIN[0]); px(x + 2, y - 4, 1, 3, SKIN[0]); } else { px(x - 1, y - 2, 5, 4, SKIN[1]); px(x - 1, y - 2, 5, 1, SKIN[0]); } };
/** Star charts stitched on the skirt: [from, to] pairs of a constellation, and lone stars. */
const LINES = [[-7, -31, -2, -24], [-2, -24, -6, -15], [5, -30, 8, -21], [8, -21, 3, -13], [3, -13, 9, -8]] as const, STARS = [[-7, -31], [-2, -24], [-6, -15], [5, -30], [8, -21], [3, -13], [9, -8], [-9, -8]] as const;

/** 赛勒斯 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawCyrus(e: Mon): void {
  const B = W.D.bosses.cyrus, [wx, wy] = B.weak, q = pose(e);
  if (q.sit) { sitting(e, wx, q); return; }
  const c = Math.round(q.crouch), bx = Math.round(q.lean * 0.5), by = c - q.up, sway = clamp(follow(e, e.vx * e.face, 0).x / 12, -3, 5) + Math.sin(e.anim * 1.7) * 1, late = LATE[breath(e)], hem = -5 - by;
  // the palm is where the orb leaves (bosses.json orb `muzzle`: 24 ahead, 36 up)
  const [mx, mz] = B.attacks.orb.muzzle!, tx = 14 + (mx - 16) * q.hand, ty = (-26 + by) * (1 - q.hand) - mz * q.hand;
  engine(e, wx, -wy + Math.round(Math.sin(e.anim * 2) * 2), q); // behind him, a little up
  bossFigure(e, (pix) => {
    // the back of the robe trailing, the toes of his boots
    hull([[-34, -8, 4], [-16, -13 - sway * 0.6, 4], [hem, -18 - sway, 2]], [ROBE[1], ROBE[2], ROBE[2]], bx, by, 1, 0.5); tatters(bx - 18 - sway, bx, by + hem, [2, 4, 3, 4], sway * 0.4, [ROBE[1], ROBE[2], ROBE[2]]);
    bootAt(-3 + q.legs.legB, -q.legs.liftB, 6, YOUNG); bootAt(6 + q.legs.legA, -q.legs.liftA, 6, YOUNG);
    // the far arm: called up to the clock, flung wide, or folded into its sleeve
    if (q.call > 0) { const u = q.call; sleeve(bx + 6, by - 46, bx + 11 + 3 * u, by - 40 - 28 * u, 8, [ROBE[1], ROBE[2], ROBE[2]], false); hand(bx + 12 + 3 * u, by - 43 - 28 * u, true); }
    else if (q.wide > 0 || q.far > 0) { const n = Math.max(q.wide, q.far); sleeve(bx + 6, by - 46, bx + 9 + 13 * n, by - 38 - 16 * n, 9, [ROBE[1], ROBE[2], ROBE[2]], false); hand(bx + 11 + 13 * n, by - 40 - 16 * n, true); }
    // the robe: narrow shoulders, a high sash, the skirt to the floor
    hull([[-50, -6, 6], [-46, -9, 9], [-38, -8, 8], [-32, -7, 7], [-18, -10, 10], [hem, -14 - sway * 0.5, 13]], ROBE, bx, by, 2, 0.32); tatters(bx - 14 - sway * 0.5, bx + 13, by + hem, [2, 3, 2, 3, 2, 3], sway * 0.3, ROBE);
    for (const [x, y] of [[-4, -30], [1, -29], [5, -26]]) limb(bx + x, by + y, bx + x * 1.7, by + hem, 1, 1, [ROBE[2], ROBE[2], ROBE[2]]);
    const at = (x: number, y: number): [number, number] => [bx + x, by + Math.min(y, hem - 1)];
    for (const [a, b, u, v] of LINES) limb(...at(a, b), ...at(u, v), 1, 1, [TOWER, TOWER, TOWER]);
    for (const [x, y] of STARS) { const [u, v] = at(x, y); px(u - 1, v, 3, 1, CHART); px(u, v - 1, 1, 3, CHART); }
    px(bx + 1, by - 48, 2, 15, TRIM[1]); px(bx + 1, by - 48, 1, 15, TRIM[0]); px(bx - 8, by - 34, 16, 3, TRIM[1]); px(bx - 8, by - 34, 11, 1, TRIM[0]); limb(bx - 1, by - 31, bx - 2 - sway * 0.4, by - 17, 2, 2, TRIM); limb(bx + 2, by - 31, bx + 2 - sway * 0.4, by - 21, 2, 2, TRIM);
    for (let i = 0; i < rips(e); i++) { const x = bx - 10 + ((i * 7) % 18), y = by - 28 + ((i * 5) % 19); px(x, y, 5, 1, MANTLE[0]); px(x, y + 1, 5, 2, INK_LINE); px(x + 2, y + 3, 2, 2, INK_LINE); }
    // the mantle with a standing collar
    hull([[-52, -6, 5], [-48, -11, 10], [-43, -13, 12], [-41, -12, 11]], MANTLE, bx, by, 2, 0.3); for (let i = 0; i < 6; i++) px(bx - 11 + i * 4, by - 42, 2, 1, TRIM[i > 3 ? 1 : 0]); limb(bx - 6, by - 50, bx - 9, by - 58, 4, 2, MANTLE);
    pix.cloth = false; head(bx + 2 + Math.round(q.lean * 0.2), by - 65 + (q.call > 0 ? -1 : 0)); pix.cloth = true;
    // the near arm: raised for 星弹 (the orb gathers in his palm), flung wide or drawn in, or the hand in front of him
    const n = q.wide;
    if (q.hand > 0) { sleeve(bx - 6, by - 44, tx - 3, ty + 1, 9, ROBE, true); pix.cloth = false; hand(tx, ty, false); }
    else if (n > 0) { sleeve(bx - 6, by - 44, bx - 8 - 11 * n, by - 34 - 20 * n, 9, ROBE, true); pix.cloth = false; hand(bx - 9 - 11 * n, by - 37 - 20 * n, true); }
    else if (n < 0) { sleeve(bx - 6, by - 44, bx + 9, by - 34, 8, ROBE, true); pix.cloth = false; hand(bx + 11, by - 36, true); }
    else { sleeve(bx - 6, by - 44, bx + 6 - sway * 0.4, by - 29 - late, 9, ROBE, true); pix.cloth = false; hand(bx + 8 - sway * 0.4, by - 29 - late, false); }
  });
  if (q.hand > 0 && !tinted()) { // the light in his palm is a shot building up, drawn over him
    const a0 = g.globalAlpha, r = 2 + 3 * q.hand; g.globalAlpha = a0 * (0.4 + 0.6 * q.hand); ell(tx + 2, ty, r, r, TOWER); ell(tx + 2, ty, r - 2, r - 2, ARCANE); g.globalAlpha = a0;
  }
}

/** Sitting in his spilt sand, the robe spread, the engine cracked on the floor behind him. */
function sitting(e: Mon, wx: number, q: Pose): void {
  engine(e, wx - 4, -13, q);
  bossFigure(e, (pix) => {
    const heap = (x: number, y: number, rx: number, ry: number): void => { for (let j = 0; j < ry; j++) { const w = Math.round(rx * Math.sqrt((j + 1) / ry)); px(x - w, y - ry + j, w * 2, 1, SAND[1]); px(x - w, y - ry + j, Math.max(1, w >> 1), 1, SAND[0]); px(x + w - (w >> 1), y - ry + j, w >> 1, 1, SAND[2]); if (j & 1) px(x + w - (w >> 1) - 2, y - ry + j, 1, 1, SAND[2]); } };
    heap(-10, 1, 32, 6); heap(12, 1, 16, 4);
    // the robe spread round him, one knee up
    hull([[-33, -7, 6], [-28, -10, 8], [-16, -11, 9], [-6, -15, 16], [-1, -18, 20]], ROBE, 0, 0, 2, 0.35); limb(-1, -9, 11, -17, 9, 8, ROBE); limb(11, -17, 15, -4, 8, 7, ROBE); bootAt(17, 0, 6, YOUNG);
    for (const [x, y] of [[-9, -6], [-4, -11], [3, -5], [12, -12]] as const) { px(x - 1, y, 3, 1, CHART); px(x, y - 1, 1, 3, CHART); }
    px(1, -32, 2, 16, TRIM[1]); px(-10, -18, 17, 2, TRIM[1]);
    hull([[-37, -5, 5], [-33, -11, 9], [-28, -13, 11], [-26, -12, 10]], MANTLE, 0, 0, 2, 0.3); for (let i = 0; i < 6; i++) px(-11 + i * 4, -27, 2, 1, TRIM[1]);
    pix.cloth = false; head(4, -48); pix.cloth = true; // bowed
    sleeve(-6, -29, 9, -20, 5, ROBE, true); pix.cloth = false; hand(12, -20, false); // a hand on his knee
  });
}

/** Dark stone and brass of the tower (docs/ART.md 第二章的房间·星塔). */
const STONE = '#1e2036', STONE_L = '#2c2f4c', BRASS = '#8a744a', BRASS_L = '#b09660', FACE = '#141628';
/** The clock's centre (world x): the middle of the first screen, where 赛勒斯 lands in front of it. */
const CLOCK_X = 330;

/**
 * 星塔's boss room (docs/ART.md 第二章的房间·星塔): one wall is a huge astronomical clock, its hour and minute hands clear
 * to see, rings of star-chart lines on the floor in front of it. Drawn behind everyone.
 */
export function drawClockWall(cam: number): void {
  if (bossId() !== 'cyrus' || !bossRoom() || game.dojo) return;
  const y = ROOM.top - 1, cx = Math.round(CLOCK_X - cam), cy = y - 70, r = 62;
  ell(cx, cy, r + 8, r + 8, STONE_L); ell(cx, cy, r + 4, r + 4, BRASS); ell(cx, cy, r, r, FACE);
  ell(cx, cy, r * 0.62, r * 0.62, STONE); ell(cx, cy, r * 0.58, r * 0.58, FACE);
  // twelve brass marks and the zodiac ring's ticks
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; px(cx + Math.cos(a) * (r - 7) - 1, cy + Math.sin(a) * (r - 7) - 1, 3, 3, BRASS_L); }
  for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18; px(cx + Math.cos(a) * (r * 0.6), cy + Math.sin(a) * (r * 0.6), 1, 1, BRASS); }
  // the hands, turning slowly (the hour hand is what falls on the hero's spots)
  const hand = (len: number, wdt: number, a: number, col: string): void => { g.save(); g.translate(cx, cy); g.rotate(a); px(-wdt / 2, -len, wdt, len, col); px(-wdt, -len, wdt * 2, 3, col); g.restore(); };
  hand(r * 0.85, 2, game.atime * 0.05, BRASS_L); hand(r * 0.55, 4, -0.9 + game.atime * 0.004, BRASS);
  ell(cx, cy, 4, 4, BRASS_L);
  // star-chart rings on the floor in front of it
  g.strokeStyle = '#3a4070'; g.lineWidth = 1;
  for (const rr of [70, 120]) { g.beginPath(); g.ellipse(cx, (ROOM.top + ROOM.bot) / 2, rr, rr * 0.22, 0, 0, Math.PI * 2); g.stroke(); }
}

/** 时针: an hour hand falling onto each of the spots still to go off (it lands as the spot goes off). */
export function drawFallingHands(cam: number): void {
  const b = game.boss; if (!b || b.bid !== 'cyrus' || bossMove(b)?.do !== 'marks') return;
  const w = bossWarning(b); if (!w || !('marks' in w)) return;
  for (const m of w.marks) {
    if (m.k < 0.4) continue;
    const t = (m.k - 0.4) / 0.6, x = Math.round(m.z.x - cam), y = m.z.y - (1 - t) * 140;
    px(x - 2, y - 30, 4, 30, BRASS); px(x - 4, y - 30, 8, 3, BRASS_L); px(x - 1, y - 2, 2, 2, BRASS_L);
  }
}
