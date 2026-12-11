// 修炼场 (BACKLOG 41): the 训练场 yard of docs/ART.md (sand, a wooden fence with lamps and weapon racks, rooftops and the
// beacon tower, the night sky; the 训练场's door is in render/train.ts) and the three training posts of docs/ART.md 木桩: a post with one crossbar arm,
// straw padding and a red cloth (小怪); a thicker one with two arms and an iron band (精英); a massive pillar with two
// arms and a dark gold iron knot on the chest (首领), the weak spot, flashing starlight white while the sweep can be
// interrupted. The arm swings back, then sweeps forward, drawn exactly as long as the attack reaches (40 / 52 / 70 px).
import { DARK_GOLD, LAMP_ORANGE, ROOM, VH } from '../logic/consts';
import { game, W } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { postAttack, postBreakable } from '../logic/dojo';
import type { Mon } from '../logic/types';
import { drawTo, g, px } from './gfx';
import { drawSky } from './townScene';

const WOOD = '#6b4a2e', WOOD_L = '#8a6340', WOOD_D = '#4a321e', STRAW = '#a8894a', STRAW_L = '#c4a560', STRAW_D = '#8a6f3a', CLOTH = '#a83232', IRON = '#4a4a55', IRON_L = '#6a6a78';

const yardC = document.createElement('canvas');
let ready = false;

/** The world layer, drawn once: rooftops far off, the fence with lamps, the sand. */
function prerenderYard(): void {
  yardC.width = ROOM.w; yardC.height = VH;
  const rnd = makeLcg(41);
  drawTo(yardC.getContext('2d')!, () => {
    // rooftops beyond the fence
    for (let x = 0; x < ROOM.w; x += 56) { const h = 26 + Math.floor(rnd() * 22); px(x, ROOM.top - 30 - h, 50, h + 30, '#16121f'); px(x + 4, ROOM.top - 36 - h, 42, 6, '#1d1828'); }
    // the beacon tower far off over the rooftops, its lamp lit (训练场, BACKLOG 49)
    px(468, 40, 16, ROOM.top - 40, '#1d1828'); px(464, 36, 24, 6, '#241e30'); px(472, 28, 8, 8, '#2a2234'); px(474, 30, 4, 4, LAMP_ORANGE);
    // the fence: posts and two rails
    px(0, ROOM.top - 30, ROOM.w, 30, '#1a1420');
    for (let x = 0; x < ROOM.w; x += 24) { px(x, ROOM.top - 34, 5, 34, WOOD_D); px(x, ROOM.top - 34, 1, 34, WOOD); }
    px(0, ROOM.top - 26, ROOM.w, 3, WOOD); px(0, ROOM.top - 12, ROOM.w, 3, WOOD); px(0, ROOM.top - 26, ROOM.w, 1, WOOD_L);
    // weapon racks against the fence: a greatsword, a curved blade and a short sword on each (训练场, BACKLOG 49)
    for (const rx of RACKS) {
      px(rx - 14, ROOM.top - 30, 3, 30, WOOD_D); px(rx + 11, ROOM.top - 30, 3, 30, WOOD_D); px(rx - 14, ROOM.top - 28, 28, 2, WOOD); px(rx - 14, ROOM.top - 8, 28, 2, WOOD);
      px(rx - 8, ROOM.top - 34, 3, 30, '#8a8a96'); px(rx - 8, ROOM.top - 6, 3, 4, WOOD_D); // greatsword
      g.strokeStyle = '#9a9aa6'; g.lineWidth = 2; g.beginPath(); g.arc(rx + 6, ROOM.top - 18, 12, Math.PI * 1.15, Math.PI * 1.6); g.stroke(); px(rx - 1, ROOM.top - 9, 2, 5, WOOD_D); // curved blade
      px(rx + 8, ROOM.top - 22, 2, 16, '#a8acb8'); px(rx + 7, ROOM.top - 7, 4, 2, IRON); // short sword
    }
    // the sand yard
    px(0, ROOM.top - 2, ROOM.w, VH - ROOM.top + 2, '#3a3026');
    for (let i = 0; i < 160; i++) { const x = rnd() * ROOM.w, y = ROOM.top + rnd() * (VH - ROOM.top); px(x, y, 1 + Math.floor(rnd() * 3), 1, rnd() < 0.5 ? '#46392c' : '#2e261e'); }
  });
  ready = true;
}

/** Weapon racks against the fence (world x), between the masters' spots. */
const RACKS = [160, 400, 660, 900];
/** Fence lamps (world x), lamp orange. */
const LAMPS = [120, 380, 640, 900];

/** The backdrop: the night sky (no moon), then the yard at the camera, lamps flickering on the fence. */
export function drawDojoBG(cam: number): void {
  if (!ready) prerenderYard();
  drawSky();
  g.drawImage(yardC, -Math.round(cam), 0);
  for (const lx of LAMPS) {
    const x = lx - cam, y = ROOM.top - 40; if (x < -20 || x > 500) continue;
    const f = game.frozen ? 0 : Math.sin(game.atime * 8 + lx) * 0.5;
    g.globalCompositeOperation = 'lighter';
    const rg = g.createRadialGradient(x, y, 1, x, y, 14); rg.addColorStop(0, 'rgba(255,150,60,.35)'); rg.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = rg; g.fillRect(x - 14, y - 14, 28, 28); g.globalCompositeOperation = 'source-over';
    px(x - 2, y - 3, 4, 6, '#3a2a1a'); px(x - 1, y - 2 - f, 2, 3, LAMP_ORANGE);
  }
}

