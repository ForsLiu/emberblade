// “火桶”巴克, boss form (docs/ART.md 首领·“火桶”巴克, BACKLOG 29; redrawn for M6, BACKLOG 177): a huge bandit chief in an iron
// bucket helmet with two eye slits, a powder keg with a lit fuse strapped to his back (the weak spot is the iron hoop with
// the star core in it), a giant wooden mallet drawn 96 px long with the arm (bosses.json parts.木槌), a red bandana, patched
// leather armour and a string of fist-sized kegs on his belt (the ones he throws). Fuse sparks and blasts are lamp orange.
// When he gives up he kneels with the mallet on the floor and both hands up; then he runs off hugging the keg. Faces right;
// mirrored by the caller for face −1. Also the thrown kegs (logic/projectiles.ts lobKegs).
import { LAMP_ORANGE } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import type { BombProj, Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { BOSS_FRAME, bitmap, figure, follow, limb, tone, WARM_LINE, type Ramp } from './figure';
import { bossFigure, bossLeg, breath, core, dome, hull, kneeling, LATE, RISE, STAND, steps, type Steps } from './bossFigure';

/** His colours: patched leather, the red bandana, the iron of the bucket and hoops, the wood of mallet and kegs. */
const HIDE: Ramp = ['#b87c48', '#8a5630', '#54321e'], HIDE_D: Ramp = ['#8a5630', '#54321e', '#3a2018'], PATCH: Ramp = ['#8a7050', '#67523c', '#54321e'], RED: Ramp = ['#ee4a3a', '#d92b2b', '#7c1a22'];
const IRON: Ramp = ['#a4a8b2', '#6e727e', '#42454f'], WOOD: Ramp = ['#a87c4c', '#7a5634', '#4c3420'], SKIN: Ramp = ['#cf966a', '#a8724e', '#6e4434'], BOOT: Ramp = ['#54321e', '#3a2018', '#2a1610'];
const STITCH = '#c8b48a', SLIT = '#1a0c10';

/** Pose: mallet angle (0 forward, negative up), body lean, crouch, legs, a breath's rise, the throwing arm raised (0–1, kegs in hand), and the yield / flee poses. */
interface Pose { a: number; lean: number; crouch: number; legs: Steps; up: number; late: number; toss: number; kegs: number; kneel: boolean; flee: boolean; fuse: number }
/** How far back 抡槌 hauls the mallet. */
const HAUL = -2.75;
function pose(e: Mon): Pose {
  const f = breath(e), p: Pose = { a: -2.3 + LATE[f] * 0.03, lean: 0, crouch: 0, legs: STAND, up: RISE[f], late: LATE[f], toss: 0, kegs: 0, kneel: false, flee: false, fuse: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s !== 'idle') { p.up = 0; p.late = 0; }
  if (s === 'walk') { p.legs = steps(e.anim * 5, 9, 4); p.crouch = p.legs.dip; }
  if (s === 'wind') p.legs = { ...STAND, legA: 4, legB: -5 };
  // 抡槌: the mallet hauled far back behind him, then over his head and down in front
  if (s === 'wind' && mv === 'maul') { p.a = -2.3 + (HAUL + 2.3) * Math.min(1, k * 1.5); p.lean = -8 * k; p.crouch = 3 * k; }
  if (s === 'act' && mv === 'maul') { p.a = HAUL + clamp(e.st / 0.06, 0, 1) * (0.35 - HAUL); p.lean = 6; p.crouch = 4; p.legs = { ...STAND, legA: 9, legB: -7 }; }
  // 扔火桶 / 连环火桶: a keg (three) unhooked from the belt and raised behind the head
  if (s === 'wind' && (mv === 'keg' || mv === 'kegs3')) { p.toss = k; p.kegs = mv === 'kegs3' ? 3 : 1; p.a = 0.15; p.lean = -3 * k; }
  // 火桶落地: crouch with the fuse on the back keg lit, jump, the mallet raised; the ring goes off as he lands
  if (s === 'wind' && mv === 'bigkeg') { p.fuse = 1; p.a = -Math.PI / 2 - 0.3; p.crouch = e.z > 0 ? -2 : 5 * k; if (e.z > 0) p.legs = { legA: 5, legB: -5, liftA: 6, liftB: 3, dip: 0 }; }
  if (s === 'recover') { p.a = 0.36; p.lean = 5; p.crouch = 3 + (Math.sin(e.anim * 8) > 0 ? 1 : 0); p.legs = { ...STAND, legA: 6, legB: -5 }; }
  if (s === 'flinch') { p.lean = -4; p.legs = { ...STAND, legA: 4, legB: -5 }; }
  if (s === 'interrupted') { p.crouch = 6; p.a = 0.36; p.lean = -7; p.legs = { ...STAND, legA: 8, legB: -6 }; }
  if (s === 'dead' && e.end === 'flee') { p.flee = true; p.legs = steps(e.st * 14, 13, 7); p.lean = 5; }
  else if (s === 'dead' && e.end !== 'shatter' && e.end !== '') { p.kneel = true; p.crouch = W.D.props.kneelDrop; }
  else if (s === 'dead') { p.crouch = Math.min(18, e.st * 20); p.lean = -5; p.a = 0.36 * (1 - Math.min(1, e.st)); }
  return p;
}

/** The big powder keg on his back, its top at y: staves bulging between iron hoops, the middle hoop with the star core in it. */
function backKeg(x: number, y: number): void {
  x = Math.round(x); y = Math.round(y);
  hull([[0, -8, 8], [3, -10, 10], [12, -12, 11], [21, -10, 10], [25, -8, 8]], WOOD, x, y, 2, 0.35);
  for (const s of [-6, -1, 4]) px(x + s, y + 1, 1, 23, WOOD[2]);
  px(x - 7, y, 15, 2, WOOD[2]); for (const [h, w] of [[4, 10], [20, 10]]) { px(x - w, y + h, w * 2, 2, IRON[2]); px(x - w, y + h, w, 1, IRON[1]); }
  px(x - 12, y + 10, 23, 5, IRON[2]); px(x - 12, y + 10, 23, 1, IRON[1]); for (const r of [-10, 8]) px(x + r, y + 12, 1, 1, IRON[0]);
  px(x - 5, y + 8, 10, 9, IRON[2]); px(x - 5, y + 8, 9, 1, IRON[0]); px(x - 5, y + 8, 1, 8, IRON[1]);
  // the fuse: a short cord out of the lid, curling back
  px(x + 1, y - 4, 1, 4, STITCH); px(x + 2, y - 6, 1, 2, STITCH); px(x + 3, y - 7, 1, 1, STITCH);
}
/** What burns on it: the weak spot in the hoop and the fuse's spark, lamp orange (never starlight, docs/ART.md), big while 火桶落地 winds up. */
function kegLight(e: Mon, x: number, y: number, fuse: number): void {
  x = Math.round(x); y = Math.round(y); core(e, x - 3, y + 10, 6, 5);
  if ((e.dead && !e.shade) || tinted()) return;
  const n = Math.floor(game.atime * 16), on = n % 2 === 0, r = fuse ? 3 + (on ? 1 : 0) : 1, a = g.globalAlpha;
  g.globalAlpha = a * 0.35; ell(x + 3, y - 8, r + 3, r + 3, LAMP_ORANGE); g.globalAlpha = a;
  px(x + 3 - r, y - 8, r * 2 + 1, 1, LAMP_ORANGE); px(x + 3, y - 8 - r, 1, r * 2 + 1, LAMP_ORANGE); px(x + 2, y - 9, 3, 3, '#ffb347'); px(x + 3, y - 8, 1, 1, '#ffd9a0');
  if (fuse) for (let i = 0; i < 4; i++) { const f = (game.atime * 5 + i * 0.27) % 1; px(x + 3 + Math.cos(i * 2.1 + n) * 9 * f, y - 8 - 8 * f + 6 * f * f, 1, 1, i % 2 ? '#ffb347' : LAMP_ORANGE); }
}

/** A fist-sized keg (belt, hand, thrown) centred at (x, y). */
export function smallKeg(x: number, y: number): void {
  bitmap(x - 4, y - 5, ['..aabb..', '.aabbbc.', '.iiijjj.', 'aabbbbcc', 'aabbbbcc', 'aabbbbcc', '.iiijjj.', '.aabbbc.', '..bbcc..'], { a: WOOD[0], b: WOOD[1], c: WOOD[2], i: IRON[1], j: IRON[2] });
}

/** The mallet round its grip: a bound handle from −8 back, a head 22 long at the end (82 from the grip); with the arm it reaches about 96 px ahead. */
function mallet(x: number, y: number, a: number): void {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a);
  px(-8, -2, 68, 4, WOOD[1]); px(-8, -2, 68, 1, WOOD[0]); px(-8, 1, 68, 1, WOOD[2]); for (let i = 0; i < 6; i++) px(-4 + i * 3, -2, 1, 4, HIDE_D[2]); px(-10, -3, 3, 6, IRON[1]);
  px(60, -12, 22, 24, WOOD[1]); px(60, -12, 22, 3, WOOD[0]); px(60, 7, 22, 5, WOOD[2]); for (const q of [-6, 0, 4]) px(61, q, 20, 1, WOOD[2]); px(68, -3, 4, 1, WOOD[0]); px(73, 2, 5, 1, WOOD[0]);
  for (const b of [62, 77]) { px(b, -13, 3, 26, IRON[1]); px(b, -13, 3, 4, IRON[0]); px(b + 2, -13, 1, 26, IRON[2]); px(b, 8, 3, 5, IRON[2]); px(b + 1, -5, 1, 1, IRON[0]); px(b + 1, 4, 1, 1, IRON[0]); }
  g.restore();
}

