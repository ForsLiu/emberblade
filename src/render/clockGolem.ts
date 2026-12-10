// M2 small monsters, part two (BACKLOG 32), drawn from docs/ART.md 小怪: 失控发条兵 (a runaway brass mining robot with a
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

const BRASS = '#b8893a', BRASS_D = '#7e5c28', BRASS_L = '#e0b860', IRON = '#3a3c44', IRON_L = '#7a7e88', STEAM = '#c8ccd0', EYE = '#5fd0e0';
const ROCK = '#6e665c', ROCK_D = '#4a443e', ROCK_L = '#8e857a', MOSS = '#3e4a3c';
/** docs/ART.md: the star shard core is 星屑 (starlight gold), white flashing while the wind-up can be interrupted. */
const CORE = '#e8c872', CORE_HOT = '#fff6d8'; // weak spot

function knockRot(s: string): number { return s === 'air' ? -0.8 : s === 'down' || s === 'dead' ? -Math.PI / 2 : s === 'getup' ? -0.6 : 0; }

/** 失控发条兵: a squat brass robot, a riveted boiler body, one cold cyan eye, a drill for a right hand, steam from the back valve. */
export function drawClock(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.clock.attacks.drill;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = knockRot(s); if (rot) { g.translate(0, -6); g.rotate(rot); g.translate(0, 6); }
  const stride = s === 'walk' ? Math.sin(e.anim * 10) * 3 : 0;
  let reach = 0, lean = 0, spin = e.anim * 4, shake = 0;
  if (s === 'wind') { const k = clamp(e.st / A.wind, 0, 1); reach = -3 * k; lean = -1; spin = e.st * 30 * k; shake = Math.sin(e.st * 60) * k; }
  if (s === 'drill') { reach = 8; lean = 2; spin = e.st * 60; shake = Math.sin(e.st * 90); }
  if (s === 'recover') { reach = 3; lean = 1; }
  if (s === 'hurt' || s === 'interrupted') lean = -2;
  // stubby legs on treads
  px(-6 + stride * 0.4, -7, 4, 7, IRON); px(2 - stride * 0.4, -7, 4, 7, IRON); px(-7, -2, 14, 2, '#24262c');
  // boiler body with rivets and a pressure gauge
  const bx = -7 + lean, by = -24;
  px(bx, by, 14, 17, BRASS_D); px(bx + 1, by + 1, 12, 15, BRASS); px(bx + 1, by + 1, 12, 2, BRASS_L);
  for (const [rx, ry] of [[1, 5], [11, 5], [1, 12], [11, 12]]) px(bx + rx, by + ry, 1, 1, BRASS_D);
  px(bx + 4, by + 7, 5, 5, IRON); px(bx + 5, by + 8, 3, 3, '#d8d4c4'); px(bx + 6, by + 9, 2, 1, '#b8322a');
  // head: a dented brass dome with one cold cyan eye (broken lamp)
  const hx = -5 + lean * 1.2, hy = by - 6;
  px(hx, hy, 10, 6, BRASS_D); px(hx + 1, hy, 8, 2, BRASS_L); px(hx + 5, hy + 2, 3, 2, '#0b0d18'); px(hx + 6, hy + 2, 2, 2, EYE);
  // back valve and its steam: a puff rises every so often, more while it winds up
  px(bx - 3, by + 3, 3, 4, IRON_L);
  if (s !== 'dead') for (let i = 0; i < 3; i++) {
    const f = (e.anim * (s === 'wind' || s === 'drill' ? 2.4 : 0.9) + i / 3) % 1, a = g.globalAlpha;
    g.globalAlpha = a * 0.7 * (1 - f); ell(bx - 4 - f * 3, by + 2 - f * 14, 2 + f * 3, 2 + f * 2, STEAM); g.globalAlpha = a;
  }
  // left arm, a stubby clamp
  px(bx - 1, by + 8, 3, 6, IRON);
  // the drill: an iron cone with spiral grooves, turning
  const dx = bx + 13 + reach + shake, dy = by + 9;
  px(dx - 2, dy - 3, 4, 7, IRON_L);
  g.fillStyle = IRON; g.beginPath(); g.moveTo(dx + 2, dy - 4); g.lineTo(dx + 15, dy); g.lineTo(dx + 2, dy + 4); g.closePath(); g.fill();
  for (let i = 0; i < 3; i++) { const t = ((spin + i / 3) % 1 + 1) % 1, gx = dx + 3 + t * 10; px(gx, dy - 3 + t * 2.5, 1, 6 - t * 5, IRON_L); }
  if (s === 'drill' && Math.floor(e.st * 30) % 2 === 0) px(dx + 15, dy - 1, 2, 2, '#ffb347');
  g.restore();
}

/** Is the golem's chest core showing as interruptible right now (white flashing, docs/ART.md 打断)? */
const coreHot = (e: Mon): boolean => breakable(e) && Math.floor(game.atime * 12) % 2 === 0;

