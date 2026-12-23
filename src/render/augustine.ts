// 大主教奥古斯丁, boss form (docs/ART.md 首领·奥古斯丁 M4, BACKLOG 119; redrawn for M6, BACKLOG 178): an upright old man,
// about 60 tall, white hair and beard, a plain undyed robe with nothing on it (a step darker than 剑圣's coat); the 摘星杖 in
// his hand (about 72 px with the arm), topped with an empty cage-shaped orb (the weak spot, about 10 px): dark gold, red in
// rage, flashing starlight white while a wind-up can be interrupted. His light is ivory edged in dark gold (晨曦教会), never
// starlight white. His questions: the staff upright at his side, the other hand down, looking at the hero, no stance.
// Beaten: he does not kneel; he holds the staff out level in both hands, then it lies at his feet (the prop, drawn here too)
// and he stands with his hands empty. Also 观星台's rooms (docs/ART.md 第二章的房间). Faces right; mirrored by the caller.
import { bossRoom, propRoom } from '../logic/rooms';
import { ROOM, VH, VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import { pausePose } from '../logic/bossPause';
import type { Mon } from '../logic/types';
import { g, px, ell } from './gfx';
import { bitmap, figure, follow, INK_LINE, limb, type Ramp } from './figure';
import { bootAt, bossFigure, breath, hull, LATE, lightOn, overlaySpot, poly, RISE, STAND, steps, tatters, type Steps } from './bossFigure';

/** Undyed linen, a bare face, white hair and beard, the pale wood of the staff, the cage's old gold. */
const ROBE: Ramp = ['#dcd5c7', '#b7afa0', '#7b736a'], ROBE_D: Ramp = ['#b7afa0', '#7b736a', '#524c48'], SKIN: Ramp = ['#e0b898', '#b48a70', '#7a5848'], HAIR: Ramp = ['#ece8de', '#c0bab2', '#87828a'], WOOD: Ramp = ['#b89c70', '#86704c', '#54442e'], GOLD: Ramp = ['#c9a24a', '#8a6a2a', '#57421f'];
const IVORY = '#f2ead0';

/** The staff's angle (0 upright, positive leaning ahead, π/2 level) and its hand (x, height); the cage open (0–1) and its glow; the free hand raised (0–1); the staff held out level, or gone; lean, a breath's rise, legs. */
interface Pose { a: number; hx: number; hy: number; open: number; glow: number; free: number; level: boolean; empty: boolean; lean: number; crouch: number; up: number; legs: Steps }

function pose(e: Mon): Pose {
  const f = breath(e), p: Pose = { a: 0, hx: 15, hy: 34 + LATE[f], open: 0, glow: 0, free: 0, level: false, empty: false, lean: 0, crouch: 0, up: RISE[f], legs: STAND };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1), u = Math.min(1, k * 1.6);
  if (pausePose(e) === 'ask') { p.hx = 16; return p; } // the staff upright at his side, the other hand down
  if (s !== 'idle') { p.up = 0; p.hy = 34; }
  if (s === 'walk') { p.legs = steps(e.anim * 5, 6, 2); p.crouch = p.legs.dip; p.a = 0.06; p.hy = 34 + p.legs.liftA; }
  // 杖击: the staff drawn back over the shoulder, then the orb driven down ahead (72 out)
  if (s === 'wind' && mv === 'strike') { p.a = -0.75 * u; p.hx = 15 - 9 * u; p.hy = 34 + 6 * u; p.lean = -5 * u; }
  if (s === 'act' && mv === 'strike') { p.a = -0.75 + 2.13 * clamp(e.st / 0.04, 0, 1); p.hx = 30; p.hy = 34; p.lean = 9; p.crouch = 2; p.legs = { ...STAND, legA: 7, legB: -4 }; }
  // 晨光: the staff lifted off the floor, the orb filling with light
  if ((s === 'wind' || s === 'act') && mv === 'rays') { const v = s === 'act' ? 1 : u; p.a = 0.12 * v; p.hx = 17; p.hy = 34 + 9 * v; p.glow = s === 'act' ? 1 : k; p.free = 0.5 * v; }
  // 摘星: the staff tipped at the hero, the cage swinging open, the free hand drawing them in; then it snaps shut
  if (s === 'wind' && mv === 'pluck') { p.a = 0.5 * u; p.hx = 16; p.hy = 36; p.open = k; p.glow = k; p.free = u; p.lean = 3 * u; }
  if (s === 'act' && mv === 'pluck') { const drag = A?.drag?.time ?? 0.6, pull = e.st < drag; p.a = pull ? 0.4 : 0.6; p.hx = pull ? 13 : 18; p.hy = 36; p.open = pull ? 1 : 0; p.glow = 1; p.free = pull ? 1 : 0; p.lean = pull ? -5 : 5; }
  // 晨曦: the staff held up high in one hand, the other open to the sky
  if ((s === 'wind' || s === 'act') && mv === 'dawn') { const v = s === 'act' ? 1 : u; p.hx = 12; p.hy = 34 + 18 * v; p.glow = s === 'act' ? 1 : k; p.free = v; }
  if (s === 'recover') { p.a = 0.14; p.hx = 17; p.lean = 2; }
  if (s === 'flinch') { p.lean = -5; p.legs = { ...STAND, legA: 3, legB: -4 }; }
  if (s === 'interrupted') { p.a = 0.42; p.hx = 16; p.hy = 36; p.lean = -7 + Math.sin(e.st * 9) * 1.5; p.crouch = 4; p.legs = { ...STAND, legA: 5, legB: -5 }; }
  if (s === 'dead') { if (e.end === 'give') p.level = true; else if (e.end === 'gave') p.empty = true; else { p.a = 0.42; p.hx = 16; p.hy = 38; p.lean = -5; p.crouch = 6; } }
  return p;
}

