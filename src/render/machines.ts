// 发条师's machines (BACKLOG 205, docs/ART.md 机械): brass and brown wood, a wind-up key turning on the back, a point of star
// gold on the chest. They take no hits, so no outline; over the hero at most four tenths solid, as any summon (render/summons.ts).
// 发条师 (BACKLOG 208): 上发条, a loosened spring, its last seconds, 齐射's target over a head, the little row on the HUD. 火焰喷射器's tongue of fire is here too: over the crowd.
import { asksWind, BARREL, legionAll, legionNow, machinesOut, rallyMark, runsLow, windable, woundTo, type Machine } from '../logic/machines';
import { drawApart, drawBee, drawGuard, drawSeams, overheated, SIZE } from './machinesBig';
import { flight } from './muster';
import { legsOn, mitesNow, springK, type Mite } from '../logic/clockGear';
import { musterNow } from '../logic/muster';
import { ARM_MOUTH, armsHeld, armsNow } from '../logic/exosuit';
import { NOZZLE } from '../logic/heavy';
import { VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { bossOf } from '../logic/rooms';
import { g, px, setTint, tintColor } from './gfx';
import { FAINT, solidity } from './summons';
import { stepBack } from './clearView';
import { isElite } from '../logic/status';
import { cx, S } from './screen';
import { flush, rect } from './batch';

const BRASS = '#b08d57', BRASS_DK = '#7a5c34', BRASS_LT = '#e0c088', WOOD = '#6b4a2f', WOOD_DK = '#46301f', IRON = '#565668', IRON_LT = '#8a8a9c', IVORY = '#efe3c8', /** 炮台, 发条兵: a shade lighter than 铁卫 behind them */ BODY = '#cfa562', DARK = '#241d1a', GOLD = '#ffd36b', STAR = '#fff6d8', FIRE = '#ff8a2a', LAMP = '#ffb347', SMOKE = '#5a5a68';

/** The machines from the back row to the front, for render/scene.ts to put between the actors. */
export const machineRows = (): Machine[] => [...machinesOut()].sort((a, b) => a.y - b.y);

/** Three turns of the key take this long as it is wound, s. */
const WOUND = 0.45;
/** The clock its body moves by, its own: slower and slower as the spring loosens (BACKLOG 245); in its last seconds it goes in jerks. */
const ticks = (q: Machine): number => (runsLow(q) ? Math.floor(q.t * 5) / 7 : q.go);
/** Rectangles [x, y, w, h, colour] with one dark edge round them all: a machine must be found among brown posts and belts (BACKLOG 227). */
type Rect = readonly [number, number, number, number, string];
function edged(l: readonly Rect[]): void { for (const [x, y, w, h] of l) px(x - 1, y - 1, w + 2, h + 2, DARK); for (const [x, y, w, h, c] of l) px(x, y, w, h, c); }
/** The key on its back, turning (a wide bow, then edge on): spun three times round as it is wound; the looser the spring, the more it hangs askew and the longer the end of it hangs out;
 * running down it stops and goes. It glints while a roll past would wind it; 发条工坊 3 件's is ivory and a size bigger (BACKLOG 227). */
function key(x: number, y: number, q: Machine): void {
  const age = game.atime - q.wound, u = (q.t * 1.6) % 1, a = age < WOUND ? (age / WOUND) * Math.PI * 6 : runsLow(q) ? (Math.floor(q.t * 1.6) + Math.min(1, u * 4)) * 1.1 : q.go * 5, long = springK() > 1, far = long ? 4 : 3;
  for (let i = 0; i < Math.min(4, q.loose) * 2; i++) px(x + 2 + (i % 2) * 2, y + 3 + i, 2, 1, i % 2 ? IRON_LT : STAR); // the end of the spring, a coil longer each time
  g.save(); if (q.loose) { g.translate(x + 3, y + 1); g.rotate(-0.22 * Math.min(4, q.loose)); g.translate(-x - 3, -y - 1); }
  const w = Math.abs(Math.cos(a)); px(x + 2, y + 1, 3, 1, BRASS_DK); const h = Math.max(1, Math.round(w * far)); const lit = legionNow() > 0 && windable(q) && Math.sin(q.t * 7) > 0.2; if (lit) px(x - 3, y - h - 2, 8, h * 2 + 7, GOLD); /* a ring of gold round it: an ivory key alone glints unseen (BACKLOG 245) */ px(x - 1, y - h, 4, h * 2 + 3, DARK); px(x, y + 1 - h, 2, h * 2 + 1, lit ? STAR : long ? IVORY : BRASS_LT); if (h > 1) px(x, y + 1, 1, 1, DARK); if (age < WOUND) { const c = g.globalAlpha; g.globalAlpha = c * 0.5; px(x - 1, y - 3, 4, 9, GOLD); g.globalAlpha = c; } g.restore();
}
/** 发条兵, 16 px: a barrel on two short legs, rocking as it runs, a lit fuse on its head, both hands held out. */
function drawRunner(q: Machine): void {
  if (q.hop !== null && q.M.kind === 'windup') g.translate(0, -Math.round(Math.sin((1 - q.hop / q.M.hop) * Math.PI * 0.6) * (q.small ? 5 : 9))); // the hop before it goes off
  if (q.small) { drawLittle(q); return; }
  const s = Math.floor(ticks(q) * 14) % 4, a = s === 0 ? 4 : s === 2 ? -4 : 0, up = s % 2;
  edged([[-4 + a, -4, 3, 4, BRASS_LT], [1 - a, -4, 3, 4, BRASS]]); px(-4 + a, -1, 4, 1, WOOD_DK); px(1 - a, -1, 4, 1, WOOD_DK);
  g.save(); g.rotate(a * 0.034); key(-9, -9 - up, q);
  edged([[-4, -12 - up, 8, 9, WOOD], [-5, -10 - up, 10, 5, WOOD], [-2, -14 - up, 5, 2, BRASS], [5, -9 - up, 4, 2, BODY]]); // the barrel, the lid, the hands
  px(-4, -12 - up, 3, 9, '#94693f'); px(-5, -11 - up, 10, 2, BODY); px(-5, -11 - up, 10, 1, BRASS_LT); px(-5, -5 - up, 10, 2, BODY); px(-5, -5 - up, 10, 1, BRASS_LT); // its hoops
  px(0, -8 - up, 3, 3, GOLD); px(1, -7 - up, 1, 1, STAR); // its heart
  px(8, -10 - up, 2, 3, BRASS_LT); px(1, -13 - up, 1, 1, STAR); // its hands; an eye under the lid
  px(0, -16 - up, 1, 2, WOOD_DK); fuse(0, -17 - up, q); g.restore();
}
/** The lit end of a fuse, spitting. */
function fuse(x: number, y: number, q: Machine): void { const f = Math.floor(q.t * 30) % 3; px(x - 1 + (f % 2), y - 1, 2, 2, f ? GOLD : FIRE); px(x + f - 1, y - 2, 1, 1, STAR); }
/** A little 发条兵, 9 px and its fuse (docs/ART.md: no hands, quick legs), dot for dot: the big one shrunk was a blur (BACKLOG 227). */
function drawLittle(q: Machine): void {
  const s = Math.floor(ticks(q) * 24) % 4, a = s === 0 ? 3 : s === 2 ? -3 : 0, up = s % 2;
  edged([[-3 + a, -2, 2, 2, BRASS_LT], [1 - a, -2, 2, 2, BRASS_LT], [-3, -8 - up, 7, 5, BODY], [-2, -9 - up, 5, 1, BRASS]]);
  px(-3, -8 - up, 7, 1, STAR); px(-3, -4 - up, 7, 1, WOOD); px(0, -7 - up, 2, 2, FIRE); px(3, -7 - up, 1, 1, DARK); px(-5, -7 - up, 1, s < 2 ? 3 : 1, BRASS_LT);
  px(0, -11 - up, 1, 2, WOOD_DK); const f = Math.floor(q.t * 30) % 3; px(-1, -13 - up, 3, 2, f ? GOLD : FIRE); px(f - 1, -14 - up, 1, 1, STAR);
}
/** 哨戒炮台, 22 px: a tripod, a short barrel, one eye on top looking about; the whole of it jerks back as it fires. */
function drawTurret(q: Machine): void {
  const age = q.shot ? game.atime - q.shot.at : 9, back = age < 0.12 ? -Math.round((1 - age / 0.12) * 3) : 0, rise = Math.max(0, Math.round((1 - q.t / 0.15) * 6));
  g.translate(0, rise); // it unfolds as it is set down
  if (legsOn()) { // 钥匙串 3 件 (BACKLOG 222): three jointed legs, a knee standing out each side, stepping by turns
    const s = q.walk ? Math.floor(q.ran / 7) % 4 : 0, a = s === 1 ? 2 : s === 3 ? -2 : 0, up = (k: number): number => (q.walk && (s + k) % 2 ? 2 : 0); if (s % 2) g.translate(0, -1);
    px(-3, -10, 7, 5, DARK); px(-2, -9, 5, 3, BRASS_DK); for (const [hip, knee, foot, k] of [[-3, -8, -9 + a, 0], [2, 7, 8 - a, 1], [0, 0, -(a >> 1), 1]] as const) { const y = -up(k); px(Math.min(hip, knee), -8, Math.abs(knee - hip) + 2, 2, k ? BRASS : BRASS_DK); px(knee, -8, 2, 5, BRASS); px(Math.min(knee, foot), -4 + y, Math.abs(foot - knee) + 2, 2, BRASS_LT); px(foot, -3 + y, 2, 3, IRON); px(foot - 1, -1 + y, 4, 1, DARK); }
  } else { edged([[-1, -9, 3, 5, BRASS_DK], [-3, -6, 2, 3, BODY], [-6, -3, 3, 3, BODY], [3, -6, 2, 3, BODY], [5, -3, 3, 3, BODY]]); px(0, -4, 1, 4, WOOD_DK); } // three legs
  if (runsLow(q)) g.translate(0, Math.floor(q.t * 5) % 3 ? 1 : 0); // sinking on its legs and catching itself
  g.translate(back, 0); key(-10, -14, q);
  edged([[-6, -17, 11, 8, BODY], [-3, -22, 6, 5, BRASS]]); px(-6, -17, 11, 2, '#f0d39a'); px(-6, -10, 11, 1, BRASS_DK); px(-4, -14, 3, 3, GOLD); px(-3, -13, 1, 1, STAR); // the body and its heart
  const tired = runsLow(q) && age > 0.2, dip = tired ? 3 : 0; // run down, the barrel hangs and the eye goes dim
  px(5, -BARREL - 3 + (dip ? 1 : 0), 4, 7, DARK); px(8, -BARREL - 4 + dip, 6, 9, DARK); px(5, -BARREL - 2 + (dip ? 1 : 0), 4, 5, IRON); px(8, -BARREL - 2 + dip, 4, 5, IRON); px(5, -BARREL - 2 + (dip ? 1 : 0), dip ? 4 : 7, 1, '#8a8a9c'); px(11, -BARREL - 3 + dip, 2, 7, BRASS_DK); px(12, -BARREL - 1 + dip, 1, 3, DARK); // the barrel
  px(-2, -20, 4, 3, BRASS_DK); px(-3, -22, 6, 3, BODY); const look = q.target ? 2 : Math.round(Math.sin(ticks(q) * 1.7) * 2); px(-1 + look, -22, 2, 2, tired ? BRASS_DK : q.target ? LAMP : STAR); // the eye
  if (age > 0.12 && age < 0.7) { const s = Math.round(age * 12); px(12, -BARREL - 4 - s, 2, 2, SMOKE); }
}
/** A 铁卫 in front of a boss or an elite is seen through: its wind-up and its weak spot must show (playtest 215). */
const hides = (q: Machine): number => (q.M.kind === 'guard' && W.ents.some((m) => (m.kind === 'boss' || (m.kind === 'post' && m.post?.size !== 'mob') || isElite(m)) && !m.dead && m.y < q.y && Math.abs(m.x - q.x) < m.w / 2 + SIZE.guard[0] / 2 + 12) ? FAINT : 1);
/** How wide and high each is drawn (render/clearView.ts crowd). */
export const sizeOf = (q: Machine): readonly [number, number] => SIZE[q.M.kind];
/** One machine, stepped `back` when it is one too many on a boss (BACKLOG 249b); a 炮台's shot is a thin star-gold line to what it struck. */
export function drawMachine(q: Machine, cam: number, back?: number): void {
  const fl = flight(q); if (!fl) return; const x = Math.round(q.x + fl.dx - cam); if (x < -40 || x > VW + 40) return; // part of 总装巨像, on its way there or home (BACKLOG 219)
  const a = g.globalAlpha, h = W.hero, tint = tintColor(); g.globalAlpha = a * Math.min(h && q.y > h.y ? solidity(q.x, q.y, SIZE[q.M.kind][0] / 2) : 1, hides(q), stepBack(q, back)); // (only one in front of the hero could hide them)
  const hot = q.off === null ? overheated() : 0;
  if (game.atime - q.wound < 0.1) setTint('#ffe9b0'); // all of it lights up as it is wound
  const beat = q.again && q.again.left < 0.16 ? 1.5 : 0; // 发条心 (BACKLOG 222): a shiver runs through it before it goes once more
  g.save(); g.translate(x + Math.round(Math.sin(q.t * 90) * (hot ? 1.5 + hot * 1.5 : beat)), Math.round(q.y + fl.dy)); g.scale(q.face, 1); g.save();
  if (q.air) { const u = 1 - q.air.left / q.air.T; g.translate(0, -8 - Math.sin(u * Math.PI) * 34); g.rotate(u * Math.PI * 2); g.translate(0, 8); } // head over heels out of the smoke
  const body = (): void => { g.save(); if (q.off !== null) drawApart(q); else if (q.M.kind === 'windup') drawRunner(q); else if (q.M.kind === 'turret') drawTurret(q); else if (q.M.kind === 'bee') drawBee(q, runsLow(q)); else drawGuard(q, runsLow(q), (u, v) => key(u, v, q)); g.restore(); };
  body(); if (hot && (hot * 2) % 1 < 0.6) { const c = g.globalAlpha; g.globalAlpha = c * 0.6; setTint(hot > 0.5 ? LAMP : FIRE); body(); g.globalAlpha = c; setTint(tint); } // 超载: the whole of it glows, twice (BACKLOG 227)
  g.restore(); if (hot) drawSeams(q, hot); g.restore(); setTint(tint);
  const s = q.shot, bee = q.M.kind === 'bee'; if (s && game.atime - s.at < 0.07) { g.strokeStyle = bee ? BRASS_LT : GOLD; g.lineWidth = 1; g.beginPath(); g.moveTo(x + q.face * (bee ? 8 : 14), q.y - (bee ? q.z - 1 : BARREL)); g.lineTo(s.x - cam, s.y - s.z); g.stroke(); px(Math.round(s.x - cam) - 1, Math.round(s.y - s.z) - 1, 3, 3, STAR); }
  g.globalAlpha = a;
}

/** 齐射's target (docs/ART.md): three brass rings and a point, dropping onto the head of the one pointed at, above the row of ailments; going faint in its last half second. */
export function drawRallyMark(cam: number): void {
  const k = rallyMark(); if (!k) return;
  /** Over the numbers of the first blows, which come up from the head. */ const HIGH = 44, { m, left } = k, age = W.D.skills.rally.rally!.mark - left, x = Math.round(m.x - cam), y = Math.round(m.y - m.z - m.h - HIGH - Math.max(0, 1 - age / 0.12) * 14), a = g.globalAlpha;
  g.globalAlpha = a * Math.min(1, left / 0.5);
  for (const [r, w, col] of [[8.5, 3, DARK], [8.5, 1.4, BRASS_LT], [5.5, 1.4, '#c9a24a'], [2.8, 1.2, BRASS_LT]] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r, 0, 0, Math.PI * 2); g.stroke(); }
  px(x - 1, y - 1, 2, 2, STAR); for (const [u, v, w, h] of [[-12, -1, 3, 1], [9, -1, 3, 1], [-1, -12, 1, 3], [-1, 9, 1, 3]]) px(x + u, y + v, w, h, '#c9a24a');
  g.globalAlpha = a;
}

