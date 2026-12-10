// “火桶”巴克, boss form (docs/ART.md 首领·“火桶”巴克, BACKLOG 29): a huge bandit chief in an iron bucket helmet with two
// eye slits, a powder keg with a lit fuse strapped to his back (the weak spot is the iron hoop with the star core in it),
// a giant wooden mallet drawn 96 px long with the arm (bosses.json parts.木槌), a red bandana, patched leather armour and a
// string of fist-sized kegs on his belt (the ones he throws). Fuse sparks and blasts are lamp orange. When he gives up he
// kneels with the mallet on the floor and both hands up; then he runs off hugging the keg. Faces right; mirrored by the
// caller for face −1. Also the thrown kegs (logic/projectiles.ts lobKegs).
import { LAMP_ORANGE } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import type { BombProj, Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';

/** His colours (docs/ART.md M1 配色 kept for the leather and the red bandana) and a star shade's one deep indigo (星影). */
const OWN = { leather: '#7a4b2a', leatherL: '#a8703f', leatherD: '#4a2c18', patch: '#5e4a36', stitch: '#c8b48a', bandana: '#d92b2b', iron: '#6a6e78', ironL: '#8a8e98', ironD: '#3a3d44', slit: '#140c0a', wood: '#7a5a34', woodD: '#4e3820', skin: '#a8724e', boot: '#2a1c14' };
const SHADE: typeof OWN = { leather: '#1c2148', leatherL: '#232a58', leatherD: '#151938', patch: '#151938', stitch: '#2a3266', bandana: '#232a58', iron: '#2a3266', ironL: '#323b74', ironD: '#151938', slit: '#5fd0e0', wood: '#1c2148', woodD: '#151938', skin: '#232a58', boot: '#0f1230' };
type Pal = typeof OWN;

/** Pose: mallet angle (0 forward, negative up), body lean, crouch, stride, the throwing arm raised (0–1, kegs in hand), and the yield / flee poses. */
interface Pose { a: number; lean: number; crouch: number; stride: number; toss: number; kegs: number; kneel: boolean; flee: boolean; fuse: number }
function pose(e: Mon): Pose {
  const p: Pose = { a: -2.3 + Math.sin(e.anim * 2) * 0.04, lean: 0, crouch: 0, stride: 0, toss: 0, kegs: 0, kneel: false, flee: false, fuse: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk') { p.stride = Math.sin(e.anim * 5) * 5; p.crouch = Math.abs(Math.sin(e.anim * 5)) > 0.8 ? 1 : 0; }
  // 抡槌: the mallet goes up over his head, then comes down in front
  if (s === 'wind' && mv === 'maul') { p.a = -2.3 + (-Math.PI / 2 - 0.5 + 2.3) * Math.min(1, k * 1.5); p.lean = -4 * k; }
  if (s === 'act' && mv === 'maul') { p.a = -Math.PI / 2 - 0.5 + clamp(e.st / 0.06, 0, 1) * (Math.PI / 2 + 0.85); p.lean = 6; p.crouch = 4; }
  // 扔火桶 / 连环火桶: a keg (three) unhooked from the belt and raised behind the head
  if (s === 'wind' && (mv === 'keg' || mv === 'kegs3')) { p.toss = k; p.kegs = mv === 'kegs3' ? 3 : 1; p.a = 0.9; p.lean = -3 * k; }
  // 火桶落地: crouch with the fuse on the back keg lit, jump, the mallet raised; the ring goes off as he lands
  if (s === 'wind' && mv === 'bigkeg') { p.fuse = 1; p.a = -Math.PI / 2 - 0.3; p.crouch = e.z > 0 ? -2 : 5 * k; }
  if (s === 'recover') { p.a = 0.75; p.lean = 5; p.crouch = 3 + (Math.sin(e.anim * 8) > 0 ? 1 : 0); }
  if (s === 'flinch') p.lean = -4;
  if (s === 'interrupted') { p.crouch = 6; p.a = 1.1; p.lean = -7; }
  if (s === 'dead' && e.end === 'flee') { p.flee = true; p.stride = Math.sin(e.st * 22) * 7; p.lean = 5; }
  else if (s === 'dead' && e.end !== 'shatter' && e.end !== '') { p.kneel = true; p.crouch = W.D.props.kneelDrop; }
  else if (s === 'dead') { p.crouch = Math.min(18, e.st * 20); p.lean = -5; p.a = 1.3; }
  return p;
}

/** The iron hoop on the back keg with the star core in it is the weak spot: dark gold, red in rage, starlight white flashing while a wind-up can be interrupted; dull once he has given up. */
function hoop(e: Mon, x: number, y: number, P: Pal): void {
  px(x - 9, y - 1, 18, 3, P.ironD); px(x - 9, y - 1, 18, 1, P.iron);
  if (e.dead && !e.shade) { px(x - 2, y - 1, 4, 3, '#3a3440'); return; } // the core has fallen out (logic/absorb.ts rest)
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual (docs/ART.md 星影)
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0, rage = e.phase === 2;
  if (blink) { g.globalAlpha *= 0.4; px(x - 7, y - 6, 14, 13, '#fff6d8'); g.globalAlpha /= 0.4; } // weak spot
  px(x - 3, y - 2, 6, 5, blink ? '#fff6d8' : brk ? '#7a6440' : rage ? '#c8323a' : '#b08d57'); // weak spot
  if (!brk) px(x - 1, y - 1, 2, 2, rage ? '#ff6b6b' : '#d8b878');
  g.globalAlpha = a0;
}

/** The big powder keg on his back, top at y, its fuse sparking lamp orange (big while 火桶落地 winds up). */
function backKeg(e: Mon, x: number, y: number, P: Pal, fuse: number): void {
  px(x - 9, y, 18, 24, P.wood); px(x - 9, y, 3, 24, P.woodD); px(x + 4, y, 2, 24, P.woodD);
  px(x - 9, y + 3, 18, 2, P.ironD);
  hoop(e, x, y + 13, P);
  px(x - 9, y + 20, 18, 2, P.ironD);
  // the fuse: a short cord out of the lid, curling back; its spark is lamp orange (never starlight, docs/ART.md)
  px(x + 1, y - 4, 1, 4, P.woodD); px(x + 2, y - 6, 2, 2, P.woodD);
  if (e.dead && !e.shade) return;
  const on = Math.floor(game.atime * 16) % 2 === 0, r = fuse ? 2 + (on ? 2 : 1) : on ? 1.5 : 1;
  if (!tinted()) { ell(x + 3, y - 7, r + 1, r + 1, LAMP_ORANGE); ell(x + 3, y - 7, r * 0.5, r * 0.5, '#ffd9a0'); }
}

/** A fist-sized keg (belt, hand, thrown) centred at (x, y). */
export function smallKeg(x: number, y: number, P: Pal = OWN): void {
  px(x - 3, y - 4, 6, 8, P.wood); px(x - 3, y - 4, 1, 8, P.woodD); px(x - 3, y - 2, 6, 1, P.ironD); px(x - 3, y + 2, 6, 1, P.ironD);
}

/** The mallet round its grip: handle from −6 back, head 22 long at the end (82 from the grip); with the arm it reaches about 96 px ahead. */
function mallet(x: number, y: number, a: number, P: Pal): void {
  g.save(); g.translate(x, y); g.rotate(a);
  px(-6, -2, 66, 4, P.wood); px(-6, -2, 66, 1, P.woodD);
  px(60, -10, 22, 20, P.wood); px(60, -10, 22, 3, P.woodD); px(60, 7, 22, 3, P.woodD); px(64, -10, 2, 20, P.ironD); px(76, -10, 2, 20, P.ironD);
  g.restore();
}

/** 巴克 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawBuck(e: Mon): void {
  const P = e.shade ? SHADE : OWN, q = pose(e), c = q.crouch, bx = q.lean * 0.6, by = c;
  // the mallet he dropped lies on the floor in front of him while he kneels
  if (q.kneel) mallet(10, -4, 0.04, P);
  // legs in patched leather trousers
  if (q.kneel) { px(-14, -8, 14, 6, P.leatherD); px(-16, -3, 7, 3, P.boot); px(4, -14, 8, 14, P.leatherD); px(0, -14, 12, 5, P.leatherD); px(4, -2, 10, 2, P.boot); }
  else {
    px(-12 + q.stride * 0.4, -22 + c * 0.5, 10, 22 - c * 0.5, P.leatherD); px(-13 + q.stride * 0.4, -3, 12, 3, P.boot);
    px(2 - q.stride * 0.4, -22 + c * 0.5, 10, 22 - c * 0.5, P.leatherD); px(1 - q.stride * 0.4, -3, 13, 3, P.boot);
    px(4 - q.stride * 0.4, -16 + c * 0.5, 5, 4, P.patch);
  }
  // the keg on his back (hugged to his chest while he runs off)
  if (!q.flee) backKeg(e, bx - 14, by - 53, P, q.fuse);
  // a broad body in patched leather armour; the belt with its string of small kegs
  px(bx - 17, by - 52, 34, 32, P.leather); px(bx - 17, by - 52, 34, 3, P.leatherL); px(bx - 17, by - 24, 34, 4, P.leatherD);
  px(bx - 10, by - 44, 8, 7, P.patch); px(bx + 6, by - 34, 7, 6, P.patch);
  px(bx - 10, by - 44, 8, 1, P.stitch); px(bx + 6, by - 34, 1, 6, P.stitch);
  px(bx - 18, by - 24, 36, 4, P.leatherD);
  for (let i = 0; i < 4; i++) if (q.kegs === 0 || i >= q.kegs) smallKeg(bx - 9 + i * 7, by - 17, P);
  // head: the iron bucket helmet with two eye slits, the red bandana knotted under it with its tails behind
  const hx = bx + 3, hy = by - 66;
  px(hx - 9, hy, 18, 15, P.iron); px(hx - 9, hy, 18, 2, P.ironL); px(hx - 10, hy + 13, 20, 2, P.ironD); px(hx - 9, hy + 6, 18, 1, P.ironD);
  px(hx + 1, hy + 4, 7, 2, P.slit); px(hx + 1, hy + 8, 7, 2, P.slit);
  px(hx - 9, hy + 15, 18, 4, P.bandana); px(hx - 14, hy + 15, 5, 3, P.bandana); px(hx - 16, hy + 17, 4, 5, P.bandana);
  if (q.kneel) { // both hands up, giving up
    px(bx - 14, by - 68, 5, 18, P.leather); px(bx - 15, by - 72, 6, 5, P.skin);
    px(bx + 12, by - 68, 5, 18, P.leather); px(bx + 12, by - 72, 6, 5, P.skin);
    return;
  }
  if (q.flee) { // running off hugging the keg to his chest
    backKeg(e, bx + 10, by - 50, P, 0);
    px(bx - 2, by - 40, 22, 5, P.leather); px(bx + 18, by - 40, 5, 5, P.skin);
    return;
  }
  // the throwing arm: back and up with the kegs in hand
  if (q.toss > 0) {
    const ax = bx - 12 - 4 * q.toss, ay = by - 50 - 14 * q.toss;
    px(bx - 14, ay + 4, 5, by - 44 - ay, P.leather); px(ax - 1, ay - 1, 6, 5, P.skin);
    for (let i = 0; i < q.kegs; i++) smallKeg(ax + 2 + (i - (q.kegs - 1) / 2) * 7, ay - 5, P);
  }
  // the mallet arm from the shoulder
  const sx = bx + 6, sy = by - 46;
  px(sx - 3, sy - 2, 7, 8, P.leather); mallet(sx + 4 * Math.cos(q.a), sy + 4 * Math.sin(q.a), q.a, P);
  px(sx + 6 * Math.cos(q.a) - 3, sy + 6 * Math.sin(q.a) - 3, 6, 6, P.skin);
}

/** A thrown keg in the air (its blast circle is drawn by render/warnings.ts), tumbling, its fuse sparking. */
export function drawKeg(p: BombProj, sx: number, sy: number): void {
  g.save(); g.translate(sx, sy - 4); g.rotate(p.t * 9); smallKeg(0, 0); g.restore();
  if (Math.floor(p.t * 20) % 2) px(sx - 1, sy - 11, 3, 3, LAMP_ORANGE);
}
