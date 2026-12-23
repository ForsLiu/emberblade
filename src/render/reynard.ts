// 雷纳德, boss form (docs/ART.md 首领·雷纳德 M4 一段, BACKLOG 107; redrawn for M6, BACKLOG 178): a young paladin commander
// about 62 tall, short blond hair, plate and cape in an old ivory a step darker than 剑圣's coat, dark-gold edges (never
// starlight white-gold, which is the hero's), a long sword at his hip that stays in its scabbard all fight, and a tower
// shield set with a holy lantern (the weak spot). Every move comes from the shield: drawn about 44 px forward with the arm
// (bosses.json parts.塔盾). The lantern burns warm ivory; while a wind-up can be interrupted it flashes starlight white (the
// weak-spot rule). His outstretched hand: the shield stood by his feet, the right hand held out, the lantern dark. Giving
// up: on one knee, the shield laid flat on the floor; standing again, his hand rests on the hilt (never drawn). Also the
// boss room's gate (docs/ART.md 第二章的房间: 王道关). Faces right; mirrored by the caller.
import { DARK_GOLD, ROOM } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import { pausePose } from '../logic/bossPause';
import { bossId, bossRoom } from '../logic/rooms';
import type { Mon } from '../logic/types';
import { px, ell } from './gfx';
import { bitmap, follow, INK_LINE, limb, type Ramp } from './figure';
import { bossFigure, bossLeg, breath, dome, hull, kneeAt, kneeling, LATE, lightOn, overlaySpot, RISE, STAND, steps, tatters, type Steps } from './bossFigure';

const PLATE: Ramp = ['#e6ddc6', '#bfb498', '#7d7364'], PLATE_D: Ramp = ['#bfb498', '#7d7364', '#4e463e'], CAPE: Ramp = ['#dfd9ce', '#b4aea4', '#6a645f'];
const GOLD: Ramp = ['#c9a24a', '#8a6a2a', '#57421f'], HAIR: Ramp = ['#e0bc62', '#b88c3c', '#7a5426'], SKIN: Ramp = ['#e6b48c', '#c08c68', '#805644'], HIDE: Ramp = ['#57421f', '#3e3020', INK_LINE];
/** The lantern's light: warm ivory, never starlight white; the glass once it is dark. */
const LAMP = '#efe3c8', LAMP_L = '#fff0d0', LAMP_DIM = '#6a645f', DARK = '#26222c';

/** Shield: its back edge x, how high its foot is off the floor, laid flat, stood by his feet; body lean, crouch, a breath's rise, legs, kneeling, lamp glow (0–1), the right hand held out, or on the hilt, or pushing the shield. */
interface Pose { sx: number; sy: number; flat: boolean; standing: boolean; lean: number; crouch: number; up: number; legs: Steps; kneel: boolean; glow: number; hand: boolean; hilt: boolean; push: boolean }

/** Shield size: 15 wide (so its front edge is 45 ahead when the arms are out), 46 tall; the lantern this far down it. */
const SW = 15, SH = 46, LY = 19;

