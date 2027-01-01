// 你的影子 (BACKLOG 164, docs/ART.md 首领·你的影子): the hero's own sprite three times as big, all night ink with a cold rim
// (monsterSprites drawCardBoss), in the outfit of the branch the hero is now. No face, two cold cyan eyes; the hair an ink
// flame drifting up; the red scarf a trail of black smoke; in the chest a four-pointed hollow, the weak spot: ink with a
// dark gold edge, red in rage, starlight white and flashing while a wind-up can be interrupted. It moves like the hero but
// slower, each frame held longer. The shapes of 大横斩 and 烟鞭 are read from bosses.json: what is drawn is what hits.
import { bossMove } from '../logic/boss';
import { breakable } from '../logic/combat';
import { litEarly } from '../logic/hunt';
import { bossOf } from '../logic/rooms';
import { game, W } from '../logic/state';
import type { Mon } from '../logic/types';
import { clamp } from '../logic/util';
import { drawHero, type Pose } from './heroSprite';
import { ell, g, px, setShades, shadeOf, tintColor } from './gfx';
import { copyPose, copySwing, droop, spent } from './shadowMoves';
import { hollowNow } from './choice';
import { ink } from './shadowInk';
import { rifleFor } from './shadowGuns';
import { staffFor } from './shadowStaffs';
import { knifeFor } from './shadowKnives';
import { sunk } from '../logic/boss';
import { perClass } from '../logic/heroClass';
import { limb } from './figure';

/** The face, the smoke, the cold edge. */
const FACE = '#070914', SMOKE = '#2b3050', SMOKE_D = '#0b0d18', CYAN = '#5fd0e0', CYAN_L = '#a8eef6';
const GOLD = '#b08d57', RED = '#c8323a', LIT = '#fff6d8', HOLLOW = '#04050a', LAMPLIT = '#ff9a3a';
/** Three times the hero's sprite; its poses change this often (s): a slow, heavy body. */
const BIG = 3, HOLD = 0.12;
const held = (t: number): number => Math.floor(t / HOLD) * HOLD;
const ease = (k: number): number => 1 - (1 - k) * (1 - k);
/** A lamp's light in its eyes: bent over, or interrupted while one is up (BACKLOG 171). */
const bowed = (e: Mon): boolean => e.state === 'bent' || (e.state === 'interrupted' && !!e.bentLeft);