/** 钥匙串 2 件's arc of light (BACKLOG 222, 227): one of the keys along it, its bow to the hero, going out. */
export function drawKeyLight(x: number, y: number, k: number): void {
  x = Math.round(x); y = Math.round(y); const a = g.globalAlpha; g.globalAlpha = a * Math.min(1, k * 1.6);
  px(x - 5, y - 3, 6, 7, DARK); px(x, y - 1, 7, 5, DARK); px(x - 4, y - 2, 4, 5, IVORY); px(x - 3, y - 1, 2, 3, DARK); px(x, y, 6, 1, IVORY); px(x + 2, y + 1, 1, 1, GOLD); px(x + 4, y + 1, 1, 2, GOLD); g.globalAlpha = a;
}

/** Over everybody: a big key spinning three times round over a machine being wound, with it a small one in lamp orange, stopping and going, over one in its last seconds (only 发条师 can do anything about it). */
export function drawMachineKeys(cam: number): void {
  if (!legionNow()) return;
  for (const q of machinesOut()) {
    if (q.off !== null || q.joined || q.small) continue;
    const x = Math.round(q.x - cam), top = Math.round(q.y) - (SIZE[q.M.kind][1] + (q.M.kind === 'windup' ? 5 : 2) + Math.round(q.z)), age = game.atime - q.wound; if (x < -20 || x > VW + 20) continue;
    if (age < WOUND) {
      const w = Math.max(1, Math.round(Math.abs(Math.cos((age / WOUND) * Math.PI * 3)) * 5)), y = top - 26 - Math.round(Math.sin((age / WOUND) * Math.PI) * 3);
      px(x - w - 1, y - 1, w * 2 + 3, 9, DARK); px(x - 1, y + 6, 4, 9, DARK); px(x - w, y, w * 2 + 1, 7, BRASS_LT); px(x - w, y, w * 2 + 1, 1, STAR); if (w > 2) { px(x - w + 1, y + 2, w - 1, 3, DARK); px(x + 1, y + 2, w - 1, 3, DARK); } px(x, y + 7, 2, 7, '#c9a24a'); px(x + 2, y + 11, 2, 2, '#c9a24a');
    } else if (asksWind(q) && q.hop === null) {
      const u = (q.t * 1.6) % 1, w = u < 0.25 ? 1 : 2, y = top - 11; if (u > 0.85) continue;
      px(x - w - 1, y - 1, w * 2 + 3, 6, DARK); px(x - 1, y + 4, 3, 5, DARK); px(x - w, y, w * 2 + 1, 4, FIRE); if (w > 1) { px(x - 1, y + 1, 1, 2, DARK); px(x + 1, y + 1, 1, 2, DARK); } px(x, y + 4, 1, 4, FIRE); px(x + 1, y + 6, 1, 1, FIRE);
    }
  }
}