/**
 * The arm seen from the side as it sweeps round flat: `ext` how far it reaches forward (negative: behind the post),
 * `tilt` how far it is raised. At rest a short crossbar; winding up it twists back and up; sweeping it comes round to
 * the front at full reach (the attack box's far edge); recovering it drops back.
 */
function armPose(e: Mon): { ext: number; tilt: number; out: boolean } {
  const A = postAttack(e), reach = A.box![1];
  if (e.state === 'wind') { const k = Math.min(1, e.st / A.wind); return { ext: -reach * k, tilt: 0.35 * k, out: true }; }
  if (e.state === 'swing') { const k = Math.min(1, e.st / Math.max(0.01, A.hitAt ?? 0.01)); return { ext: reach * (2 * k - 1), tilt: 0.35 * (1 - k), out: true }; }
  if (e.state === 'recover') { const k = Math.min(1, e.st / A.recover); return { ext: reach * (1 - k * 0.7), tilt: -0.2 * k, out: true }; }
  return { ext: 0, tilt: 0, out: false };
}

/** One arm from the pivot at (0, y): `ext` px forward (or behind when negative), raised by `tilt`, `t` thick. */
function arm(y: number, ext: number, tilt: number, t: number): void {
  g.save(); g.translate(0, y); g.rotate(ext >= 0 ? -tilt : tilt);
  const x0 = Math.min(0, ext), len = Math.max(2, Math.abs(ext));
  px(x0, -t / 2, len, t, WOOD); px(x0, -t / 2, len, 1, WOOD_L);
  g.restore();
}

/** A 修炼场 post (kind 'post'): size from its settings; lying down once its HP ran out. */
export function drawPost(e: Mon, sx: number, sy: number): void {
  const P = e.post!, H = e.h, W2 = e.w / 2, wob = e.flash > 0 ? Math.round(Math.sin(e.flash * 90)) : 0;
  g.save(); g.translate(sx + wob, sy); g.scale(e.face, 1);
  if (e.state === 'fallen') g.rotate(-Math.min(Math.PI / 2, e.st * 8) * Math.sign(e.vx || -1) * e.face);
  px(-W2 - 2, -2, e.w + 4, 2, '#2a1e14'); // base in the sand
  const pose = armPose(e);
  if (P.size === 'mob') {
    px(-2, -H, 4, H, WOOD); px(-2, -H, 1, H, WOOD_L);
    if (pose.out) arm(-H + 10, pose.ext, pose.tilt, 3); else { px(-11, -H + 9, 22, 3, WOOD); px(-11, -H + 9, 22, 1, WOOD_L); }
    px(-5, -H + 6, 10, 20, STRAW); px(-5, -H + 6, 2, 20, STRAW_L); px(3, -H + 6, 2, 20, STRAW_D);
    for (let i = 0; i < 4; i++) px(-5, -H + 9 + i * 5, 10, 1, STRAW_D);
    px(-5, -H + 15, 10, 3, CLOTH); px(4, -H + 16, 3, 5, CLOTH);
  } else if (P.size === 'elite') {
    px(-5, -H, 10, H, WOOD); px(-5, -H, 2, H, WOOD_L); px(3, -H, 2, H, WOOD_D);
    if (pose.out) { arm(-H + 12, pose.ext, pose.tilt, 4); arm(-H + 22, pose.ext * 0.8, pose.tilt, 3); }
    else { for (const y of [-H + 11, -H + 21]) { px(-16, y, 32, 4, WOOD); px(-16, y, 32, 1, WOOD_L); } }
    px(-9, -H + 6, 18, 26, STRAW); px(-9, -H + 6, 3, 26, STRAW_L); px(6, -H + 6, 3, 26, STRAW_D);
    for (let i = 0; i < 5; i++) px(-9, -H + 9 + i * 5, 18, 1, STRAW_D);
    px(-9, -H + 18, 18, 3, CLOTH);
    px(-7, -18, 14, 4, IRON); px(-7, -18, 14, 1, IRON_L); // the iron band round the waist
  } else {
    px(-10, -H, 20, H, WOOD); px(-10, -H, 3, H, WOOD_L); px(7, -H, 3, H, WOOD_D);
    for (let y = -H + 4; y < -4; y += 9) px(-10, y, 20, 1, WOOD_D);
    if (pose.out) { arm(-H + 14, pose.ext, pose.tilt, 5); arm(-H + 26, pose.ext * 0.85, pose.tilt, 4); }
    else { for (const y of [-H + 12, -H + 24]) { px(-22, y, 44, 5, WOOD); px(-22, y, 44, 1, WOOD_L); } }
    px(-10, -H + 34, 20, 3, CLOTH);
    // the iron knot on the chest (data/dojo.json `weak`): dark gold; starlight white and flashing while it can be interrupted
    const D = W.D.dojo, wy = -D.weak[1], wx = D.weak[0], lit = postBreakable(e), blink = lit && Math.floor(game.atime * 12) % 2 === 0;
    if (blink) { g.globalAlpha *= 0.4; px(wx - 7, wy - 7, 14, 14, '#fff6d8'); g.globalAlpha /= 0.4; } // weak spot
    px(wx - 4, wy - 4, 8, 8, '#1a1014'); px(wx - 3, wy - 3, 6, 6, blink ? '#fff6d8' : lit ? '#7a6440' : DARK_GOLD); // weak spot
    if (!lit) px(wx - 2, wy - 2, 2, 2, '#d8b878');
  }
  g.restore();
}
