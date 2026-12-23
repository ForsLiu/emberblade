// M2 small monsters, part two (BACKLOG 32), drawn from docs/ART.md 小怪 (redrawn for M6, BACKLOG 179): 失控发条兵 (a runaway brass mining robot with a
// drill hand, leaking steam) and the elite 星骸魔像 (a golem of crater stones with a star shard core in its chest — the weak
// spot). Faces right; mirrored by the caller for face −1. Also the elite's little shield over the head while armored, and
// the thrown rock.
import { clamp } from '../logic/util';
import { game, W } from '../logic/state';
import { breakable } from '../logic/combat';
import { slamCrack } from '../logic/clockGolem';
import { isElite, statusOf } from '../logic/status';
import type { BombProj, Mon } from '../logic/types';
import { g, px, ell } from './gfx';
import { limb, type Ramp } from './figure';
import { dome, hull, lightOn } from './bossFigure';
import { breathe, CYAN, CYAN_L, gait, jolt, leg, loose, mob, part, puff, stance } from './mobFigure';

const BRASS: Ramp = ['#e0b860', '#a87a34', '#5e4220'], IRON: Ramp = ['#8a8e98', '#4c505c', '#2a2d36'], STEAM = '#b9bec6', DIAL = '#d8d4c4';
const ROCK_L = '#a0968a', ROCK = '#6e665c', ROCK_D = '#443e3a', STONES: Ramp = [ROCK_L, ROCK, ROCK_D], STONES_D: Ramp = [ROCK, ROCK_D, '#2c282a'], MOSS = '#4c5e44';
/** docs/ART.md: the star shard core is 星屑 (starlight gold), white flashing while the wind-up can be interrupted. */
const CORE = '#e8c872', CORE_HOT = '#fff6d8'; // weak spot