function pose(e: Mon): Pose {
  const f = breath(e), p: Pose = { sx: 5, sy: 5 + LATE[f], flat: false, standing: false, lean: 0, crouch: 0, up: RISE[f], legs: STAND, kneel: false, glow: 0, hand: false, hilt: false, push: false };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s !== 'idle' && s !== 'pause') { p.up = 0; p.sy = 5; }
  if (s === 'walk') { p.legs = steps(e.anim * 5, 7, 3); p.crouch = p.legs.dip; }
  if (s === 'wind' || s === 'act' || s === 'recover') { p.legs = { ...STAND, legA: 5, legB: -6 }; p.push = true; }
  // 盾推: the shield drawn in to the chest, the weight on the back foot, then rammed out (front edge 45 ahead)
  if (s === 'wind' && mv === 'shove') { const u = Math.min(1, k * 1.6); p.sx = 5 - 9 * u; p.sy = 5 + 4 * u; p.lean = -7 * u; p.crouch = 3 * u; }
  if (s === 'act' && mv === 'shove') { p.sx = 5 + 25 * clamp(e.st / 0.04, 0, 1); p.lean = 9; p.crouch = 3; p.legs = { ...STAND, legA: 11, legB: -9 }; }
  // 盾冲 and 盾墙: down behind the shield, leaning into it; then running / pushing step by step behind it
  if (s === 'wind' && (mv === 'charge' || mv === 'wall')) { p.sx = 7 + 4 * k; p.sy = mv === 'wall' ? 1 : 4; p.lean = 5 * k; p.crouch = 7 * k; p.legs = { ...STAND, legA: 5 + 3 * k, legB: -6 - 4 * k }; }
  if (s === 'act' && mv === 'charge') { p.sx = 24; p.sy = 3; p.lean = 12; p.crouch = 6; p.legs = steps(e.st * 22, 11, 5); }
  if (s === 'act' && mv === 'wall') { p.sx = 28; p.sy = 1; p.lean = 9; p.crouch = 5; p.legs = steps(e.st * 8, 8, 3); }
  // 圣灯照路: the shield planted ahead, the lantern filling with light, then the beam along the floor
  if (s === 'wind' && mv === 'lamp') { p.sx = 6 + 7 * Math.min(1, k * 3); p.sy = 0; p.crouch = 5 * k; p.lean = 2; p.glow = k; }
  if (s === 'act' && mv === 'lamp') { p.sx = 15; p.sy = 0; p.crouch = 5; p.glow = 1; p.lean = 5; }
  if (s === 'recover') { p.sx = 12; p.sy = 1; p.crouch = 3 + (Math.sin(e.anim * 8) > 0 ? 1 : 0); p.lean = 4; }
  if (s === 'flinch') { p.lean = -5; p.legs = { ...STAND, legA: 4, legB: -5 }; }
  if (s === 'interrupted') { p.sx = -2; p.sy = 1; p.crouch = 7; p.lean = -9; p.legs = { ...STAND, legA: 8, legB: -7 }; }
  // the outstretched hand (SPEC M4 5.): the shield stood on the floor by his feet, the right hand held out
  if (pausePose(e) === 'hand') { p.sx = -27; p.sy = 0; p.standing = true; p.hand = true; p.lean = 2; }
  if (s === 'dead') {
    if (e.end === 'stay') { p.sx = -24; p.flat = true; p.hilt = true; p.up = RISE[f]; } // up again, the shield left lying, hand on the hilt
    else { p.kneel = true; p.crouch = W.D.props.kneelDrop; p.sx = 16; p.flat = true; p.lean = 3; } // on one knee, the shield laid flat
  }
  return p;
}

