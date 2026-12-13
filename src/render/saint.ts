// 剑圣's looks (BACKLOG 48, docs/ART.md M3 落地 and 剑士分支的技能特效): the white-and-azure academy coat, the high ponytail,
// the three swords (one in hand, the other two worn: 大剑 on the back, 弯刀 at the hip, 短剑 at the lower back) with a
// white-gold edge, the sheath flash on a sword change; 拔刀术's white-gold line and gashes; the waves; five small HUD swords.
import { branchData } from '../logic/branch';
import { chainStacks, heroBlade, sheathFlash } from '../logic/saint';
import { save } from '../logic/state';
import { clamp } from '../logic/util';
import type { Blade } from '../logic/data';
import type { GashFx, StreakFx, WaveProj } from '../logic/types';
import { g, px } from './gfx';
import { cx, S } from './screen';

/** Ivory, 星塔蓝 and a brighter blue for the coat; star white-gold only on the blade edges (docs/ART.md). */
const IVORY = '#ece6d8', IVORY_DK = '#bdb6a6', AZURE = '#3a4a8a', AZURE_LT = '#5a72c8', STAR = '#fff6d8', STEEL = '#d9dee8', STEEL_DK = '#7d808c', INK = '#0b0d18';

/** One of the three swords along +x from its hilt at the origin (the caller rotates): 大剑 ~30 px wide, 弯刀 ~22 px curved with a ring guard, 短剑 ~14 px thin. */
export function saintSword(b: Blade): void {
  px(0, -1.5, 7, 3, '#2e2440');
  if (b === '大剑') {
    px(7, -2, 3, 4, '#f0c09a'); px(9, -4, 2, 8, '#e0b04a');
    px(11, -2, 28, 4, STEEL); px(11, -2, 28, 1, STAR); px(11, 1, 28, 1, STEEL_DK); px(39, -1, 2, 2, STAR);
  } else if (b === '弯刀') {
    // a ring guard, then a single edge bending up into an arc
    g.strokeStyle = '#e0b04a'; g.lineWidth = 1; g.beginPath(); g.arc(9, 0, 2, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 11; i++) { const x = 11 + i * 2, y = -Math.round((i * i) / 14); px(x, y - 1, 2, 3, STEEL); px(x, y + 1, 2, 1, STAR); }
  } else {
    px(7, -1.5, 2, 3, '#e0b04a'); px(9, -1, 14, 2, STEEL); px(9, -1, 14, 1, STAR); px(23, -0.5, 2, 1, STAR);
  }
}

/** A worn sword in its sheath along +x from the hilt (the caller rotates): grip, guard, then a dark scabbard, shorter than the bare blade. */
function sheathed(b: Blade): void {
  const len = b === '大剑' ? 22 : b === '弯刀' ? 14 : 9, w = b === '大剑' ? 4 : 3;
  px(-4, -1, 4, 2, '#2e2440'); px(0, -w / 2 - 1, 2, w + 2, '#e0b04a');
  if (b === '弯刀') for (let i = 0; i < len; i += 2) px(2 + i, -1.5 + Math.round((i * i) / 60), 2, 3, AZURE);
  else { px(2, -w / 2, len, w, AZURE); px(2, -w / 2, len, 1, AZURE_LT); }
  px(2 + len - 1, -w / 2, 2, w, '#e0b04a');
}

/** The two swords not in hand, sheathed on the body (drawn behind the torso), and a white-gold flash at the sheaths after a change. */
function worn(L: number, by: number): void {
  const inHand = heroBlade(), lit = sheathFlash();
  // 大剑 down the back, hilt over the shoulder
  if (inHand !== '大剑') { g.save(); g.translate(-2 + L * 0.3, -33 + by); g.rotate(1.95); sheathed('大剑'); g.restore(); }
  // 弯刀 at the hip, hanging down and back
  if (inHand !== '弯刀') { g.save(); g.translate(3 + L * 0.5, -16 + by); g.rotate(2.35); sheathed('弯刀'); g.restore(); }
  // 短剑 across the lower back, hilt to the front
  if (inHand !== '短剑') { g.save(); g.translate(1 + L * 0.5, -14 + by); g.rotate(Math.PI - 0.15); sheathed('短剑'); g.restore(); }
  if (lit) { g.globalAlpha *= 0.85; px(-8 + L * 0.3, -18 + by, 12, 3, STAR); g.globalAlpha = Math.min(1, g.globalAlpha / 0.85); }
}

/** Behind the body: the high ponytail swinging with the moves, and the worn swords. */
export function saintBack(L: number, by: number, t: number, speed: number, hx: number, hy: number): void {
  worn(L, by);
  const sw = Math.sin(t * 5) * 1.2 + speed * 1.4;
  for (let i = 0; i < 5; i++) px(hx - 2 - i * 1.6 - sw * (i / 4), hy - 4 + i * 2.2, 3, 3, i < 4 ? '#e9e3da' : '#b9b0a6');
  px(hx - 1, hy - 4, 2, 2, AZURE_LT); // the ribbon at the tie
}

