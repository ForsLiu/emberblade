// 老霍克, boss form (docs/ART.md 首领·老霍克, BACKLOG 28; redrawn for M6, BACKLOG 177): a tall hunched night watchman, grey skin
// crawling with cold cyan veins, a big lamp on the chest (the weak spot) and a halberd with a lamp hook, drawn 100 px long
// (bosses.json parts.长戟). The grey covers less of him as his HP goes down and falls off at once when he is lit; his red
// scarf comes back. Also the night fog of 落雾 crawling to its spots. Faces right; mirrored by the caller for face −1.
import { LAMP_ORANGE } from '../logic/consts';
import { W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import { FOG_EDGE, FOG_INK } from '../logic/marks';
import { greyShare } from '../logic/bossEnd';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { bitmap, follow, INK_LINE, limb, type Ramp } from './figure';
import { bossFigure, bossLeg, breath, core, hull, kneeling, LATE, RISE, STAND, steps, STONE, STONE_D, tatters, VEIN, type Steps } from './bossFigure';

/** His own colours (lit): a night-violet coat, the red scarf, a grey beard; and the statue grey he wears while out. */
const LIT = { coat: ['#5c5474', '#3f3954', '#29243a'], cape: ['#6e6688', '#4c4564', '#29243a'], legs: ['#3f3954', '#29243a', '#1c1a2c'], boot: ['#6b4a2f', '#46301f', '#29243a'], skin: ['#d9a27a', '#b07a58', '#74483c'], hat: ['#5c5474', '#3f3954', '#29243a'], scarf: ['#ff7a3a', '#e8551f', '#9c2f14'], wood: ['#8a6440', '#6b4a2f', '#46301f'], beard: ['#cfc8cc', '#a39ea8', '#74483c'] } satisfies Record<string, Ramp>;
/** A step darker than the cape, the lamp and the beard, so they come off it. */
const STONE_C: Ramp = [STONE[1], '#777984', '#565862'];
type Pal = Record<keyof typeof LIT, Ramp>;
const GREY: Pal = { coat: STONE_C, cape: STONE, legs: STONE_D, boot: STONE_D, skin: STONE, hat: STONE_D, scarf: STONE_D, wood: STONE_D, beard: [STONE[0], STONE[1], STONE[2]] };
/** Steel and the lamp's iron keep their own colour. */
const STEEL: Ramp = ['#c3c8d2', '#8e94a2', '#555a6a'];
/** Body parts in the order the grey leaves them, the last ones first: the scarf comes back at once, so the first hits already show. */
const PEEL: (keyof Pal)[] = ['skin', 'beard', 'hat', 'cape', 'coat', 'legs', 'boot', 'wood', 'scarf'];
function palette(e: Mon): Pal {
  const n = e.shade ? 0 : Math.ceil(PEEL.length * greyShare(e)), out: Pal = { ...LIT };
  PEEL.forEach((k, i) => { if (i < n) out[k] = GREY[k]; });
  return out;
}

/** Pose: the halberd's angle (0 forward, negative up) and grip, lean forward, crouch, legs, the rise of a breath, whether he kneels, and the lamp hung on the hook (转灯). */
interface Pose { a: number; gx: number; lean: number; crouch: number; up: number; late: number; legs: Steps; kneel: boolean; hung: boolean }
/** The halberd carried upright in front, its butt near the floor. */
const REST = -1.45, FRONT = 23;
/** How much of 转灯's circle is seen in depth: the trail's 16 to its 92. */
const FLAT = 16 / 92;
function pose(e: Mon): Pose {
  const f = breath(e), p: Pose = { a: REST, gx: FRONT, lean: 0, crouch: 0, up: RISE[f], late: LATE[f], legs: STAND, kneel: false, hung: false };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'wind' || s === 'act') { p.up = 0; p.late = 0; p.gx = -2; p.legs = { ...STAND, legA: 5, legB: -5 }; }
  if (s === 'walk' || e.end === 'leave') { p.legs = steps(e.anim * 5, 8, 3); p.up = 0; p.late = 0; p.crouch = p.legs.dip; }
  // the wind-ups first bring the halberd in from its rest to the body
  const pull = Math.min(1, k * 4), from = (to: number): number => FRONT + (to - FRONT) * pull;
  if (s === 'wind' && mv === 'sweep') { p.gx = from(-2); p.a = -1.2 - 1.3 * k; p.lean = -3 * k; p.crouch = 2 * k; }
  if (s === 'act' && mv === 'sweep') { p.a = -2.5 + clamp(e.st / 0.06, 0, 1) * 2.6; p.lean = 5; p.crouch = 3; p.legs = { ...STAND, legA: 9, legB: -7 }; }
  if (s === 'wind' && mv === 'thrust') { p.a = -1.2 + 1.25 * Math.min(1, k * 2); p.gx = from(-2 - 14 * k); p.crouch = 2; p.lean = -2; }
  if (s === 'act' && mv === 'thrust') { p.a = 0.02; p.gx = 0; p.lean = 3; p.crouch = 1; p.legs = { ...STAND, legA: 9, legB: -7 }; }
  if (s === 'wind' && mv === 'spin') { p.gx = from(-2); p.a = -1.2 - 0.37 * k; p.crouch = 3 - 5 * k; p.lean = -2; }
  if (s === 'act' && mv === 'spin') { p.a = -Math.PI / 2 + Math.PI * 2 * clamp(e.st / (A?.active || 0.4), 0, 1); p.lean = 2; p.hung = true; }
  if (mv === 'fog' && (s === 'wind' || s === 'act')) { p.gx = 8; p.a = -1.5; p.crouch = 4; p.lean = 3; }
  if (s === 'recover') { p.gx = 2; p.a = 0.3; p.lean = 4; p.crouch = 3 + (Math.sin(e.anim * 8) > 0 ? 1 : 0); p.legs = { ...STAND, legA: 5, legB: -4 }; }
  if (s === 'flinch') { p.lean = -4; p.legs = { ...STAND, legA: 4, legB: -5 }; }
  if (s === 'interrupted') { p.gx = 4; p.crouch = 6; p.a = 0.26; p.lean = -6; p.legs = { ...STAND, legA: 7, legB: -6 }; }
  if (s === 'dead' && e.end !== 'leave') { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.gx = 28; p.a = -1.5; p.lean = 3; p.up = 0; p.late = 0; p.legs = STAND; }
  return p;
}