/** The pose for what it is doing (arm: 0 straight ahead, π straight behind, past π up and over the back). */
function pose(e: Mon): Pose {
  const t = held(e.anim), p: Pose = { lean: 0, bob: 0, crouch: 0, legA: 1.5, legB: -1.5, arm: 0.68, rot: 0, spin: false, speed: 0 };
  const A = bossMove(e), s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / w, 0, 1);
  if (s === 'idle' || s === 'spawn') { p.bob = Math.sin(t * 2) > 0.3 ? -1 : 0; p.arm = 0.68 + Math.sin(t * 2) * 0.03; if (e.z > 0) { p.legA = 3; p.legB = -2; p.arm = -0.5; } else if (spent(e)) droop(p, t); }
  else if (s === 'walk') { const c = t * 5; p.legA = Math.sin(c) * 4; p.legB = -p.legA; p.bob = Math.abs(Math.sin(c)) > 0.7 ? -1 : 0; p.arm = 0.68; p.speed = 1; if (spent(e)) droop(p, t); }
  else if (s === 'interrupted' && !bowed(e)) { p.lean = -5; p.crouch = 3 + (Math.sin(e.st * 14) > 0 ? 0.5 : 0); p.arm = 2.6; p.legA = 3; p.legB = -3; }
  else if (s === 'flinch') { p.lean = -2; p.arm = 0.9; }
  // no HP left (BACKLOG 166b): on one knee, one hand on the floor (drawn over), the sword let down behind
  else if (s === 'dead' && e.end === 'choice') { const q = clamp(e.st / 0.5, 0, 1); p.lean = 6 * q; p.crouch = 13 * q; p.arm = 0.68 + 1.9 * q; p.legA = 8 * q; p.legB = -9 * q; p.kneel = q > 0.6; }
  else if (s === 'dead') { p.crouch = Math.min(6, 2 + e.st * 8); p.lean = 4; p.arm = 0.6; p.legA = 4; p.legB = -3; }
  // a lamp's light in its eyes (BACKLOG 166): bent double, the sword let down behind, the other arm before its eyes (drawn over the face)
  else if (bowed(e)) { const q = clamp(e.st / 0.2, 0, 1); p.lean = 11 * q; p.crouch = 9 * q + (Math.sin(t * 6) > 0 ? 0.5 : 0); p.arm = 0.68 + 1.85 * q; p.legA = 4; p.legB = -5; }
  else if (e.mv === 'mow') {
    if (s === 'wind') { p.arm = 0.68 + (3.35 - 0.68) * ease(clamp(k * 1.6, 0, 1)); p.lean = -4 * k; p.crouch = 2 * k; p.legA = 3; p.legB = -4; }
    else if (s === 'act') { p.arm = 0.3; p.lean = 0; p.crouch = 2; p.legA = 6; p.legB = -5; }
    else { p.arm = 0.3 + clamp(held(e.st) / 0.6, 0, 1) * 0.35; p.crouch = 2; p.legA = 4; p.legB = -3; }
  } else if (e.mv === 'whip') {
    if (s === 'wind') { p.arm = 2.6; p.lean = 5 * k; p.crouch = 3 * k; p.legA = 3; p.legB = -3; }
    else if (s === 'act') { p.arm = 2.6; p.lean = -4; p.crouch = 1; p.legA = -3; p.legB = 3; }
    else { p.arm = 0.7; p.lean = -2; p.crouch = 1; }
  } else if (e.mv === 'tide') { // bent over, drawing the dark in; thrown open as it goes out
    if (s === 'wind') { p.arm = 2.6; p.lean = 10 * ease(clamp(k * 2, 0, 1)); p.crouch = 8 * ease(clamp(k * 2, 0, 1)) - (k > 0.85 ? 2 : 0); p.legA = 5; p.legB = -5; } else { p.arm = 2.5; p.lean = -5; p.legA = 3; p.legB = -3; }
  } else copyPose(e, p, k, t); // the skills it copies (BACKLOG 165)
  return p;
}

/** The scarf's smoke along `pts` [x, y, r], neck first: every pale edge, then every dark heart, so it is one ragged trail and not a string of rings; shreds come off its end. */
function smoke(pts: [number, number, number][]): void {
  const t = game.atime, rough = (i: number): number => 1 + 0.28 * Math.sin(i * 0.8 + t * 3);
  // solid, the puffs of one colour go down as one shape (BACKLOG 188); fading out they lie over each other, thicker where they do
  const lay = (at: (p: [number, number, number], i: number) => [number, number, number, number], c: string): void => {
    if (g.globalAlpha < 1) { pts.forEach((p, i) => ell(...at(p, i), c)); return; }
    const q = new Path2D(); pts.forEach((p, i) => { const [x, y, rx, ry] = at(p, i); q.moveTo(x + rx, y); q.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }); g.fillStyle = tintColor() ?? shadeOf(c); g.fill(q); // (one path, one call: it is drawn four times over beside a 时差, BACKLOG 272)
  };
  lay(([x, y, r], i) => [x, y, r * rough(i) + 1.5, r * 0.75 * rough(i) + 1.5], SMOKE);
  lay(([x, y, r], i) => [x, y + 0.5, r * rough(i), r * 0.7 * rough(i)], SMOKE_D);
  const [ex, ey, er] = pts[pts.length - 1], [px0, py0] = pts[pts.length - 3], a = Math.atan2(ey - py0, ex - px0);
  for (let i = 0; i < 4; i++) { const u = (t * 0.9 + i * 0.25) % 1, d = er + u * 9; ell(ex + Math.cos(a) * d, ey + Math.sin(a) * d - u * 8 + Math.sin(i * 3) * 3, (1 - u) * 3, (1 - u) * 2, SMOKE); }
}

/** The scarf at rest: smoke trailing about 56 px behind the neck; through 烟鞭's wind-up it gathers, rising behind the back. */
function scarf(neck: number, gather: number): void {
  const t = game.atime;
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20, x = -8 - u * 48 * (1 - gather * 0.35), y = -neck + u * 12 - gather * u * 44 + Math.sin(t * 4 - u * 7) * (1 + u * 4);
    pts.push([x, y, 3 + u * 2.5 + gather * 4 * u]);
  }
  smoke(pts);
}

