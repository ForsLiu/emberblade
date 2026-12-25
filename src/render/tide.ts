// 夜潮 and 举灯的人 (BACKLOG 166, docs/ART.md 特效·夜潮, 物件·举灯的光, 界面·灯的一排). Drawing in: the fog and the ripples of the
// whole floor run into the hollow in the shadow's chest, thin red rings walk outward through the warned circle. Going out: a
// wave of ink along the floor, `top` px high (as high as it hits), cold cyan at its edge, the floor it has passed gone grey.
// Stopped: a column of lamp-orange light from far below where the hero stands, the wave parting round it; whose lamp it is,
// along the bottom of the picture. Under the shadow's HP bar one small lantern for each lamp of this fight, dark once spent.
import { ROOM, VH, VW, WARN_RED } from '../logic/consts';
import { bossMove } from '../logic/boss';
import { bossOf } from '../logic/rooms';
import { game, W } from '../logic/state';
import { PEOPLE } from '../logic/story';
import { lampNow, openFor } from '../logic/tide';
import { fill, TXT } from '../logic/text';
import type { Mon, RingProj } from '../logic/types';
import { clamp } from '../logic/util';
import { ui } from '../ui/uiState';
import { $ } from '../ui/dom';
import { g, px } from './gfx';
import { barBox, T, textWidth } from './hud';
import { cx, S, view } from './screen';
import { flush, rect } from './batch';

const INK = '#0b0d18', INK_L = '#1c2444', SMOKE = '#2b3050', CYAN = '#5fd0e0', CYAN_L = '#a8eef6', GREY = '#8a8a94';
const LAMP = '#ff9a3a', LAMP_L = '#ffd9a0', IRON = '#2a2630', IRON_L = '#6a6472';
/** The column of light: how wide and tall, how long it sinks back; `COL_LAMP` px taller for each lamp still up (docs/ART.md 举灯的光). */
const COL_W = 30, COL_H = 60, COL_LAMP = 2.5, COL_T = 1, FRONT = 0.55;

/** The floor band the hero walks on, with room for the wave's height over it. */
function floorClip(up: number): void { g.beginPath(); g.rect(0, ROOM.top - 2 - up, VW, VH - ROOM.top + 2 + up); g.clip(); }

/** The floor layer, over the warnings: what is drawn in, and every tide going out. */
export function drawTideFloor(cam: number): void {
  for (const e of W.ents) if (e.tide && !e.dead && e.state === 'wind' && bossMove(e)?.timed) drawIn(e, cam);
  for (const p of W.projs) if (p.k === 'ring' && p.A.timed) wave(p, cam);
}

/** The wind-up: streaks of ink and cold light from all over the floor into the hollow, faster and faster; rings going out through the warned circle. */
function drawIn(e: Mon, cam: number): void {
  const A = bossMove(e)!, w = e.phase === 2 ? A.rageWind ?? A.wind : A.wind, k = clamp(e.st / w, 0, 1), B = bossOf(e), sy = A.yScale ?? 1;
  const tx = e.x - cam + e.face * B.weak[0], ty = e.y - B.weak[1] + 14 * k;
  g.save(); floorClip(0); g.strokeStyle = WARN_RED; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const r = ((e.st * 0.5 + i / 6) % 1) * (A.radius ?? 0); g.globalAlpha = 0.5 * (1 - r / (A.radius ?? 1)) + 0.1; g.beginPath(); g.ellipse(e.x - cam, e.y, r, r / sy, 0, 0, Math.PI * 2); g.stroke(); }
  g.restore();
  inkIn(tx, ty, e.st, k);
}
/** Streaks of ink and cold light from all over the floor into (tx, ty), `t` s in, `k` how hard (also as 你的影子 kneels, BACKLOG 166b). */
export function inkIn(tx: number, ty: number, t: number, k: number): void {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const u = (t * (0.7 + k * 0.6) + i * 0.377) % 1, x0 = view.x0 + ((i * 97) % view.w), // from all over what is on screen, so it shows which way it goes when the shadow is off it
      y0 = ROOM.top - 26 + ((i * 41) % (ROOM.bot - ROOM.top + 30));
    // along the floor first, then up into the chest
    const at = (v: number): [number, number] => { const q = clamp(v, 0, 1); return [x0 + (tx - x0) * q, y0 + (ty - y0) * q * q * q]; };
    const [x1, y1] = at(u * u), [x2, y2] = at(u * u - 0.1 - 0.08 * k), cold = i % 3 === 0;
    g.globalAlpha = Math.sin(Math.PI * u) * (0.45 + 0.45 * k); g.strokeStyle = cold ? CYAN : i % 3 === 1 ? SMOKE : INK; g.lineWidth = cold ? 1 : 3;
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x1, y1); g.stroke();
  }
  g.restore();
}

