// 老霍克, boss form (docs/ART.md 首领·老霍克, BACKLOG 28): a tall hunched night watchman, grey skin crawling with cold cyan
// veins, a big lamp on the chest (the weak spot) and a halberd with a lamp hook, drawn 100 px long (bosses.json
// parts.长戟). The grey covers less of him as his HP goes down and falls off at once when he is lit; his red scarf comes
// back. Also the night fog of 落雾 crawling to its spots. Faces right; mirrored by the caller for face −1.
import { LAMP_ORANGE } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import { FOG_EDGE, FOG_INK } from '../logic/marks';
import { greyShare } from '../logic/bossEnd';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted, tintColor } from './gfx';

/** His own colours (lit) and the grey he wears while out (docs/ART.md 围巾红, 灰像灰 and the cold cyan veins). */
const LIT = { coat: '#3a3448', coatD: '#2a2436', legs: '#2a2a3a', boot: '#1a1414', skin: '#b07a58', hat: '#2a2436', scarf: '#e8551f', wood: '#6b4a2f', steel: '#9aa0a8', steelD: '#4a4e58', frame: '#3a3030' };
const GREY = { coat: '#8d8f99', coatD: '#6c6e78', legs: '#5d5f69', boot: '#45474f', skin: '#a3a5ae', hat: '#6c6e78', scarf: '#7d7f89', wood: '#5d5f69', steel: '#a3a5ae', steelD: '#55575f', frame: '#45474f' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo, the cyan rim is drawn by the caller. */
const SHADE: typeof LIT = { coat: '#1c2148', coatD: '#151938', legs: '#151938', boot: '#0f1230', skin: '#232a58', hat: '#151938', scarf: '#232a58', wood: '#151938', steel: '#2a3266', steelD: '#151938', frame: '#0f1230' };
const VEIN = '#5fd0e0';
type Part = keyof typeof LIT;
/**
 * Body parts in the order the grey leaves them (the first ones stay grey longest; the scarf comes back first, so the
 * first hits already show). Steel and the lamp frame are metal and keep their own colour.
 */
const PEEL: Part[] = ['skin', 'hat', 'coat', 'coatD', 'legs', 'boot', 'wood', 'scarf'];

/** The colour of each part now. */
function palette(e: Mon): typeof LIT {
  if (e.shade) return SHADE;
  const n = Math.ceil(PEEL.length * greyShare(e)), out = { ...LIT };
  PEEL.forEach((k, i) => { if (i < n) out[k] = GREY[k]; });
  return out;
}

/** Pose: halberd angle (0 forward, negative up), its pivot shift, lean forward, crouch, stride, and whether he kneels. */
interface Pose { a: number; shift: number; lean: number; crouch: number; stride: number; kneel: boolean }
function pose(e: Mon): Pose {
  const p: Pose = { a: -1.2 + Math.sin(e.anim * 2) * 0.04, shift: 0, lean: 0, crouch: 0, stride: 0, kneel: false };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk' || e.end === 'leave') { p.stride = Math.sin(e.anim * 5) * 5; p.crouch = Math.abs(Math.sin(e.anim * 5)) > 0.8 ? 1 : 0; }
  if (s === 'wind' && mv === 'sweep') { p.a = -1.2 - 1.3 * k; p.lean = -3 * k; }
  if (s === 'act' && mv === 'sweep') { p.a = -2.5 + clamp(e.st / 0.06, 0, 1) * 2.6; p.lean = 5; p.crouch = 3; }
  if (s === 'wind' && mv === 'thrust') { p.a = -1.2 + 1.25 * Math.min(1, k * 2); p.shift = -14 * k; p.crouch = 2; p.lean = -2; }
  if (s === 'act' && mv === 'thrust') { p.a = 0.02; p.lean = 3; p.crouch = 1; }
  if (s === 'wind' && mv === 'spin') { p.a = -1.2 - 0.37 * k; p.crouch = 3 - 5 * k; p.lean = -2; }
  if (s === 'act' && mv === 'spin') { p.a = -Math.PI / 2 + Math.PI * 2 * clamp(e.st / (A?.active || 0.4), 0, 1); p.lean = 2; }
  if (mv === 'fog' && (s === 'wind' || s === 'act')) { p.a = -1.5; p.crouch = 4; p.lean = 3; }
  if (s === 'recover') { p.a = 0.6; p.lean = 4; p.crouch = 3 + (Math.sin(e.anim * 8) > 0 ? 1 : 0); }
  if (s === 'flinch') p.lean = -4;
  if (s === 'interrupted') { p.crouch = 6; p.a = 1.0; p.lean = -6; }
  if (s === 'dead' && e.end !== 'leave') { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.a = -1.4; p.lean = 3; }
  return p;
}

/** The lamp on his chest is the weak spot: dark gold, red in rage, starlight white flashing while a wind-up can be interrupted; lit, it burns lamp orange. */
function lamp(e: Mon, x: number, y: number, P: typeof LIT): void {
  px(x - 1, y - 3, 3, 3, P.frame); px(x - 4, y, 10, 12, P.frame);
  if (e.dead && !e.shade) {
    const on = e.end === 'lit' || e.end === 'leave';
    px(x - 3, y + 1, 8, 9, on ? LAMP_ORANGE : '#3a3440'); if (on) px(x - 1, y + 3, 4, 4, '#ffd9a0');
    return;
  }
  // a star shade's weak spot shows as usual (docs/ART.md 星影), not see-through
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1;
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0, rage = e.phase === 2;
  if (blink) { g.globalAlpha *= 0.4; px(x - 7, y - 3, 16, 18, '#fff6d8'); g.globalAlpha /= 0.4; } // weak spot
  px(x - 3, y + 1, 8, 9, blink ? '#fff6d8' : brk ? '#7a6440' : rage ? '#c8323a' : '#b08d57'); // weak spot
  if (!brk) px(x - 1, y + 3, 2, 2, rage ? '#ff6b6b' : '#d8b878');
  g.globalAlpha = a0;
}

/** Cyan veins over a grey area (only while that part is grey). */
function veins(P: typeof LIT, part: Part, pts: [number, number, number, number][]): void {
  if (P[part] !== GREY[part]) return;
  for (const [x, y, w, h] of pts) px(x, y, w, h, VEIN);
}

/** The halberd around its grip: shaft from −10 back, axe blade, spike tip 98 px ahead (held at his front, it reaches about 100 from his feet), the lamp hook under the blade. */
function halberd(x: number, y: number, a: number, P: typeof LIT): void {
  g.save(); g.translate(x, y); g.rotate(a);
  px(-10, -1, 88, 2, P.wood); px(76, -8, 10, 7, P.steel); px(76, -8, 10, 1, P.steelD); px(86, -1.5, 8, 3, P.steel); px(94, -1, 4, 2, P.steelD);
  g.strokeStyle = tintColor() ?? P.steelD; g.lineWidth = 1.5; g.beginPath(); g.moveTo(78, 1); g.lineTo(78, 5); g.arc(81, 5, 3, Math.PI, 0, true); g.stroke();
  g.restore();
}

/** 老霍克 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawHawk(e: Mon): void {
  const P = palette(e), q = pose(e), c = q.crouch, ln = q.lean;
  // legs: kneeling folds the front one forward and puts the back knee down
  if (q.kneel) {
    px(-12, -8, 12, 6, P.legs); px(-14, -3, 6, 3, P.boot); px(2, -14, 6, 14, P.legs); px(-2, -14, 10, 5, P.legs); px(2, -2, 9, 2, P.boot);
  } else {
    px(-9 + q.stride * 0.4, -20 + c * 0.5, 7, 20 - c * 0.5, P.legs); px(-10 + q.stride * 0.4, -2, 9, 2, P.boot);
    px(2 - q.stride * 0.4, -20 + c * 0.5, 7, 20 - c * 0.5, P.legs); px(1 - q.stride * 0.4, -2, 10, 2, P.boot);
  }
  const bx = ln * 0.6, by = c;
  // the long coat, hunched: the back rises into a hump, the shoulders pushed forward
  px(bx - 15, by - 50, 26, 34, P.coat); px(bx - 13, by - 56, 22, 8, P.coat); px(bx - 9, by - 59, 16, 4, P.coat);
  px(bx - 16, by - 20, 28, 4, P.coatD); px(bx - 15, by - 50, 4, 30, P.coatD);
  veins(P, 'coat', [[bx - 8, by - 46, 1, 9], [bx - 8, by - 37, 4, 1], [bx + 2, by - 30, 1, 7], [bx - 12, by - 54, 5, 1]]);
  // night fog dripping off the hem while he is out
  if (!e.shade && greyShare(e) > 0) for (let i = 0; i < 4; i++) {
    const f = (e.anim * 0.9 + i * 0.27) % 1, hx = bx - 13 + i * 7;
    const a0 = g.globalAlpha; g.globalAlpha = a0 * 0.85 * (1 - f); px(hx, by - 16 + f * 14, 2, 3, FOG_INK); g.globalAlpha = a0;
  }
  // head low and forward under a watchman's hat; the scarf round the neck, its tail hanging down the back
  const hx = bx + 11, hy = by - 56;
  ell(hx, hy, 6, 6, P.skin); veins(P, 'skin', [[hx - 3, hy - 2, 1, 4], [hx + 1, hy + 2, 3, 1]]);
  px(hx - 7, hy - 7, 14, 3, P.hat); px(hx - 4, hy - 11, 9, 4, P.hat);
  px(hx + 3, hy - 1, 2, 1, e.shade ? VEIN : '#1a1414');
  px(bx - 2, by - 52, 16, 4, P.scarf); px(bx - 9, by - 52, 5, 13, P.scarf);
  lamp(e, bx + 6, by - 47, P);
  // the arm reaching to the halberd's grip
  const gx = bx - 2 + q.shift, gy = by - 38;
  px(bx - 2, by - 48, 6, 10, P.coatD); px(gx - 2, gy - 2, 5, 5, P.skin);
  if (e.mv === 'spin' && e.state === 'act' && !e.dead && !tinted()) { // the trail is not part of the silhouette (no outline round it)
    // the lamp hook swings a full circle at the height it hits
    const k = clamp(e.st / (bossMove(e)?.active || 0.4), 0, 1);
    const a0 = g.globalAlpha; g.globalAlpha = a0 * 0.35 * (1 - k * 0.5); g.strokeStyle = P.steel; g.lineWidth = 3;
    g.beginPath(); g.ellipse(0, -30, 92, 16, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = a0;
  }
  halberd(gx, gy, q.a, P);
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