/** 蜂后's little ones (BACKLOG 222): smaller than a 旋翼蜂 and striped; `front`: those before the hero's row, else those behind. Going out in their last half second. */
export function drawMites(cam: number, front: boolean): void {
  const h = W.hero; if (!h) return; const a = g.globalAlpha;
  const l = mitesNow(), few = l.length <= THICK; l.forEach((q, i) => { if (q.y > h.y === front) mite(q, cam, a, few ? 0 : i % 2 ? -1 : 1); });
  g.globalAlpha = a;
}
/** More than this many and only one of each two is drawn, a size bigger; the other's shots still are (BACKLOG 227). */
const THICK = 8;
function mite(q: Mite, cam: number, a: number, b: number): void {
  const x = Math.round(q.x - cam), y = Math.round(q.y - q.z), f = q.face, k = q.left < 0.5 && Math.floor(q.left * 16) % 2 ? 0.35 : 1, s = q.shot, age = s ? game.atime - s.at : 9; if (x < -10 || x > VW + 10) return;
  // the blades stand clear over the body, wide and narrow by turns; the body in black and yellow stripes, a sting behind
  const w = [6, 4, 2, 4][Math.floor(q.t * 26) % 4], L = (u: number, n: number): number => (f > 0 ? x + u : x - u - n);
  if (b >= 0) {
    g.globalAlpha = a * 0.85 * k; px(x - w - b, y - 6 - b, (w + b) * 2, 1 + b, STAR); g.globalAlpha = a * k; px(x, y - 5 - b, 1, 2 + b, IRON);
    px(x - 5 - b, y - 4 - b, 10 + b * 2, 6 + b * 2, DARK); px(x - 4 - b, y - 3 - b, 8 + b * 2, 4 + b * 2, GOLD); px(L(-3 - b, 1 + b), y - 3 - b, 1 + b, 4 + b * 2, DARK); px(L(-1, 1 + b), y - 3 - b, 1 + b, 4 + b * 2, DARK); px(L(1 + b, 3), y - 3, 3, 3, BRASS); px(L(2 + b, 1), y - 2, 1, 1, STAR); px(L(-7 - b, 2), y - 1, 2, 1, STAR);
  }
  if (s && age < 0.06) { g.strokeStyle = GOLD; g.lineWidth = 1; g.beginPath(); g.moveTo(x + f * 3, y); g.lineTo(s.x - cam, s.y - s.z); g.stroke(); px(Math.round(s.x - cam) - 1, Math.round(s.y - s.z) - 1, 2, 2, STAR); }
}