/** The tower shield, its back edge at x and foot `sy` above the floor: a flat top, a pointed foot, a darker face than his plate in a gold rim, its own ink line to come off the breastplate, a sun line, the lantern's iron niche. */
function shield(x: number, sy: number): void {
  const top = -sy - SH, inset = (j: number): number => (j < 2 ? [2, 1][j] : j > 35 ? Math.min(7, Math.round((j - 35) * 0.68)) : 0);
  for (let j = 0; j < SH; j++) { const n = inset(j); px(x + n - 1, top + j, SW - n * 2 + 2, 1, INK_LINE); } px(x + 2, top - 1, SW - 4, 1, INK_LINE); // ink
  for (let j = 0; j < SH; j++) {
    const n = inset(j), l = x + n, w = SW - n * 2, y = top + j; if (w < 1) continue;
    px(l, y, w, 1, PLATE_D[1]); if (w > 6) { px(l + 2, y, 2, 1, PLATE_D[0]); px(l + w - 5, y, 4, 1, PLATE_D[2]); if (j & 1) px(l + w - 6, y, 1, 1, PLATE_D[2]); }
    px(l, y, Math.min(2, w), 1, GOLD[0]); if (w > 3) px(l + w - 2, y, 2, 1, GOLD[1]); if (j < 2 || j > SH - 3) px(l, y, w, 1, GOLD[j < 2 ? 0 : 1]);
  }
  const m = x + 7; px(m, top + 3, 1, SH - 7, GOLD[1]); px(m - 4, top + LY + 13, 9, 1, GOLD[1]); px(m - 1, top + LY + 12, 3, 3, GOLD[0]);
  for (const [u, v] of [[3, 7], [11, 7], [3, 33], [11, 33]]) px(x + u, top + v, 1, 1, GOLD[2]);
  // the niche: an iron case with a small roof, the light in it is laid over the figure
  bitmap(m - 5, top + LY - 8, ['.....g.....', '....ghg....', '..gghhhgg..', '.gghhhhhgg.', 'kkkkkkkkkkk', 'gkkkkkkkkkg', 'gkkkkkkkkkg', 'gkkkkkkkkkg', 'gkkkkkkkkkg', 'gkkkkkkkkkg', 'gkkkkkkkkkg', 'gkkkkkkkkkg', '.ggggggggg.'], { g: GOLD[1], h: GOLD[0], k: INK_LINE });
}
/** The shield laid flat on the floor from x, face up, the dark lantern a bump on it. */
function flatShield(x: number): void {
  px(x + 2, -5, SH - 6, 1, GOLD[0]); px(x, -4, SH, 2, PLATE[1]); px(x, -4, SH - 14, 1, PLATE[0]); px(x + SH - 12, -4, 10, 2, PLATE[2]); px(x + 1, -2, SH - 3, 2, GOLD[1]); px(x - 1, -4, 2, 3, GOLD[0]);
  px(x + LY - 5, -8, 12, 3, GOLD[1]); px(x + LY - 4, -9, 10, 1, GOLD[0]); px(x + LY - 2, -8, 6, 2, LAMP_DIM);
}
/** The holy lantern (weak spot), its glass centred at (x, y): lit ivory, its frame in the weak-spot colours, the whole starlight white while breakable; dark while he holds out his hand. */
function lantern(e: Mon, x: number, y: number, glow: number, dark: boolean): void {
  if (glow > 0) lightOn(e, x, y, 8 + 10 * glow, 8 + 12 * glow, LAMP, 0.2 + 0.4 * glow);
  if (dark) { px(x - 2, y - 3, 5, 6, LAMP_DIM); px(x - 2, y - 3, 1, 6, DARK); return; }
  overlaySpot(e, x - 7, y - 8, 15, 16, (c) => {
    px(x - 3, y - 4, 7, 8, c[1]); px(x - 3, y - 4, 7, 1, c[0]); px(x + 3, y - 3, 1, 7, c[2]);
    if (c[0] !== c[2]) { px(x - 2, y - 3, 5, 6, LAMP); px(x - 1, y - 2, 2, 3, LAMP_L); }
  });
}

/** Short blond hair swept to one side, a young open face. */
const HEAD: readonly string[] = [
  '....aaaaa.....', '..aaabbaaaa...', '.abbbaabbaaaa.', '.bbbaabbaabaa.', 'bbbabbbabaaba.', 'bcbbbbSSaSSbS.', 'bcbbsSSSSSSSS.', '.ccsssaaSSaaS.', '..cSssSkSSSkS.', '..cssSSkSSSkSs', '...csSSSSSSsS.', '...csSSSSSSS..', '....csSScccs..', '....ccssSSS...', '.....cccss....', '.....csss.....', '.....csss.....',
];
/** An arm in plate from the shoulder over the elbow to a gauntleted hand. */
function arm(x0: number, y0: number, ex: number, ey: number, hx: number, hy: number, c: Ramp): void {
  limb(x0, y0, ex, ey, 7, 6, c); limb(ex, ey, hx, hy, 6, 5, c); px(ex - 3, ey - 2, 5, 4, c[0]); px(ex - 3, ey + 1, 5, 1, GOLD[1]);
}

