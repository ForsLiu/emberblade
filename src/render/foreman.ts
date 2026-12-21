// 大工头, boss form (docs/ART.md 首领·大工头, BACKLOG 33): a runaway clockwork mining machine on ore-cart rails, brass
// shell, rivets and pipes, a chimney puffing coal smoke; two stamping arms (drawn about 108 px long with the stamp plate,
// bosses.json parts.冲压铁臂); its belly is a boiler (the weak spot); in the cockpit sits 格林, out (statue grey, cold cyan
// veins). Also the empty ore cart it rolls (矿车), the two carts holding 芬恩 and 莉拉 on the left of its room (物件·矿车),
// and the captives / 格林 as people. Faces right; mirrored by the caller.
import { propRoom } from '../logic/rooms';
import { DARK_GOLD } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { breakable } from '../logic/combat';
import { bossMove } from '../logic/boss';
import { STATUE_GREY } from '../logic/props';
import type { CartProj, Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { drawFolk } from './townPeople';
import { drawBoundMag } from './crypt';

const LIT = { brass: '#b8893a', brassL: '#e0b860', brassD: '#7e5c28', iron: '#3a3c44', ironL: '#7a7e88', ironD: '#24262c', glass: '#2a3a48' };
/** A star shade (docs/ART.md 星影): one translucent deep indigo, the cyan rim is drawn by the caller. */
const SHADE: typeof LIT = { brass: '#1c2148', brassL: '#232a58', brassD: '#151938', iron: '#151938', ironL: '#232a58', ironD: '#0f1230', glass: '#0f1230' };
type Pal = typeof LIT;
const STEAM = '#c8ccd0', SMOKE = '#3b3340', CYAN = '#5fd0e0', RUST = '#7a4a2e', RUST_L = '#9a6a42', RUST_D = '#4e2e1c', WOOD = '#4a3424';

/** Pose: the front and back stamp plates (relative to the feet), body lean and crouch, and the steam (0–1) round the boiler. */
interface Pose { fx: number; fy: number; bx: number; by: number; lean: number; crouch: number; steam: number; shake: number }
function pose(e: Mon): Pose {
  const bob = Math.sin(e.anim * 3) * 0.8;
  const p: Pose = { fx: 44, fy: -30 + bob, bx: 24, by: -46 + bob, lean: 0, crouch: 0, steam: 0, shake: 0 };
  const A = bossMove(e), mv = e.mv, s = e.state, w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1, k = clamp(e.st / (w || 1), 0, 1);
  if (s === 'walk') p.shake = Math.sin(e.anim * 14) * 0.8;
  // 冲压: one arm hauled up high and out over the spot it will hit (playtest 33: the plate hangs above where it lands),
  // then driven straight down (the plate's far edge lands 104 ahead)
  if (s === 'wind' && mv === 'stamp') { p.fx = 44 + 48 * Math.min(1, k * 1.4); p.fy = -30 - 74 * Math.min(1, k * 1.4); p.lean = -3 * k; }
  if (s === 'act' && mv === 'stamp') { const u = clamp(e.st / (A?.hitAt || 0.06), 0, 1); p.fx = 92; p.fy = -104 + 100 * u; p.lean = 4 * u; p.crouch = 3 * u; }
  // 矿车: the back arm reaches behind and shoves the empty cart out along the rails
  if (s === 'wind' && mv === 'cart') { p.bx = 30 - 68 * Math.min(1, k * 1.5); p.by = -24; p.lean = -2; }
  // 喷汽: it shudders while the steam creeps out to both sides (it reaches its full width as the wind-up ends, playtest 33),
  // then the boiler blows scalding steam over all of it
  if (s === 'wind' && mv === 'steam') { p.shake = Math.sin(e.st * 50) * k; p.steam = Math.max(0.01, 0.99 * k); p.fy = -40; p.by = -42; }
  if (s === 'act' && mv === 'steam') { p.steam = 1; p.fy = -42; p.by = -44; p.shake = Math.sin(e.st * 60) * 0.6; }
  if (s === 'recover') { p.fx = mv === 'stamp' ? 86 - 30 * clamp(e.st, 0, 1) : 44; p.fy = mv === 'stamp' ? -6 - 20 * clamp(e.st, 0, 1) : -30; p.crouch = 2; }
  if (s === 'flinch') p.lean = -3;
  if (s === 'interrupted') { p.lean = -5; p.crouch = 3; p.fx = 40; p.fy = -14; p.bx = 26; p.by = -12; p.shake = Math.sin(e.st * 40); }
  if (s === 'dead') { p.lean = 4; p.crouch = 8; p.fx = 50; p.fy = -4; p.bx = 34; p.by = -4; }
  return p;
}

/** The boiler's grate is the weak spot: dark gold, red in rage, starlight white flashing while a wind-up can be interrupted; dark once it falls. */
function boilerCore(e: Mon, x: number, y: number): void {
  px(x - 5, y - 5, 11, 11, '#1a1014');
  if (e.dead && !e.shade) { px(x - 3, y - 3, 7, 7, '#3a3440'); return; }
  const a0 = g.globalAlpha; if (e.shade && !e.dead) g.globalAlpha = 1; // a star shade's weak spot shows as usual (docs/ART.md 星影)
  const brk = breakable(e), blink = brk && Math.floor(game.atime * 12) % 2 === 0, rage = e.phase === 2;
  if (blink) { g.globalAlpha *= 0.4; px(x - 10, y - 10, 21, 21, '#fff6d8'); g.globalAlpha /= 0.4; } // weak spot
  px(x - 3, y - 3, 7, 7, blink ? '#fff6d8' : brk ? '#7a6440' : rage ? '#c8323a' : DARK_GOLD); // weak spot
  if (!brk) { px(x - 2, y - 2, 2, 2, rage ? '#ff6b6b' : '#d8b878'); }
  for (let i = -3; i <= 3; i += 3) px(x + i, y - 4, 1, 9, '#1a1014'); // the grate bars
  g.globalAlpha = a0;
}

/** 格林 out, in the cockpit: a statue-grey bust (goggles up, a grin), thin cold cyan veins (a star shade: its own colour). */
function pilot(e: Mon, P: Pal, x: number, y: number): void {
  const c = e.shade ? P.brassL : STATUE_GREY, d = e.shade ? P.brassD : '#6c6e78';
  px(x - 6, y + 4, 12, 7, c); ell(x, y, 4, 4, c); px(x - 4, y - 5, 8, 2, d); px(x - 3, y - 6, 2, 2, d); px(x + 1, y - 6, 2, 2, d);
  px(x - 1, y + 1, 4, 1, d);
  if (!e.shade && !tinted()) { px(x - 3, y + 5, 1, 4, CYAN); px(x + 2, y - 2, 1, 3, CYAN); px(x - 1, y + 8, 3, 1, CYAN); }
}

/** One stamping arm from the shoulder (sx, sy) to its plate at (x, y): a piston with brass rings, a heavy flat plate. */
function arm(P: Pal, sx: number, sy: number, x: number, y: number, back: boolean): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x - sx, y - sy) / 3)), c = back ? P.ironD : P.iron;
  for (let i = 0; i <= n; i++) { const t = i / n; px(sx + (x - sx) * t - 3, sy + (y - sy) * t - 3, 6, 6, c); if (i % 4 === 2) px(sx + (x - sx) * t - 3, sy + (y - sy) * t - 3, 6, 2, back ? P.brassD : P.brass); }
  px(x - 12, y - 4, 24, 8, back ? P.ironD : P.ironL); px(x - 12, y - 4, 24, 2, back ? P.brassD : P.brassL); px(x - 12, y + 3, 24, 1, P.ironD);
}

