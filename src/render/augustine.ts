// 大主教奥古斯丁, boss form (docs/ART.md 首领·奥古斯丁 M4, BACKLOG 119): an upright old man, about 60 tall, white hair and
// beard, a plain white robe with nothing on it; the 摘星杖 in his hand (about 72 px with the arm), topped with an empty
// cage-shaped orb (the weak spot, about 10 px): dark gold, flashing starlight white while a wind-up can be interrupted.
// His light is ivory edged in dark gold (晨曦教会), never starlight white. His questions: the staff upright at his side,
// the other hand down, looking at the hero, no stance. Beaten: he does not kneel; he holds the staff out level in both
// hands, then it lies at his feet (the prop, drawn here too) and he stands with his hands empty. Also 观星台's rooms
// (docs/ART.md 第二章的房间). Faces right; mirrored by the caller.
import { bossRoom, propRoom } from '../logic/rooms';
import { ROOM, VH, VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import { pausePose } from '../logic/bossPause';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';

/** His colours: white robe with ivory shade, pale skin, white hair, the pale wood staff, the dark gold cage. */
const OWN = { robe: '#e8e2d4', robeD: '#bdb6a6', skin: '#d8b49a', hair: '#f2efe8', wood: '#d8ccb0', woodD: '#a8987a', gold: '#8a6a2a', goldL: '#c9a24a' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo; the cyan rim is drawn by the caller. */
const SHADE: typeof OWN = { robe: '#1c2148', robeD: '#151938', skin: '#232a58', hair: '#232a58', wood: '#2a3266', woodD: '#151938', gold: '#2a3266', goldL: '#3a4280' };
type Pal = typeof OWN;
const IVORY = '#f2ead0', STAR = '#fff6d8';

/** Staff angle (0 upright, positive leaning forward, π/2 level ahead), its hand x and height, the cage open (0–1), its glow, arms out level (beaten). */
interface Pose { a: number; hx: number; hy: number; open: number; glow: number; level: boolean; empty: boolean; lean: number }

function pose(e: Mon): Pose {
  const p: Pose = { a: 0.08, hx: 10, hy: 34, open: 0, glow: 0, level: false, empty: false, lean: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (pausePose(e) === 'ask') { p.a = 0; p.hx = 12; return p; } // the staff upright at his side, the other hand down
  if (s === 'wind' && mv === 'strike') { p.a = -0.3 * k; p.hx = 8; }
  if (s === 'act' && mv === 'strike') { p.a = 1.0; p.hx = 14; p.hy = 32; p.lean = 2; }
  if ((s === 'wind' || s === 'act') && mv === 'rays') { p.a = 0.15; p.hx = 14; p.hy = 40; p.glow = s === 'act' ? 1 : k; }
  if (s === 'wind' && mv === 'pluck') { p.a = 0.35; p.hx = 14; p.hy = 38; p.open = k; p.glow = k; }
  if (s === 'act' && mv === 'pluck') { const drag = A?.drag?.time ?? 0.6; p.a = 0.35; p.hx = 14; p.hy = 38; p.open = e.st < drag ? 1 : 0; p.glow = 1; p.lean = -2; }
  if ((s === 'wind' || s === 'act') && mv === 'dawn') { p.a = 0; p.hx = 8; p.hy = 48; p.glow = s === 'act' ? 1 : k; }
  if (s === 'recover') { p.a = 0.2; p.hx = 10; }
  if (s === 'flinch') p.lean = -2;
  if (s === 'interrupted') { p.a = 0.5; p.hx = 8; p.hy = 30; p.lean = -2 + Math.sin(e.st * 9); }
  if (s === 'dead') { if (e.end === 'give') { p.level = true; } else if (e.end === 'gave') p.empty = true; else { p.a = 0.6; p.lean = -2; } }
  return p;
}

/** The cage orb at (x, y): dark gold bars round an empty middle; its door opens; a glow (ivory) as it gathers light; starlight white flashing while breakable. */
function cage(e: Mon | null, P: Pal, x: number, y: number, open: number, glow: number): void {
  const a0 = g.globalAlpha; if (e?.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual
  const brk = !!e && !e.dead && breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0;
  if (glow > 0 && !tinted()) { g.globalAlpha = a0 * (0.25 + 0.45 * glow); ell(x, y, 5 + 6 * glow, 5 + 6 * glow, IVORY); g.globalAlpha = e?.shade && !e.dead ? 1 : a0; }
  if (blink) { g.globalAlpha *= 0.4; px(x - 7, y - 7, 15, 15, STAR); g.globalAlpha /= 0.4; }
  const c = blink ? STAR : P.gold, cl = blink ? STAR : P.goldL;
  px(x - 5, y - 5, 10, 1, c); px(x - 5, y + 4, 10, 1, c); px(x - 5, y - 5, 1, 10, c); px(x - 1, y - 6, 2, 12, cl);
  // the door on the front: shut it is a bar, open it swings out
  if (open < 0.5) px(x + 4, y - 5, 1, 10, c); else { px(x + 4, y - 5, 4, 1, c); px(x + 4, y + 4, 4, 1, c); px(x + 7, y - 5, 1, 10, c); }
  px(x - 1, y - 9, 2, 3, c); // the finial
  g.globalAlpha = a0;
}

/** The staff from its foot (x, y) at angle a (0 upright): pale wood, 62 long, the cage at its top. */
function staff(e: Mon | null, P: Pal, x: number, y: number, a: number, open: number, glow: number): void {
  g.save(); g.translate(x, y); g.rotate(a);
  px(-1, -62, 3, 62, P.wood); px(1, -62, 1, 62, P.woodD);
  cage(e, P, 0, -68, open, glow);
  g.restore();
}

/** Him with the feet at (0, 0), facing right. */
function body(e: Mon, P: Pal, q: Pose): void {
  const bx = q.lean * 0.5;
  // the robe to the floor, straight-backed
  px(bx - 8, -42, 16, 42, P.robe); px(bx + 4, -42, 4, 42, P.robeD); px(bx - 9, -4, 18, 4, P.robeD);
  px(bx - 5, -44, 10, 3, P.robeD); // the collar
  // head: white hair, a long white beard
  const hx = bx + 1, hy = -50;
  ell(hx, hy, 5, 5, P.skin); px(hx - 5, hy - 6, 10, 3, P.hair); px(hx - 6, hy - 4, 3, 7, P.hair);
  px(hx - 2, hy + 2, 7, 4, P.hair); px(hx, hy + 6, 4, 6, P.hair); px(hx + 3, hy - 1, 1, 1, '#2a1a14');
  if (q.level) {
    // both arms out, the staff level across his hands, cage toward the hero
    px(bx - 2, -38, 14, 3, P.robeD); px(bx + 12, -38, 3, 3, P.skin);
    g.save(); g.translate(bx - 18, -36); g.rotate(Math.PI / 2); staff(null, P, 0, 0, 0, 1, 0); g.restore();
    return;
  }
  if (q.empty) { px(bx + 4, -40, 3, 16, P.robeD); px(bx + 4, -25, 3, 3, P.skin); return; }
  // the free arm down at his side; the staff hand
  px(bx - 7, -40, 3, 16, P.robeD); px(bx - 7, -25, 3, 3, P.skin);
  px(bx + 3, -40, Math.max(3, q.hx - 2), 3, P.robeD); px(bx + q.hx, -q.hy - 1, 3, 3, P.skin);
  staff(e, P, bx + q.hx + 1, -q.hy + 34, q.a, q.open, q.glow);
}

/** 奥古斯丁 with his feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawAugustine(e: Mon): void { body(e, e.shade ? SHADE : OWN, pose(e)); }

/** The 摘星杖 lying on the floor (docs/ART.md 物件·摘星杖): along the room, one end a little up, the cage open; feet at (sx, sy). */
export function drawStaffProp(e: Mon, sx: number, sy: number): void {
  const L = e.w;
  g.save(); g.translate(sx - (L / 2) * e.face, sy - 2); g.scale(e.face, 1); g.rotate(Math.PI / 2 - 0.06);
  staff(null, OWN, 0, 0, 0, 1, 0);
  g.restore();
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
