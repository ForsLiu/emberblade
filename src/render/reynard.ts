// 雷纳德, boss form (docs/ART.md 首领·雷纳德 M4 一段, BACKLOG 107): a young paladin commander about 62 tall, short blond
// hair, ivory and dark-gold plate (never starlight white-gold, which is the hero's), a white cape, a long sword at his
// hip that stays in its scabbard all fight, and a tower shield set with a holy lantern (the weak spot). Every move
// comes from the shield: drawn about 44 px forward with the arm (bosses.json parts.塔盾). The lantern burns warm ivory;
// while a wind-up can be interrupted it flashes starlight white (the weak-spot rule). His outstretched hand: the shield
// stood by his feet, the right hand held out, the lantern dark. Giving up: on one knee, the shield laid flat on the
// floor; standing again, his hand rests on the hilt (never drawn). Also the boss room's gate (docs/ART.md 第二章的房间:
// 王道关). Faces right; mirrored by the caller.
import { DARK_GOLD, ROOM } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import { pausePose } from '../logic/bossPause';
import { bossId, bossRoom } from '../logic/rooms';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted, tintColor } from './gfx';

const OWN = { plate: '#e8dcc0', plateD: '#b8ab90', cape: '#ece6d6', capeD: '#c9c2b0', gold: DARK_GOLD, hair: '#d8b45a', skin: '#d9a27a', sheath: '#4a3a2a', boot: '#6a5a48' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo; the cyan rim is drawn by the caller. */
const SHADE: typeof OWN = { plate: '#1c2148', plateD: '#151938', cape: '#232a58', capeD: '#151938', gold: '#2a3266', hair: '#151938', skin: '#232a58', sheath: '#0f1230', boot: '#0f1230' };
type Pal = typeof OWN;
/** The lantern: warm ivory (never starlight white) with a dark-gold rim; starlight white flashing only while breakable. */
const LAMP = '#efe3c8', LAMP_DIM = '#7a7262', STAR = '#fff6d8';

/** Shield: its back edge x, how high its foot is off the floor, laid flat; the arm reaches it. Body lean, crouch, stride, kneeling, lamp glow (0–1), hand out, hand on hilt. */
interface Pose { sx: number; sy: number; flat: boolean; standing: boolean; lean: number; crouch: number; stride: number; kneel: boolean; glow: number; hand: boolean; hilt: boolean }

/** Shield size: 12 wide (so its front edge is 44 ahead when the arm is out), 38 tall. */
const SW = 12, SH = 38;

function pose(e: Mon): Pose {
  const p: Pose = { sx: 8, sy: 6, flat: false, standing: false, lean: 0, crouch: 0, stride: 0, kneel: false, glow: 0, hand: false, hilt: false };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk') p.stride = Math.sin(e.anim * 5) * 3;
  // 盾推: the shield drawn in to the chest, then rammed out (front edge 44 ahead)
  if (s === 'wind' && mv === 'shove') { p.sx = 8 - 6 * k; p.lean = -2 * k; p.crouch = 2 * k; }
  if (s === 'act' && mv === 'shove') { p.sx = 8 + 24 * clamp(e.st / 0.04, 0, 1); p.lean = 4; p.crouch = 2; }
  // 盾冲 and 盾墙: shield up in front, leaning into it; then running / pushing step by step behind it
  if (s === 'wind' && (mv === 'charge' || mv === 'wall')) { p.sx = 10; p.lean = 3 * k; p.crouch = 4 * k; }
  if (s === 'act' && mv === 'charge') { p.sx = 22; p.lean = 5; p.crouch = 4; p.stride = Math.sin(e.st * 22) * 4; }
  if (s === 'act' && mv === 'wall') { p.sx = 24; p.lean = 4; p.crouch = 3; p.stride = Math.sin(e.st * 8) * 3; }
  // 圣灯照路: the shield planted forward, the lantern filling with light, then the beam along the floor
  if (s === 'wind' && mv === 'lamp') { p.sx = 14; p.sy = 2; p.crouch = 3 * k; p.glow = k; }
  if (s === 'act' && mv === 'lamp') { p.sx = 16; p.sy = 0; p.crouch = 3; p.glow = 1; p.lean = 1; }
  if (s === 'recover') { p.sx = 12; p.crouch = 2; }
  if (s === 'flinch') p.lean = -3;
  if (s === 'interrupted') { p.sx = 4; p.crouch = 5; p.lean = -5; }
  // the outstretched hand (SPEC M4 5.): the shield stood on the floor by his feet, the right hand held out
  if (pausePose(e) === 'hand') { p.sx = -16; p.sy = 0; p.standing = true; p.hand = true; }
  if (s === 'dead') {
    if (e.end === 'stay') { p.sx = -22; p.sy = 0; p.flat = true; p.hilt = true; } // up again, the shield left lying, hand on the hilt
    else { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.sx = 8; p.sy = 0; p.flat = true; } // on one knee, the shield laid flat
  }
  return p;
}

/** The holy lantern (weak spot) at (x, y): lit ivory, starlight white flashing while breakable; dark while he holds out his hand and once he gives up. */
function lantern(e: Mon, x: number, y: number, glow: number, dark: boolean): void {
  px(x - 3, y - 4, 7, 8, OWN.gold);
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual
  if (dark || (e.dead && !e.shade)) { px(x - 2, y - 3, 5, 6, LAMP_DIM); g.globalAlpha = a0; return; }
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0;
  if (glow > 0 && !tinted()) { g.globalAlpha *= 0.2 + 0.4 * glow; ell(x, y, 5 + 6 * glow, 5 + 6 * glow, LAMP); g.globalAlpha = a0; if (e.shade && !e.dead) g.globalAlpha = 1; }
  if (blink) { g.globalAlpha *= 0.4; px(x - 7, y - 7, 15, 15, STAR); g.globalAlpha /= 0.4; }
  px(x - 2, y - 3, 5, 6, blink ? STAR : e.phase === 2 ? '#e0c890' : LAMP);
  if (!brk) px(x - 1, y - 2, 2, 2, '#fff0d0');
  g.globalAlpha = a0;
}

/** The tower shield with its back edge at x, foot `sy` above the floor (upright), or laid flat on the floor from x. */
function shield(e: Mon, P: Pal, q: Pose): void {
  if (q.flat) {
    px(q.sx, -4, SH, 4, P.plate); px(q.sx, -4, SH, 1, P.gold); px(q.sx + SH - 1, -4, 1, 4, P.plateD);
    lantern(e, q.sx + SH / 2, -4, 0, true); return;
  }
  const x = q.sx, top = -q.sy - SH;
  px(x, top, SW, SH, P.plate); px(x + SW - 2, top, 2, SH, P.plateD);
  px(x, top, SW, 2, P.gold); px(x, top + SH - 2, SW, 2, P.gold); px(x, top, 1, SH, P.gold);
  px(x + 5, top + 4, 2, SH - 8, P.gold); // the sun line down the middle
  lantern(e, x + SW / 2, top + 10, q.glow, q.standing || q.hand);
}

/** 雷纳德 in palette P with his feet at (0, 0), facing right. */
function body(e: Mon, P: Pal, q: Pose): void {
  const c = q.crouch, bx = q.lean * 0.6, by = c;
  // white cape behind, flaring towards the hem
  g.fillStyle = tintColor() ?? P.capeD; g.beginPath(); g.moveTo(bx - 4, by - 48); g.lineTo(bx - 14, by - 2); g.lineTo(bx - 2, by - 4); g.lineTo(bx + 1, by - 48); g.fill();
  px(bx - 6, by - 48, 4, 34, P.cape);
  // legs: greaves with dark-gold knee caps; one knee down when kneeling
  if (q.kneel) { px(-8, -8, 12, 5, P.plateD); px(-10, -4, 5, 4, P.boot); px(3, -14, 5, 14, P.plate); px(0, -14, 9, 4, P.plate); px(3, -2, 8, 2, P.boot); }
  else {
    px(-5 + q.stride * 0.4, -20 + c * 0.5, 5, 20 - c * 0.5, P.plateD); px(-6 + q.stride * 0.4, -2, 7, 2, P.boot);
    px(1 - q.stride * 0.4, -20 + c * 0.5, 5, 20 - c * 0.5, P.plate); px(1 - q.stride * 0.4, -2, 8, 2, P.boot);
    px(-5 + q.stride * 0.4, -13 + c * 0.5, 5, 1, P.gold); px(1 - q.stride * 0.4, -13 + c * 0.5, 5, 1, P.gold);
  }
  // breastplate: dark-gold collar and belt, a sun line down the middle; pauldrons
  px(bx - 7, by - 46, 14, 26, P.plate); px(bx + 4, by - 46, 3, 26, P.plateD);
  px(bx - 7, by - 46, 14, 1, P.gold); px(bx - 7, by - 22, 14, 2, P.gold); px(bx, by - 43, 1, 18, P.gold);
  px(bx - 9, by - 47, 5, 4, P.plateD); px(bx + 4, by - 47, 5, 4, P.plateD);
  // the long sword at his left hip, in its scabbard all fight (docs/ART.md: 整场不出鞘)
  px(bx - 9, by - 22, 3, 16, P.sheath); px(bx - 10, by - 25, 5, 2, P.gold); px(bx - 8, by - 29, 2, 4, P.gold);
  // head: bare, short blond hair
  const hx = bx + 1, hy = by - 52;
  px(hx - 2, hy + 3, 4, 3, P.skin);
  ell(hx, hy, 5, 5, P.skin);
  px(hx - 5, hy - 6, 10, 3, P.hair); px(hx - 5, hy - 4, 3, 4, P.hair); px(hx + 2, hy - 1, 1, 1, '#2a1a14');
  // arms: the back one on the hilt when he stands after giving up; the front one to the shield, held out, or on the hilt
  if (q.hilt) { px(bx - 9, by - 42, 3, 12, P.plateD); px(bx - 9, by - 30, 3, 3, P.skin); }
  if (q.hand) { px(bx + 4, by - 42, 18, 4, P.plate); px(bx + 22, by - 42, 4, 4, P.skin); px(bx + 25, by - 41, 2, 2, P.skin); }
  else if (!q.flat) { const ax = q.sx + 2; px(bx + 4, by - 40, Math.max(2, ax - bx - 4), 4, P.plateD); }
  shield(e, P, q);
}

/** 雷纳德 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawReynard(e: Mon): void { body(e, e.shade ? SHADE : OWN, pose(e)); }

/** Ivory with dark-gold edges, the church's banners (docs/ART.md 第二章的房间·王道关). */
const STONE = '#2f2a38', STONE_L = '#3d3648', STONE_D = '#1d1924', IRON = '#34363e', IRON_L = '#5a5e68', BANNER = '#e8dcc0';

/** The gate's middle (world x): a little right of the middle of the first screen, where 雷纳德 lands in front of it. */
const GATE_X = 300;

/**
 * 王道关's boss room (docs/ART.md 第二章的房间): the gate tower's passage a little right of the middle, the portcullis
 * hung half up, the church's ivory and dark-gold banners on the walls either side. Drawn behind everyone.
 */
export function drawPassGate(cam: number): void {
  if (bossId() !== 'reynard' || !bossRoom() || game.dojo) return;
  const y = ROOM.top - 1, cx = Math.round(GATE_X - cam), w = 90, h = 104;
  // the tower front and the dark passage
  px(cx - w / 2 - 16, y - h - 18, w + 32, h + 18, STONE); px(cx - w / 2 - 16, y - h - 18, w + 32, 2, STONE_L);
  for (let i = 0; i < 6; i++) px(cx - w / 2 - 16 + i * 22, y - h - 26, 12, 8, STONE); // crenels
  px(cx - w / 2, y - h + 10, w, h - 10, '#0d0a12'); ell(cx, y - h + 10, w / 2, 14, '#0d0a12');
  for (let i = 0; i < 5; i++) px(cx - w / 2 - 16, y - h + i * 22, w + 32, 1, STONE_D);
  // the portcullis hung half up: iron bars ending in spikes
  const ph = 44;
  for (let i = 0; i < 7; i++) { const bx = cx - w / 2 + 6 + i * 13; px(bx, y - h + 4, 3, ph, IRON); px(bx, y - h + 4, 1, ph, IRON_L); px(bx, y - h + 4 + ph, 3, 4, IRON_L); }
  for (let j = 0; j < 3; j++) px(cx - w / 2 + 4, y - h + 12 + j * 14, w - 8, 2, IRON);
  // the church banners on the walls either side
  for (const bx of [cx - w / 2 - 64, cx + w / 2 + 40]) {
    px(bx, y - h - 6, 24, 2, OWN.gold);
    px(bx + 2, y - h - 4, 20, 56, BANNER); px(bx + 2, y - h - 4, 2, 56, OWN.gold); px(bx + 20, y - h - 4, 2, 56, OWN.gold);
    for (let i = 0; i < 3; i++) px(bx + 2 + i * 7, y - h + 52, 6, i % 2 ? 6 : 3, BANNER);
    ell(bx + 12, y - h + 18, 5, 5, OWN.gold); ell(bx + 12, y - h + 18, 3, 3, BANNER); px(bx + 11, y - h + 8, 2, 22, OWN.gold);
  }
}