/** The machine in palette P with its feet at (0, 0), facing right. */
function machine(e: Mon, P: Pal, q: Pose): void {
  const lx = q.lean * 0.6 + q.shake, cy = q.crouch;
  // the rails under it and the wheels
  px(-56, -2, 112, 2, P.ironL); for (let x = -54; x < 56; x += 9) px(x, 0, 4, 2, WOOD);
  for (const wx of [-26, 22]) { ell(wx, -8, 8, 8, P.ironD); ell(wx, -8, 5, 5, P.iron); px(wx - 1, -9, 3, 3, P.brassD); }
  px(-40 + lx, -22 + cy, 72, 8, P.iron); px(-40 + lx, -22 + cy, 72, 2, P.ironL);
  // the back arm (behind the body)
  arm(P, 6 + lx, -56 + cy, q.bx + lx, q.by + cy, true);
  // chimney with coal smoke (stops once it falls)
  px(-46 + lx, -94 + cy, 7, 34, P.ironD); px(-48 + lx, -96 + cy, 11, 3, P.iron);
  if (!e.dead && !tinted()) for (let i = 0; i < 3; i++) { const t = (e.anim * 0.6 + i / 3) % 1, a0 = g.globalAlpha; g.globalAlpha = a0 * 0.5 * (1 - t); ell(-42 + lx - t * 10, -100 + cy - t * 26, 3 + t * 5, 2 + t * 4, SMOKE); g.globalAlpha = a0; }
  // the back housing with pipes, and the cockpit on top: a glass cab with 格林 in it (empty once he has climbed out)
  px(-42 + lx, -60 + cy, 26, 40, P.brassD); px(-42 + lx, -60 + cy, 26, 2, P.brass);
  px(-44 + lx, -50 + cy, 4, 24, P.iron); px(-44 + lx, -38 + cy, 8, 3, P.iron);
  px(-36 + lx, -82 + cy, 28, 26, P.iron); px(-33 + lx, -79 + cy, 22, 18, P.glass);
  if (e.end !== 'lit') pilot(e, P, -22 + lx, -71 + cy);
  px(-33 + lx, -79 + cy, 22, 1, P.ironL);
  // the boiler belly: a riveted brass drum with the grate in front (weak spot at bosses.json `weak`)
  ell(0 + lx, -34 + cy, 24, 20, P.brassD); ell(0 + lx, -35 + cy, 22, 18, P.brass); ell(-6 + lx, -44 + cy, 10, 5, P.brassL);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; px(lx + Math.cos(a) * 19, -35 + cy + Math.sin(a) * 15, 1, 1, P.brassD); }
  boilerCore(e, 0 + lx, -30 + cy);
  // steam: hissing puffs while it builds up, then scalding clouds out to both sides over its whole reach (box ±110)
  if (q.steam > 0 && !tinted()) steam(e, q.steam, lx, cy);
  // the front arm (in front of the body)
  arm(P, 18 + lx, -52 + cy, q.fx + lx, q.fy + cy, false);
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

/** 大工头 with its feet at (0, 0), facing right (the caller has translated and mirrored). */
export function drawForeman(e: Mon): void {
  machine(e, e.shade ? SHADE : LIT, pose(e));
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
