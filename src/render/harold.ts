// 铁笼匠哈罗德, boss form (docs/ART.md 首领·铁笼匠哈罗德, BACKLOG 30; redrawn for M6, BACKLOG 177): a gaunt engineer in tattered star-tower robes, brass
// goggles, and a huge iron gauntlet set with a tuning crystal (the weak spot), drawn about 64 px long with the arm
// (bosses.json parts.铁手套). Out, he is statue grey with cold cyan veins; the grey covers less of him as his HP goes down,
// and when he is lit it wipes off from the gauntlet side. Also: the cold cyan beam (调音光束), the iron bars falling from
// the cage (铁栏), the toppled cage behind his room and the blueprint he drops. Faces right; mirrored by the caller.
import { propRoom } from '../logic/rooms';
import { DARK_GOLD, ROOM } from '../logic/consts';
import { game, W, save } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import { greyShare } from '../logic/bossEnd';
import type { Lane } from '../logic/zones';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { bitmap, follow, INK_LINE, limb, tone, type Ramp } from './figure';
import { bossFigure, bossLeg, breath, core, hull, kneeling, LATE, reel, RISE, STAND, steps, STONE, STONE_D, tatters, VEIN, type Steps } from './bossFigure';

/** His own colours (lit): the star tower's blue robe, brass, wild pale hair; and the statue grey he wears while out. */
const LIT = { robe: ['#5a6aa8', '#3a4a8a', '#252f52'], mantle: ['#7c8cc8', '#5a6aa8', '#252f52'], legs: ['#343742', '#262b3e', INK_LINE], boot: ['#6b4a2f', '#46301f', INK_LINE], skin: ['#e6b48c', '#c08c68', '#805644'], hair: ['#d8d2c8', '#a8a29c', '#62646f'], trim: ['#d9b45c', '#c9a24a', '#8a6a2a'] } satisfies Record<string, Ramp>;
type Pal = Record<keyof typeof LIT, Ramp>;
const GREY: Pal = { robe: [STONE[1], '#777984', '#565862'], mantle: STONE, legs: STONE_D, boot: STONE_D, skin: STONE, hair: [STONE[0], STONE[1], STONE[2]], trim: STONE_D };
/** Iron (the gauntlet, the bars and the cage keep their own colour), brass, and the cold cyan of the beam and resonance. */
const IRON = '#4a4e58', IRON_L = '#6a6e78', IRON_D = '#2e3038', BRASS = '#c9a24a', BRASS_D = '#8a6a2a', CYAN = VEIN, INK = '#0b0d18';
const GLOVE: Ramp = ['#8a8f9c', '#555a68', '#343742'], BRASSY: Ramp = LIT.trim;
/** Parts in the order the grey leaves them as his HP goes down (the gauntlet-side ones first; the face and hair last). */
const PEEL: (keyof Pal)[] = ['skin', 'hair', 'robe', 'legs', 'boot', 'mantle', 'trim'];
function palette(e: Mon): Pal {
  const n = e.shade ? 0 : Math.ceil(PEEL.length * greyShare(e)), out: Pal = { ...LIT };
  PEEL.forEach((k, i) => { if (i < n) out[k] = GREY[k]; });
  return out;
}