/** Over the body: the open ivory coat with azure trim (the chest mark shows between the panels), a short tail behind the legs. */
export function saintCoat(L: number, by: number): void {
  px(-6 + L * 0.5, -28 + by, 5, 19, IVORY); px(3 + L * 0.5, -28 + by, 3, 19, IVORY);
  px(-6 + L * 0.5, -28 + by, 1, 19, AZURE); px(5 + L * 0.5, -28 + by, 1, 19, AZURE);
  px(-6 + L * 0.5, -10 + by, 5, 1, AZURE_LT); px(3 + L * 0.5, -10 + by, 3, 1, AZURE_LT);
  px(-6 + L * 0.5, -28 + by, 5, 2, AZURE); px(3 + L * 0.5, -28 + by, 3, 2, AZURE);
  px(-6 + L * 0.5, -20 + by, 1, 8, IVORY_DK);
}

/** 拔刀术: the thin white-gold line the hero turns into, fading out. */
export function drawStreak(p: StreakFx, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), y = Math.round(p.y - p.z), lo = Math.min(p.x, p.x1) - cam, w = Math.abs(p.x1 - p.x);
  g.globalAlpha = 0.35 * k; px(lo, y - 2, w, 4, STAR); g.globalAlpha = k; px(lo, y - 0.5, w, 1, STAR); g.globalAlpha = 1;
}
/** 拔刀术's cut: a white-gold gash opening across the enemy. */
export function drawGash(p: GashFx, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), x = Math.round(p.x - cam), y = Math.round(p.y - p.z), r = 9 + (1 - k) * 5;
  g.save(); g.translate(x, y); g.scale(p.face, 1); g.rotate(-0.5); g.globalAlpha = k;
  px(-r, -1, r * 2, 2, STAR); g.globalAlpha = 0.4 * k; px(-r - 2, -2, r * 2 + 4, 4, STAR); g.restore(); g.globalAlpha = 1;
}

/** A 剑圣 wave: 裂空波 a white-gold arc as tall as a person; 弯刀's two small arcs; 短剑's quick narrow thrust; 剑气斩's thin line. */
export function drawSaintWave(p: WaveProj, sx: number): boolean {
  if (!p.look) return false;
  const b = p.big ?? 1; g.save(); g.translate(sx, Math.round(p.y)); g.scale(p.face * b, b); g.translate(0, Math.round(p.y - p.z) - Math.round(p.y)); g.lineCap = 'round'; // grows from the ground (skill range, BACKLOG 67)
  if (p.look === 'tall') {
    // about as tall as the hero: from the ground to ~44 px up (the hit reaches `top`)
    const cy = p.z - 22;
    g.strokeStyle = 'rgba(255,246,216,.35)'; g.lineWidth = 9; g.beginPath(); g.ellipse(-10, cy, 12, 22, 0, -1.3, 1.3); g.stroke();
    g.strokeStyle = STAR; g.lineWidth = 4; g.beginPath(); g.ellipse(-10, cy, 12, 21, 0, -1.25, 1.25); g.stroke();
    g.strokeStyle = '#ffe9b0'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(-11, cy, 11, 19, 0, -1.15, 1.15); g.stroke();
  } else if (p.look === 'small') {
    g.strokeStyle = '#ffb347'; g.lineWidth = 3; g.beginPath(); g.arc(-4, 0, 9, -1.1, 1.1); g.stroke();
    g.strokeStyle = '#fff3d6'; g.lineWidth = 1; g.beginPath(); g.arc(-4, 0, 8, -1, 1); g.stroke();
  } else if (p.look === 'line') {
    // 剑气斩 (BACKLOG 87, docs/ART.md): a thin, straight white-gold line skimming the ground
    g.globalAlpha = 0.35; px(-44, -3, 48, 6, STAR); g.globalAlpha = 1; px(-44, -1, 48, 2, STAR); px(2, -1.5, 3, 3, STAR);
  } else {
    px(-16, -1, 18, 2, '#ffb347'); px(-6, -0.5, 10, 1, '#fff3d6'); px(3, -1, 2, 2, '#fff3d6');
  }
  g.restore(); return true;
}

/** HUD: one small white-gold sword per 连斩心得 stack, at most `hud` of them (docs/ART.md 分支的 HUD); returns the count to write
 * after them when there are more (else 0) and the x to write it at. */
export function drawChainHud(x0: number, y0: number): { more: number; x: number } {
  const C = branchData()?.core?.chain; if (save.branch !== 'saint' || !C) return { more: 0, x: x0 };
  const n = chainStacks();
  for (let i = 0; i < Math.min(n, C.hud); i++) {
    const x = (x0 + i * 7) * S, y = y0 * S;
    cx.fillStyle = INK; cx.fillRect(x - 1.1 * S, y - 4.6 * S, 3.4 * S, 7.4 * S);
    cx.fillStyle = STAR; cx.fillRect(x, y - 4 * S, 1.2 * S, 5 * S); // blade
    cx.fillStyle = '#e0b04a'; cx.fillRect(x - 0.8 * S, y + S, 2.8 * S, S); // guard
  }
  return { more: n > C.hud ? n : 0, x: x0 + Math.min(n, C.hud) * 7 - 1 };
}
