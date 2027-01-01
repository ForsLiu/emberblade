// 剑圣's looks (BACKLOG 48, 92; docs/ART.md 职业和分支 and 剑士分支的技能特效): the white-and-azure academy coat, the high
// ponytail, the four weapons in hand and the swords worn (巨剑 on the back, 太刀 at the hip, 短剑 at the lower back) with a
// white-gold edge, the sheath flash on a 换剑; 拔刀术's white-gold line and gashes; the waves; five small HUD swords.
import { branchData } from '../logic/branch';
import { chainStacks, heroWeapon, sheathFlash } from '../logic/saint';
import { save } from '../logic/state';
import { clamp } from '../logic/util';
import type { WeaponId } from '../logic/data';
import type { GashFx, StreakFx, WaveProj } from '../logic/types';
import { g, px, shadeOf, tintColor } from './gfx';
import { drawEpicBlade, epicTint } from './epicBlade';
import { rimPrint } from './epicShields';
import { cx, S } from './screen';
import { INK_LINE, limb, tone, type Ramp } from './figure';
import { HAIR, IRON, LAID, LAMP_EDGE, LEATHER, SKIN } from './heroBody';

/** Ivory, 星塔蓝 and a brighter blue for the coat; star white-gold only on the blade edges (docs/ART.md). */
const IVORY_DK = '#c9c2b4', AZURE = '#3a4a8a', AZURE_LT = '#5a72c8', STAR = '#fff6d8', STEEL = IRON[0], STEEL_DK = IRON[1], INK = '#0b0d18';
const COAT_FRONT: Ramp = [HAIR[0], IVORY_DK, HAIR[2]], COAT_BACK: Ramp = [IVORY_DK, HAIR[2], IRON[2]];

/** The 太刀 along +x from its hilt: ~24 px, single edge, only slightly curved, a small ring guard (docs/ART.md). */
function tachi(tint: Tint | null = null): void {
  px(0, -1.5, 7, 3, LEATHER[1]);
  g.strokeStyle = tintColor() ?? shadeOf(LAMP_EDGE); g.lineWidth = 1; g.beginPath(); g.arc(8.5, 0, 1.8, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 12; i++) { const x = 10 + i * 2, y = -Math.round((i * i) / 40); px(x, y - 1, 2, 2.5, tint?.blade ?? STEEL); px(x, y + 1, 2, 1, STAR); if (tint && i % 4 === 2) px(x, y - 1, 1, 1, tint.light); }
}
/** A 史诗 in 剑圣's hand on the 太刀, 双刀 or 光剑 (BACKLOG 130): its blade colour and its light along the blade. */
type Tint = { blade: string; light: string };
/** The 短剑 along +x from its hilt: ~14 px, thin and straight. */
function short(tint: Tint | null = null): void { px(0, -1.2, 6, 2.4, LEATHER[1]); px(6, -1.5, 2, 3, LAMP_EDGE); px(8, -1, 13, 2, tint?.blade ?? STEEL); px(8, -1, 13, 1, STAR); px(21, -0.5, 2, 1, STAR); if (tint) { px(12, 0, 1, 1, tint.light); px(17, 0, 1, 1, tint.light); } }

/**
 * The weapon in hand along +x from its hilt at the origin (the caller rotates; docs/ART.md 手里的四种兵器): 巨剑 a wide
 * ~30 px blade; 太刀; 双刀 the 太刀 in front and the 短剑 a little behind it; 光剑 the 短剑 whose white-gold light
 * blade, a span longer (~26 px), is `lightBlade` (not pure white: that is the 无敌 outline). `back`: held out behind, the
 * second of 双刀 stays on the lower side.
 */
