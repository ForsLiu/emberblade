// 赛勒斯, boss form (docs/ART.md 首领·赛勒斯 M4 一段, BACKLOG 109): a tall thin archmage about 62 tall in a robe of star
// charts; one half of his face and beard old and white, the other young and dark; a hourglass engine about 40 px tall
// floating behind him, a little up (the weak spot: its frame from 30 px behind his middle). His spells' light is 星塔蓝
// touched with 奇术紫 (never starlight white, never cold cyan). The robe's rips follow the HP he has lost, so they close
// again when 倒转 winds his wounds back. 倒转: the hourglass turns right over through the wind-up, the sand flowing up;
// interrupted, it jams askew and the sand spills on the floor. Giving up: sitting in a heap of spilt sand, the engine
// cracked on the floor beside him. Also the boss room's wall (docs/ART.md 第二章的房间·星塔: a huge astronomical clock,
// its hands hanging on the wall) and the clock hands falling on 时针's spots. Faces right; mirrored by the caller.
import { ROOM } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove, bossWarning } from '../logic/boss';
import { bossId, lastRoom } from '../logic/rooms';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';

const OWN = { robe: '#262b56', robeD: '#1a1e40', chart: '#7d8cd0', trim: '#5a6cc0', skin: '#d9a27a', old: '#d8d6cc', young: '#2a2220', frame: '#6a5a3a', frameL: '#9a845a', glass: '#3a4470', sand: '#9b8a62', boot: '#1a1626' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo; the cyan rim is drawn by the caller. */
const SHADE: typeof OWN = { robe: '#1c2148', robeD: '#151938', chart: '#2a3266', trim: '#232a58', skin: '#232a58', old: '#2a3266', young: '#151938', frame: '#151938', frameL: '#232a58', glass: '#1c2148', sand: '#232a58', boot: '#0f1230' };
type Pal = typeof OWN;
/** 星塔蓝 and 奇术紫 (docs/ART.md 赛勒斯: his spells' light); starlight white only for the breakable weak spot. */
const TOWER = '#5a6cc0', ARCANE = '#9b6bff', STAR = '#fff6d8'; // weak spot

/** Hourglass turn (0 upright → 1 upside down), jammed askew, the hand raised (0–1), the clock hand call (0–1), crouch, sitting. */
interface Pose { turn: number; jam: boolean; hand: number; call: number; crouch: number; sit: boolean; glow: number }

function pose(e: Mon): Pose {
  const p: Pose = { turn: 0, jam: false, hand: 0, call: 0, crouch: 0, sit: false, glow: 0 };
  const A = bossMove(e), s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'wind' && A?.do === 'orb') { p.hand = k; p.glow = k; }
  if (s === 'recover' && A?.do === 'orb') p.hand = clamp(1 - e.st / 0.3, 0, 1);
  if ((s === 'wind' || s === 'act') && A?.do === 'marks') p.call = s === 'act' ? 1 : k;
  if (s === 'wind' && A?.do === 'rewind') { p.turn = k; p.glow = k; }
  if (s === 'wind' && A?.do === 'ring') { p.crouch = 3 * k; p.glow = k; }
  if (s === 'interrupted') { p.crouch = 4; if (A?.do === 'rewind') p.jam = true; }
  if (s === 'dead' && e.end !== 'shatter') p.sit = true;
  return p;
}

/** Robe rips: one for every eighth of the HP lost (they close as 倒转 winds the wounds back). */
const rips = (e: Mon): number => (e.dead ? 0 : Math.floor(8 * (1 - clamp(e.hp / (e.maxHp || 1), 0, 1))));