/** 雷纳德 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawReynard(e: Mon): void {
  const q = pose(e), c = Math.round(q.crouch), bx = Math.round(q.lean * 0.6), by = c - q.up, sway = clamp(follow(e, e.vx * e.face, 0).x / 10, -4, 12) + Math.sin(e.anim * 1.8) * 1.2;
  const sx = Math.round(q.sx), sy = Math.round(q.sy), hx = bx + 2 + Math.round(q.lean * 0.3), hem = -5 - by;
  const lx = q.flat ? sx + LY : sx + 7, ly = q.flat ? -7 : -sy - SH + LY + 1;
  bossFigure(e, (pix) => {
    const hip = Math.min(-10, -23 + by);
    if (q.flat && q.hilt) flatShield(sx);
    // the cape down his back, wider at the hem, lifted when he runs
    hull([[-47, -11, 4], [-36, -16 - sway * 0.3, 3], [-20, -21 - sway * 0.7, 2], [hem, -25 - sway, 1]], CAPE, bx, by, 2, 0.5); for (const [u, y] of [[-16, -34], [-13, -30]]) limb(bx + u, by + y, bx + u - 4 - sway * 0.7, by + hem, 1, 1, [CAPE[2], CAPE[2], CAPE[2]]);
    if (!q.kneel) tatters(bx - 25 - sway, bx, by + hem, [2, 3, 2, 3, 2], sway * 0.2, CAPE);
    if (q.standing) shield(sx, sy);
    if (q.kneel) kneeling(bx - 2, hip, 7, false, PLATE_D, PLATE_D);
    else {
      for (const [far, x, f, l] of [[true, bx - 4, -5 + q.legs.legB, q.legs.liftB], [false, bx + 3, 4 + q.legs.legA, q.legs.liftA]] as const) {
        bossLeg(x, hip, f, l, 7, far ? PLATE_D : PLATE, far ? PLATE_D : PLATE); const [kx, ky] = kneeAt(x, hip, f, l); px(kx - 2, ky - 2, 5, 4, GOLD[far ? 2 : 1]); px(kx - 1, ky - 2, 3, 1, GOLD[far ? 1 : 0]);
      }
    }
    // the far arm behind the shield, or hanging
    if (!q.flat && !q.standing) arm(bx + 7, by - 44, (bx + 7 + sx + 3) / 2 + 1, by - 34, sx + 4, -sy - 24, PLATE_D);
    else arm(bx + 7, by - 44, bx + 11, by - 35, bx + 11, by - 26, PLATE_D);
    // breastplate narrowing to the waist, a sun engraved on it, faulds over the hips
    hull([[-49, -6, 6], [-46, -10, 10], [-40, -11, 10], [-33, -9, 9], [-28, -8, 8]], PLATE, bx, by, 2, 0.32);
    hull([[-28, -9, 9], [-24, -11, 11], [q.kneel ? -17 : -18, -12, 12]], PLATE, bx, by, 2, 0.35); for (const x of [-6, 0, 6]) px(bx + x, by - 25, 1, 7, PLATE[2]); px(bx - 12, by - 18, 24, 1, GOLD[1]);
    px(bx - 9, by - 29, 18, 3, GOLD[1]); px(bx - 9, by - 29, 13, 1, GOLD[0]); px(bx + 1, by - 30, 4, 5, GOLD[0]); px(bx + 2, by - 28, 2, 2, GOLD[2]);
    bitmap(bx - 2, by - 44, ['....g....', '..g.g.g..', '...ggg...', 'ggggggggg', '...ggg...', '..g.g.g..', '....g....', '....g....', '....g....'], { g: GOLD[1] });
    px(bx - 6, by - 49, 12, 2, GOLD[1]); px(bx - 6, by - 49, 8, 1, GOLD[0]);
    if (q.kneel) kneeling(bx + 3, hip, 8, true, PLATE, PLATE);
    pix.cloth = false; bitmap(hx - 6, by - 64, HEAD, { a: HAIR[0], b: HAIR[1], c: HAIR[2], S: SKIN[0], s: SKIN[1], k: INK_LINE }); pix.cloth = true;
    // the cape's clasped collar over the near shoulder
    hull([[-50, -10, -4], [-46, -13, -5], [-40, -14, -9]], CAPE, bx, by, 2, 0.3);
    // the long sword at his hip, in its scabbard all fight (docs/ART.md: 整场不出鞘)
    const tx = bx - 22 - sway * 0.4, ty = Math.min(-4, by - 7); limb(bx - 5, by - 27, tx, ty, 6, 5, [INK_LINE, INK_LINE, INK_LINE]); limb(bx - 5, by - 27, tx, ty, 4, 3, HIDE); limb(tx + 3, ty - 3, tx, ty, 4, 3, GOLD);
    const hilt = (): void => { limb(bx - 4, by - 29, bx - 1, by - 36, 4, 4, [INK_LINE, INK_LINE, INK_LINE]); limb(bx - 4, by - 29, bx - 1, by - 36, 2, 2, [HIDE[0], HIDE[0], HIDE[1]]); limb(bx - 8, by - 30, bx, by - 26, 3, 3, GOLD); px(bx - 2, by - 40, 4, 4, GOLD[0]); px(bx - 2, by - 37, 4, 1, GOLD[1]); }; hilt();
    if (q.flat && !q.hilt) flatShield(sx); else if (!q.flat && !q.standing) shield(sx, sy);
    // the near arm: held out, on the hilt, both hands to the shield, on his knee, or at his side
    const ax = bx - 8, ay = by - 43;
    if (q.hand) { arm(ax + 2, ay, bx + 7, by - 41, bx + 20, by - 42, PLATE); pix.cloth = false; bitmap(bx + 20, by - 46, ['...SS...', '..SSSSSS', '.SSsss..', 'SSSSSSSS', 'sSSSss..', '.sssSSS.', '..ss....'], { S: SKIN[0], s: SKIN[1] }); pix.cloth = true; }
    else if (q.hilt) { arm(ax, ay, bx - 13, by - 35, bx - 4, by - 33, PLATE); px(bx - 4, by - 35, 5, 5, PLATE[0]); px(bx - 4, by - 31, 5, 1, PLATE[2]); px(bx - 2, by - 40, 4, 4, GOLD[0]); } // his hand round the grip, the pommel over it
    else if (q.kneel) arm(ax, ay, bx - 4, by - 33, bx + 9, by - 30, PLATE);
    else if (q.push) { const tx = Math.max(bx - 2, sx - 1), ty = -sy - 20; arm(ax, ay, (ax + tx) / 2 - (tx - ax > 26 ? 0 : 3), (ay + ty) / 2 + (tx - ax > 26 ? 1 : 5), tx, ty, PLATE); px(tx - 1, ty - 3, 4, 6, PLATE[0]); }
    else { const swing = q.legs === STAND ? 0 : -q.legs.legA * 0.5; arm(ax, ay, bx - 12 + swing * 0.5, by - 34, bx - 9 + swing, by - 26, PLATE); }
    dome(bx - 8, by - 45, 6, 5, PLATE); px(bx - 14, by - 41, 13, 1, GOLD[1]); px(bx - 13, by - 41, 6, 1, GOLD[0]); if (!q.hand && !q.push) dome(bx + 9, by - 45, 4, 4, PLATE_D);
  });
  if (!q.flat) lantern(e, lx, ly, q.glow, q.standing || (!!e.dead && !e.shade));
}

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
    px(bx, y - h - 6, 24, 2, DARK_GOLD);
    px(bx + 2, y - h - 4, 20, 56, BANNER); px(bx + 2, y - h - 4, 2, 56, DARK_GOLD); px(bx + 20, y - h - 4, 2, 56, DARK_GOLD);
    for (let i = 0; i < 3; i++) px(bx + 2 + i * 7, y - h + 52, 6, i % 2 ? 6 : 3, BANNER);
    ell(bx + 12, y - h + 18, 5, 5, DARK_GOLD); ell(bx + 12, y - h + 18, 3, 3, BANNER); px(bx + 11, y - h + 8, 2, 22, DARK_GOLD);
  }
}
