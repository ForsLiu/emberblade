// 铁笼匠哈罗德, boss form (docs/ART.md 首领·铁笼匠哈罗德, BACKLOG 30): a gaunt engineer in tattered star-tower robes, brass
// goggles, and a huge iron gauntlet set with a tuning crystal (the weak spot), drawn about 64 px long with the arm
// (bosses.json parts.铁手套). Out, he is statue grey with cold cyan veins; the grey covers less of him as his HP goes down,
// and when he is lit it wipes off from the gauntlet side. Also: the cold cyan beam (调音光束), the iron bars falling from
// the cage (铁栏), the toppled cage behind his room and the blueprint he drops. Faces right; mirrored by the caller.
import { propRoom } from '../logic/rooms';
import { DARK_GOLD, ROOM } from '../logic/consts';
import { game, W, save } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import { greyShare } from '../logic/bossEnd';
import { STATUE_GREY } from '../logic/props';
import type { Lane } from '../logic/zones';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';

/** His own colours (lit; the star-tower blue of the M1 palette, brass) and the grey he wears while out. */
const LIT = { robe: '#3a4a8a', robeL: '#5a6aa8', robeD: '#252f52', skin: '#d9a27a', hair: '#c8c2b8', legs: '#2a2a34', boot: '#1a1418', trim: '#c9a24a' };
const GREY = { robe: STATUE_GREY, robeL: '#a4a6b0', robeD: '#6c6e78', skin: '#a3a5ae', hair: '#7d7f89', legs: '#5d5f69', boot: '#45474f', trim: '#7d7f89' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo, the cyan rim is drawn by the caller. */
const SHADE: typeof LIT = { robe: '#1c2148', robeL: '#232a58', robeD: '#151938', skin: '#232a58', hair: '#151938', legs: '#151938', boot: '#0f1230', trim: '#2a3266' };
type Pal = typeof LIT;
type Part = keyof Pal;
/** Iron (the gauntlet, the bars and the cage keep their own colour), brass, and the cold cyan of the veins, beam and resonance. */
const IRON = '#4a4e58', IRON_L = '#6a6e78', IRON_D = '#2e3038', BRASS = '#c9a24a', BRASS_D = '#8a6a2a', CYAN = '#5fd0e0', INK = '#0b0d18';
/** Parts in the order the grey leaves them as his HP goes down (the gauntlet-side ones first; the face and hair last). */
const PEEL: Part[] = ['skin', 'hair', 'robeD', 'robe', 'legs', 'boot', 'robeL', 'trim'];

function palette(e: Mon): Pal {
  if (e.shade) return SHADE;
  const n = Math.ceil(PEEL.length * greyShare(e)), out = { ...LIT };
  PEEL.forEach((k, i) => { if (i < n) out[k] = GREY[k]; });
  return out;
}

/** Pose: where the gauntlet is (its centre, relative to his feet), body lean and crouch, stride, kneeling, the crystal's glow (0–1). */
interface Pose { gx: number; gy: number; lean: number; crouch: number; stride: number; kneel: boolean; glow: number }
function pose(e: Mon): Pose {
  const p: Pose = { gx: 18, gy: -36 + Math.sin(e.anim * 2) * 0.6, lean: 0, crouch: 0, stride: 0, kneel: false, glow: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk' || e.end === 'leave') { p.stride = Math.sin(e.anim * 5) * 4; p.crouch = Math.abs(Math.sin(e.anim * 5)) > 0.8 ? 1 : 0; }
  // 铁拳: the gauntlet drawn back to the shoulder, then driven straight out (the fist ends 62 ahead)
  if (s === 'wind' && mv === 'punch') { p.gx = 18 - 6 * k; p.gy = -38; p.lean = -3 * k; p.crouch = 2 * k; }
  if (s === 'act' && mv === 'punch') { p.gx = 18 + 37 * clamp(e.st / 0.04, 0, 1); p.gy = -34; p.lean = 5; p.crouch = 2; }
  // 调音光束: the gauntlet held out low, the crystal filling up; it fires along the floor
  if (s === 'wind' && mv === 'beam') { p.gx = 20; p.gy = -32; p.lean = 2; p.crouch = 3; p.glow = k; }
  if (s === 'act' && mv === 'beam') { p.gx = 24; p.gy = -26; p.lean = 4; p.crouch = 4; p.glow = 1; }
  // 铁栏: the gauntlet raised over his head, then slammed into the floor
  if (s === 'wind' && mv === 'bars') { p.gx = 14 - 2 * k; p.gy = -36 - 30 * Math.min(1, k * 1.6); p.lean = -2; }
  if (s === 'act' && mv === 'bars') { p.gx = 26; p.gy = -10; p.lean = 7; p.crouch = 8; }
  // 共鸣环: the gauntlet held up in front, the crystal ringing
  if (s === 'wind' && mv === 'ring') { p.gx = 16; p.gy = -40; p.crouch = 3 + Math.sin(e.st * 40) * 0.8; p.glow = k; }
  if (s === 'recover') { p.gx = 20; p.gy = -24; p.lean = 4; p.crouch = 3 + (Math.sin(e.anim * 8) > 0 ? 1 : 0); }
  if (s === 'flinch') p.lean = -4;
  if (s === 'interrupted') { p.crouch = 6; p.gx = 10; p.gy = -26; p.lean = -6; }
  if (s === 'dead' && e.end !== 'leave') { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.gx = 22; p.gy = -10 - W.D.props.kneelDrop; p.lean = 4; }
  return p;
}

/** The tuning crystal on the back of the gauntlet is the weak spot: dark gold, red in rage, starlight white flashing while a wind-up can be interrupted; dull amber once lit. */
function crystal(e: Mon, x: number, y: number, glow: number): void {
  px(x - 3, y - 3, 7, 7, IRON_D);
  if (e.dead && !e.shade) { px(x - 2, y - 2, 5, 5, e.end === 'lit' || e.end === 'leave' ? '#8a7a5a' : '#3a3440'); return; }
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual (docs/ART.md 星影)
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0, rage = e.phase === 2;
  // charging: cold cyan resonance round the crystal (never on it: the crystal keeps the weak-spot colours)
  if (glow > 0 && !tinted()) { g.globalAlpha *= 0.25 + 0.45 * glow; ell(x, y, 5 + 5 * glow, 5 + 5 * glow, CYAN); g.globalAlpha = a0; if (e.shade && !e.dead) g.globalAlpha = 1; }
  if (blink) { g.globalAlpha *= 0.4; px(x - 7, y - 7, 15, 15, '#fff6d8'); g.globalAlpha /= 0.4; } // weak spot
  px(x - 2, y - 2, 5, 5, blink ? '#fff6d8' : brk ? '#7a6440' : rage ? '#c8323a' : DARK_GOLD); // weak spot
  if (!brk) px(x - 1, y - 1, 2, 2, rage ? '#ff6b6b' : '#d8b878');
  g.globalAlpha = a0;
}

/** Cyan veins over a part while it is grey. */
function veins(P: Pal, part: Part, pts: [number, number, number, number][]): void {
  if (P[part] !== GREY[part]) return;
  for (const [x, y, w, h] of pts) px(x, y, w, h, CYAN);
}

/** The arm from the shoulder (sx, sy) to the gauntlet at (gx, gy): a thin sleeve, then the huge iron fist with the crystal. */
function gauntlet(e: Mon, P: Pal, sx: number, sy: number, gx: number, gy: number, glow: number): void {
  const n = Math.max(1, Math.ceil(Math.hypot(gx - sx, gy - sy) / 3));
  for (let i = 0; i <= n; i++) { const t = i / n; px(sx + (gx - sx) * t - 2, sy + (gy - sy) * t - 2, 4, 4, t < 0.55 ? P.robeD : IRON); }
  px(gx - 7, gy - 7, 15, 14, IRON); px(gx - 7, gy - 7, 15, 2, IRON_L); px(gx + 7, gy - 7, 1, 14, IRON_D); px(gx - 7, gy + 5, 15, 2, IRON_D);
  for (let i = 0; i < 3; i++) px(gx + 4, gy - 5 + i * 4, 4, 3, IRON_L); // knuckles
  px(gx - 8, gy - 2, 2, 6, BRASS_D);
  crystal(e, gx - 2, gy - 1, glow);
}

/** 哈罗德 in palette P with his feet at (0, 0), facing right. */
function body(e: Mon, P: Pal, q: Pose): void {
  const c = q.crouch, bx = q.lean * 0.6, by = c;
  if (q.kneel) { px(-10, -7, 11, 5, P.legs); px(-12, -3, 5, 3, P.boot); px(2, -13, 5, 13, P.legs); px(-1, -13, 9, 4, P.legs); px(2, -2, 8, 2, P.boot); }
  else {
    px(-6 + q.stride * 0.4, -16 + c * 0.5, 4, 16 - c * 0.5, P.legs); px(-7 + q.stride * 0.4, -2, 7, 2, P.boot);
    px(2 - q.stride * 0.4, -16 + c * 0.5, 4, 16 - c * 0.5, P.legs); px(1 - q.stride * 0.4, -2, 8, 2, P.boot);
  }
  // the tattered star-tower robe: narrow shoulders, long, the hem torn into strips
  px(bx - 9, by - 54, 17, 40, P.robe); px(bx - 9, by - 54, 3, 40, P.robeL); px(bx + 5, by - 54, 3, 40, P.robeD);
  for (let i = 0; i < 6; i++) px(bx - 9 + i * 3, by - 14, 3, i % 2 ? 6 : 3 + (i % 3), P.robe);
  px(bx - 9, by - 40, 17, 2, P.trim); px(bx - 2, by - 54, 2, 40, P.robeD);
  // the star-tower ring stitched on the chest
  g.strokeStyle = P.trim; g.lineWidth = 1; g.beginPath(); g.arc(bx - 3, by - 47, 3, 0, Math.PI * 2); g.stroke();
  veins(P, 'robe', [[bx - 5, by - 36, 1, 8], [bx - 5, by - 28, 4, 1], [bx + 2, by - 24, 1, 6], [bx - 7, by - 50, 4, 1]]);
  // a long thin neck, the head with wild hair and brass goggles pushed down over the eyes
  const hx = bx + 2, hy = by - 60;
  px(hx - 1, hy + 3, 3, 4, P.skin);
  ell(hx, hy, 5, 5, P.skin); veins(P, 'skin', [[hx - 3, hy + 1, 1, 3], [hx + 1, hy + 3, 3, 1]]);
  px(hx - 6, hy - 6, 4, 4, P.hair); px(hx - 2, hy - 7, 6, 3, P.hair); px(hx + 3, hy - 6, 3, 3, P.hair);
  px(hx - 5, hy - 2, 11, 2, e.shade ? P.trim : BRASS); px(hx + 1, hy - 3, 3, 3, e.shade ? CYAN : BRASS_D); px(hx + 4, hy - 3, 2, 3, e.shade ? CYAN : BRASS_D);
  // the gauntlet arm from the front shoulder
  gauntlet(e, P, bx + 4, by - 50, q.gx + bx, q.gy + by - c, q.glow);
}

/** The grey wiping off from the gauntlet side while he is being lit (docs/ART.md: 从手套那一侧开始褪掉). */
function lighting(e: Mon, q: Pose): void {
  const u = clamp(e.st / Math.max(0.01, W.D.props.light), 0, 1), edge = 34 - 70 * u;
  body(e, LIT, q);
  g.save(); g.beginPath(); g.rect(-60, -90, edge + 60, 100); g.clip(); body(e, GREY, q); g.restore();
}

/** 哈罗德 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawHarold(e: Mon): void {
  const q = pose(e);
  if (e.end === 'lit' && e.st < W.D.props.light && !e.shade && !tinted()) { lighting(e, q); return; }
  body(e, palette(e), q);
}

/**
 * A beam firing along the floor (render/warnings.ts calls this while `fire`), flickering: 哈罗德's 调音光束 cold cyan with
 * night-ink edges; another colour (雷纳德's 圣灯照路 ivory, BACKLOG 107) gets dark-gold edges.
 */
export function drawBeam(L: Lane, cam: number, t: number, col = CYAN): void {
  const flick = 0.85 + 0.15 * Math.sin(t * 60), x = L.x0 - cam, w = L.x1 - L.x0;
  g.globalAlpha = 0.55; g.fillStyle = col === CYAN ? INK : DARK_GOLD; g.fillRect(x, L.y - L.depth, w, L.depth * 2);
  g.globalAlpha = 0.75 * flick; g.fillStyle = col; g.fillRect(x, L.y - L.depth + 2, w, L.depth * 2 - 4);
  g.globalAlpha = flick; g.fillRect(x, L.y - 2, w, 4);
  g.globalAlpha = 1;
}

/** Iron bars of 铁栏 falling from above onto their spots in the last moments before each goes off, then stuck in the floor. */
export function drawBars(cam: number): void {
  const FALL = 0.3, H = 46;
  for (const e of W.ents) {
    const A = e.kind === 'boss' ? bossMove(e) : undefined;
    if (!A || A.do !== 'marks' || A.part !== '铁笼' || e.state !== 'act') continue;
    for (const m of e.mk) {
      const left = m.at - e.st; if (left > FALL) continue;
      const z = m.done ? -5 : (left / FALL) * 220, x = Math.round(m.x - cam), y = Math.round(m.y - z);
      px(x - 2, y - H, 4, H, IRON); px(x - 2, y - H, 1, H, IRON_L); px(x + 1, y - H, 1, H, IRON_D);
      px(x - 3, y - H, 6, 3, IRON_D);
    }
  }
}

/** The toppled iron cage behind 灰烬林's boss room (docs/ART.md 物件·铁笼, about 160 wide and 120 tall as it lies): bent bars, brass hinges and the star-tower ring on its top, the door hanging open. */
export function drawCage(cam: number): void {
  const D = W.D.dungeons[game.dungeon], cx = D?.cage;
  if (cx === undefined || propRoom() !== D.rooms.length - 1) return;
  const x0 = Math.round(cx - 80 - cam), y1 = ROOM.top + 4, top = y1 - 120;
  if (x0 > 500 || x0 < -180) return;
  g.globalAlpha = 0.35; ell(x0 + 80, y1, 84, 6, '#000'); g.globalAlpha = 1;
  // the base ring on the left (the cage lies on its side), the dome on the right
  px(x0, top + 6, 8, 108, IRON_D); px(x0 + 1, top + 6, 2, 108, IRON);
  g.strokeStyle = IRON; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const y = top + 10 + i * 12.5, r = 60 - Math.abs(y - (top + 60)), bend = i === 3 ? 10 : i === 6 ? -8 : 0;
    g.beginPath(); g.moveTo(x0 + 6, y); g.lineTo(x0 + 70, y + bend * 0.5); g.quadraticCurveTo(x0 + 70 + r * 0.9, y + bend, x0 + 150, top + 60); g.stroke();
  }
  // hoops round the bars
  g.lineWidth = 2; g.strokeStyle = IRON_D;
  for (const hx of [40, 90]) { g.beginPath(); g.ellipse(x0 + hx, top + 60, 6, 56, 0, 0, Math.PI * 2); g.stroke(); }
  // the brass hinge on the dome top and the star-tower ring; once the lock pillar is smashed the hinge is snapped and the ring lies on the floor
  if (save.flags.cage_broken) {
    px(x0 + 146, top + 58, 12, 10, BRASS_D); px(x0 + 150, top + 52, 3, 6, BRASS_D);
    g.strokeStyle = BRASS_D; g.lineWidth = 2; g.beginPath(); g.ellipse(x0 + 166, y1 - 2, 8, 3, 0, 0, Math.PI * 2); g.stroke();
  } else {
    px(x0 + 146, top + 52, 12, 16, BRASS_D); px(x0 + 146, top + 52, 12, 2, BRASS);
    g.strokeStyle = BRASS; g.lineWidth = 2; g.beginPath(); g.arc(x0 + 152, top + 40, 8, 0, Math.PI * 2); g.stroke();
    px(x0 + 151, top + 31, 2, 2, BRASS); px(x0 + 151, top + 47, 2, 2, BRASS);
  }
  // the door hanging open on the front, a grid of bars sagging to the floor
  g.strokeStyle = IRON_L; g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x0 + 52 + i * 8, top + 70); g.lineTo(x0 + 44 + i * 10, y1 - 2); g.stroke(); }
  g.beginPath(); g.moveTo(x0 + 50, top + 70); g.lineTo(x0 + 78, top + 70); g.moveTo(x0 + 44, y1 - 2); g.lineTo(x0 + 84, y1 - 2); g.stroke();
}