export function saintSword(w: WeaponId, t = 0, epic: string | null = null, swing = false, back = false): void {
  const tint = epic ? epicTint(epic) : null;
  if (w === 'great' && epic && drawEpicBlade(epic, t, swing)) { /* a 史诗 in hand (BACKLOG 130) */ }
  else if (w === 'great') {
    px(0, -1.5, 7, 3, LEATHER[1]); px(7, -2, 3, 4, '#f0c09a'); px(9, -4.5, 2, 9, LAMP_EDGE);
    px(11, -2.5, 29, 5, STEEL); px(11, -2.5, 29, 1, STAR); px(11, 1.5, 29, 1, STEEL_DK); px(40, -1.5, 2, 3, STAR);
  } else if (w === 'tachi') tachi(tint);
  else if (w === 'dual') {
    // the 短剑 in the other hand (BACKLOG 183): the arm to it, a wrapped grip that shows, the fist round it
    const s = back ? -1 : 1; g.save(); g.translate(-2, s * 4); g.rotate(s * 0.5);
    px(-1, -2, 5, 4, IVORY_DK); px(3, -2, 1, 4, AZURE); g.translate(3, 0); short(tint); px(0, -1, 2, 2, LAMP_EDGE); px(2, -2, 3, 4, SKIN[0]); px(2, 1, 3, 1, SKIN[1]); g.restore(); tachi(tint);
  }
  else short(tint);
}
/** 双刀's 短剑 by itself, in the other hand's own frame (render/swordArm.ts `inHand`), the fist round it. */
export function offSword(epic: string | null): void { g.save(); g.translate(5, 0); short(epic ? epicTint(epic) : null); px(2, -2, 3, 4, SKIN[0]); px(2, 1, 3, 1, SKIN[1]); g.restore(); }
/** 光剑's light over its 短剑, in the sword's frame: see-through, so it is drawn apart from the inked figure. `ext`: run out this much longer (BACKLOG 240); below 0, dim. */
export function lightBlade(t: number, epic: string | null = null, ext = 0): void {
  const a = g.globalAlpha * (ext < 0 ? 0.35 : 1), f = ext > 0 ? 1 : 0.75 + 0.25 * Math.sin(t * 18), on = Math.max(0, ext);
  g.globalAlpha = a * 0.35 * f; px(7, -3, 22 + on, 6, STAR); g.globalAlpha = a * (0.45 + 0.35 * f); px(8, -2, 20 + on, 3, '#ffe9b0'); g.globalAlpha = a;
  px(9, -1, 19 + on, 1, STAR);
  const tint = epic ? epicTint(epic) : null; if (tint) { px(8, -1, 13, 2, tint.blade); px(12, 0, 1, 1, tint.light); px(17, 0, 1, 1, tint.light); } // a 史诗 (BACKLOG 130): its blade's colour in the heart of the light
}

type Worn = 'great' | 'tachi' | 'short';
const SHEATH: Record<Worn, Ramp> = { great: [LEATHER[0], LEATHER[1], INK_LINE], tachi: [AZURE, '#232a4a', INK_LINE], short: IRON };
/**
 * A worn sword in its sheath along +x from the hilt (the caller rotates), told apart by build (BACKLOG 176): 巨剑 a broad azure
 * scabbard, 太刀 a long dark curved one with a ring guard, 短剑 a stub of grey iron with a cross guard.
 */
function sheathed(b: Worn): void {
  const [lt, mid, dk] = SHEATH[b], len = b === 'great' ? 24 : b === 'tachi' ? 17 : 9;
  px(-4, -1, 4, 2, b === 'tachi' ? AZURE_LT : LEATHER[1]); px(-5, -1, 1, 2, LAMP_EDGE); if (b === 'tachi') for (const x of [-3, -1]) px(x, 0, 1, 1, INK_LINE);
  if (b === 'tachi') { px(0, -2, 2, 1, LAMP_EDGE); px(0, 1, 2, 1, LAMP_EDGE); px(-1, -1, 1, 2, LAMP_EDGE); px(2, -1, 1, 2, LAMP_EDGE); for (let i = 0; i < len; i++) { const y = -1 - Math.round((i * i) / 110); px(3 + i, y, 1, 1, lt); px(3 + i, y + 1, 1, 1, i % 5 === 2 ? LAMP_EDGE : mid); px(3 + i, y + 2, 1, 1, dk); } return; }
  const w = b === 'great' ? 4 : 3, y = -Math.floor(w / 2);
  px(0, y - 1, 2, w + 2, LAMP_EDGE); px(2, y, len, w, mid); px(2, y, len, 1, lt); px(2, y + w - 1, len, 1, dk);
  if (b === 'great') { for (const x of [6, 13, 20]) px(x, y, 1, w, AZURE_LT); px(-7, -1, 4, 2, LEATHER[0]); px(-9, -2, 2, 3, LAMP_EDGE); px(0, y - 2, 2, w + 4, LAMP_EDGE); } // 巨剑: a narrow leather scabbard with azure bands, the long hilt and wide guard up over the shoulder (BACKLOG 183)
  px(1 + len, y, 2, w, LAMP_EDGE);
}

