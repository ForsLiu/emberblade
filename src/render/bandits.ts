// M2 small monsters (BACKLOG 31), drawn from docs/ART.md 小怪: 星屑劫匪 (patched leather, red bandana, a club or a musket;
// living people who kneel and give up) and 灰狼 (grey, trailing black smoke, cold cyan eyes).
import { clamp } from '../logic/util';
import { W } from '../logic/state';
import type { Mon } from '../logic/types';
import { g, px, ell } from './gfx';

const SKIN = '#c79a74', SKIN_D = '#9c7456', LEATHER = '#5e4430', LEATHER_D = '#433021', PATCH = '#8a6c48', STITCH = '#c8b48a';
const BANDANA = '#b8322a', BANDANA_D = '#7e1f1a', BOOT = '#2a1f19', PANTS = '#4a4038';
const WOOD = '#7a5030', WOOD_L = '#a0703f', IRON = '#3a3c44', IRON_L = '#6a6e78';
const WOLF = '#6e6c70', WOLF_D = '#4a4850', WOLF_L = '#8e8a88', SMOKE = '#2a2e44', EYE = '#5fd0e0';

/** Ground rotation for knocked-about states (the same poses as the skeleton). */
function knockRot(s: string): number { return s === 'air' ? -0.8 : s === 'down' ? -Math.PI / 2 : s === 'getup' ? -0.6 : 0; }

/** Legs, patched leather body and the head with its red bandana; `lean` tips the upper body forward. */
function banditBody(stride: number, lean: number, crouch: number): { hx: number; hy: number } {
  px(-4 + stride * 0.4, -13 + crouch, 3, 13 - crouch, PANTS); px(1 - stride * 0.4, -13 + crouch, 3, 13 - crouch, PANTS);
  px(-5 + stride * 0.4, -2, 4, 2, BOOT); px(-stride * 0.4, -2, 5, 2, BOOT);
  const bx = -5 + lean * 0.5, by = -26 + crouch;
  px(bx, by, 10, 13, LEATHER); px(bx, by + 11, 10, 2, LEATHER_D); px(bx + 6, by + 3, 3, 4, PATCH); px(bx + 1, by + 7, 3, 3, PATCH);
  px(bx + 6, by + 2, 3, 1, STITCH); px(bx + 1, by + 6, 3, 1, STITCH); px(bx, by + 9, 10, 1, '#2e2016');
  const hx = -4 + lean, hy = by - 9;
  px(hx, hy, 8, 9, SKIN); px(hx, hy + 6, 8, 3, SKIN_D); px(hx + 5, hy + 4, 2, 1, '#1a1020'); px(hx + 3, hy + 7, 3, 1, '#5a3a2a');
  // the red bandana, knot and tails at the back of the head
  px(hx - 1, hy - 1, 10, 4, BANDANA); px(hx - 1, hy + 2, 10, 1, BANDANA_D); px(hx - 3, hy + 1, 3, 3, BANDANA); px(hx - 5, hy + 3, 3, 2, BANDANA_D);
  return { hx, hy };
}

/** A gave-up bandit (docs/ART.md 认输): kneeling, weapon dropped on the floor in front, both hands up. */
function kneel(gun: boolean): void {
  if (gun) { px(8, -3, 18, 3, IRON); px(8, -3, 18, 1, IRON_L); px(2, -4, 7, 4, WOOD); px(3, -4, 5, 1, WOOD_L); } else { px(6, -2, 16, 3, WOOD); px(18, -3, 5, 4, WOOD_L); }
  px(-5, -6, 9, 6, PANTS); px(-6, -2, 5, 2, BOOT);
  const { hx, hy } = banditBody(0, 0, 10);
  px(hx - 3, hy - 6, 2, 12, SKIN_D); px(hx + 8, hy - 6, 2, 12, SKIN); px(hx - 4, hy - 8, 3, 3, SKIN); px(hx + 8, hy - 8, 3, 3, SKIN);
}

/** 劫匪喽啰: swings a wooden club. */
export function drawBandit(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.bandit.attacks.club;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  if (e.dead && e.end === 'yield') { kneel(false); g.restore(); return; }
  const rot = e.dead ? -Math.PI / 2 : knockRot(s); if (rot) { g.translate(0, -6); g.rotate(rot); g.translate(0, 6); }
  let arm = 0.9, lean = 0; const stride = s === 'walk' ? Math.sin(e.anim * 9) * 4 : 0;
  if (s === 'wind') { arm = -2.3 * clamp(e.st / A.wind, 0, 1) - 0.2; lean = -1; }
  if (s === 'club') { arm = -2.5 + clamp(e.st / 0.08, 0, 1) * 3.6; lean = 3; }
  if (s === 'recover') { arm = 1.3; lean = 2; }
  if (s === 'hurt') { arm = 1.8; lean = -3; }
  banditBody(stride, lean, 0);
  g.save(); g.translate(2 + lean * 0.6, -22); g.rotate(arm);
  px(0, -1, 7, 3, SKIN_D); px(6, -2, 3, 4, SKIN); px(8, -1.5, 14, 3, WOOD); px(8, -1.5, 14, 1, WOOD_L); px(18, -3, 6, 6, WOOD); px(19, -3, 4, 1, WOOD_L);
  g.restore(); g.restore();
}