/** The iron bucket upside down over his head, dented, its handle hanging by the jaw. */
const BUCKET: readonly string[] = [
  '....aaaaaaaaaaaaa.....', '...aabbbbbbbbbbbcc....', '...abbbbbbbbbbbbcc....', '...aabbbbbbbbbbbcc....', '..aabbbbbbbbbbbbbcc...', '..ccccccccccccccccc...', '..aabbbbbbbbbbbbbcc...',
  '..aabbbbbbkkkkkkkkc...', '..aabbbbbbkkeekeekc...', '..aabbbcbbbbbbbbbcc...', '..aabbcbbbbbbbbbbcc...', '..aabbbcbbkkkkkkkkc...', '..aabbbbbbkkkkkkkkc...', '..aabbbbbbbbbbbbbcc...', '.aabbbbbbbbbbbbbbbcc..', '.aaaaaaaaaaaaaaabbbc..', '.cccccccccccccccccccc.',
];
/** The bandana's knot and tails, blown back when he runs. */
function tails(x: number, y: number, back: number, t: number): void {
  for (const [n, len] of [[1, 8], [0, 10]] as const) { let sx = x, sy = y; for (let i = 0; i < len; i++) { const a = 1.0 - back + n * 0.35 + Math.sin(t * 3 - i * 0.7 + n) * 0.3; px(sx - 2, sy, 4, 3, n ? RED[2] : RED[1]); px(sx - 2, sy, 3, 1, n ? RED[1] : RED[0]); sx -= Math.cos(a) * 1.8; sy += Math.sin(a) * 1.8; } }
}
const fist = (x: number, y: number): void => { x = Math.round(x); y = Math.round(y); px(x - 4, y - 4, 8, 8, SKIN[1]); px(x - 4, y - 4, 7, 2, SKIN[0]); px(x - 4, y + 3, 8, 1, SKIN[2]); for (const k of [-2, 1]) px(x + k, y - 1, 1, 4, SKIN[2]); };