/** 失控发条兵: a squat brass boiler on two stumpy legs, one cold cyan eye, the big winding key turning on its back, a drill for a right hand, steam from the valve. */
export function drawClock(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.clock.attacks.drill, b = breathe(e); let reach = 0, lean = jolt(e, 4), spin = e.anim * 1.5, L = gait(e, 10, 4, 2), sh = 0, sink = 0;
  if (s === 'wind') { const k = part(e, A.wind * 0.8); reach = -8 * k; lean = -3 * k; sink = Math.round(2 * k); spin = e.st * 9; L = stance(1, 3); sh = Math.floor(e.st * 30) % 2; }
  if (s === 'drill') { const k = part(e, 0.05); reach = -8 + 13 * k; lean = 6 * k; spin = e.st * 16; L = stance(6, 5); sh = Math.floor(e.st * 30) % 2; }
  if (s === 'recover') { const k = part(e, A.recover); reach = 5 * (1 - k); lean = 6 * (1 - k); L = stance(6 - 4 * k, 5 - 4 * k); }
  if (s === 'air' || s === 'down' || e.dead) { reach = -2 * part(e, 0.4); L = stance(4, 2); }
  const y0 = L.dip + sink - (b.up ? 1 : 0), bx = Math.round(lean * 0.6), dx = bx + 11 + Math.round(reach) + sh, dy = y0 - 14;
  mob(e, sx, sy, false, () => {
    // the key on its back: seen edge on, then wide, as it turns
    const w = [5, 4, 2, 4][Math.floor(spin * 4) % 4], kx = bx - 11; px(kx, y0 - 17, 5, 2, IRON[0]); hull([[-22, -1, 1], [-20, -2, 2], [-12, -2, 2], [-10, -1, 1]], IRON, kx - 1, y0); px(kx - 3, y0 - 16 - w, 3, w, BRASS[1]); px(kx - 3, y0 - 15, 3, w, BRASS[2]); px(kx - 3, y0 - 16 - w, 3, 1, BRASS[0]);
    leg(-3, -8 + L.dip, -4 + L.legB, L.liftB, 4, [IRON[1], IRON[2], IRON[2]], [BRASS[1], BRASS[2], IRON[2]]); leg(3, -8 + L.dip, 4 + L.legA, L.liftA, 4, IRON, BRASS);
    // boiler, hoops, rivets, the pressure gauge with its needle in the red while it works
    hull([[-24, -5, 6], [-22, -7, 8], [-10, -8, 8], [-7, -5, 6]], BRASS, bx, y0, 2, 0.34); for (const y of [-20, -9]) { px(bx - 7, y0 + y, 15, 1, BRASS[2]); for (const x of [-6, -2, 2, 6]) px(bx + x, y0 + y - 1, 1, 1, BRASS[0]); }
    dome(bx - 1, y0 - 15, 3, 3, [DIAL, DIAL, IRON[0]]); const hot = s === 'wind' || s === 'drill'; limb(bx - 1, y0 - 15, bx - 1 + (hot ? 2 : -1), y0 - (hot ? 16 : 17), 1, 1, ['#b8322a', '#b8322a', '#b8322a']);
    // a dented dome of a head, the lamp eye behind its grille, a bent flue
    const hx = Math.round(bx + 1 + lean * 0.3); px(hx - 4, y0 - 32, 2, 5, IRON[1]); px(hx - 5, y0 - 33, 4, 1, IRON[0]); dome(hx, y0 - 26, 6, 4, BRASS); px(hx - 5, y0 - 23, 11, 1, IRON[2]); px(hx, y0 - 27, 6, 3, IRON[2]); px(hx + 2, y0 - 27, 3, 3, CYAN); px(hx + 3, y0 - 27, 1, 1, CYAN_L);
    // the drill: collar and a fluted cone
    limb(bx + 2, y0 - 16, dx - 1, dy, 5, 4, IRON); dome(bx + 2, y0 - 17, 3, 3, BRASS); px(dx - 1, dy - 5, 3, 11, BRASS[1]); px(dx - 1, dy - 5, 3, 2, BRASS[0]); px(dx - 1, dy + 4, 3, 2, BRASS[2]);
    const n = 18; for (let i = 0; i < n; i++) { const h = Math.max(1, Math.round(9 * (1 - i / n))), ph = (i + Math.floor(spin * 12)) % 5; px(dx + 2 + i, dy - (h >> 1), 1, h, ph === 0 ? IRON[2] : ph < 3 ? IRON[1] : IRON[0]); }
  }, { pivot: 11, over: () => {
    if (loose(e)) for (let i = 0; i < 3; i++) { const f = (e.anim * (s === 'wind' || s === 'drill' ? 2.4 : 0.9) + i / 3) % 1; puff(bx - 4 - f * 5, y0 - 35 - f * 11, 2 + f * 4, STEAM, 0.65 * (1 - f)); }
    if (s === 'drill' && loose(e) && Math.floor(e.st * 30) % 2 === 0) { px(dx + 20, dy - 3, 2, 1, '#ffb347'); px(dx + 19, dy + 2, 1, 2, '#ff8a2a'); }
  } });
}

/** Is the golem's chest core showing as interruptible right now (white flashing, docs/ART.md 打断)? */
const coreHot = (e: Mon): boolean => breakable(e) && Math.floor(game.atime * 12) % 2 === 0;