/** 火枪劫匪: aims a long musket at shoulder height (`aim`), kicks back as it fires, and drives the stock forward up close (`butt`). */
export function drawGunner(e: Mon, sx: number, sy: number): void {
  const s = e.state, S = W.D.monsters.gunner.attacks.shot;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  if (e.dead && e.end === 'yield') { kneel(true); g.restore(); return; }
  const rot = e.dead ? -Math.PI / 2 : knockRot(s); if (rot) { g.translate(0, -6); g.rotate(rot); g.translate(0, 6); }
  let lean = 0; const stride = s === 'walk' ? Math.sin(e.anim * 8) * 4 : 0;
  const fired = s === 'aim' && e.hitDone, kick = fired ? Math.max(0, 1 - (e.st - S.wind) / 0.15) : 0;
  if (s === 'aim') lean = 1 - kick * 3; if (s === 'butt') lean = 4; if (s === 'wind') lean = -2; if (s === 'hurt') lean = -3;
  banditBody(stride, lean, 0);
  const gx = lean * 0.6;
  if (s === 'aim') {
    // the musket level at the shoulder, pointing along the aim line; a lit match glows while it aims
    const y = -21, x0 = -6 + gx - kick * 3;
    px(x0, y, 8, 3, WOOD); px(x0 + 1, y, 6, 1, WOOD_L); px(x0 + 8, y, 16, 2, IRON); px(x0 + 8, y, 16, 1, IRON_L); px(x0 + 22, y - 1, 2, 1, IRON);
    px(x0 + 6, y + 1, 4, 3, SKIN); px(x0 + 12, y + 2, 3, 2, SKIN_D);
    if (!e.hitDone && Math.floor(e.st * 10) % 2 === 0) px(x0 + 9, y - 2, 1, 2, '#ffb347');
  } else if (s === 'wind' || s === 'butt') {
    // reversed: the stock in front, thrust forward on `butt`
    const k = s === 'butt' ? clamp(e.st / 0.06, 0, 1) : 0, y = -20, x0 = -14 + gx + k * 8;
    px(x0, y, 14, 2, IRON); px(x0, y, 14, 1, IRON_L); px(x0 + 14, y - 1, 9, 4, WOOD); px(x0 + 15, y - 1, 7, 1, WOOD_L);
    px(x0 + 10, y + 1, 4, 3, SKIN); px(x0 + 4, y + 1, 3, 3, SKIN_D);
  } else {
    // carried diagonally across the body
    g.save(); g.translate(gx, -18); g.rotate(-0.6);
    px(-8, -1, 8, 3, WOOD); px(0, -1, 16, 2, IRON); px(0, -1, 16, 1, IRON_L); g.restore();
    px(gx + 1, -19, 3, 3, SKIN);
  }
  g.restore();
}

/** 灰狼: a grey wolf trailing black smoke, cold cyan eyes; crouches before the pounce and stretches out in the air. */
export function drawWolf(e: Mon, sx: number, sy: number): void {
  const s = e.state, t = e.anim, run = s === 'walk' ? Math.sin(t * 16) * 3 : 0;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = e.dead || s === 'down' ? -Math.PI / 2 * 0.9 : s === 'air' ? -0.6 : s === 'getup' ? -0.3 : 0;
  if (rot) { g.translate(0, -6); g.rotate(rot); g.translate(0, 6); }
  const crouch = s === 'wind' ? 3 : 0, stretch = s === 'lunge' ? 4 : 0;
  // black smoke trailing from the tail
  if (!e.dead) for (let i = 0; i < 4; i++) {
    const f = (t * 1.4 + i * 0.25) % 1, a = g.globalAlpha; g.globalAlpha = a * 0.75 * (1 - f);
    px(-15 - stretch - f * 14, -10 + crouch - f * 5 + Math.sin((t + i) * 6), 3 + f * 2, 3 + f * 2, SMOKE); g.globalAlpha = a;
  }
  // legs: a trot when walking, folded in the crouch, reaching out in the pounce
  const legY = -6 + crouch, lh = 6 - crouch;
  if (s === 'lunge') { px(8, -7, 6, 2, WOLF_D); px(-14, -6, 6, 2, WOLF_D); }
  else { px(-9 + run, legY, 2, lh, WOLF_D); px(-6 - run, legY, 2, lh, WOLF); px(5 - run, legY, 2, lh, WOLF_D); px(8 + run, legY, 2, lh, WOLF); }
  // body, tail, head
  ell(-1, -10 + crouch, 11 + stretch, 4.5, WOLF); px(-11 - stretch, -14 + crouch, 20 + stretch * 2, 3, WOLF_D); ell(-2, -8 + crouch, 8, 2, WOLF_L);
  px(-15 - stretch, -13 + crouch, 5, 2, WOLF_D); px(-17 - stretch, -14 + crouch, 3, 2, WOLF);
  const hx = 8 + stretch, hy = -15 + crouch * 1.3;
  px(hx, hy, 7, 6, WOLF); px(hx + 6, hy + 2, 5, 3, WOLF_L); px(hx + 10, hy + 2, 1, 1, '#1a1020'); px(hx + 1, hy - 3, 2, 3, WOLF_D); px(hx + 4, hy - 2, 2, 2, WOLF_D);
  if (s === 'wind' || s === 'lunge') px(hx + 7, hy + 5, 4, 1, '#e8e2cf'); // bared teeth
  px(hx + 4, hy + 1, 2, 1, EYE); if (!e.dead) px(hx + 5, hy + 1, 1, 1, '#c8f2f8');
  g.restore();
}