/** The mallet he let go of, where it lies: he runs off without it (BACKLOG 183c), and it stays for as long as the hero is in this room. */
let left: { x: number; y: number; face: number; at: string } | null = null;
const malletOf = {}, here = (): string => `${game.dungeon}.${game.room}`;
export function drawMalletLeft(cam: number): void {
  if (left && left.at !== here()) left = null;
  if (!left || W.ents.some((e) => e.bid === 'buck' && e.end !== 'flee')) return; // still in his own picture
  g.save(); g.translate(Math.round(left.x - cam), Math.round(left.y)); g.scale(left.face, 1); figure(malletOf, () => mallet(12, -13, 0), WARM_LINE, BOSS_FRAME); g.restore();
}

/** 巴克 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawBuck(e: Mon): void {
  const q = pose(e), c = Math.round(q.crouch), bx = Math.round(q.lean * 0.6), by = c - q.up, lag = follow(e, q.flee ? 150 : e.vx * e.face, e.vz);
  const kx = q.flee ? bx + 19 : bx - 23, ky = q.flee ? by - 46 : by - 53, hx = bx + 3 + Math.round(q.lean * 0.4), hy = by - 68;
  if (!e.dead) left = null; else if (q.kneel && !e.shade) left = { x: e.x, y: e.y, face: e.face, at: here() };
  bossFigure(e, (pix) => {
    // the mallet he dropped lies on the floor in front of him while he kneels (once he runs: drawMalletLeft)
    if (q.kneel) mallet(12, -13, 0);
    const hip = Math.min(-10, -24 + by);
    if (!q.flee) backKeg(kx, ky);
    // the far leg; the far arm: hanging by the belt, or both up when he gives in
    if (q.kneel) kneeling(bx - 4, hip, 11, false, HIDE_D, BOOT); else bossLeg(bx - 7, hip, -9 + q.legs.legB, q.legs.liftB, 11, [HIDE_D[1], HIDE_D[2], HIDE_D[2]], BOOT);
    if (q.kneel) { limb(bx + 11, by - 47, bx + 19, by - 60, 9, 8, HIDE_D); limb(bx + 19, by - 60, bx + 17, by - 72, 8, 7, HIDE_D); fist(bx + 17, by - 76); }
    else if (!q.flee) { limb(bx + 12, by - 46, bx + 20, by - 36, 9, 8, HIDE_D); limb(bx + 20, by - 36, bx + 17, by - 27, 7, 6, HIDE_D); fist(bx + 17, by - 25); }
    if (q.kneel) kneeling(bx + 3, hip, 12, true, HIDE_D, BOOT);
    else { bossLeg(bx + 5, hip, 6 + q.legs.legA, q.legs.liftA, 12, HIDE_D, BOOT); if (!q.legs.liftA) { const px0 = Math.round((bx + 5 + 6 + q.legs.legA) / 2 + 2); px(px0 - 3, -17 + (c >> 1), 6, 5, PATCH[1]); px(px0 - 3, -17 + (c >> 1), 6, 1, STITCH); } }
    // a broad body in patched leather: barrel chest, belly over the belt
    hull([[-55, -13, 12], [-51, -18, 17], [-42, -19, 19], [-32, -18, 20], [-26, -17, 19], [-20, -15, 16]], HIDE, bx, by, 3, 0.3);
    if (!q.kneel) for (let i = 0; i < 5; i++) { const w = i % 2 ? 7 : 5; tone(bx - 16 + i * 7, by - 21, 7, w, i % 2 ? HIDE_D : [HIDE[1], HIDE[2], HIDE_D[2]]); } // a skirt of leather flaps
    tone(bx - 11, by - 48, 10, 9, PATCH); tone(bx + 5, by - 36, 9, 8, PATCH); tone(bx - 14, by - 34, 7, 6, HIDE_D);
    for (let i = 0; i < 5; i++) { px(bx - 12 + i * 2.4, by - 49, 1, 2, STITCH); px(bx + 4, by - 36 + i * 1.7, 2, 1, STITCH); } for (let i = 0; i < 3; i++) px(bx - 13 + i * 2, by - 29, 1, 2, STITCH);
    // the strap that carries the keg, the belt and its string of small kegs
    if (!q.flee) { limb(bx - 14, by - 53, bx + 13, by - 29, 4, 4, HIDE_D); px(bx - 2, by - 43, 4, 4, IRON[1]); px(bx - 2, by - 43, 3, 1, IRON[0]); }
    px(bx - 18, by - 26, 37, 5, HIDE_D[1]); px(bx - 18, by - 26, 37, 1, HIDE_D[0]); px(bx + 2, by - 27, 7, 7, IRON[1]); px(bx + 2, by - 27, 7, 1, IRON[0]); px(bx + 4, by - 25, 3, 3, HIDE_D[2]);
    for (let i = 0; i < 4; i++) if (q.kegs === 0 || i >= q.kegs) smallKeg(bx - 13 + i * 9 + Math.round(lag.x / 90), Math.min(-5, by - 16));
    // the bandana under the bucket, the bucket
    tails(hx - 8, hy + 18, clamp(lag.x / 110, -0.3, 1.2), e.anim);
    bitmap(hx - 12, hy + 14, ['.aaaaaaaaaaaaaaaaaaaaa..', 'aabbbbbbbbbbbbbbbbbbbbb.', 'abbbcbbbbbbcbbbbbbbcbbb.', '.bbbbccbbbbbccbbbbccbbc.', '..cbbbbccbbbbbbbbbbbcc..', '....cccbbbbbbbbbccc.....', '.......ccccccccc........'], { a: RED[0], b: RED[1], c: RED[2] });
    pix.cloth = false; bitmap(hx - 11, hy, BUCKET, { a: IRON[0], b: IRON[1], c: IRON[2], k: SLIT, e: STITCH }); pix.cloth = true;
    // a studded iron plate on the near shoulder
    const plate = (): void => { dome(bx - 9, by - 49, 8, 6, IRON); px(bx - 17, by - 45, 17, 2, IRON[2]); for (const s of [-13, -8, -3]) px(bx + s, by - 45, 1, 1, IRON[0]); };
    if (q.kneel) { limb(bx - 9, by - 48, bx - 14, by - 60, 10, 8, HIDE); limb(bx - 14, by - 60, bx - 12, by - 72, 8, 7, HIDE); plate(); pix.cloth = false; fist(bx - 12, by - 76); return; }
    if (q.flee) { backKeg(kx, ky); limb(bx - 9, by - 45, bx + 2, by - 32, 10, 9, HIDE); limb(bx + 2, by - 32, bx + 23, by - 31, 8, 7, HIDE); plate(); pix.cloth = false; fist(bx + 25, by - 31); return; } // running off hugging the keg to his chest
    // the throwing arm: back and up with the kegs in hand
    if (q.kegs > 0) {
      const ax = bx - 9 - 3 * q.toss, ay = by - 48 - 20 * q.toss;
      limb(bx - 11, by - 47, bx - 19, by - 50 - 4 * q.toss, 10, 9, HIDE); limb(bx - 19, by - 50 - 4 * q.toss, ax, ay, 9, 7, HIDE);
      for (let i = 0; i < q.kegs; i++) smallKeg(ax + 1 + (i - (q.kegs - 1) / 2) * 8, ay - 8 - (i === 1 ? 3 : 0));
      fist(ax, ay); mallet(bx + 17, by - 25, q.a); fist(bx + 17, by - 25); plate(); return;
    }
    // the mallet arm from the near shoulder; both fists on the handle
    const sx = bx + 6, sy = by - 46 - q.late, cos = Math.cos(q.a), sin = Math.sin(q.a), ux = sx + 6 * cos, uy = sy + 6 * sin;
    pix.cloth = false; mallet(sx + 4 * cos, sy + 4 * sin, q.a); pix.cloth = true;
    const ex = bx - 13 + (cos > 0 ? 8 : -2), ey = by - 38 + (sin < 0 ? -2 : 3); limb(bx - 9, by - 46, ex, ey, 11, 9, HIDE); limb(ex, ey, ux, uy, 9, 7, HIDE); plate(); pix.cloth = false; fist(ux, uy); if (e.state !== 'idle' && e.state !== 'walk') fist(sx + 18 * cos, sy + 18 * sin);
  }, WARM_LINE);
  kegLight(e, kx, ky, q.fuse);
}

/** A thrown keg in the air (its blast circle is drawn by render/warnings.ts), tumbling, its fuse sparking. */
export function drawKeg(p: BombProj, sx: number, sy: number): void {
  g.save(); g.translate(sx, sy - 4); g.rotate(p.t * 9); smallKeg(0, 0); g.restore();
  if (Math.floor(p.t * 20) % 2) px(sx - 1, sy - 11, 3, 3, LAMP_ORANGE);
}