/** The hourglass engine (weak spot) centred at (x, y), turned by `turn` (0–1 → 0–180°), or jammed askew. */
function engine(e: Mon, P: Pal, x: number, y: number, q: Pose): void {
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0, a0 = g.globalAlpha;
  if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual
  g.save(); g.translate(x, y); g.rotate(q.jam ? 0.5 : q.turn * Math.PI);
  if (q.glow > 0 && !tinted()) { g.globalAlpha *= 0.15 + 0.3 * q.glow; ell(0, 0, 14 + 8 * q.glow, 22 + 6 * q.glow, q.turn > 0 ? ARCANE : TOWER); g.globalAlpha = e.shade && !e.dead ? 1 : a0; }
  if (blink) { g.globalAlpha *= 0.4; px(-12, -22, 24, 44, STAR); g.globalAlpha /= 0.4; }
  // brass frame: top and bottom plates, two posts, a gear on the side
  px(-11, -20, 22, 3, P.frameL); px(-11, 17, 22, 3, P.frameL); px(-11, -17, 2, 34, P.frame); px(9, -17, 2, 34, P.frame);
  ell(12, 0, 3, 3, P.frame); ell(12, 0, 1.5, 1.5, P.frameL);
  // the two glass bulbs and the waist
  g.fillStyle = blink ? STAR : P.glass;
  g.beginPath(); g.moveTo(-8, -17); g.lineTo(8, -17); g.lineTo(1, -1); g.lineTo(-1, -1); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-8, 17); g.lineTo(8, 17); g.lineTo(1, 1); g.lineTo(-1, 1); g.closePath(); g.fill();
  // the sand: mostly in the bottom bulb; while it turns, it runs up (the bulbs swap as it turns over)
  if (!blink) {
    const top = q.jam ? 0.5 : 0.3 + 0.5 * q.turn, bot = 1 - top;
    px(-6 * top, -17 + 16 * (1 - top), 12 * top, 16 * top, e.phase === 2 ? ARCANE : P.sand);
    px(-6 * bot, 17 - 16 * bot, 12 * bot, 16 * bot, e.phase === 2 ? ARCANE : P.sand);
    if (q.turn > 0 && !q.jam) px(-0.5, -4, 1, 8, TOWER); // the stream through the waist
  }
  g.restore(); g.globalAlpha = a0;
}

/** 赛勒斯 in palette P with his feet at (0, 0), facing right. */
function body(e: Mon, P: Pal, q: Pose): void {
  const W2 = W.D.bosses.cyrus, [wx, wy] = W2.weak;
  if (q.sit) { sitting(e, P, wx); return; }
  const c = q.crouch, float = Math.sin(e.anim * 2) * 2;
  // the engine floats behind him, a little up (behind the body)
  engine(e, P, wx, -wy + float, q);
  // long robe to the floor, star charts on it, rips for the HP lost
  g.fillStyle = tinted() ? P.robe : P.robe; g.beginPath(); g.moveTo(-6, -46 + c); g.lineTo(6, -46 + c); g.lineTo(11, 0); g.lineTo(-11, 0); g.closePath(); g.fill();
  px(-11, -3, 22, 3, P.robeD); px(-1, -44 + c, 2, 42 - c, P.trim);
  for (const [sx, sy] of [[-6, -30], [4, -22], [-3, -14], [6, -38], [-8, -8]] as const) { px(sx, sy + c, 1, 1, P.chart); px(sx + 1, sy + c + 1, 1, 1, P.chart); }
  px(-5, -26 + c, 6, 1, P.chart); px(2, -18 + c, 5, 1, P.chart);
  for (let i = 0; i < rips(e); i++) { const rx = -8 + ((i * 7) % 15), ry = -40 + c + ((i * 11) % 34); px(rx, ry, 3, 1, P.robeD); px(rx + 1, ry + 1, 2, 1, '#0d0f24'); }
  px(-5, -2, 4, 2, P.boot); px(2, -2, 4, 2, P.boot);
  // shoulders and the hood's collar
  px(-7, -48 + c, 14, 4, P.robeD); px(-7, -48 + c, 14, 1, P.trim);
  // head: tall and thin; the back half old and white, the front half young and dark (hair and beard)
  const hx = 1, hy = -54 + c;
  ell(hx, hy, 4, 5, P.skin);
  px(hx - 4, hy - 6, 4, 6, P.old); px(hx, hy - 6, 4, 4, P.young); // hair
  px(hx - 3, hy + 2, 3, 7, P.old); px(hx, hy + 2, 3, 7, P.young); // beard
  px(hx + 2, hy - 1, 1, 1, '#1a1420');
  // the back arm calls the clock hands down; the front arm is raised for 星弹 (the orb gathers in his palm)
  if (q.call > 0) { px(-8, -46 + c - 8 * q.call, 3, 12, P.robeD); px(-8, -48 + c - 8 * q.call, 3, 3, P.skin); }
  else px(-9, -44 + c, 3, 16, P.robeD);
  // raised, the palm is where the orb leaves (bosses.json orb `muzzle`: 24 ahead, 36 up)
  const [mx, mz] = W2.attacks.orb.muzzle!, ay = -42 + c + (42 - mz - 1) * q.hand, reach = 8 + (mx - 19) * q.hand; // the glow's centre (8 + reach + 3) lands on mx
  px(5, ay, reach, 3, P.robeD); px(5 + reach, ay - 1, 3, 4, P.skin);
  if (q.hand > 0 && !tinted()) { const a0 = g.globalAlpha; g.globalAlpha *= 0.4 + 0.6 * q.hand; ell(8 + reach + 3, ay + 1, 2 + 3 * q.hand, 2 + 3 * q.hand, TOWER); ell(8 + reach + 3, ay + 1, 1 + q.hand, 1 + q.hand, ARCANE); g.globalAlpha = a0; }
}