/** 发条心 (BACKLOG 222): as a machine goes once more a little heart of gears jumps up over it, bright, and is gone. */
const BEAT = 0.45, HEART = ['.#.#.#.', '#######', '##ooo##', '.#o*o#.', '##ooo##', '#######', '.#.#.#.'];
export function drawBeats(cam: number): void {
  for (const q of machinesOut()) {
    const u = q.beat === undefined ? 1 : (game.atime - q.beat) / BEAT; if (u >= 1) continue;
    const big = u < 0.25 ? 2 : 1, x = Math.round(q.x - cam) - (7 * big) / 2, y = Math.round(q.y - q.z) - SIZE[q.M.kind][1] - 12 - Math.round(Math.sin(Math.min(1, u * 2) * Math.PI * 0.5) * 8) - (7 * big) / 2, a = g.globalAlpha; g.globalAlpha = a * Math.min(1, (1 - u) * 3);
    px(x - 1, y - 1, 7 * big + 2, 7 * big + 2, DARK); HEART.forEach((r, j) => { for (let i = 0; i < 7; i++) if (r[i] !== '.') px(x + i * big, y + j * big, big, big, r[i] === '#' ? BRASS_LT : r[i] === 'o' ? GOLD : STAR); }); g.globalAlpha = a;
  }
}