/** The lit side of the sheath held at the hip. */
const SHEATH_LT = '#9fb4ea';
/** 太刀 in its sheath held at the hip for a 拔刀术 (BACKLOG 241), in the hand's own frame, the sheath along -x: the hilt out ahead of the fist, a gold guard pushed open by the thumb, a clear azure sheath behind. */
export function sheathedHeld(): void {
  px(-27, -3, 26, 6, INK); px(-26, -2, 24, 2, SHEATH_LT); px(-26, 0, 24, 2, AZURE_LT); for (const x of [-21, -13, -5]) px(x, -2, 2, 4, LAMP_EDGE); px(-28, -2, 3, 4, LAMP_EDGE); // as thick as his arm and paler than his coat (BACKLOG 273)
  px(-2, -4, 2, 8, LAMP_EDGE); px(0, -1, 2, 2, STAR); px(2, -4, 2, 8, LAMP_EDGE); px(4, -3, 13, 6, INK); px(4, -2, 12, 4, IVORY_DK); for (const x of [5, 8, 11, 14]) { px(x, -2, 1, 2, AZURE); px(x + 1, 0, 1, 2, AZURE); } px(16, -2, 2, 4, LAMP_EDGE);
}
const inHandNow = (hand?: WeaponId): WeaponId => hand ?? heroWeapon() ?? 'great';
/**
 * The swords not in hand, sheathed on the body (docs/ART.md): 巨剑 on the back, 短剑 at the lower back, its hilt out behind;
 * 太刀 at the near hip, over the coat. 双刀 empties the hip and the lower back, 光剑 the lower back.
 */
export function wornBack(x: number, by: number, hand?: WeaponId): void {
  const w = inHandNow(hand);
  if (w !== 'great') { g.save(); g.translate(x - 4, -34 + by); g.rotate(2.2); sheathed('great'); g.restore(); }
  if (w !== 'dual' && w !== 'light') { g.save(); g.translate(x - 9, -19 + by); g.rotate(0.4); sheathed('short'); g.restore(); }
}
export function wornHip(x: number, by: number, hand?: WeaponId): void {
  const w = inHandNow(hand); if (w === 'tachi' || w === 'dual') return;
  g.save(); g.translate(x + 2, -15 + by); g.rotate(2.7); g.scale(1, -1); sheathed('tachi'); g.restore();
}
/** The flash of white-gold at the sheaths after a change. */
export function sheathLight(x: number, by: number): void {
  if (!sheathFlash()) return; const a = g.globalAlpha; g.globalAlpha = a * 0.85; px(x - 8, -18 + by, 12, 3, STAR); g.globalAlpha = a;
}

/** The high ponytail, tied with an azure ribbon: it streams with the speed it feels (late), and falls curling when still. */
export function ponytail(hx: number, hy: number, vx: number, vz: number, t: number, lying = false): void {
  const pull = clamp(Math.abs(vx) / 170, 0, 1), up = clamp(-vz / 300, -0.8, 1); let x = hx, y = hy - 3;
  for (let i = 0; i < 9; i++) {
    const a = lying ? LAID + i * 0.03 : (1.25 - i * 0.05) * (1 - pull) + (0.1 + i * 0.07) * pull - up * 0.8 + Math.sin(t * (3.5 + pull * 6) - i * 0.6) * 0.3, w = i < 2 ? 3 : i < 6 ? 4 : i < 8 ? 3 : 1;
    if (i === 0) x -= 2; px(x - 2, y, w, i > 0 && i < 6 ? 3 : 2, HAIR[1]); px(x - 2, y, Math.max(1, w - 2), 1, HAIR[0]); if (w > 2) px(x - 3 + w, y + 2, 1, 1, HAIR[2]);
    x -= Math.cos(a) * 1.9; y += Math.sin(a) * 1.9;
  }
  px(x, y, 1, 1, STAR); px(hx - 3, hy - 4, 2, 4, AZURE_LT);
}