/** Sitting in his spilt sand, the robe spread, the engine cracked on the floor behind him. */
function sitting(e: Mon, P: Pal, wx: number): void {
  // the heap of spilt sand
  ell(0, -1, 24, 4, P.sand); ell(wx * 0.6, -2, 10, 3, P.sand);
  // the cracked engine lying on its side behind him
  px(wx - 16, -10, 32, 3, P.frameL); px(wx - 16, -3, 32, 3, P.frameL); px(wx - 12, -8, 24, 6, P.glass);
  px(wx - 2, -10, 1, 10, '#0d0f24'); px(wx + 4, -9, 1, 6, '#0d0f24');
  // seated: knees up, robe spread on the floor, head bowed
  g.fillStyle = P.robe; g.beginPath(); g.moveTo(-6, -30); g.lineTo(6, -30); g.lineTo(14, -2); g.lineTo(-12, -2); g.closePath(); g.fill();
  px(-12, -3, 26, 3, P.robeD); px(4, -14, 10, 4, P.robeD); px(-1, -28, 2, 26, P.trim);
  const hx = 3, hy = -35;
  ell(hx, hy, 4, 5, P.skin); px(hx - 4, hy - 6, 4, 6, P.old); px(hx, hy - 6, 4, 4, P.young);
  px(hx - 3, hy + 2, 3, 6, P.old); px(hx, hy + 2, 3, 6, P.young);
  px(8, -20, 6, 3, P.robeD); px(13, -20, 3, 3, P.skin); // a hand on his knee
  void e;
}

/** 赛勒斯 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawCyrus(e: Mon): void { body(e, e.shade ? SHADE : OWN, pose(e)); }

/** Dark stone and brass of the tower (docs/ART.md 第二章的房间·星塔). */
const STONE = '#1e2036', STONE_L = '#2c2f4c', BRASS = '#8a744a', BRASS_L = '#b09660', FACE = '#141628';
/** The clock's centre (world x): the middle of the first screen, where 赛勒斯 lands in front of it. */
const CLOCK_X = 330;

/**
 * 星塔's boss room (docs/ART.md 第二章的房间·星塔): one wall is a huge astronomical clock, its hour and minute hands clear
 * to see, rings of star-chart lines on the floor in front of it. Drawn behind everyone.
 */
export function drawClockWall(cam: number): void {
  if (bossId() !== 'cyrus' || !lastRoom() || game.dojo) return;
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