/** The lamp's iron case, hung at (x, y) (its top ring); the light in it is laid over the figure. */
function lampCase(x: number, y: number): void {
  x = Math.round(x); y = Math.round(y);
  bitmap(x - 8, y - 6, ['......aaaa......', '.....a....b.....', '......aabb......', '....aabbbbcc....', '..aaabbbbbbccc..', '.aabbbbbbbbbbcc.', '.cccccccccccccc.'], { a: STEEL[0], b: STEEL[1], c: STEEL[2] });
  px(x - 7, y + 1, 14, 13, STEEL[2]); px(x - 7, y + 1, 1, 13, STEEL[1]); px(x - 5, y + 1, 10, 12, INK_LINE); px(x - 8, y + 13, 16, 2, STEEL[1]); px(x - 8, y + 14, 16, 1, STEEL[2]);
}
/** Its light: the weak spot; lit, it burns lamp orange. */
function lampLight(e: Mon, x: number, y: number): void {
  x = Math.round(x); y = Math.round(y);
  if (e.dead && !e.shade && !tinted() && (e.end === 'lit' || e.end === 'leave')) {
    const a = g.globalAlpha; g.globalAlpha = a * 0.25; ell(x, y + 7, 18, 17, LAMP_ORANGE); g.globalAlpha = a;
    px(x - 4, y + 2, 9, 10, LAMP_ORANGE); px(x - 2, y + 4, 5, 7, '#ffb347'); px(x - 1, y + 6, 3, 4, '#ffd9a0'); return;
  }
  core(e, x - 4, y + 2, 9, 10);
}

