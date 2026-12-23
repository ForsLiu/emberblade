// 大工头, boss form (docs/ART.md 首领·大工头, BACKLOG 33; redrawn for M6, BACKLOG 177): a runaway clockwork mining machine on ore-cart rails, brass
// shell, rivets and pipes, a chimney puffing coal smoke; two stamping arms (drawn about 108 px long with the stamp plate,
// bosses.json parts.冲压铁臂); its belly is a boiler (the weak spot); in the cockpit sits 格林, out (statue grey, cold cyan
// veins). Also the empty ore cart it rolls (矿车), the two carts holding 芬恩 and 莉拉 on the left of its room (物件·矿车),
// and the captives / 格林 as people. Faces right; mirrored by the caller.
import { propRoom } from '../logic/rooms';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { bossMove } from '../logic/boss';
import type { CartProj, Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { bitmap, limb, tone, WARM_LINE, type Ramp } from './figure';
import { bossFigure, breath, core, dome, hull, reel, STONE, STONE_D, VEIN } from './bossFigure';
import { drawFolk } from './townPeople';
import { drawBoundMag } from './crypt';

/** Brass shell, iron frame, polished steel, the cab's glass; 格林 in it is statue grey. */
const SHELL: Ramp = ['#e0b860', '#b8893a', '#7e5c28'], SHELL_D: Ramp = ['#b8893a', '#7e5c28', '#50381c'], FRAME: Ramp = ['#646874', '#3e414c', '#262830'], BRIGHT: Ramp = ['#b4b8c2', '#7a7e88', '#3e414c'], GLASS = '#22303e', GLASS_L = '#4a6272', SOOT = '#1a1014';
const STEAM = '#c8ccd0', SMOKE = '#3b3340', RUST = '#7a4a2e', RUST_L = '#9a6a42', RUST_D = '#4e2e1c', WOOD = '#4a3424';

/** Pose: the front and back stamp plates (relative to the feet), body lean and crouch, and the steam (0–1) round the boiler; `tilt` rocked back on its rear wheel (rad). */
interface Pose { fx: number; fy: number; bx: number; by: number; lean: number; crouch: number; steam: number; shake: number; tilt: number }
function pose(e: Mon): Pose {
  const bob = [0, -1, -1, 0][breath(e)];
  const p: Pose = { fx: 44, fy: -30 + bob, bx: 38, by: -76 - bob, lean: 0, crouch: 0, steam: 0, shake: 0, tilt: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk') p.shake = Math.sin(e.anim * 14) * 0.8;
  // 冲压: one arm hauled up high and out over the spot it will hit (playtest 33: the plate hangs above where it lands),
  // then driven straight down (the plate's far edge lands 104 ahead)
  if (s === 'wind' && mv === 'stamp') { p.fx = 44 + 48 * Math.min(1, k * 1.4); p.fy = -30 - 74 * Math.min(1, k * 1.4); p.lean = -3 * k; }
  if (s === 'act' && mv === 'stamp') { const u = clamp(e.st / (A?.hitAt || 0.06), 0, 1); p.fx = 92; p.fy = -104 + 100 * u; p.lean = 4 * u; p.crouch = 3 * u; }
  // 矿车: the back arm reaches behind and shoves the empty cart out along the rails
  if (s === 'wind' && mv === 'cart') { const u = Math.min(1, k * 1.5); p.bx = 38 - 104 * u; p.by = -76 + 44 * u; p.lean = -2; }
  // 喷汽: it shudders while the steam creeps out to both sides (it reaches its full width as the wind-up ends, playtest 33),
  // then the boiler blows scalding steam over all of it
  if (s === 'wind' && mv === 'steam') { p.shake = Math.sin(e.st * 50) * k; p.steam = Math.max(0.01, 0.99 * k); p.fy = -40; }
  if (s === 'act' && mv === 'steam') { p.steam = 1; p.fy = -42; p.shake = Math.sin(e.st * 60) * 0.6; }
  if (s === 'recover') { p.fx = mv === 'stamp' ? 86 - 30 * clamp(e.st, 0, 1) : 44; p.fy = mv === 'stamp' ? -6 - 20 * clamp(e.st, 0, 1) : -30; p.crouch = 2; }
  if (s === 'flinch') p.lean = -3;
  if (s === 'interrupted') { const u = reel(e); p.tilt = -0.2 * u; p.fx = 44 + 14 * u; p.fy = -30 - 48 * u; p.bx = 38 - 34 * u; p.by = -76 - 34 * u; p.shake = Math.sin(e.st * 40) * u; } // rocked back off its front wheels, both arms thrown up
  if (s === 'dead') { p.lean = 4; p.crouch = 8; p.fx = 50; p.fy = -4; p.bx = 34; p.by = -4; }
  return p;
}

/** 格林 out, in the cockpit: a statue-grey bust (goggles pushed up, a grin), hands on the levers, thin cold cyan veins. */
function pilot(x: number, y: number, shade: boolean): void {
  bitmap(x - 7, y - 7, ['...hhhhhh....', '..hkkhkkhh...', '..hkkhkkhh...', '..aabbbbbc...', '..abkbbkbc...', '..abbbbbbc...', '..abkkkkbc...', '...abbbbc....', '....bbcc.....', '..aabbbbcc...', '.aabbbbbbcc..', 'aabbbbbbbbcc.', 'abb.bbbbc.bc.', 'abb.bbbbc.bb.'], { a: STONE[0], b: STONE[1], c: STONE[2], h: STONE[2], k: STONE_D[2] });
  if (!shade) { px(x + 1, y - 4, 1, 2, VEIN); px(x + 2, y - 2, 1, 2, VEIN); px(x - 3, y + 3, 1, 3, VEIN); px(x - 2, y + 5, 2, 1, VEIN); }
}

/** One stamping arm from the shoulder (sx, sy) to its plate at (x, y): a geared joint, a thick sleeve, a bright piston sliding in it, a heavy riveted plate. */
function arm(sx: number, sy: number, x: number, y: number, back: boolean): void {
  sx = Math.round(sx); sy = Math.round(sy); x = Math.round(x); y = Math.round(y);
  const mx = sx + (x - sx) * 0.55, my = sy + (y - sy) * 0.55, iron: Ramp = back ? [FRAME[1], FRAME[2], FRAME[2]] : FRAME, brass = back ? SHELL_D : SHELL;
  limb(mx, my, x, y - 5, 5, 5, back ? [BRIGHT[1], BRIGHT[2], BRIGHT[2]] : BRIGHT); limb(sx, sy, mx, my, 10, 9, iron);
  for (const k of [0.3, 0.62, 0.96]) dome(sx + (mx - sx) * k, sy + (my - sy) * k, 5, 5, k > 0.9 ? brass : iron);
  dome(sx, sy, 8, 8, iron); dome(sx, sy, 4, 4, brass); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; px(sx + Math.cos(a) * 6 - 0.5, sy + Math.sin(a) * 6 - 0.5, 1, 1, brass[0]); }
  px(x - 5, y - 9, 10, 5, iron[1]); px(x - 5, y - 9, 10, 1, iron[0]);
  px(x - 12, y - 4, 24, 8, iron[1]); px(x - 12, y - 4, 24, 2, brass[0]); px(x - 12, y - 2, 24, 1, brass[2]); px(x - 12, y + 2, 24, 2, iron[2]); px(x + 6, y - 1, 6, 3, iron[2]); for (const r of [-10, -4, 2, 8]) px(x + r, y, 1, 1, brass[0]);
}

/** A spoked wheel turned by `spin`. */
function wheel(x: number, y: number, r: number, spin: number): void {
  dome(x, y, r, r, FRAME); dome(x, y, r - 3, r - 3, [SOOT, SOOT, SOOT]);
  for (let i = 0; i < 3; i++) { const a = spin + (i / 3) * Math.PI; limb(x - Math.cos(a) * (r - 2), y - Math.sin(a) * (r - 2), x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), 1, 1, [BRIGHT[1], BRIGHT[1], BRIGHT[1]]); }
  px(x - 1, y - 1, 3, 3, SHELL[1]); px(x - 1, y - 1, 2, 1, SHELL[0]);
}