/** 星骸魔像: a hunched pile of grey-brown crater stones, moss in the cracks, a star shard core in the chest, one huge stone fist. */
export function drawGolem(e: Mon, sx: number, sy: number): void {
  const s = e.state, M = W.D.monsters.golem, A = e.mv === 'rock' ? M.attacks.rock : M.attacks.slam;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = knockRot(s) * 0.7; if (rot) { g.translate(0, -10); g.rotate(rot); g.translate(0, 10); }
  const stride = s === 'walk' ? Math.sin(e.anim * 4) * 3 : 0, k = s === 'wind' ? clamp(e.st / A.wind, 0, 1) : 0;
  // fist position relative to the shoulder; lean of the upper body
  let fx = 14, fy = -14, lean = 0, crouch = 0, rock = false;
  if (s === 'wind' && e.mv === 'slam') { fx = 6 - 4 * k; fy = -14 - 34 * k; lean = -3 * k; }
  if (s === 'act' && e.mv === 'slam') { fx = 34; fy = -6; lean = 6; crouch = 4; }
  if (s === 'wind' && e.mv === 'rock') { fx = -6 - 6 * k; fy = -30 - 14 * k; lean = -4 * k; rock = true; }
  if (s === 'act' && e.mv === 'rock') { fx = 22; fy = -36; lean = 5; }
  if (s === 'recover') { fx = e.mv === 'slam' ? 30 : 18; fy = e.mv === 'slam' ? -6 : -20; lean = 3; crouch = 2; }
  if (s === 'interrupted' || s === 'hurt') { lean = -5; crouch = 3; fx = 8; fy = -10; }
  // legs: two stacks of boulders
  px(-12 + stride * 0.4, -12, 9, 12, ROCK_D); px(3 - stride * 0.4, -12, 9, 12, ROCK); px(-13, -3, 11, 3, ROCK_D); px(2, -3, 11, 3, ROCK_D);
  // torso: a big boulder with cracks
  const bx = -15 + lean * 0.6, by = -44 + crouch;
  ell(bx + 15, by + 18, 16, 17, ROCK_D); ell(bx + 15, by + 17, 15, 15, ROCK); ell(bx + 11, by + 10, 7, 5, ROCK_L);
  px(bx + 5, by + 24, 6, 1, ROCK_D); px(bx + 20, by + 8, 1, 6, ROCK_D); px(bx + 4, by + 14, 3, 2, MOSS); px(bx + 22, by + 26, 3, 2, MOSS);
  // head: a small stone sunk between the shoulders, two dark cold cyan eye pits
  const hx = bx + 10 + lean * 0.5, hy = by - 6;
  px(hx, hy, 11, 8, ROCK_D); px(hx + 1, hy, 9, 2, ROCK_L); px(hx + 6, hy + 3, 2, 2, '#0b0d18'); px(hx + 6, hy + 3, 1, 1, '#2a5a64');
  // the star shard core in the chest (weak spot): starlight gold, white flashing while a wind-up can be interrupted
  const cx = bx + 16, cy = by + 16, hot = coreHot(e), a0 = g.globalAlpha;
  // winding up but not interruptible (cooldown): the core glows brighter, steady, without the white flashing
  g.globalAlpha = a0 * (hot ? 0.5 : s === 'wind' ? 0.45 : 0.25); ell(cx, cy, 7, 7, hot ? CORE_HOT : CORE); g.globalAlpha = a0;
  g.fillStyle = hot ? CORE_HOT : CORE; g.beginPath(); g.moveTo(cx, cy - 5); g.lineTo(cx + 3, cy); g.lineTo(cx, cy + 5); g.lineTo(cx - 3, cy); g.closePath(); g.fill();
  px(cx - 1, cy - 1, 2, 2, CORE_HOT);
  // back arm (small) and the front arm ending in a huge fist
  px(bx - 2, by + 10, 6, 14, ROCK_D);
  const shx = bx + 22, shy = by + 8;
  g.strokeStyle = ROCK_D; g.lineWidth = 7; g.beginPath(); g.moveTo(shx, shy); g.lineTo(shx + fx * 0.6, shy + (fy + 14) * 0.6 + 6); g.stroke();
  const fxp = shx + fx * 0.6 + 2, fyp = shy + (fy + 14) * 0.6 + 6;
  ell(fxp + 3, fyp + 2, 8, 7, ROCK_D); ell(fxp + 3, fyp + 1, 7, 6, ROCK); px(fxp - 1, fyp - 3, 5, 2, ROCK_L);
  if (rock) { ell(fxp + 1, fyp - 8, 6, 5, ROCK_D); ell(fxp + 1, fyp - 9, 5, 4, ROCK_L); }
  g.restore();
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
  g.fillStyle = EYE; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.closePath(); g.fill();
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