/** The tide going out, drawn exactly as high and where it hits; round a lamp's light it parts. */
function wave(p: RingProj, cam: number): void {
  const x = p.x - cam, sy = p.A.yScale ?? 1, h = p.A.top ?? 10, r = p.r, max = p.A.radius ?? 1, fade = clamp((max - r) / 80, 0, 1), t = game.atime;
  const oval = (rr: number, up: number): void => { g.beginPath(); g.ellipse(x, p.y - up, Math.max(1, rr), Math.max(1, rr / sy), 0, 0, Math.PI * 2); };
  g.save(); floorClip(0); oval(r, 0); g.globalAlpha = 0.2 * fade; g.fillStyle = GREY; g.fill(); g.restore(); // the colour gone from the floor it passed
  const L = lampNow(COL_T + 0.6), lit = L && L.e === p.owner ? L : null;
  g.save(); floorClip(h);
  if (lit) { g.beginPath(); g.rect(0, 0, VW, VH); shelter(lit.x - cam, lit.y); g.clip('evenodd'); }
  g.globalAlpha = fade;
  for (let i = 0; i < 2; i++) { oval(r - 9 - i * 9, 0); g.globalAlpha = fade * (0.5 - i * 0.25); g.strokeStyle = SMOKE; g.lineWidth = 3; g.stroke(); } // its wash behind it
  g.globalAlpha = fade; oval(r, h / 2); g.strokeStyle = INK; g.lineWidth = h; g.stroke();
  oval(r - 1, h * 0.35); g.strokeStyle = INK_L; g.lineWidth = h * 0.4; g.stroke();
  oval(r, h - 1); g.strokeStyle = CYAN; g.lineWidth = 2; g.stroke(); oval(r, h); g.strokeStyle = CYAN_L; g.lineWidth = 0.75; g.stroke(); oval(r + 1, 0); g.strokeStyle = CYAN; g.lineWidth = 1; g.stroke();
  // flecks off its crest
  for (let i = 0; i < 90; i++) { const a = i * 2.39996 + p.x, c = Math.cos(a), s = Math.sin(a), f = (t * 3 + i * 0.37) % 1; g.globalAlpha = fade * (1 - f); px(x + c * (r + f * 5), p.y + s * r / sy - h - Math.sin(f * Math.PI) * 4, 2, 1, i % 3 ? CYAN : CYAN_L); }
  g.restore();
  if (lit) { // the two halves run on round the light: a bright edge along the sheltered spot
    const near = clamp(1 - Math.abs(Math.hypot(lit.x - p.x, (lit.y - p.y) * sy) - r) / 60, 0, 1); if (near <= 0) return;
// two thick strands from where it meets the light round to its far side, front and back of the hero (playtest 166: seen up close too), tapering
    const at = lit.x - cam, from = p.x >= lit.x ? 0 : Math.PI;
    g.save(); g.globalAlpha = near * fade;
    const pt = (s: number, u: number): [number, number, number] => { const a = from + s * (from ? -1 : 1) * u * Math.PI * 0.92; return [at + Math.cos(a) * (31 + u * 9), lit.y + Math.sin(a) * (13 + u * 4), h * 1.15 * (1 - u * 0.75)]; };
    for (const [c, up, w] of [[INK, 0.5, 1], [INK_L, 0.35, 0.4], [CYAN, 1, 0.28], [CYAN_L, 1.05, 0.1], [CYAN, 0, 0.1]] as const) for (const s of [1, -1]) for (let i = 0; i < 16; i++) {
      const [x0, y0, t0] = pt(s, i / 16), [x1, y1, t1] = pt(s, (i + 1) / 16); g.strokeStyle = c; g.lineWidth = Math.max(0.75, t0 * w); g.beginPath(); g.moveTo(x0, y0 - t0 * up); g.lineTo(x1, y1 - t1 * up); g.stroke();
    }
    g.restore();
  }
}
/** The spot of floor the light keeps the tide off (added to the path under way). */
function shelter(x: number, y: number): void { g.moveTo(x + 30, y); g.ellipse(x, y, 30, 13, 0, 0, Math.PI * 2); }