/** Coal smoke out of the chimney (stops once it falls), over the scene and not part of the figure. */
function smoke(e: Mon, x: number, y: number): void {
  if (e.dead || tinted()) return;
  for (let i = 0; i < 4; i++) { const t = (e.anim * 0.5 + i / 4) % 1, a0 = g.globalAlpha; g.globalAlpha = a0 * 0.55 * (1 - t); ell(x - t * 12, y - t * 28, 4 + t * 6, 3 + t * 4, SMOKE); g.globalAlpha = a0; }
}

/** Steam clouds round the boiler: during the wind-up (`k` < 1) thin and growing to the move's box, at full (1) thick over all of it. */
function steam(e: Mon, k: number, lx: number, cy: number): void {
  const A = W.D.bosses[e.bid]?.attacks.steam, reach = (A?.box?.[1] ?? 110) * (k >= 1 ? 1 : 0.2 + 0.8 * k), a0 = g.globalAlpha;
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1, t = (i >> 1) / 8, wob = Math.sin(game.atime * 9 + i) * 2;
    g.globalAlpha = a0 * (k >= 1 ? 0.75 - 0.35 * t : 0.3 + 0.2 * k);
    ell(lx + side * (12 + (reach - 18) * t), -10 + cy - 30 * (1 - t) * 0.5 + wob, 7 + 6 * t, 5 + 5 * t, STEAM);
  }
  g.globalAlpha = a0;
}