/** How far the orb's middle is up the staff from its foot; the staff's length. */
const ORB = 67, LONG = 60;
/** The staff from its foot (x, y) at angle `a` (0 upright): pale wood with a twist of dark cord at the grip, the collar the cage sits in. */
function staff(x: number, y: number, a: number): void {
  g.save(); g.translate(x, y); g.rotate(a);
  px(-1, -LONG, 3, LONG, WOOD[1]); px(-1, -LONG, 1, LONG, WOOD[0]); px(1, -LONG, 1, LONG, WOOD[2]); px(-2, -2, 5, 2, GOLD[2]); for (const j of [30, 34, 38]) px(-1, -j, 3, 1, WOOD[2]); for (const j of [15, 48]) px(-2, -j, 5, 2, GOLD[1]);
  px(-3, -LONG - 1, 7, 2, GOLD[1]); px(-2, -LONG - 1, 3, 1, GOLD[0]);
  g.restore();
}
/** The cage orb, its middle at (x, y), always upright: bars round an empty middle, a finial; its door shut, or swung out ahead. */
function cage(c: Ramp, x: number, y: number, open: number): void {
  bitmap(x - 6, y - 10, ['.....ab......', '.....ab......', '....abbc.....', '..aabbbbcc...', '.ab..b..bc...', 'ab...b...bc..', 'a....b....c..', 'a....b....c..', 'aabbbbbbbcc..', 'a....b....c..', 'a....b....c..', 'ab...b...bc..', '.ab..b..bc...', '..abbbbcc....', '....bbc......'], { a: c[0], b: c[1], c: c[2] });
  if (open > 0.3) { const o = Math.round(5 * open); px(x + 4, y - 5, 1 + o, 1, c[1]); px(x + 4, y + 4, 1 + o, 1, c[1]); px(x + 4 + o, y - 5, 1, 10, c[0]); px(x + 4 + (o >> 1), y - 4, 1, 8, c[2]); }
}
const orbAt = (x: number, y: number, a: number): [number, number] => [Math.round(x + Math.sin(a) * ORB), Math.round(y - Math.cos(a) * ORB)];

/** A long grave face, the brow bare, white hair to the collar, the beard down on his chest. */
const HEAD: readonly string[] = [
  '....hhhhhh.....', '...hhhhhhhh....', '..hhiihSSSSS...', '..hiihSSSSSSS..', '.hhihSSSSSSSS..', '.hiihshhhShhh..', '.hiijsskkSkkS..', '.hiijssSSSSSSs.', '.hhijssSSSSSsS.', '.hiijhsSShhhh..', '.hiijhhhhhhhhh.', '.hiijhhhcccchh.', '..hijhihhihhhh.', '..hij.hihhihhi.', '..hhj.hihhihh..', '...h..hhihhih..', '.......hihhi...', '.......hhihh...', '........hihh...', '........hhi....', '.........hh....', '.........h.....',
];
const hand = (x: number, y: number): void => { x = Math.round(x); y = Math.round(y); px(x - 2, y - 2, 5, 5, SKIN[1]); px(x - 2, y - 2, 5, 1, SKIN[0]); px(x - 2, y + 2, 5, 1, SKIN[2]); };
const palm = (x: number, y: number): void => { x = Math.round(x); y = Math.round(y); px(x - 2, y - 2, 4, 5, SKIN[1]); px(x - 2, y - 5, 1, 4, SKIN[0]); px(x, y - 6, 1, 5, SKIN[0]); px(x + 2, y - 4, 1, 4, SKIN[0]); };
/** A plain wide sleeve from the shoulder to the wrist, its mouth hanging. */
function sleeve(x0: number, y0: number, ex: number, ey: number, x1: number, y1: number, c: Ramp): void { limb(x0, y0, ex, ey, 7, 8, c); limb(ex, ey, x1, y1, 8, 8, c); poly([[x1 - 5, y1], [x1 + 3, y1 - 2], [x1 + 1, y1 + 8], [x1 - 5, y1 + 7]], c[1]); px(x1 - 5, y1 + 6, 6, 1, c[2]); }