/** The light from far below where the hero stood, behind everyone: it shoots up, then sinks back down over a second. `front`: once more, faint, over them, when the tide was interrupted: the hero stands right by the shadow then, which would hide it (playtest 171). */
export function drawLampLight(cam: number, front = false): void {
  const L = lampNow(COL_T); if (!L || (front && L.e.state !== 'interrupted')) return;
  const x = Math.round(L.x - cam), y = Math.round(L.y), up = Math.min(1, L.t / 0.08), left = 1 - clamp((L.t - 0.25) / (COL_T - 0.25), 0, 1), h = (COL_H + COL_LAMP * L.n) * up * left, a = (0.35 + 0.65 * left) * (front ? FRONT : 1);
  g.save();
  g.globalAlpha = a * 0.5; const pool = g.createRadialGradient(x, y, 0, x, y, 34); pool.addColorStop(0, LAMP_L); pool.addColorStop(0.5, 'rgba(255,154,58,.5)'); pool.addColorStop(1, 'rgba(255,154,58,0)');
  g.save(); g.translate(0, y); g.scale(1, 0.4); g.translate(0, -y); g.fillStyle = pool; g.fillRect(x - 34, y - 34, 68, 68); g.restore();
  if (h > 1) for (const [w, c, k] of [[COL_W, '255,146,48', 0.85], [COL_W * 0.55, '255,200,120', 0.9]] as const) {
    const gr = g.createLinearGradient(0, y, 0, y - h); gr.addColorStop(0, `rgba(${c},${k})`); gr.addColorStop(0.6, `rgba(${c},${k * 0.5})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.moveTo(x - w * 0.36, y + 2); g.lineTo(x + w * 0.36, y + 2); g.lineTo(x + w / 2, y - h); g.lineTo(x - w / 2, y - h); g.closePath(); g.fill();
  }
  // the lantern's shape at its foot, seen through the ink, and sparks going up
  g.globalAlpha = a; lantern(x - 3, y + 1, 1.2, true);
  for (let i = 0; i < 7; i++) { const u = (L.t * 1.4 + i * 0.143) % 1; g.globalAlpha = a * (1 - u); px(x + Math.sin(i * 2.4 + u * 5) * COL_W * 0.4, y - u * h, 1, 2, i % 2 ? LAMP : LAMP_L); }
  g.restore();
}
function lantern(x: number, y: number, k: number, lit: boolean): void { px(x + 2 * k, y, 2 * k, 1, IRON); px(x, y + 1, 6 * k, 6 * k, IRON); px(x + 1, y + 2, 4 * k, 4 * k, lit ? LAMP : INK); }

/** What the bottom of the picture has free between the joystick or nothing on the left and the buttons or the skill bar on the right, view px. */
function lowSpan(): [number, number] {
  if (!ui.touchMode) return [4, barBox().left - 4];
  const y = view.topPx + (view.top + VH - 48) * view.css, at = (el: Element): DOMRect[] => { const r = el.getBoundingClientRect(); return r.width && r.top < y + 48 * view.css && r.bottom > y ? [r] : []; };
  const keys = [...$('btns').children].flatMap(at), lo = Math.max(4, ...at($('joyBase')).map((r) => (r.right - view.left) / view.css + 2)), hi = Math.min(view.w - 4, ...keys.map((r) => (r.left - view.left) / view.css - 3)); // each key, some stick out of their box
  return hi - lo >= 60 ? [lo, hi] : [4, view.w - 4];
}
/** Whose lamp it is ("{人名}的灯") at the foot of the picture as near under the light as is free, until the shadow stands up again. For tests: the text drawn last. */
export const lampInfo = { name: null as string | null };
const NAME_Y = VH - 7;
export function drawLampName(cam: number): void {
  lampInfo.name = null; const L = lampNow(4); if (!L || L.t >= openFor(L.e, L.n) || game.mode !== 'play' || game.choice) return; // put away as it kneels (BACKLOG 182)
  const s = fill(TXT.hudLamp, { 人名: PEOPLE[L.who]?.name ?? '' }), size = Math.max(7, 13 / view.css), w = textWidth(s, size) / 2 + 2, [lo, hi] = lowSpan();
  lampInfo.name = s;
  T(s, clamp(L.x - cam - view.x0, lo + w, Math.max(lo + w, hi - w)), view.top + NAME_Y, size, '#ffc46b', 'center', 800);
}
/** How wide a bubble from below may be. */
export const lowRoom = (): number => { const [lo, hi] = lowSpan(); return hi - lo; };
const side = { key: ' ', right: false };
/** Where a line from below (logic/bubbles.ts sayLow) goes: over the name, beside the light, on the side away from the shadow when it fits there. */
export function lowBubble(cam: number, w: number): { x: number; bottom: number; tail: number } {
  const L = lampNow(9), [lo, hi] = lowSpan(), lx = (L ? L.x : W.hero?.x ?? 0) - cam - view.x0, gap = COL_W / 2 + 4, away = !!L && L.x >= L.e.x, fits = away ? lx + gap + w <= hi : lx - gap - w >= lo, key = L ? `${L.who} ${L.x}` : '';
  if (key !== side.key) { side.key = key; side.right = fits ? away : !away; } const right = side.right; // chosen once a lamp: it does not jump over the light when the shadow walks past (playtest 182)
  const x = clamp(right ? lx + gap : lx - gap - w, lo, Math.max(lo, hi - w));
  return { x, bottom: view.top + NAME_Y - 8, tail: lx };
}

/** The row of lanterns, 5×7 each: under the HP bar at (x, y); in the portrait view in the HUD's strip, left of the menu button. */
export function drawLampRow(e: Mon, x: number, y: number): void {
  const T0 = e.tide; if (!T0 || !T0.lamps.length) return;
  if (view.top) { x = view.w - 50 - T0.lamps.length * 7; y = 40; }
  T0.lamps.forEach((_, i) => rect(INK, (x + i * 7 - 0.5) * S, (y - 0.5) * S, 6 * S, 8 * S)); flush(cx);
  T0.lamps.forEach((_, i) => {
    const on = i >= T0.used, lx = x + i * 7, edge = on ? IRON_L : '#4a4452';
    const R = (a: number, b: number, w: number, h: number, c: string): void => rect(c, a * S, b * S, w * S, h * S);
    R(lx + 2, y, 1, 1, edge); R(lx + 1, y + 1, 3, 1, edge); R(lx, y + 2, 5, 5, edge); R(lx + 1, y + 3, 3, 3, on ? LAMP : INK); if (on) R(lx + 2, y + 3.5, 1, 2, LAMP_L);
  });
  flush(cx);
}