/** The halberd round its grip: the shaft (`butt` px behind the hand), a crescent axe blade, a spike tip 98 px ahead, the lamp hook under it; `along` shortens it, pointing toward us or away. */
function halberd(x: number, y: number, a: number, butt: number, P: Pal, along = 1): void {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); if (along !== 1) g.scale(along, 1);
  const w = P.wood; px(-butt, -1, 78 + butt, 3, w[1]); px(-butt, -1, 78 + butt, 1, w[0]); px(-butt, 1, 78 + butt, 1, w[2]); px(-butt - 2, -1, 3, 3, STEEL[2]);
  for (const b of [22, 46, 68]) px(b, -2, 2, 5, STEEL[2]);
  px(72, -2, 14, 5, STEEL[2]); px(72, -2, 14, 1, STEEL[1]);
  bitmap(70, -14, ['...aaaaaaaaa...', '..aabbbbbbbaa..', '.aabbbbbbbbbaa.', '..abbbbbbbbbba.', '...cbbbbbbbbc..', '....cbbbbbbc...', '.....cbbbbc....', '.....cbbbc.....', '......cbbc.....', '......cbbc.....', '......cbbc.....', '......cbbc.....'], { a: STEEL[0], b: STEEL[1], c: STEEL[2] });
  px(86, -1, 9, 3, STEEL[1]); px(86, -1, 9, 1, STEEL[0]); px(94, 0, 4, 1, STEEL[0]);
  // the lamp hook, curling back under the blade
  px(77, 3, 2, 5, STEEL[1]); px(78, 8, 2, 2, STEEL[1]); px(80, 9, 4, 2, STEEL[1]); px(84, 6, 2, 4, STEEL[1]); px(84, 5, 1, 1, STEEL[0]);
  g.restore();
}

/** The head, low and forward: a wide-brimmed watchman's hat, a long nose, a grey beard into the scarf. 19 × 20. */
const HEAD: readonly string[] = [
  '.....hhhhh.........',
  '....hhiiiij........',
  '....hiiiiijj.......',
  '...hhiiiiijj.......',
  '...hiiiiiijj.......',
  '...kkkkkkkkk.......',
  '.hhhhhhhhhhhhhhh...',
  'hiiiiiiiiiiiiijjjj.',
  '..jjjjjjjjjjjjj....',
  '....csssccscs......',
  '....cssseesee......',
  '...bcsssssSSSs.....',
  '...bbcssssSSSSs....',
  '..Bbbbcsscsssc.....',
  '..BBbbbbBBBBb......',
  '..BBBbbbBcccb......',
  '...BBBbbBBBb.......',
  '....BBBBBBb........',
  '.....bBBBb.........',
  '......bb...........',
];
function head(x: number, y: number, P: Pal, grey: boolean): void {
  bitmap(x - 9, y - 12, HEAD, { h: P.hat[0], i: P.hat[1], j: P.hat[2], k: P.scarf[1], S: P.skin[0], s: P.skin[1], c: P.skin[2], e: grey ? VEIN : INK_LINE, B: P.beard[0], b: P.beard[1] });
}
/** The scarf's two tails down the back, stirring; they stream when he moves. */
function scarfTails(x: number, y: number, vx: number, t: number, c: Ramp, still: boolean): void {
  const pull = clamp(vx / 60, -0.5, still ? 0.1 : 1); // while it is stone grey it hangs down the grey back (flying, it looked like a small hand)
  for (const [n, len] of [[1, 9], [0, 14]] as const) { let sx = x, sy = y + n * 2; for (let i = 0; i < len; i++) { const a = 1.25 - pull * 0.6 + Math.sin(t * 2.2 - i * 0.55 + n * 1.4) * 0.28, nx = sx - Math.cos(a) * 1.8, ny = sy + Math.sin(a) * 1.8; px(nx - 2, ny, 5, 2, n ? c[2] : c[1]); px(nx - 2, ny, n ? 1 : 2, 2, n ? c[1] : c[0]); if (i % 4 === 2) px(nx, ny + 1, 3, 1, c[2]); sx = nx; sy = ny; } }
}
/** Cyan veins over a part while it is grey: thin branching cracks. */
function veins(on: boolean, pts: readonly (readonly [number, number, number, number])[], x: number, y: number): void { if (on) for (const [u, v, w, h] of pts) px(x + u, y + v, w, h, VEIN); }

