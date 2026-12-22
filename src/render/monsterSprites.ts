// Monster sprites (slime, skeleton, imp, boss; bandits and wolves in ./bandits, 失控发条兵 and 星骸魔像 in ./clockGolem, 夜蝠, 石像鬼 and 晨曦卫兵 in ./mobs4, 星塔傀儡 and 时之残影 in ./mobs5, 审判官 and 夜魇 in ./mobs6), all drawn in code.
import { drawShard } from './boons';
import { drawChest } from './chest';
import { drawOna } from './lake';
import { LAMP_ORANGE, type MonKind } from '../logic/consts';
import { game, W, dbg } from '../logic/state';
import { clamp } from '../logic/util';
import { fxRandom } from '../logic/rng';
import type { Mon } from '../logic/types';
import { g, px, ell, tinted } from './gfx';
import { drawRim, statusColor } from './outline';
import { statusOf } from '../logic/status';
import { drawHawk } from './hawk';
import { drawBuck } from './buck';
import { drawHarold } from './harold';
import { drawCaptive, drawForeman } from './foreman';
import { drawBaul } from './baul';
import { drawReynard } from './reynard';
import { drawCyrus } from './cyrus';
import { drawVictor } from './victor';
import { drawBeetle } from './beetle';
import { drawSelene } from './selene';
import { drawYourShadow } from './yourShadow';
import { drawAugustine, drawStaffProp } from './augustine';
import { bossOf } from '../logic/rooms';
import { bossMove } from '../logic/boss';
import { breakable } from '../logic/combat';
import { drawDummy } from './absorb';
import { drawPost } from './dojo';
import { drawProp } from './props';
import { drawShadeKid } from './shadeKid';
import { drawBandit, drawGunner, drawWolf } from './bandits';
import { drawClock, drawGolem } from './clockGolem';
import { drawBat, drawGargoyle, drawGuard } from './mobs4';
import { drawConstruct, drawEcho } from './mobs5';
import { drawInquisitor, drawWraith } from './mobs6';
import { drawInkshade } from './mobs7';