/** Where its rear wheel stands. */
const REAR = -30;
/** Where a point of the machine is once it is rocked back by `a` on that wheel. */
const tipped = (a: number, x: number, y: number): [number, number] => [Math.round(REAR + (x - REAR) * Math.cos(a) - (y + 3) * Math.sin(a)), Math.round(-3 + (x - REAR) * Math.sin(a) + (y + 3) * Math.cos(a))];
/** 大工头 with its feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawForeman(e: Mon): void {
  const q = pose(e), lx = Math.round(q.lean * 0.6 + q.shake), cy = Math.round(q.crouch), spin = e.state === 'walk' ? Math.floor(e.anim * 9) * 0.35 : 0, empty = e.end === 'lit';
  const [cx, cyy] = tipped(q.tilt, lx - 42, cy - 102); smoke(e, cx, cyy);
  bossFigure(e, (pix) => {
    // the rails under it, sleepers, the undercarriage
    const rails = (): void => { for (let x = -54; x < 56; x += 9) { px(x, -1, 5, 3, WOOD); px(x, -1, 5, 1, RUST_D); } px(-56, -3, 112, 2, BRIGHT[1]); px(-56, -3, 112, 1, BRIGHT[0]); }; if (!q.tilt) rails(); // rocked back, the machine alone is turned
    // the back arm (behind the body; reaching back for the cart, in front of the housing), the chimney
    const reaching = e.state === 'wind' && e.mv === 'cart';
    if (!reaching) arm(6 + lx, cy - 56, q.bx + lx, q.by + cy, true);
    hull([[-94, -46, -39], [-66, -47, -38], [-58, -48, -37]], FRAME, lx, cy, 1, 0.4); px(lx - 49, cy - 97, 13, 4, SHELL[1]); px(lx - 49, cy - 97, 13, 1, SHELL[0]); px(lx - 49, cy - 94, 13, 1, SHELL[2]); for (const y of [-84, -72]) { px(lx - 48, cy + y, 11, 2, SHELL_D[1]); px(lx - 48, cy + y, 5, 1, SHELL[1]); }
    for (const wx of [-30, -4, 24]) wheel(wx, -11, wx === -4 ? 6 : 8, spin);
    tone(lx - 42, cy - 25, 78, 8, FRAME); px(lx - 42, cy - 18, 78, 1, FRAME[2]); for (let x = -38; x < 34; x += 8) px(lx + x, cy - 22, 1, 1, BRIGHT[0]); px(lx + 34, cy - 24, 6, 5, SHELL_D[1]); px(lx + 38, cy - 26, 3, 9, FRAME[1]);
    // the back housing in riveted plates, its pipes and gauge
    hull([[-62, -40, -12], [-59, -43, -12], [-24, -43, -10]], SHELL_D, lx, cy, 2, 0.35); px(lx - 43, cy - 44, 30, 1, SHELL_D[2]); for (let i = 0; i < 6; i++) { px(lx - 41 + i * 5, cy - 60, 1, 1, SHELL[0]); px(lx - 41 + i * 5, cy - 46, 1, 1, SHELL[0]); }
    limb(lx - 46, cy - 54, lx - 46, cy - 28, 4, 4, FRAME); limb(lx - 46, cy - 28, lx - 34, cy - 28, 4, 4, FRAME); limb(lx - 37, cy - 56, lx - 37, cy - 32, 3, 3, SHELL); px(lx - 39, cy - 42, 5, 2, SHELL[0]); dome(lx - 30, cy - 52, 4, 4, SHELL); px(lx - 31, cy - 53, 3, 3, STONE[0]); px(lx - 30, cy - 53, 1, 2, SOOT);
    // the cockpit on top: a glass cab under a riveted roof, 格林 in it (empty once he has climbed out)
    px(lx - 37, cy - 84, 31, 25, FRAME[1]); px(lx - 37, cy - 84, 1, 25, FRAME[0]); px(lx - 34, cy - 81, 25, 19, GLASS);
    if (!empty) pilot(lx - 21, cy - 73, e.shade); limb(lx - 12, cy - 62, lx - 14, cy - 69, 1, 1, [BRIGHT[0], BRIGHT[0], BRIGHT[0]]); px(lx - 15, cy - 71, 2, 2, RUST_L);
    px(lx - 33, cy - 80, 1, 8, GLASS_L); px(lx - 31, cy - 80, 1, 4, GLASS_L); px(lx - 9, cy - 84, 3, 25, FRAME[2]); px(lx - 34, cy - 62, 28, 3, FRAME[2]);
    hull([[-89, -34, -9], [-87, -39, -4], [-84, -40, -3]], SHELL, lx, cy, 2, 0.3); for (let i = 0; i < 6; i++) px(lx - 36 + i * 6, cy - 85, 1, 1, SHELL[2]);
    // the boiler belly: a riveted brass drum with iron hoops, a door in front (weak spot at bosses.json `weak`)
    dome(lx, cy - 36, 25, 20, SHELL); for (const x of [-15, 15]) for (let j = -15; j <= 15; j++) { const k = Math.sqrt(1 - (j / 21) ** 2); px(lx + x * k, cy - 36 + j, 2, 1, j < -4 && x < 0 ? SHELL[1] : SHELL[2]); if (j % 5 === 0) px(lx + x * k, cy - 36 + j, 1, 1, SHELL[0]); }
    limb(lx + 2, cy - 57, lx + 16, cy - 57, 4, 4, FRAME); limb(lx + 16, cy - 57, lx + 20, cy - 48, 4, 4, FRAME); px(lx + 3, cy - 62, 4, 5, SHELL[1]); px(lx + 1, cy - 63, 8, 2, SHELL[0]);
    dome(lx, cy - 30, 10, 10, FRAME); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; px(lx + Math.cos(a) * 8, cy - 30 + Math.sin(a) * 8, 1, 1, BRIGHT[0]); } px(lx - 5, cy - 35, 11, 11, SOOT); px(lx + 9, cy - 32, 3, 5, BRIGHT[1]);
    if (reaching) arm(6 + lx, cy - 56, q.bx + lx, q.by + cy, true);
    // the front arm (in front of the body)
    pix.cloth = false; arm(18 + lx, cy - 52, q.fx + lx, q.fy + cy, false); if (q.tilt) { pix.turn(q.tilt, REAR, -3); rails(); }
  }, WARM_LINE);
  const [dx, dy] = tipped(q.tilt, lx, cy - 30); // the boiler door, carried along by the tilt
  core(e, dx - 4, dy - 4, 9, 9); if (!tinted()) for (let i = -3; i <= 3; i += 3) px(dx + i, dy - 5, 1, 11, SOOT); // the grate over it
  // steam: hissing puffs while it builds up, then scalding clouds out to both sides over its whole reach (box ±110)
  if (q.steam > 0 && !tinted()) steam(e, q.steam, lx, cy);
}

/** A rusty ore cart (docs/ART.md 物件·矿车, about 24 tall and 32 wide), foot at x, y; wheels turned by `spin`; the iron clamp on its front wheel shut, open, or none. */
export function drawCart(x: number, y: number, spin: number, lock?: 'shut' | 'open'): void {
  px(x - 16, y - 21, 32, 15, RUST); px(x - 17, y - 22, 34, 2, RUST_L); px(x - 16, y - 8, 32, 2, RUST_D);
  for (const bx of [-10, 0, 10]) px(x + bx, y - 20, 1, 13, RUST_D);
  for (const wx of [-9, 9]) { ell(x + wx, y - 4, 4, 4, '#24262c'); px(x + wx + Math.round(Math.cos(spin) * 2) - 1, y - 5 + Math.round(Math.sin(spin) * 2), 2, 2, '#7a7e88'); }
  if (lock === 'shut') { px(x + 4, y - 8, 10, 3, '#3a3c44'); px(x + 12, y - 9, 3, 9, '#3a3c44'); px(x + 4, y - 1, 11, 1, '#24262c'); }
  if (lock === 'open') { px(x + 13, y - 16, 3, 9, '#3a3c44'); px(x + 15, y - 18, 6, 3, '#3a3c44'); px(x + 12, y - 1, 4, 1, '#24262c'); }
}