/** 烟鞭 out: the smoke lashes from behind round to the front along the box's two ends, thinning over the recovery. */
function lash(box: readonly number[], k: number, fade: number): void {
  const y0 = -30, ry = 15, a0 = Math.PI, a1 = Math.PI - k * Math.PI * 1.9, rad = Math.max(-box[0], box[1]) - 8; // the smoke is up to 8 px thick: the smoke ends where the hit does
  g.save(); g.globalAlpha *= fade;
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 56; i++) { const u = i / 56, a = a0 + (a1 - a0) * u; pts.push([Math.cos(a) * rad, y0 + Math.sin(a) * ry, 3.5 + 3 * u]); }
  smoke(pts);
  g.strokeStyle = tintColor() ?? CYAN; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, y0, rad + 7, ry + 7, 0, a0 + (a1 - a0) * 0.55, a1, true); g.stroke();
  g.restore();
}

/** 大横斩's track: a flat crescent of ink from in front of its feet round to the sword's tip, only ahead, where the box is, its edge cold cyan. */
function crescent(reach: number, fade: number): void {
  g.save(); g.globalAlpha *= fade; const y = -42;
  g.fillStyle = SMOKE; g.beginPath(); g.ellipse(0, y, reach, 28, 0, Math.PI * 0.52, -0.25, true); g.ellipse(-8, y - 3, reach - 22, 14, 0, -0.25, Math.PI * 0.52, false); g.fill();
  g.strokeStyle = CYAN; g.lineWidth = 2; g.beginPath(); g.ellipse(0, y, reach - 1, 27, 0, Math.PI * 0.5, -0.25, true); g.stroke();
  g.strokeStyle = CYAN_L; g.lineWidth = 1; g.beginPath(); g.ellipse(0, y, reach - 1, 27, 0, Math.PI * 0.25, -0.25, true); g.stroke();
  g.restore();
}

/** Over the hero's own short hair (sprite units, the head's corner at hx, hy): thin threads of ink drifting up and coming apart. */
function flame(hx: number, hy: number, c: string): void {
  const t = game.atime, q = new Path2D();
  for (let i = 0; i < 6; i++) {
    const x = hx - 2 + i * 1.7, up = 3 + (i % 2) * 1.2 + Math.sin(t * 4 + i * 2.1) * 1.1, sway = Math.sin(t * 2.5 + i * 1.7) * 1.4 - 0.8;
    q.moveTo(x - 0.9, hy - 1); q.quadraticCurveTo(x - 0.6, hy - 2 - up * 0.6, x + sway, hy - 2 - up); q.quadraticCurveTo(x + 0.9, hy - 2 - up * 0.5, x + 1.1, hy - 1); q.closePath();
    if (tintColor()) continue; // the loose flecks get no outline: ringed, they read as bubbles
    const u = (t * 0.7 + i * 0.37) % 1; ell(x + sway - u, hy - 3 - up - u * 5, (1 - u) * 0.9, (1 - u) * 0.9, c);
  }
  g.fillStyle = c; g.fill(q);
}

/** The far arm thrown up before its eyes against a lamp (sprite units; playtest 166): shoulder, elbow out in front, the forearm slanting up across the brow, the open hand past it with the fingers spread; lamplight only along the side it comes from. */
function shield(hx: number, hy: number): void {
  const F = ['#4a5684', '#3a4470', '#232b4a'] as const;
  limb(hx + 2, hy + 14, hx + 12, hy + 11, 4, 4, F); limb(hx + 12, hy + 11, hx + 9, hy + 3, 4, 3, F);
  px(hx + 6, hy - 1, 5, 4, F[1]); px(hx + 6, hy - 1, 4, 1, F[0]); px(hx + 5, hy + 2, 1, 2, F[1]); // the palm, the thumb down before the eyes
  for (const [x, y, h] of [[5, -4, 3], [7, -5, 4], [9, -5, 4], [11, -3, 3]]) px(hx + x, hy + y, 1, h, x % 4 === 1 ? F[0] : F[1]);
  for (const [x, y, h] of [[13, 8, 5], [12, 4, 4], [11, 0, 4], [12, -3, 3]]) px(hx + x, hy + y, 1, h, LAMPLIT);
}

/** A four-pointed star `r` px from middle to point. */
function star(x: number, y: number, r: number, c: string): void {
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * 0.42 : r; if (i) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.fill();
}