/** Over the body: the open ivory coat's azure collar, edges and hem (the chest mark shows between the panels), its tail swinging behind. */
export function saintCoat(x: number, by: number, sway: number, back: boolean): void {
  x = Math.round(x); const hem = Math.min(-2, -5 + Math.max(0, by));
  if (back) { limb(x - 3, -15 + by, x - 8 - sway, hem, 6, 5, COAT_BACK); px(x - 10 - sway, hem, 5, 1, AZURE_LT); return; }
  const s = Math.round(sway * 0.5);
  const long = Math.min(8, 13 - by); tone(x - 6 - s, -14 + by, 6, long, COAT_FRONT); px(x - 6 - s, -15 + by + long, 6, 1, AZURE); px(x - 1 - s, -14 + by, 1, long - 1, AZURE_LT); px(x + 4, -14 + by, 2, 6, IVORY_DK); px(x + 4, -9 + by, 2, 1, AZURE);
  // the panels either side of the azure waistcoat the mark shines on
  tone(x - 6, -29 + by, 4, 14, COAT_FRONT); px(x - 3, -28 + by, 1, 13, AZURE_LT); px(x + 4, -28 + by, 2, 13, IVORY_DK); px(x - 5, -30 + by, 10, 2, AZURE); px(x - 5, -30 + by, 7, 1, AZURE_LT);
  px(x + 1, -30 + by, 5, 2, AZURE); px(x + 1, -30 + by, 4, 1, AZURE_LT); px(x + 1, -28 + by, 5, 1, LAMP_EDGE); // the epaulette on the sword arm
}

/** 拔刀术: the thin white-gold line the hero turns into, fading out. */
export function drawStreak(p: StreakFx, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), y = Math.round(p.y - p.z), lo = Math.min(p.x, p.x1) - cam, w = Math.abs(p.x1 - p.x);
  g.globalAlpha = 0.35 * k; px(lo, y - 2, w, 4, p.halo ?? STAR); g.globalAlpha = k; px(lo, y - 0.5, w, 1, STAR); g.globalAlpha = 1;
}
/** 拔刀术's cut: a white-gold gash opening across the enemy. */
export function drawGash(p: GashFx, cam: number): void {
  // 巨剑 a wider gash, 双刀 crossing ones (BACKLOG 93, docs/ART.md 四种兵器的拔刀术)
  const k = clamp(p.life / p.max, 0, 1), x = Math.round(p.x - cam), y = Math.round(p.y - p.z), r = (9 + (1 - k) * 5) * (p.wide ?? 1);
  if (p.bell) { // 哑钟's (BACKLOG 257): ripples the shape of a bell going out, one after another
    const u = 1 - k; g.save(); g.lineJoin = 'round';
    for (let i = 0; i < 3; i++) { const q = u * 1.5 - i * 0.22; if (q <= 0 || q > 1.1) continue; const s = 7 + 30 * q; g.globalAlpha = Math.max(0, 1 - q / 1.1); for (const [w, c] of [[5, '#10142a'], [3, STAR]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - s, y + s * 0.75); g.quadraticCurveTo(x - s * 0.62, y + s * 0.45, x - s * 0.58, y - s * 0.1); g.quadraticCurveTo(x - s * 0.5, y - s * 0.9, x, y - s * 0.95); g.quadraticCurveTo(x + s * 0.5, y - s * 0.9, x + s * 0.58, y - s * 0.1); g.quadraticCurveTo(x + s * 0.62, y + s * 0.45, x + s, y + s * 0.75); g.closePath(); g.stroke(); } }
    g.restore(); return;
  }
  if (p.rim) { rimPrint(x, y, k); return; } // 缺口's (BACKLOG 328)
  if (p.cross) { // 袖里刀's (BACKLOG 292): two hair-thin cuts crossing, drawn one after the other, thinner and longer as they go
    const u = 1 - k; g.save(); g.lineCap = 'butt';
    for (const [i, s] of [1, -1].entries()) { const q = clamp((u - i * 0.12) / 0.12, 0, 1), L = 26 + 16 * u; if (q <= 0) continue; const X = x - s * L, Y = y - L * 0.8; g.globalAlpha = Math.min(1, k * 2.2); for (const [w, c] of [[4, '#10142a'], [u < 0.4 ? 2 : 1, STAR]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + 2 * s * L * q, Y + 1.6 * L * q); g.stroke(); } }
    g.restore(); return;
  }
  if (p.hole) { // 冷枪's (BACKLOG 212): a shot right through: a black hole ringed in white, the line it went on
    const f = p.face, L = Math.round(34 + (1 - k) * 40), a = Math.min(1, k * 2), D = '#10142a', ring = (r: number, c: string): void => { px(x - r, y - Math.round(r * 0.6), r * 2, Math.round(r * 1.2), c); px(x - Math.round(r * 0.6), y - r, Math.round(r * 1.2), r * 2, c); };
    g.save(); g.globalAlpha = 0.7 * a; px(f > 0 ? x : x - L, y - 2, L, 4, D); px(f > 0 ? x : x - L, y - 1, L, 2, STAR); px(f > 0 ? x - 20 : x, y, 20, 1, STAR); g.globalAlpha = a;
    ring(11, D); ring(9, STAR); ring(6, D); ring(4, '#000000'); for (const [u, v] of [[-14, -10], [12, -12], [-12, 10], [14, 9]] as const) { px(x + u - 1, y + v - 1, 4, 4, D); px(x + u, y + v, 2, 2, STAR); } g.restore(); return;
  }
  g.save(); g.translate(x, y); g.scale(p.face, 1); g.rotate(p.tilt ?? -0.5); g.globalAlpha = k;
  px(-r, -1, r * 2, 2, STAR); g.globalAlpha = 0.4 * k; px(-r - 2, -2, r * 2 + 4, 4, STAR); g.restore(); g.globalAlpha = 1;
}