/** 大工头's empty cart rolling along its strip. */
export function drawCartProj(p: CartProj, sx: number): void {
  drawCart(sx, Math.round(p.y), p.x / 4 * Math.sign(p.vx));
}

/** The two carts holding 芬恩 and 莉拉 on the left of 发条矿场's boss room (docs/ART.md 物件·矿车), on a stretch of rail; the clamp opens once the person is freed. */
export function drawCaptiveCarts(cam: number): void {
  const D = W.D.dungeons[game.dungeon];
  if (!D || propRoom() !== D.rooms.length - 1) return;
  for (const p of D.props ?? []) {
    if (p.kind !== 'captive' || p.room !== propRoom() || p.scaffold) continue; // 玛格 on the 刑台 (render/crypt.ts)
    const x = Math.round(p.x - cam), y = Math.round(p.y ?? W.D.props.y);
    if (x < -40 || x > 520) continue;
    const held = W.ents.some((e) => e.kind === 'prop' && e.prop?.who === p.who && e.state === 'idle');
    px(x - 26, y - 1, 52, 2, '#7a7e88'); for (let i = -24; i < 26; i += 9) px(x + i, y + 1, 4, 2, WOOD);
    drawCart(x, y, 0, held ? 'shut' : 'open');
  }
}

/** A captive (芬恩, 莉拉) or a pilot (格林) as a person: sitting in the cart (only above its rim), hopping out, or walking out. */
export function drawCaptive(e: Mon, sx: number, sy: number): void {
  const who = e.prop!.who;
  if (e.state === 'idle' && e.prop!.scaffold) { drawBoundMag(sx, sy); return; } // bound to the 刑台's post (BACKLOG 111)
  if (e.state === 'idle') {
    g.save(); g.beginPath(); g.rect(sx - 30, sy - 90, 60, 90 - 21); g.clip();
    drawFolk(who, sx, sy - W.D.props.cartUp, 1); g.restore();
    return;
  }
  drawFolk(who, sx, sy - (e.state === 'leave' ? Math.abs(Math.sin(e.anim * 10)) : 0), e.face);
}