/** 7 × 7 each: a 发条兵 (its fuse, two legs), a 炮台 (its eye, its barrel, a tripod), a 旋翼蜂 (its blades, its tail), a 铁卫 (long arms, the furnace). */
const ICON: Record<Machine['M']['kind'], readonly string[]> = {
  windup: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..#.#..', '.##.##.'],
  turret: ['..##...', '.#####.', '.######', '.#####.', '...#...', '..###..', '.#.#.#.'],
  bee: ['.......', '###.###', '...#...', '.#####.', '.######', '..###..', '......#'],
  guard: ['..###..', '#######', '##...##', '##.#.##', '##...##', '#.###.#', '..#.#..'],
};
/** How many of them the HUD draws one by one. */
const SHOWN = 6;
/** 发条师's machines on the HUD (docs/ART.md 机械的小图标), the oldest first from (x, y), a line under each for its spring: brass, lamp orange as it runs low. What it drew and where it ends; null for others. */
export function drawMachinesHud(x: number, y: number): { n: number; shown: number; low: number; end: number } | null {
  const n = legionAll(), all = machinesOut().filter((q) => !q.gear).slice(0, SHOWN); if (!n) return null;
  const R = (a: number, b: number, c: number, d: number, col: string): void => { cx.fillStyle = col; cx.fillRect(a * S, b * S, c * S, d * S); };
  all.forEach((q, i) => {
    const u = x + i * 8.5, low = asksWind(q), full = !!q.joined, still = !!musterNow(); /* 总动员: none runs down, each stays as loose as it was (BACKLOG 245) */ const to = q.stay ? 0 : woundTo(q) / q.M.life; cx.globalAlpha = q.off === null ? 1 : 0.35; // in pieces (BACKLOG 215)
    R(u - 0.6, y - 0.6, 8.2, 10, '#0b0810');
    ICON[q.M.kind].forEach((row, j) => { for (let c = 0; c < 7; c++) if (row[c] === '#') rect(low && (q.t * 1.6) % 1 < 0.5 ? FIRE : j < 2 ? '#f0d38a' : '#c9a24a', (u + c) * S, (y + j) * S, 1.02 * S, 1.02 * S); }); flush(cx);
    R(u, y + 7.7, full ? 7 : 7 * Math.min(1, q.life / q.M.life), 1.2, '#4a5480'); /* as long as it was last wound: full of that is full speed (BACKLOG 245) */ R(u, y + 7.7, full ? 7 : 7 * Math.min(1, q.left / q.M.life), 1.2, low ? FIRE : full || still ? GOLD : '#c9a24a');
    if (!full && q.left > q.M.life && !low) { const w = 7 * Math.min(1, q.left / q.M.life - 1); R(u + 7 - w, y + 7.7, w, 1.2, IVORY); } // what 发条工坊 3 件 winds it past its own spring
    if (!full && to > 0 && windable(q)) R(u + Math.min(6.2, 7 * to), y + 7.1, 0.8, 2.4, STAR); cx.globalAlpha = 1; // a roll past now winds it as far as this (BACKLOG 227)
  });
  return { n, shown: all.length, low: all.filter((q) => q.off === null && runsLow(q)).length, end: x + all.length * 8.5 };
}