/** What it holds (`mv`: the move under way) as its hero's class: the great sword (0), a 枪手's long gun, a 魔法师's long staff, a 刺客's 匕首, chain or bow. */
const LONG: Record<string, (mv: string, e: Mon) => number> = { swordsman: () => 0, gunner: (mv) => (mv ? rifleFor(mv) : 1), mage: (mv, e) => (hollowNow(e) ? 7 : staffFor(mv)) /* kneeling, the crystal is dull (BACKLOG 272) */, assassin: (mv, e) => knifeFor(mv, e), knight: () => 0 /* his shield: BACKLOG 342 */ }; // (looked up when drawn: it is in a kit, scripts/build/kits.mjs)
/** Drawn round its feet at (0, 0), facing right (drawCardBoss moves and mirrors it). */
export function drawYourShadow(e: Mon): void {
  const h = W.hero; if (!h) return;
  const outer = tintColor(), B = bossOf(e), p = pose(e), s = e.state, by = Math.round(p.bob + p.crouch), neck = (28 - by) * BIG, mow = B.attacks.mow, whip = B.attacks.whip;
  const out = e.mv === 'whip' && s === 'act', after = e.mv === 'whip' && s === 'recover' ? 1 - e.st / 0.3 : 0;
  if (out || after > 0) lash(whip.box!, out ? clamp(e.st / (whip.hitAt ?? 0.05), 0.2, 1) : 1, out ? 1 : after);
  else if (sunk(e) < 0.3) scarf(neck, e.mv === 'whip' && s === 'wind' ? clamp(e.st / 0.5, 0, 1) : 0);
  g.save(); g.scale(BIG, BIG);
  if (!outer) setShades(ink);
  drawHero({ ...h, face: 1, state: 'idle', move: null, mkey: null }, 0, 0, (hx, hy, cx) => {
    // the hair: ink licking up off the head
    flame(hx, hy, outer ?? ink('#b9b0a6'));
    const own = hollowNow(e); setShades(null);
    if (own) { // kneeling: one arm down to the floor, the other hand drawn in until it goes out
      for (let i = 0; i < 10; i++) px(cx + 4 + i * 0.6, -22 + by + i * (20 - by) / 9, 4, 3, i % 3 ? '#2a3560' : '#303c68'); px(cx + 9, -3, 6, 3, '#3a4470');
      if (own === 'dark') { px(cx - 1, -18 + by, 7, 3, '#3a4470'); px(cx + 5, -21 + by, 3, 4, '#3a4470'); }
    }
    if (outer) { if (bowed(e)) shield(hx, hy); return; }
    px(hx + 2, hy + 2, 6, 6, FACE);
    if (bowed(e)) shield(hx, hy);
    else { px(hx + 3, hy + 3, 1, 2, CYAN); px(hx + 6, hy + 3, 1, 2, CYAN_L); }
    const lit = own ? own !== 'dark' : breakable(e), on = own ? own !== 'dark' : lit && !litEarly(e) && Math.floor(game.atime * 12) % 2 === 0, x = cx + B.weak[0] / BIG, y = -B.weak[1] / BIG + by;
    if (on) { g.globalAlpha *= 0.35; ell(x, y, own === 'flash' ? 8 : 5, own === 'flash' ? 8 : 5, LIT); g.globalAlpha /= 0.35; }
    star(x, y, 2.9, on ? LIT : own ? SMOKE : litEarly(e) ? '#d8bd84' : e.phase === 2 ? RED : GOLD); star(x, y, 1.9, on ? '#ffffff' : HOLLOW);
  }, { pose: p, hand: 'great', of: e, rifle: perClass(LONG)(s === 'wind' || s === 'act' || s === 'recover' ? e.mv : '', e) });
  setShades(null);
  g.restore();
  if (!outer || (e.mv === 'wheel' && s !== 'recover')) copySwing(e); // 轮斩's four weapons are inside the status outline too; fading after the blow they are not (a see-through silhouette fills with the outline's colour)
  if (!outer && e.mv === 'mow' && (s === 'act' || (s === 'recover' && e.st < 0.15))) crescent(mow.box![1], s === 'act' ? clamp(e.st / (mow.hitAt ?? 0.06), 0.3, 1) : 1 - e.st / 0.15);
}