/** 奥古斯丁 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawAugustine(e: Mon): void {
  const q = pose(e), c = Math.round(q.crouch), bx = Math.round(q.lean * 0.5), by = c - q.up, sway = clamp(follow(e, e.vx * e.face, 0).x / 14, -3, 4) + Math.sin(e.anim * 1.6) * 0.8, hem = -4 - by;
  // the hand on the staff, the staff's foot (34 below it along the staff), the orb
  const hx = Math.round(bx + q.hx), hy = Math.round(-q.hy + c), sx = hx - Math.sin(q.a) * 34, sy = hy + Math.cos(q.a) * 34, flat = Math.PI / 2, [ox, oy] = q.level ? orbAt(bx - 24, -35 + by, flat) : orbAt(sx, sy, q.a);
  bossFigure(e, (pix) => {
    hull([[-34, -8, 4], [-14, -12 - sway * 0.6, 4], [hem, -15 - sway, 2]], ROBE_D, bx, by, 1, 0.5); tatters(bx - 15 - sway, bx, by + hem, [2, 2, 2], sway * 0.3, ROBE_D);
    bootAt(-3 + q.legs.legB, -q.legs.liftB, 6, WOOD); bootAt(6 + q.legs.legA, -q.legs.liftA, 6, WOOD);
    // the staff in his far hand, its sleeve behind the robe
    const [ux, uy] = [(bx + 6 + hx) / 2 + 1, (by - 43 + hy) / 2 + 4];
    if (!q.level && !q.empty) { pix.cloth = false; staff(sx, sy, q.a); if (q.glow > 0) px(ox - 4, oy - 4, 8, 8, GOLD[2]); cage(GOLD, ox, oy, q.open); pix.cloth = true; sleeve(bx + 6, by - 43, ux, uy, hx - 3, hy + 1, ROBE_D); hand(hx, hy); }
    else if (q.empty) { sleeve(bx + 6, by - 43, bx + 10, by - 34, bx + 10, by - 26, ROBE_D); hand(bx + 10, by - 19); }
    // the robe, plain from the collar to the floor, straight-backed
    hull([[-50, -6, 6], [-46, -9, 9], [-38, -9, 9], [-28, -8, 8], [-14, -10, 11], [hem, -12 - sway * 0.4, 14]], ROBE, bx, by, 2, 0.32); tatters(bx - 12 - sway * 0.4, bx + 14, by + hem, [1, 2, 1, 2, 1], 0, ROBE);
    for (const [x, y] of [[-5, -30], [0, -26], [5, -31]]) limb(bx + x, by + y, bx + x * 1.8, by + hem, 1, 1, [ROBE[2], ROBE[2], ROBE[2]]); limb(bx + 3, by - 28, bx + 5, by + hem, 1, 1, [ROBE[0], ROBE[0], ROBE[0]]);
    limb(bx - 8, by - 30, bx + 8, by - 29, 2, 2, [WOOD[1], WOOD[1], WOOD[2]]); limb(bx + 2, by - 29, bx + 1 - sway * 0.4, by - 17, 2, 1, WOOD); // a rope for a belt
    hull([[-51, -5, 5], [-47, -8, 8]], ROBE_D, bx, by, 1, 0.3);
    pix.cloth = false; bitmap(bx - 5 + Math.round(q.lean * 0.2), by - 63, HEAD, { h: HAIR[0], i: HAIR[1], j: HAIR[2], S: SKIN[0], s: SKIN[1], c: SKIN[2], k: INK_LINE });
    if (q.level) { staff(bx - 24, -35 + by, flat); cage(GOLD, ox, oy, 1); }
    pix.cloth = true;
    // the near arm: both hands under the level staff, raised open, or down at his side
    if (q.level) { sleeve(bx + 6, by - 43, bx + 16, by - 36, bx + 21, by - 33, ROBE_D); sleeve(bx - 6, by - 43, bx - 3, by - 34, bx + 6, by - 32, ROBE); pix.cloth = false; hand(bx + 24, by - 34); hand(bx + 9, by - 34); }
    else if (q.free > 0) { const f = q.free, x = bx - 9 - 3 * f, y = by - 24 - 26 * f; sleeve(bx - 6, by - 43, bx - 12, by - 37 - 3 * f, x, y, ROBE); pix.cloth = false; palm(x, y - 4); }
    else { const n = q.legs === STAND ? 0 : -q.legs.legA * 0.4; sleeve(bx - 6, by - 43, bx - 10 + n * 0.5, by - 35, bx - 8 + n, by - 27, ROBE); pix.cloth = false; hand(bx - 8 + n, by - 19); }
  });
  if (q.level || q.empty) return;
  if (q.glow > 0) lightOn(e, ox, oy, 6 + 8 * q.glow, 6 + 10 * q.glow, IVORY, 0.25 + 0.4 * q.glow);
  overlaySpot(e, ox - 7, oy - 11, 15, 17, (s) => {
    if (q.glow > 0 && s[0] !== s[2]) { const a = g.globalAlpha; g.globalAlpha = a * q.glow; px(ox - 3, oy - 3, 6, 6, IVORY); g.globalAlpha = a; } // the light gathering in the cage
    cage(s, ox, oy, q.open);
  });
}

/** The 摘星杖 lying on the floor (docs/ART.md 物件·摘星杖): along the room, one end a little up, the cage open; feet at (sx, sy). */
export function drawStaffProp(e: Mon, sx: number, sy: number): void {
  const a = Math.PI / 2 - 0.06, x = -e.w / 2, [ox, oy] = orbAt(x, -2, a);
  g.save(); g.translate(sx, sy); g.scale(e.face, 1); figure(e, (pix) => { pix.cloth = false; staff(x, -2, a); cage(GOLD, ox, oy, 1); }); g.restore();
}