/** 星骸魔像: a hunched pile of grey-brown crater stones, moss in the cracks, a star shard core in the chest, one huge stone fist. */
export function drawGolem(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.golem, rock = e.mv === 'rock', A = rock ? M.attacks.rock : M.attacks.slam, b = breathe(e); let L = gait(e, 4, 5, 3);
  // the fist (its middle), the lean of the upper body, how far it sinks, a stone in the hand
  let fx = 20, fy = -14 - b.late, lean = jolt(e, 7), sink = 0, held = false;
  if (s === 'wind') { const k = part(e, A.wind * 0.8); L = stance(2, 3); lean = -6 * k; if (rock) { fx = 20 - 11 * k; fy = -14 - 41 * k; held = k > 0.3; } else { fx = 20 - 11 * k; fy = -14 - 47 * k; } }
  if (s === 'act') { const k = part(e, 0.06); L = stance(5, 5); lean = 9 * k; if (rock) { fx = 30; fy = -38; } else { fx = 9 + 47 * k; fy = -61 + 53 * k; sink = 5 * k; } }
  if (s === 'recover') { const k = part(e, A.recover); L = stance(5 - 4 * k, 5 - 4 * k); lean = 9 * (1 - k); sink = rock ? 0 : 5 * (1 - k); fx = rock ? 30 - 10 * k : 56 - 36 * k; fy = rock ? -38 + 24 * k : -8 - 6 * k; }
  if (s === 'interrupted') { const k = part(e, 0.12); lean = -14 * k; sink = 7 * k; fx = 20 - 38 * k; fy = -14 - 34 * k; L = stance(3, 6); } // heaved over backwards, the great fist flung up behind
  if (s === 'hurt') { sink = 4; fx = 18; fy = -9; } if (s === 'air' || s === 'down' || e.dead) { fx = 19; fy = -22 + 6 * part(e, 0.4); L = stance(3, 3); }
  const y0 = Math.round(sink) + L.dip - b.up, bx = Math.round(lean * 0.6), cx = bx + 3, cy = y0 - 28, stone = (x: number, y: number, rx: number, ry: number, c: Ramp): void => { dome(x, y, rx, ry, c); px(x - 1, y + 1, 3, 1, c[2]); px(x + 1, y + 2, 1, 2, c[2]); };
  mob(e, sx, sy, false, () => {
    // far arm, legs of piled boulders
    stone(bx - 15, y0 - 31, 5, 5, STONES_D); stone(bx - 18, y0 - 22, 4, 5, STONES_D); stone(bx - 17, y0 - 14, 5, 4, STONES_D);
    for (const [x, u, c] of [[-8 + L.legB, L.liftB, STONES_D], [7 + L.legA, L.liftA, STONES]] as const) { stone(x * 0.8, -13 - u * 0.5, 6, 5, c); stone(x, -4 - u, 7, 4, c); }
    // hips, the great boulder of the chest, the hump, smaller stones wedged between
    dome(bx, y0 - 17, 11, 6, STONES_D); dome(bx, y0 - 29, 15, 12, STONES); dome(bx - 7, y0 - 40, 9, 6, STONES); dome(bx - 10, y0 - 20, 5, 4, STONES);
    for (const [x, y, w, h] of [[-9, -33, 6, 1], [-4, -33, 1, 5], [-4, -28, 4, 1], [9, -35, 1, 5], [6, -20, 6, 1], [-12, -26, 1, 4]]) px(bx + x, y0 + y, w, h, ROCK_D);
    for (const [x, y, w] of [[-12, -43, 5], [-14, -41, 3], [-9, -32, 4], [7, -19, 4], [-12, -19, 4]]) { px(bx + x, y0 + y, w, 1, MOSS); px(bx + x + 1, y0 + y + 1, w - 2, 1, MOSS); }
    // the head sunk between the shoulders: a slab of a brow over two cold eyes
    const hx = bx + 6 + Math.round(lean * 0.3); dome(hx, y0 - 43, 6, 5, STONES); px(hx - 1, y0 - 45, 8, 2, ROCK_L); px(hx - 1, y0 - 43, 8, 2, '#0b0d18'); if (!e.dead) { px(hx + 1, y0 - 43, 2, 1, CYAN); px(hx + 5, y0 - 43, 1, 1, CYAN); }
    // the socket the core sits in; its light on the stones is laid over the figure
    dome(cx, cy, 5, 6, ['#2c282a', '#2c282a', '#2c282a']);
    for (let j = -4; j <= 4; j++) { const w = 3 - Math.floor(Math.abs(j) * 0.7); px(cx - w, cy + j, w * 2 + 1, 1, e.dead ? ROCK : CORE); if (!e.dead) px(cx - w, cy + j, w, 1, '#f4dc9a'); if (!e.dead) px(cx + w, cy + j, 1, 1, '#a8823c'); } // weak spot
    // the near arm: shoulder stone, forearm stones, the huge fist
    const ax = bx + 13, ay = y0 - 34, X = bx + fx, Y = y0 * 0.4 + fy; const n = Math.max(1, Math.round(Math.hypot(X - ax, Y - ay) / 10)); for (let i = 1; i < n + 1; i++) stone(ax + (X - ax) * i / (n + 1), ay + (Y - ay) * i / (n + 1) + 3, 5 + (i % 2), 5, STONES); dome(ax, ay, 7, 6, STONES); px(ax - 4, ay - 5, 6, 1, MOSS);
    if (held) { dome(X + 1, Y - 12, 8, 6, STONES_D); px(X - 4, Y - 16, 5, 1, ROCK_L); }
    dome(X, Y, 9, 7, STONES); for (const u of [-2, 2, 6]) px(X + u, Y - 1, 1, 5, ROCK_D); px(X - 4, Y - 6, 7, 1, ROCK_L);
  }, { pivot: 20, over: () => {
    if (e.dead) return; const hot = coreHot(e);
    if (hot) for (let j = -4; j <= 4; j++) { const w = 3 - Math.floor(Math.abs(j) * 0.7); px(cx - w, cy + j, w * 2 + 1, 1, CORE_HOT); } // weak spot
    lightOn(e, cx, cy, 8, 8, hot ? CORE_HOT : CORE, hot ? 0.5 : s === 'wind' ? 0.4 : 0.18); // weak spot
  } });
}