/** A 剑圣 wave: 裂空波 a white-gold arc as tall as a person; 剑气斩 by weapon (巨剑 wide, 太刀 needle, 光剑 beam, 双刀 two lines). */
export function drawSaintWave(p: WaveProj, sx: number): boolean {
  if (!p.look) return false;
  const b = p.big ?? 1; g.save(); g.translate(sx, Math.round(p.y)); g.scale(p.face * b, b); g.translate(0, Math.round(p.y - p.z) - Math.round(p.y)); g.lineCap = 'round'; // grows from the ground (skill range, BACKLOG 67)
  if (p.look === 'tall') {
    // about as tall as the hero: from the ground to ~44 px up (the hit reaches `top`)
    const cy = p.z - 22;
    g.strokeStyle = 'rgba(255,246,216,.35)'; g.lineWidth = 9; g.beginPath(); g.ellipse(-10, cy, 12, 22, 0, -1.3, 1.3); g.stroke();
    g.strokeStyle = STAR; g.lineWidth = 4; g.beginPath(); g.ellipse(-10, cy, 12, 21, 0, -1.25, 1.25); g.stroke();
    g.strokeStyle = '#ffe9b0'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(-11, cy, 11, 19, 0, -1.15, 1.15); g.stroke();
  } else if (p.look === 'wide') {
    // 巨剑's 剑气斩 (BACKLOG 93): about as tall as a person, broad and slow, a thick white-gold crescent with a glow
    const cy = -22;
    g.strokeStyle = 'rgba(255,246,216,.3)'; g.lineWidth = 12; g.beginPath(); g.ellipse(-12, cy, 14, 24, 0, -1.3, 1.3); g.stroke();
    g.strokeStyle = STAR; g.lineWidth = 6; g.beginPath(); g.ellipse(-12, cy, 13, 23, 0, -1.25, 1.25); g.stroke();
    g.strokeStyle = '#ffe9b0'; g.lineWidth = 2; g.beginPath(); g.ellipse(-14, cy, 11, 21, 0, -1.15, 1.15); g.stroke();
  } else if (p.look === 'needle') {
    // 太刀's 剑气斩: a very thin line, the fastest and farthest
    g.globalAlpha = 0.2; px(-70, -4, 72, 8, STAR); g.globalAlpha = 0.45; px(-70, -2, 72, 4, STAR); g.globalAlpha = 1; px(-70, -0.5, 72, 1.5, STAR); px(-26, -1, 28, 2, STAR); px(1, -1.5, 3, 3, STAR);
  } else if (p.look === 'beam') {
    // 光剑's 剑气斩 and 拔刀术: a straight white-gold beam with a long fading tail
    g.globalAlpha = 0.25; px(-90, -4, 94, 8, STAR); g.globalAlpha = 0.6; px(-90, -2, 94, 4, STAR); g.globalAlpha = 1; px(-60, -1, 66, 2, '#ffe9b0'); px(4, -2, 3, 4, STAR);
  } else {
    // 'line', 剑气斩 (BACKLOG 87, docs/ART.md): a straight white-gold line skimming the ground, thickest at its head (BACKLOG 241)
    g.globalAlpha = 0.2; px(-52, -8, 52, 15, '#ffe9b0'); g.globalAlpha = 0.45; px(-42, -5, 45, 10, STAR); g.globalAlpha = 0.6; px(-54, -1, 30, 2, STAR); g.globalAlpha = 1; px(-30, -3, 34, 5, STAR); px(1, -5, 4, 9, STAR); px(5, -2, 3, 3, STAR); // two px wider (BACKLOG 273)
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