/** 老霍克 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawHawk(e: Mon): void {
  const P = palette(e), q = pose(e), out = (k: keyof Pal): boolean => !e.shade && P[k] === GREY[k], grey = !e.shade && greyShare(e) > 0;
  const bx = Math.round(q.lean * 0.6), by = Math.round(q.crouch) - q.up, lag = follow(e, e.vx * e.face, 0), sway = clamp(lag.x / 14, -2, 5) + Math.sin(e.anim * 1.7) * 0.8;
  const hx = bx + 18 + Math.round(q.lean * 0.3), hy = by - 58, lx = bx + 6, ly = by - 49, hung = q.hung && !e.dead;
  const gx = bx + q.gx, gy = Math.round(q.crouch) - 38 - q.late, butt = Math.min(34, q.a < -1 ? -gy - 2 : 24);
  // 转灯 goes round him level with the floor, seen from the side: pointing toward us or away it is short, and never goes into the floor (BACKLOG 183c)
  const away = hung && Math.sin(q.a) < 0; let along = 1; if (hung) { const u = Math.cos(q.a), v = Math.sin(q.a) * FLAT; along = Math.hypot(u, v); q.a = Math.atan2(v, u); }
  const tip = (d: number, s: number): [number, number] => [gx + Math.cos(q.a) * d * along - Math.sin(q.a) * s, gy + Math.sin(q.a) * d * along + Math.cos(q.a) * s], hook = tip(81, 12);
  // night fog dripping off the hem while he is out (behind him, no ink line)
  if (grey && !q.kneel && !tinted()) for (let i = 0; i < 6; i++) {
    const f = (e.anim * 0.7 + i * 0.29) % 1, a0 = g.globalAlpha; g.globalAlpha = a0 * 0.85 * (1 - f); px(bx - 18 + i * 6, by - 12 + f * 14, 3, 4, FOG_INK); g.globalAlpha = a0;
  }
  bossFigure(e, (pix) => {
    const hip = Math.min(-10, -24 + by); if (away) halberd(gx, gy, q.a, butt, P, along);
    // the coat's tail behind the legs, torn at the hem
    hull([[-26, -17, 8], [q.kneel ? -20 : -12, -19, 6]], [P.coat[1], P.coat[2], P.coat[2]], bx, by, 1, 0.5); if (!q.kneel) tatters(bx - 19, bx + 6, by - 12, [6, 4, 7, 5, 6], sway, [P.coat[1], P.coat[2], P.coat[2]]);
    if (q.kneel) { kneeling(bx - 2, hip, 8, false, P.legs, P.boot); }
    else { bossLeg(bx - 6, hip, -7 + q.legs.legB, q.legs.liftB, 8, [P.legs[1], P.legs[2], P.legs[2]], P.boot); bossLeg(bx + 3, hip, 4 + q.legs.legA, q.legs.liftA, 8, P.legs, P.boot); }
    // the far arm, up to the shaft beyond the near hand
    const [ax, ay] = tip(15, 0); limb(bx + 6, by - 47, (bx + 6 + ax) / 2 + 1, (by - 47 + ay) / 2 + 5, 7, 6, [P.coat[1], P.coat[2], P.coat[2]]); limb((bx + 6 + ax) / 2 + 1, (by - 47 + ay) / 2 + 5, ax, ay, 6, 5, [P.coat[1], P.coat[2], P.coat[2]]);
    // the long coat: a humped back, the shoulders pushed forward, the skirt open in front
    hull([[-61, -9, 3], [-57, -15, 8], [-51, -18, 11], [-42, -18, 12], [-32, -15, 11], [-26, -15, 11], [-19, -18, 12], [q.kneel ? -18 : -13, -19, 13]], P.coat, bx, by, 2, 0.32);
    tatters(bx - 19, bx + 13, by - (q.kneel ? 18 : 13), q.kneel ? [2, 1, 2, 1, 2, 1] : [5, 3, 6, 4, 6, 3, 5], sway, P.coat);
    const fold = q.kneel ? 5 : 14; for (const [x, y] of [[-12, -24], [-5, -25], [5, -25]]) px(bx + x, by + y, 1, fold, P.coat[2]); px(bx + 6, by - 25, 1, fold, P.coat[0]);
    veins(out('coat'), [[-10, -40, 1, 5], [-11, -36, 1, 4], [-10, -33, 3, 1], [-7, -33, 1, 5], [0, -22, 1, 6], [1, -17, 1, 4], [-1, -20, 1, 1], [-14, -21, 1, 5], [-13, -17, 2, 1]], bx, by);
    // belt and a ring of the town's keys
    px(bx - 15, by - 29, 27, 3, P.boot[1]); px(bx - 15, by - 29, 27, 1, P.boot[0]); px(bx - 8, by - 26, 4, 1, STEEL[1]); px(bx - 9, by - 25, 1, 4, STEEL[1]); px(bx - 4, by - 25, 1, 3, STEEL[1]); px(bx - 8, by - 22, 1, 3, STEEL[0]); px(bx - 6, by - 22, 1, 4, STEEL[1]);
    if (q.kneel) kneeling(bx + 3, hip, 9, true, P.legs, P.boot);
    // a short shoulder cape, its hem in scallops
    hull([[-62, -8, 4], [-58, -15, 9], [-52, -20, 12], [-46, -20, 13]], P.cape, bx, by, 3, 0.25); for (let i = 0; i < 6; i++) { px(bx - 20 + i * 5.5, by - 46, 5, 2, i > 3 ? P.cape[2] : P.cape[1]); px(bx - 19 + i * 5.5, by - 44, 3, 1, P.cape[2]); }
    veins(out('cape'), [[-14, -56, 3, 1], [-12, -55, 1, 3], [-11, -53, 3, 1], [-9, -52, 1, 4], [-3, -58, 1, 3], [-2, -56, 2, 1]], bx, by);
    // the scarf round the neck under the beard, its tails down the back
    scarfTails(bx - 7, by - 56, lag.x, e.anim, P.scarf, out('scarf'));
    bitmap(bx - 9, by - 60, ['....aaaaa............', '..aabbbbbbb..........', '.aabbbbbbbbbbb.......', 'aabbcbbbbbbbbbbbb....', 'abbbbccbbbbbbbbbbbb..', '.cbbbbbccbbbbbbbbbbb.', '..ccbbbbbccbbbbbbbcc.', '....cccbbbbbbbbccc...', '.......ccccccc.......'], { a: P.scarf[0], b: P.scarf[1], c: P.scarf[2] });
    pix.cloth = false;
    head(hx, hy, P, out('skin')); veins(out('skin'), [[-1, 0, 1, 3], [0, 2, 1, 2], [-4, -1, 1, 2]], hx, hy);
    if (!away) halberd(gx, gy, q.a, butt, P, along); if (hung) lampCase(hook[0], hook[1]);
    pix.cloth = true;
    // the near arm from the shoulder to the grip, elbow out
    const mx = (bx - 6 + gx) / 2 - 3, my = (by - 48 + gy) / 2 + 5; limb(bx - 7, by - 49, mx, my, 9, 8, P.coat); limb(mx, my, gx, gy, 7, 6, P.coat); px(gx - 3, gy - 3, 3, 6, P.boot[1]);
    pix.cloth = false; px(gx - 1, gy - 3, 5, 6, P.skin[1]); px(gx - 1, gy - 3, 5, 1, P.skin[0]); px(gx - 1, gy + 2, 5, 1, P.skin[2]); px(ax - 2, ay - 2, 5, 5, P.skin[1]); px(ax - 2, ay + 2, 5, 1, P.skin[2]);
    if (!hung) lampCase(lx, ly);
  });
  if (hung) lampLight(e, hook[0], hook[1]); else lampLight(e, lx, ly);
  if (hung && e.mv === 'spin' && !tinted()) { // the trail is not part of the silhouette (no outline round it)
    // the lamp hook swings a full circle at the height it hits
    const k = clamp(e.st / (bossMove(e)?.active || 0.4), 0, 1), a0 = g.globalAlpha;
    for (const [w, al, c] of [[4, 0.22, STEEL[2]], [1.5, 0.5, STEEL[0]]] as const) { g.globalAlpha = a0 * al * (1 - k * 0.5); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, -30, 92, 16, 0, 0, Math.PI * 2); g.stroke(); }
    g.globalAlpha = a0;
  }
}

/** The fog of a 落雾 crawling along the ground from his hem to each spot, then a puddle of night ink with a cyan edge where it went off. */
export function drawFog(cam: number): void {
  for (const e of W.ents) {
    const A = e.kind === 'boss' ? bossMove(e) : undefined;
    if (!A || A.do !== 'marks' || A.part !== '夜雾' || e.state !== 'act') continue;
    for (const m of e.mk) {
      const u = clamp(e.st / (m.at || 1), 0, 1), r = A.radius ?? 0;
      const x = m.done ? m.x : e.x + e.face * 14 + (m.x - e.x - e.face * 14) * u, y = m.done ? m.y : e.y + (m.y - e.y) * u;
      const rx = m.done ? r : 6 + 6 * u, ry = m.done ? A.hitDepth ?? 0 : 3 + 2 * u;
      g.globalAlpha = m.done ? 0.7 : 0.8; ell(x - cam, y, rx, ry, FOG_INK);
      g.globalAlpha = m.done ? 0.9 : 0.6; g.strokeStyle = FOG_EDGE; g.lineWidth = 1; g.beginPath(); g.ellipse(x - cam, y, rx, ry, 0, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
    }
  }
}