/** 观星台's rooms: a ruined observatory held up by crystal in the night; iron ritual frames and snapped chains; the boss room has the old cage frame in the middle and the biggest sky hole overhead, dripping ink. */
const IRON = '#2a2630', IRON_L = '#4a4452', STONE = '#2c2834', STONE_L = '#3e3846', CRYSTAL = '#3a4a6a', SKY = '#0b0d18';
const onObservatory = (): boolean => !game.dojo && !game.train && !game.lake && W.D.dungeons[game.dungeon]?.boss === 'augustine';

export function drawObservatory(cam: number): void {
  if (!onObservatory()) return;
  const top = ROOM.top - 2, par = cam * 0.3, boss = game.well ? bossRoom() : propRoom() === W.D.dungeons[game.dungeon].rooms.length - 1; // 百星井's 星影 room keeps the frame (scenery, BACKLOG 150)
  px(0, 0, VW, top, SKY);
  // the sky hole: the biggest in the boss room, ink dripping from it
  const hx = 240 - par * 0.2, hr = boss ? 110 : 50;
  ell(hx, 14, hr + 8, hr * 0.4 + 4, '#141a3a'); ell(hx, 14, hr, hr * 0.38, '#050509');
  for (let i = 0; i < 7; i++) px(hx - hr * 0.7 + i * hr * 0.23, 14 + hr * 0.35, 1, 5 + (i % 3) * 5, '#141a3a');
  // crystal holding the ruin up, far below the floor's edge; broken gothic arches behind
  for (let i = 0; i < 6; i++) { const ax = i * 110 + 30 - (par * 1.2) % 110; px(ax, top - 60, 6, 60, STONE); px(ax + 30, top - 60, 6, 60, STONE); px(ax, top - 64, 36, 5, STONE_L); px(ax + 14, top - 70, 8, 6, STONE_L); }
  for (let i = 0; i < 5; i++) { const cx = ((i * 131 + 40) % 560) - (par % 560); ell(cx < -20 ? cx + 560 : cx, top - 4, 8, 3, CRYSTAL); }
  // iron ritual frames with snapped chains hanging
  for (let i = 0; i < 4; i++) { const fx = i * 150 + 70 - (par * 1.6) % 150; px(fx, top - 46, 2, 46, IRON); px(fx + 26, top - 46, 2, 46, IRON); px(fx, top - 46, 28, 2, IRON_L); for (let j = 0; j < 5; j++) px(fx + 13, top - 44 + j * 4, 2, 3, IRON_L); }
  // the boss room: the frame the great iron cage once hung from, in the middle of the room, its chains cut
  if (boss) {
    const mx = ROOM.w / 2 - cam;
    px(mx - 70, top - 90, 4, 90, IRON); px(mx + 66, top - 90, 4, 90, IRON); px(mx - 74, top - 94, 148, 5, IRON_L);
    for (let j = 0; j < 8; j++) { px(mx - 2, top - 89 + j * 5, 4, 4, IRON_L); }
    px(mx - 30, top - 90, 2, 18, IRON_L); px(mx + 28, top - 90, 2, 12, IRON_L);
  }
  // the floor: worn stone flags
  px(0, top, VW, VH - top, STONE);
  for (let x = -(cam % 40); x < VW; x += 40) px(x, top + 2, 1, VH - top, STONE_L);
  px(0, top, VW, 2, STONE_L);
}