/** Pose: where the gauntlet is (its centre, relative to his feet), body lean and crouch, legs, a breath's rise, kneeling, the crystal's glow (0–1). */
interface Pose { gx: number; gy: number; lean: number; crouch: number; legs: Steps; up: number; kneel: boolean; glow: number }
function pose(e: Mon): Pose {
  const f = breath(e), p: Pose = { gx: 18, gy: -34 - LATE[f], lean: 0, crouch: 0, legs: STAND, up: RISE[f], kneel: false, glow: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk' || e.end === 'leave') { p.legs = steps(e.anim * 5, 8, 3); p.crouch = p.legs.dip; p.gx = 18 + (p.legs.legA > 0 ? -1 : 1); }
  if (s !== 'idle') p.up = 0;
  if (s === 'wind' || s === 'act' || s === 'recover') p.legs = { ...STAND, legA: 6, legB: -5 };
  // 铁拳: the gauntlet drawn back to the shoulder, then driven straight out (the fist ends 62 ahead)
  if (s === 'wind' && mv === 'punch') { const u = Math.min(1, k * 1.6); p.gx = 18 - 24 * u; p.gy = -34 - 12 * u; p.lean = -5 * u; p.crouch = 2 * k; }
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
  if (s === 'flinch') { p.lean = -4; p.legs = { ...STAND, legA: 4, legB: -5 }; }
  if (s === 'interrupted') { const u = reel(e); p.crouch = 6 * u; p.gx = 18 - 38 * Math.min(1, u * 1.35); p.gy = -34 - 30 * u; p.lean = -17 * u; p.legs = { ...STAND, legA: 7 * u, legB: -7 * u }; } // the gauntlet flung up and back, dragging him over
  if (s === 'dead' && e.end !== 'leave') { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.gx = 21; p.gy = -14; p.lean = 4; }
  return p;
}

/**
 * The tuning crystal on the back of the gauntlet, its light: the weak spot; dull amber once lit. Charging, cold cyan
 * resonance rings round it (never on it: the crystal keeps the weak-spot colours).
 */
function crystal(e: Mon, x: number, y: number, glow: number): void {
  x = Math.round(x); y = Math.round(y); if (tinted()) { core(e, x - 3, y - 3, 7, 7); return; } // (struck white the lantern is still where he holds it, BACKLOG 272)
  if (glow > 0 && !e.dead) {
    const a = g.globalAlpha, t = game.atime * 3; g.globalAlpha = a * (0.15 + 0.3 * glow); ell(x, y, 6 + 6 * glow, 6 + 6 * glow, CYAN);
    g.strokeStyle = CYAN; g.lineWidth = 1; for (let i = 0; i < 2; i++) { const f = (t + i / 2) % 1; g.globalAlpha = a * glow * (1 - f); g.beginPath(); g.ellipse(x, y, 5 + 13 * f, 5 + 13 * f, 0, 0, Math.PI * 2); g.stroke(); } g.globalAlpha = a;
  }
  if (e.mv === 'beam' && e.state === 'act' && !e.dead) beamRoot(x, y);
  core(e, x - 3, y - 3, 7, 7, e.end === 'lit' || e.end === 'leave' ? '#8a7a5a' : '#3a3440');
}

/** The arm from the shoulder to the gauntlet at (gx, gy): a thin sleeve, a brass tuning coil, the huge iron fist, plated fingers curled, the crystal's claw on its back. */
function gauntlet(P: Pal, sx: number, sy: number, gx: number, gy: number): void {
  gx = Math.round(gx); gy = Math.round(gy); const mx = (sx + gx) / 2 - (gx - sx > 30 ? 0 : 3), my = (sy + gy) / 2 + (gx - sx > 30 ? 0 : 5);
  limb(sx, sy, mx, my, 10, 9, [INK_LINE, INK_LINE, INK_LINE]); // its own ink line, so the arm comes off the robe behind it
  limb(sx, sy, mx, my, 7, 6, P.mantle); limb(mx, my, gx - 4, gy, 7, 9, GLOVE);
  for (let i = 0; i < 3; i++) { const k = 0.25 + i * 0.22, x = mx + (gx - 6 - mx) * k, y = my + (gy - my) * k; px(x - 1, y - 5, 2, 10, i === 1 ? BRASSY[1] : BRASSY[2]); }
  bitmap(gx - 10, gy - 10, [
    '....aaaaaaaaa........', '..aaabbbbbbbbaaa.....', '.aabbbbbbbbbbbaaaa...', '.abbbbbbbbbbbbabbba..', 'aabbkkkkkkkkbbcbbbca.', 'abbkkkkkkkkkkbccc....', 'abbkkkkkkkkkkbabbbba.', 'abbkkkkkkkkkkbabbbbca',
    'abbkkkkkkkkkkbccc....', 'abbkkkkkkkkkkbabbbba.', 'abbkkkkkkkkkkbabbbbca', 'abbkkkkkkkkkkbccc....', 'abbbkkkkkkkkbbabbbba.', 'cbbbbbbbbbbbbbabbbca.', '.cbbbbbbbbbbbccccccc.', '.ccbbbdbbbdbbbbbcc...', '..cccccccccccccc.....', '....ccccccccc........',
  ], { a: GLOVE[0], b: GLOVE[1], c: GLOVE[2], k: INK_LINE, d: GLOVE[0] });
  bitmap(gx - 2, gy - 13, ['..aaaa...', '.abbbbaa.', '.abbbbbba', '.abbbcccc', 'abbbbbc..', 'bbbbbbb..'], { a: GLOVE[0], b: GLOVE[1], c: GLOVE[2] }); // the thumb, cocked over the fist
  px(gx - 11, gy - 5, 2, 9, BRASSY[1]); px(gx - 11, gy + 3, 2, 2, BRASSY[2]);
  for (const [x, y] of [[-6, -5], [3, -5], [-6, 4], [3, 4]]) px(gx + x - 1, gy + y - 1, 2, 2, BRASSY[1]); // the claws that hold the crystal
}

/** A gaunt head on a long neck: wild swept-back hair, brass goggles over the eyes, hollow cheeks. */
const HEAD: readonly string[] = [
  '...h...h..h........', '..hh..hh.hh.h......', '.hHhhhHhhHhhh......', 'hhHHhHHHhHHhhh.....', '.hHHHHHHHHHHhhh....', 'hhHHHHHHHSSSSs.....', '.hHHHHHsSSSSSs.....', 'hHHHHHkkkkkkkkkk...',
  '..HHDHkmMMkkmMMk...', '.hHDsskmmmkkmmmk...', '..DDssskkkskkkk....', '...D.sSScSSSSSSs...', '.....sSScSSSSss....', '......sscSSss......', '......ccsSSSs......', '.......csccs.......', '.......csSs........', '.......css.........', '.......css.........', '.......ccs.........',
];
/** Cyan veins over a part while it is grey: thin branching cracks. */
function veins(on: boolean, pts: readonly (readonly [number, number, number, number])[], x: number, y: number): void { if (on) for (const [u, v, w, h] of pts) px(x + u, y + v, w, h, VEIN); }

/** 哈罗德 in palette P with his feet at (0, 0), facing right. `of`: whose picture (two are laid side by side while he is lit). */
function body(e: Mon, P: Pal, q: Pose, sway: number, of: object = e): void {
  const c = Math.round(q.crouch), bx = Math.round(q.lean * 0.6), by = c - q.up, out = (k: keyof Pal): boolean => !e.shade && P[k] === GREY[k];
  const gx = Math.round(q.gx + bx), gy = Math.round(q.gy), hem = q.kneel ? -19 : -15;
  bossFigure(e, (pix) => {
    const hip = Math.min(-10, -22 + by), coil = [P.robe[1], P.robe[2], P.robe[2]] as const;
    // the robe's back, torn; the far arm hanging thin, a tuning fork in its hand
    hull([[-34, -9, 5], [hem, -14, 6]], coil, bx, by, 1, 0.5); tatters(bx - 14, bx + 4, by + hem, q.kneel ? [2, 1, 2, 1] : [9, 6, 10, 7, 5], sway * 1.2, coil);
    if (q.kneel) kneeling(bx - 2, hip, 6, false, P.legs, P.boot); else { bossLeg(bx - 3, hip, -5 + q.legs.legB, q.legs.liftB, 6, [P.legs[1], P.legs[2], P.legs[2]], P.boot); bossLeg(bx + 3, hip, 4 + q.legs.legA, q.legs.liftA, 6, P.legs, P.boot); }
    limb(bx - 7, by - 50, bx - 13 - sway * 0.4, by - 38, 6, 5, coil); limb(bx - 13 - sway * 0.4, by - 38, bx - 10 - sway * 0.6, by - 27, 5, 7, coil); px(bx - 12 - sway * 0.6, by - 26, 4, 5, P.skin[1]); px(bx - 12 - sway * 0.6, by - 22, 1, 3, P.skin[1]);
    if (!q.kneel) { px(bx - 11 - sway * 0.6, by - 21, 1, 4, BRASSY[1]); px(bx - 13 - sway * 0.6, by - 17, 5, 1, BRASSY[1]); px(bx - 13 - sway * 0.6, by - 16, 1, 6, BRASSY[0]); px(bx - 9 - sway * 0.6, by - 16, 1, 6, BRASSY[2]); }
    // the tattered star-tower robe: narrow shoulders, a cinched waist, long skirts
    hull([[-55, -7, 6], [-51, -11, 9], [-42, -9, 8], [-34, -7, 6], [-26, -9, 8], [hem, -12, 11]], P.robe, bx, by, 2, 0.35); tatters(bx - 12, bx + 11, by + hem, q.kneel ? [2, 1, 2, 1, 2] : [6, 10, 5, 8, 11, 5, 7], sway, P.robe);
    for (const [x, y, h] of [[-5, -30, 15], [1, -32, 13], [6, -28, 12]]) px(bx + x, by + y, 1, Math.min(h, hem - y), P.robe[2]);
    px(bx - 1, by - 50, 2, 16, P.trim[2]); px(bx - 1, by - 50, 1, 16, P.trim[1]); // the brass-stitched front
    // a sash with tools, the star-tower ring hanging from it
    px(bx - 8, by - 35, 15, 3, P.trim[1]); px(bx - 8, by - 35, 10, 1, P.trim[0]); px(bx - 8, by - 33, 15, 1, P.trim[2]); px(bx - 6, by - 32, 1, 6, IRON_L); px(bx - 4, by - 32, 2, 4, IRON_L);
    bitmap(bx + 1, by - 31, ['.aaa.', 'a...b', 'a...b', 'a...b', '.bbb.'], { a: P.trim[1], b: P.trim[2] });
    veins(out('robe'), [[-7, -47, 1, 5], [-6, -43, 2, 1], [-5, -42, 1, 5], [-8, -26, 1, 5], [-7, -22, 1, 5], [3, -27, 1, 6], [4, -22, 2, 1], [3, -45, 1, 4], [4, -42, 1, 4]], bx, by);
    // the high collar and short mantle over the shoulders, ring pattern on its edge
    hull([[-57, -5, 5], [-54, -11, 9], [-48, -14, 12], [-46, -13, 11]], P.mantle, bx, by, 2, 0.28); for (let i = 0; i < 6; i++) px(bx - 12 + i * 4, by - 47, 2, 1, P.trim[1]); limb(bx - 7, by - 56, bx - 8, by - 62, 4, 2, P.mantle);
    veins(out('mantle'), [[-9, -53, 1, 3], [-8, -51, 2, 1], [-6, -50, 1, 2]], bx, by);
    pix.cloth = false; const hx = bx + 1 + Math.round(q.lean * 0.3), hy = by - 60;
    bitmap(hx - 8, hy - 12, HEAD, { h: P.hair[0], H: P.hair[1], D: P.hair[2], S: P.skin[0], s: P.skin[1], c: P.skin[2], k: BRASSY[1], m: e.shade ? VEIN : INK_LINE, M: e.shade ? VEIN : GLOVE[0] });
    veins(out('skin'), [[0, 0, 1, 2], [1, 2, 1, 2], [4, 0, 1, 2]], hx, hy); pix.cloth = true;
    if (q.kneel) kneeling(bx + 3, hip, 7, true, P.legs, P.boot);
    gauntlet(P, bx + 5, by - 49, gx, gy); tone(bx + 1, by - 53, 8, 5, P.mantle);
  }, INK_LINE, of);
  crystal(e, gx - 2, gy - 1, q.glow);
}

/** Whose pictures the lit half and the grey half are while he is being lit. */
const halves = new WeakMap<Mon, object>();
/** The grey wiping off from the gauntlet side while he is being lit (docs/ART.md: 从手套那一侧开始褪掉). */
function lighting(e: Mon, q: Pose, sway: number): void {
  const u = clamp(e.st / Math.max(0.01, W.D.props.light), 0, 1), edge = 34 - 70 * u; let old = halves.get(e); if (!old) halves.set(e, old = {});
  body(e, LIT, q, sway);
  g.save(); g.beginPath(); g.rect(-60, -90, edge + 60, 100); g.clip(); body(e, GREY, q, sway, old); g.restore();
}

/** 哈罗德 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawHarold(e: Mon): void {
  const q = pose(e), sway = clamp(follow(e, e.vx * e.face, 0).x / 12, -2, 5) + Math.sin(e.anim * 1.9) * 0.9;
  if (e.end === 'lit' && e.st < W.D.props.light && !e.shade && !tinted()) lighting(e, q, sway); else body(e, palette(e), q, sway);
}
/** How far ahead of the crystal the shaft of 调音光束 comes down on the floor, and how far that is from his feet. */
const FOOT = 34, SHAFT = 24 + FOOT;
/** 调音光束 leaving the crystal at (x, y), under the weak spot: a cold cyan shaft bent down to the floor in front of him, where it runs on along its strip (drawBeam). */
function beamRoot(x: number, y: number): void {
  const a = g.globalAlpha, f = 0.85 + 0.15 * Math.sin(game.atime * 60);
  // its foot lies slantwise inside the strip, so no edge of it shows where the two meet
  const shaft = (w: number, d: number, al: number, c: string): void => { g.globalAlpha = a * al; g.fillStyle = c; g.beginPath(); g.moveTo(x + 2, y - w); g.lineTo(x + FOOT + d * 1.6, -d); g.lineTo(x + FOOT - d * 1.6, d); g.lineTo(x - 2, y + w); g.closePath(); g.fill(); };
  shaft(6, 9, 0.4, INK); shaft(4, 7, 0.75 * f, CYAN); shaft(1.5, 2, f, '#c8f2f8');
  g.globalAlpha = a * f * 0.8; ell(x, y, 7, 7, CYAN); g.globalAlpha = a;
}

/**
 * A beam firing along the floor (render/warnings.ts calls this while `fire`), flickering: 哈罗德's 调音光束 cold cyan with
 * night-ink edges, faint `from` his feet to the shaft's foot (BACKLOG 183c); another colour (雷纳德's 圣灯照路 ivory, BACKLOG 107) gets dark-gold edges.
 */
export function drawBeam(L: Lane, cam: number, t: number, col = CYAN, from?: { x: number; dir: number }): void {
  const flick = 0.85 + 0.15 * Math.sin(t * 60);
  if (from) { // the strip from his feet to where the shaft comes down: hit as well, so its edges stay, its light is faint
    const [a, b] = from.dir > 0 ? [L.x0, Math.min(L.x1, from.x + SHAFT)] : [Math.max(L.x0, from.x - SHAFT), L.x1], top = L.y - L.depth, a0 = g.globalAlpha;
    g.globalAlpha = 0.28; g.fillStyle = INK; g.fillRect(a - cam, top, b - a, L.depth * 2); g.globalAlpha = 0.2 * flick; g.fillStyle = col; g.fillRect(a - cam, top + 2, b - a, L.depth * 2 - 4);
    g.globalAlpha = 0.6; g.fillRect(a - cam, top, b - a, 1); g.fillRect(a - cam, top + L.depth * 2 - 1, b - a, 1); g.globalAlpha = a0;
    L = from.dir > 0 ? { ...L, x0: b } : { ...L, x1: a }; if (L.x1 <= L.x0) return;
  }
  const x = L.x0 - cam, w = L.x1 - L.x0;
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