/** The blueprint (docs/ART.md 物件·图纸): a roll of yellowed paper with two seals, a sun and a ring. `sx, sy` is where it lies. */
export function drawPlan(sx: number, sy: number, unread: boolean): void {
  // unread, it glints star gold like a drop (docs/ART.md: 星光白金 belongs to drops), so it is not missed (playtest 30)
  if (unread && !tinted()) { const a0 = g.globalAlpha; g.globalAlpha = a0 * (0.3 + 0.2 * Math.sin(game.atime * 5)); px(sx - 1, sy - 26, 2, 24, '#ffd36b'); ell(sx, sy - 3, 10, 4, '#ffd36b'); g.globalAlpha = a0; } // drop: the blueprint glints like a pickup
  px(sx - 7, sy - 5, 14, 5, '#d8c890'); px(sx - 7, sy - 5, 14, 1, '#efe3b8'); px(sx - 7, sy - 1, 14, 1, '#a89860');
  px(sx - 8, sy - 5, 2, 5, '#b8a870'); px(sx + 6, sy - 5, 2, 5, '#b8a870');
  // the two seals: the church's sun (a disc with rays) and the star tower's ring
  px(sx - 4, sy - 4, 3, 3, '#a83a2a'); px(sx - 3, sy - 5, 1, 1, '#a83a2a'); px(sx - 3, sy - 1, 1, 1, '#a83a2a'); px(sx - 5, sy - 3, 1, 1, '#a83a2a'); px(sx - 1, sy - 3, 1, 1, '#a83a2a');
  g.strokeStyle = '#6a4a8a'; g.lineWidth = 1; g.beginPath(); g.arc(sx + 3, sy - 2.5, 1.6, 0, Math.PI * 2); g.stroke();
}