/** The slam's floor crack, exactly the attack box (logic slamCrack); drawn on the ground layer, under bodies and outside status outlines. */
export function drawSlamCrack(e: Mon, cam: number): void {
  const crack = slamCrack(e); if (!crack) return;
  const A = W.D.monsters.golem.attacks.slam, a0 = g.globalAlpha, fade = e.state === 'recover' ? 1 - clamp(e.st / A.recover, 0, 1) : 1;
  const x0 = Math.min(crack.x0, crack.x1) - cam, x1 = Math.max(crack.x0, crack.x1) - cam, sy = Math.round(e.y);
  g.globalAlpha = a0 * (0.4 + 0.6 * fade);
  px(x0, sy - 2, x1 - x0, 3, ROCK_D);
  for (let x = x0; x < x1; x += 6) { const j = ((Math.round(x - x0) * 7) % 5) - 2; px(x, sy - 2 + j * 0.5, 4, 1, '#1a1612'); px(x + 2, sy - 6 - Math.abs(j), 3, 3 + Math.abs(j), ROCK); }
  g.globalAlpha = a0;
}

/** docs/ART.md 精英霸体: a little cold cyan shield over an elite's head while its super armor is on (statusOf, the same check the hits use). */
export function drawEliteShield(e: Mon, sx: number, sy: number): void {
  if (!isElite(e) || statusOf(e) !== 'armor') return;
  const x = sx, y = sy - e.h - 10;
  g.fillStyle = '#0b0d18'; g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y); g.closePath(); g.fill();
  g.fillStyle = CYAN; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.closePath(); g.fill();
  px(x - 1, y - 3, 2, 5, '#0b0d18');
}

/** 星骸魔像's thrown rock, tumbling. */
export function drawRock(p: BombProj, sx: number, sy: number): void {
  g.save(); g.translate(sx, sy - 5); g.rotate(p.t * 8);
  ell(0, 0, 9, 7, '#0b0d18'); ell(0, 0, 8, 6, ROCK_D); ell(-1, -1, 7, 5, ROCK_L); px(-4, -4, 4, 2, '#b0a698'); px(2, 1, 3, 2, ROCK_D);
  g.restore();
  // grit falling off behind it
  for (let i = 1; i <= 3; i++) px(sx - Math.sign(p.vx) * i * 5, sy - 4 + i * 2, 2, 2, ROCK_L);
}