function drawSlime(e: Mon, sx: number, sy: number): void {
  let qx = 1, qy = 1;
  if (e.state === 'wind') { const k = Math.min(1, e.st / 0.4); qx = 1 + 0.35 * k; qy = 1 - 0.3 * k; }
  else if (e.z > 0) { qx = 0.86; qy = 1.18; }
  else if (e.state === 'down' || e.state === 'dead') { qx = 1.3; qy = 0.55; }
  else { const b = Math.sin(e.anim * 6) * 0.07; qx = 1 + b; qy = 1 - b; }
  const w = 11 * qx, hh = 8 * qy, ey = -hh - 2;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  // docs/ART.md 夜泥怪: ink-black mud, a gray-brown crust on top, two cold cyan eye glints
  ell(0, -hh, w, hh, '#0b0d18'); ell(0, -hh - 1, w - 1, hh - 1, '#1a1d2e'); px(-w + 2, -hh * 0.5, 3, 2, '#2a2f48'); px(w - 5, -hh * 0.4, 2, 2, '#2a2f48');
  ell(-1, -hh * 1.55, w * 0.62, hh * 0.38, '#4f463c'); ell(-2, -hh * 1.68, w * 0.45, hh * 0.22, '#6e6354'); px(-4, -hh * 1.75, 2, 1, '#8a7d6a');
  px(2, ey, 2, 2, '#5fd0e0'); px(6, ey, 2, 2, '#5fd0e0'); px(2, ey, 1, 1, '#c8f2f8'); px(6, ey, 1, 1, '#c8f2f8');
  g.restore();
}
function drawSkeleton(e: Mon, sx: number, sy: number): void {
  const B = '#e8e2cf', Bd = '#b8b09a', s = e.state; let arm = 1.1, lean = 0, stride = 0, rot = 0;
  if (s === 'walk') stride = Math.sin(e.anim * 9) * 4;
  if (s === 'wind') { arm = -2.1; lean = -1; }
  if (s === 'slash') { arm = -2.1 + clamp(e.st / 0.08, 0, 1) * 3.4; lean = 3; }
  if (s === 'recover') { arm = 1.4; lean = 2; }
  if (s === 'hurt') { lean = -3; arm = 1.8; }
  if (s === 'air') rot = -0.8; if (s === 'down' || s === 'dead') rot = -Math.PI / 2; if (s === 'getup') rot = -0.6;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1); if (rot) { g.translate(0, -6); g.rotate(rot); g.translate(0, 6); }
  px(-3 + stride * 0.3, -12, 2, 12, Bd); px(1 - stride * 0.3, -12, 2, 12, B); px(-4 + stride * 0.3, -1, 4, 1, Bd); px(-stride * 0.3, -1, 4, 1, B);
  px(-4 + lean * 0.3, -14, 8, 3, B); px(-1 + lean * 0.5, -26, 2, 12, Bd);
  for (let i = 0; i < 3; i++) px(-4 + lean * 0.6, -25 + i * 3, 8, 1, B);
  px(-5 + lean * 0.6, -24, 2, 9, Bd);
  const hx = -4 + lean, hy = -36;
  px(hx, hy, 8, 7, B); px(hx + 1, hy + 7, 6, 2, Bd); px(hx + 4, hy + 2, 2, 2, '#1a1020'); px(hx + 5, hy + 2, 1, 1, '#5fd0e0'); px(hx + 1, hy + 2, 2, 2, '#1a1020'); px(hx + 2, hy + 2, 1, 1, '#5fd0e0');
  px(hx - 1, hy - 1, 10, 3, '#6b6f7a'); px(hx - 1, hy - 1, 10, 1, '#9aa0aa');
  // black smoke drifting up from the joints (docs/ART.md 骷髅兵)
  if (s !== 'dead') for (const [jx, jy, k] of [[-1 + lean * 0.5, -13, 0], [-4 + lean * 0.6, -24, 1.7], [-1 + lean * 0.7, -26, 3.1]]) {
    const f = (e.anim * 1.6 + k) % 1, a = g.globalAlpha; g.globalAlpha = a * 0.8 * (1 - f); px(jx + Math.sin((e.anim + k) * 5) * 1.5, jy - f * 6, 3, 3, '#2a2e44'); g.globalAlpha = a;
  }
  g.save(); g.translate(2 + lean * 0.7, -23); g.rotate(arm);
  px(0, -1, 7, 2, B); px(6, -2, 2, 4, '#5a3a2a'); px(8, -1.5, 17, 3, '#7a4a30'); px(8, -1.5, 17, 1, '#a0663a'); px(14, 0, 4, 1, '#4a2818'); px(19, -1, 2, 1, '#4a2818');
  if (s === 'wind' && Math.floor(e.st * 12) % 2 === 0) px(23, -2, 3, 3, '#5fd0e0');
  g.restore(); g.restore();
}
function drawImp(e: Mon, sx: number, sy: number): void {
  const s = e.state, stride = s === 'walk' ? Math.sin(e.anim * 14) * 3 : 0; let rot = 0;
  if (s === 'air') rot = -0.8; if (s === 'down' || s === 'dead') rot = -Math.PI / 2; if (s === 'getup') rot = -0.5;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1); if (rot) { g.translate(0, -5); g.rotate(rot); g.translate(0, 5); }
  px(-7, -8, 3, 1, '#7a2a1c'); px(-9, -10, 2, 2, '#7a2a1c');
  px(-3 + stride * 0.4, -5, 2, 5, '#5a1f16'); px(1 - stride * 0.4, -5, 2, 5, '#5a1f16');
  px(-5, -14, 10, 9, '#b5452b'); px(-3, -12, 6, 6, '#d9775a'); px(-6, -11, 3, 5, '#6b4a2a');
  px(-5, -22, 10, 8, '#b5452b'); px(-7, -24, 3, 4, '#b5452b'); px(4, -24, 3, 4, '#b5452b'); px(-8, -26, 2, 3, '#b5452b'); px(6, -26, 2, 3, '#b5452b');
  px(0, -20, 3, 2, LAMP_ORANGE); px(2, -20, 1, 2, '#1a0d08'); px(-4, -20, 3, 2, LAMP_ORANGE); px(-2, -20, 1, 2, '#1a0d08');
  px(-2, -16, 6, 1, '#2a0f0a'); px(-1, -16, 1, 1, '#ffffff'); px(2, -16, 1, 1, '#ffffff');
  if (s === 'throw' && !e.hitDone) { const k = Math.min(1, e.st / (W.D.monsters.imp.attacks.throw.wind || 1)), bx = 2 - k * 8, byy = -26 - k * 4; ell(bx, byy, 4, 4, '#1b1b22'); px(bx + 1, byy - 6, 1, 3, '#8a6a40'); if (fxRandom() < 0.7) px(bx + 1, byy - 8, 2, 2, '#ffb347'); }
  else if (s === 'smash' && !e.hitDone) { const k = Math.min(1, e.st / (W.D.monsters.imp.attacks.smash.wind || 1)), byy = -28 - k * 6; px(-1, byy + 2, 2, -byy - 16, '#b5452b'); ell(0, byy, 4, 4, '#1b1b22'); px(0, byy - 6, 1, 3, '#8a6a40'); if (fxRandom() < 0.7) px(0, byy - 8, 2, 2, '#ffb347'); }
  else if (s === 'smash') ell(6, -4, 3, 3, '#b5452b');
  else ell(5, -9, 3, 3, '#1b1b22');
  g.restore();
}
/** 老霍克's full palette from the prototype (docs/ART.md 首领: he keeps the original colors). */
const HAWK = { body: '#4a4f5c', body2: '#3d4250', light: '#6c7280', dark: '#353946', dark2: '#2c303b', dark3: '#262a33', dark4: '#1e2129', accent: '#7a4b35' };
/** The boss's four colors (data/bosses.json) spread over the drawing's shades; 老霍克's data gives the original. */
function bossPalette(e: Mon): typeof HAWK {
  const c = bossOf(e).colors;
  if (!c || (['body', 'light', 'dark', 'accent'] as const).every((k) => c[k].toLowerCase() === HAWK[k])) return HAWK;
  return { body: c.body, body2: c.body, light: c.light, dark: c.dark, dark2: c.dark, dark3: c.dark, dark4: c.dark, accent: c.accent };
}
/** Bosses redrawn from their docs/ART.md card (bosses.json `card`), by id; the others keep the M1 drawing. */
const CARD: Record<string, (e: Mon) => void> = { hawk: drawHawk, buck: drawBuck, harold: drawHarold, foreman: drawForeman, baul: drawBaul, reynard: drawReynard, cyrus: drawCyrus, victor: drawVictor, selene: drawSelene, augustine: drawAugustine, shadow: drawYourShadow };
/** A star shade is see-through with a cold cyan rim (docs/ART.md 星影); it fades out as it shatters. */
const SHADE_ALPHA = 0.8, GHOST_ALPHA = 0.4, RIM = '#5fd0e0', RIM_L = '#a8eef6';
function drawCardBoss(e: Mon, sx: number, sy: number, f: (e: Mon) => void): void {
  const paint = (x: number, y: number): void => { g.save(); g.translate(x, y); g.scale(e.face, 1); f(e); g.restore(); };
  // 慢半拍 (BACKLOG 165, docs/ART.md): the pale shadow, four tenths there, with the cold rim
  if (e.ghost) { const a = g.globalAlpha; drawRim(sx, sy, paint, RIM, a * 0.7); g.globalAlpha = a * GHOST_ALPHA; paint(sx, sy); g.globalAlpha = a; return; }
  // 你的影子 (BACKLOG 164): solid ink, always with the cold rim round it
  const ink = e.bid === 'shadow' && !e.shade;
  if (!e.shade && !ink) { paint(sx, sy); return; }
  const fade = e.end === 'shatter' ? clamp(1 - e.st / (W.D.props.shatter || 1), 0, 1) : 1, a = g.globalAlpha;
  // in an outline pass (tinted) the body is painted solid, so the outline never shows through it; the rim gives way to a
  // status outline (super armor, invincibility) so that one is always seen (docs/PILLARS.md 状态提示)
  if (tinted()) { g.globalAlpha = a * fade; paint(sx, sy); g.globalAlpha = a; return; }
  if (dbg.noOutline || !statusColor(statusOf(e))) drawRim(sx, sy, paint, RIM, a * fade);
  g.globalAlpha = a * (ink ? 1 : SHADE_ALPHA) * fade; paint(sx, sy); g.globalAlpha = a;
}
/** How near (px) the pale shadow and its boss stand to hide one another. */
const HIDES = 40;
/** 慢半拍 between its two blows, the pale shadow behind the boss that has not walked off: its rim again, bright, over the boss (playtest 165); not while the boss shows a status outline, which nothing may cover (docs/PILLARS.md 状态提示). */
export function drawPaleRims(cam: number): void {
  for (const e of W.ents) {
    const E = e.kind === 'boss' && !e.dead ? e.echo : undefined; if (!E || E.t < 0 || Math.abs(E.g.x - e.x) >= HIDES || statusColor(statusOf(e))) continue;
    const p = E.g; drawRim(Math.round(p.x - cam), Math.round(p.y - p.z), (x, y) => { g.save(); g.translate(x, y); g.scale(p.face, 1); drawYourShadow(p); g.restore(); }, RIM_L, 1);
  }
}
function drawBoss(e: Mon, sx: number, sy: number): void {
  const card = bossOf(e).card ? CARD[e.bid] : undefined;
  if (card) { drawCardBoss(e, sx, sy, card); return; }
  const P = bossPalette(e), t = e.anim, rage = e.phase === 2; let ham = -0.9, lean = 0, crouch = 0, stride = 0;
  // the M1 drawing's poses, by state and the kind of move (logic/boss.ts)
  const d = bossMove(e)?.do, s = e.state === 'wind' || e.state === 'act' ? `${d}:${e.state}` : e.state;
  if (s === 'walk') { stride = Math.sin(t * 5) * 5; crouch = Math.abs(Math.sin(t * 5)) > 0.8 ? 1 : 0; }
  if (s === 'box:wind') { ham = -2.5; lean = -3; }
  if (s === 'box:act') { ham = -2.5 + clamp(e.st / 0.06, 0, 1) * 3.9; lean = 5; crouch = 3; }
  if (s === 'recover') { ham = 1.4; lean = 4; crouch = 3 + (Math.sin(t * 8) > 0 ? 1 : 0); }
  if (s === 'dash:wind') { ham = 0.4; lean = 6; crouch = 2; }
  if (s === 'dash:act') { ham = 0.2; lean = 8; stride = Math.sin(t * 18) * 6; }
  if (s === 'ring:wind') { ham = -1.8; crouch = e.z > 0 ? -2 : 4; }
  if (s === 'flinch') lean = -4;
  if (s === 'interrupted') { crouch = 6; ham = 1.2; lean = -7; }
  if (s === 'dead') { crouch = Math.min(24, 10 + e.st * 14); lean = -6; ham = 1.6; }
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  px(-12 + stride * 0.4, -22 + crouch * 0.5, 9, 22 - crouch * 0.5, P.dark2); px(-13 + stride * 0.4, -3, 11, 3, P.dark4);
  const bx = -18 + lean * 0.6, byy = -58 + crouch;
  px(bx, byy, 34, 34, P.body); px(bx, byy, 34, 4, P.light); px(bx, byy + 30, 34, 4, P.dark);
  px(bx + 4, byy + 8, 6, 6, P.accent); px(bx + 22, byy + 18, 8, 5, P.accent);
  for (let i = 0; i < 4; i++) px(bx + 3 + i * 8, byy + 2, 2, 2, '#9aa0aa');
  // Weak spot (docs/ART.md): dark gold, red in rage; starlight white and flashing while a wind-up can be interrupted
  const lit = breakable(e), blink = lit && Math.floor(game.atime * 12) % 2 === 0;
  if (blink) { g.globalAlpha *= 0.4; px(bx + 9, byy + 8, 16, 16, '#fff6d8'); g.globalAlpha /= 0.4; } // weak spot
  px(bx + 13, byy + 12, 8, 8, '#1a1014'); px(bx + 14, byy + 13, 6, 6, blink ? '#fff6d8' : lit ? '#7a6440' : rage ? '#c8323a' : '#b08d57'); // weak spot
  if (!lit) px(bx + 15, byy + 14, 2, 2, rage ? '#ff6b6b' : '#d8b878');
  px(bx - 1, byy + 32, 36, 5, '#5a3a2a');
  px(2 - stride * 0.4, -22 + crouch * 0.5, 10, 22 - crouch * 0.5, P.body2); px(1 - stride * 0.4, -3, 13, 3, P.dark3); px(3 - stride * 0.4, -16 + crouch * 0.5, 8, 4, P.light);
  const hx = bx + 20, hy = byy - 12;
  px(hx, hy, 14, 12, P.body2); px(hx, hy, 14, 2, P.light); px(hx + 8, hy + 4, 3, 2, rage ? '#ff3b3b' : '#ffb347');
  px(hx + 2, hy + 10, 18, 6, '#9aa0aa'); px(hx + 2, hy + 15, 18, 2, P.light); for (let i = 0; i < 4; i++) px(hx + 6 + i * 4, hy + 8, 2, 3, '#e8e2cf');
  px(hx - 2, hy - 4, 3, 6, '#d8cfae'); px(hx - 4, hy - 7, 3, 4, '#d8cfae'); px(hx + 11, hy - 5, 3, 6, '#d8cfae'); px(hx + 13, hy - 8, 3, 4, '#d8cfae');
  g.save(); g.translate(bx + 24, byy + 8); g.rotate(ham);
  px(0, -3, 12, 6, P.body); px(10, -4, 6, 8, P.dark2); px(14, -2, 34, 4, '#5a3a2a');
  px(44, -10, 16, 20, P.light); px(44, -10, 16, 3, '#9aa0aa'); px(44, 7, 16, 3, P.body2); px(60, -6, 3, 3, '#c8c2b8'); px(60, 3, 3, 3, '#c8c2b8');
  g.restore();
  g.restore();
}