/** Where on the screen the weak spots low enough for the fire to lie over them are. */
const weakAt = (cam: number, y: number): number[] => W.ents.filter((e) => e.kind === 'boss' && !e.dead && Math.abs(e.y - y) < 60).flatMap((e) => { const w = bossOf(e).weak; return w[1] < 50 ? [e.x + e.face * w[0] - cam] : []; });
/** 火焰喷射器's tongue (docs/ART.md): from the nozzle as far as it burns, lamp orange to wood brown in three layers, smoke along its edge. */
export function drawFlame(cam: number): void {
  const h = W.hero, q = armsNow().find((r) => r.d.multi?.status === 'burn'), own = h?.state === 'move' && h.move?.multi?.status === 'burn', d = q ? q.d.multi : own ? h.move!.multi : null; if (!h || !d || (q && armsHeld(h))) return; // an arm's of 天降重装 (BACKLOG 217), or his own
  const mt = q ? q.t : h.mt, at = q ? { x: ARM_MOUTH.flamer[0], z: ARM_MOUTH.flamer[1] } : NOZZLE; if (mt < d.from - 0.06) return;
  const grow = Math.min(1, (mt - d.from + 0.06) / 0.12), dying = mt > d.to ? 1 - (mt - d.to) / 0.1 : 1; if (dying <= 0) return;
  const far = (d.box[1] - at.x) * grow, x0 = Math.round(h.x - cam) + h.face * at.x, y0 = Math.round(h.y - h.z) - at.z, a = g.globalAlpha, t = game.atime, step = 5, spots = weakAt(cam, h.y), n = Math.ceil(far / step), from = dying < 1 ? Math.floor((1 - dying) * n) : 0;
  for (const [col, len, k, al] of [['#8a4a24', 1, 1, 0.55], [FIRE, 0.92, 0.72, 0.85], [LAMP, 0.72, 0.42, 0.95], [STAR, 0.36, 0.2, 1]] as const) {
    g.globalAlpha = a * al;
    for (let i = from; i < n * len; i++) {
      const u = i / Math.max(1, n * len), wide = (2 + 15 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.62)) * (u > 0.82 ? (1 - u) / 0.18 : 1) * k, flick = Math.sin(t * 38 - i * 1.1) * 2.2 * u + Math.sin(t * 23 + i * 0.7) * 1.5 * u, hi = Math.max(1, Math.round(wide + Math.sin(t * 47 - i * 1.9) * 1.6 * u));
      g.globalAlpha = a * al * (spots.some((q) => Math.abs((h.face > 0 ? x0 + i * step + step / 2 : x0 - i * step - step / 2) - q) < 16) ? 0.35 : 1); // seen through where it lies over a boss's weak spot (playtest 205)
      px(h.face > 0 ? x0 + i * step : x0 - i * step - step, Math.round(y0 + flick - hi * 0.55 - u * 3), step, hi, col);
    }
  }
  g.globalAlpha = a;
}