/** A story prop; captives and a pilot (BACKLOG 33) are drawn as people with render/foreman.ts. */
const drawStoryProp = (e: Mon, sx: number, sy: number): void => { if (e.prop?.kind === 'boon') drawShard(e, sx, sy); else if (e.prop?.kind === 'shade') drawShadeKid(e, sx, sy); else if (e.prop?.kind === 'chest') drawChest(e, sx, sy); else if (e.prop?.kind === 'captive' || e.prop?.kind === 'pilot') drawCaptive(e, sx, sy); else if (e.prop?.kind === 'ona') drawOna(e, sx, sy); else if (e.prop?.kind === 'staff') drawStaffProp(e, sx, sy); else drawProp(e, sx, sy); }; // 奥娜 in the 镜湖 (BACKLOG 113); the 摘星杖 (BACKLOG 119)
export const DRAW_MON: Record<MonKind, (e: Mon, sx: number, sy: number) => void> = { slime: drawSlime, skeleton: drawSkeleton, imp: drawImp, bandit: drawBandit, gunner: drawGunner, wolf: drawWolf, clock: drawClock, golem: drawGolem, bat: drawBat, gargoyle: drawGargoyle, guard: drawGuard, construct: drawConstruct, echo: drawEcho, inquisitor: drawInquisitor, wraith: drawWraith, beetle: drawBeetle, inkshade: drawInkshade, boss: drawBoss, dummy: drawDummy, prop: drawStoryProp, post: drawPost };
