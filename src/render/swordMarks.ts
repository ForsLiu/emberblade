// What a move of the 剑士 leaves about him besides its light (BACKLOG 238, 239, docs/ART.md 动作卡): dirt thrown up, blood
// flicked off the blade, sparks along 炎魂阵's stroke, 饮血突进's long band, the crack 血星坠's blow runs out to its star, and
// the blood that climbs the blade. All counted from the move's own clock: nothing here asks for a random number.
import { skillSpec } from '../logic/branch';
import { chargeNow } from '../logic/draw';
import { heroWeapon } from '../logic/saint';
import { ASH_OUT, setFxOf } from '../logic/setMoves';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { g, px } from './gfx';
import { swordAt } from './swordCards';
import { swordLen } from './swordArm';
import { clockOf, keyAt, lineOf, type Line } from './swordPose';

const DIRT = '#8a7a78', DIRT_DK = '#5d4e57', GHOST = '#bcd7ff', GOLD = '#ffe9b0', BLOOD = '#b3202a', LIT = '#e04a52', NIGHT = '#20141a', POISON = '#b6e04a', STAR = '#fff6d8', ASH = '#efe3c8', FIRE = ['#ff8a2a', '#ffb347'] as const;
/** 0 to 1, the same for one speck of one cast. */
const spot = (h: Hero, i: number): number => ((i * 37 + h.cast * 11) % 10) / 10;

/** `n` specks thrown from (x0, 0) `t` s ago, gone after 0.24 s; `vx` of the i-th. */
function specks(h: Hero, t: number, n: number, x0: number, vx: (i: number) => number): void {
  const q = t / 0.24; if (q <= 0 || q >= 1) return; const a = g.globalAlpha; g.globalAlpha = a * (1 - q);
  for (let i = 0; i < n; i++) { const up = 34 + spot(h, i) * 50, s = i % 3 ? 2 : 1; px(x0 + vx(i) * t, -Math.max(0, up * t - 190 * t * t) - 1, s, s, i % 2 ? DIRT : DIRT_DK); }
  g.globalAlpha = a;
}
/** 巨剑 (BACKLOG 240): chips of stone at every blow, thrown on to the front edge by the 重劈; sparks behind the point dragged along the floor. */
function stone(h: Hero, L: Line, t: number): void {
  if (h.z > 0 || L.w !== 'great' || h.mkey === 'wheel') return;
  for (const s of L.strokes) if (s.kind === 'swing') specks(h, t - s.at, h.mkey === 'atk3' ? 14 : 6, 40, (i) => (h.mkey === 'atk3' ? 10 + i * 9 : (-20 + i * 14) * 1.3));
  if (h.mkey !== 'atk2') return; const to = L.strokes[0]?.at ?? 0, a = g.globalAlpha;
  for (let i = 0; i < 8; i++) { const born = to * (0.25 + 0.6 * i / 8), q = (t - born) / 0.14; if (q < 0 || q >= 1) continue; const { tip } = swordAt(keyAt(L, born, null), L.r, swordLen('great')); g.globalAlpha = a * (1 - q); px(tip[0] - q * 9 - spot(h, i) * 4, Math.min(12, Math.max(-3, tip[1])) - Math.sin(q * Math.PI) * 6, i % 2 ? 2 : 1, 1, FIRE[i % 2]); }
  g.globalAlpha = a;
}
/** 太刀 clicks home: a star of white gold at the mouth of the sheath. */
function click(L: Line, t: number): void {
  if (L.home === undefined || L.w !== 'tachi') return; const q = (t - L.home) / 0.12; if (q < 0 || q >= 1) return;
  const a = g.globalAlpha, r = Math.round(6 * (1 - q)); g.globalAlpha = a * (1 - q * q); px(-r, -15, r * 2 + 1, 1, STAR); px(0, -15 - r, 1, r * 2 + 1, STAR); px(-1, -16, 3, 3, STAR); g.globalAlpha = a;
}
/** Both ways from a 坠星斩; where a 重劈, a 裂骨斩, a 断头台 lands, where 冲刺斩 and 饮血突进 dig their feet in, along 挑天斩's scrape. */
function dirt(h: Hero, L: Line, t: number): void {
  if (h.z > 0) return; const s = L.strokes.at(-1), k = h.mkey; if (!s) return;
  if (k === 'atk3' || k === 'cleave' || k === 'guillotine') specks(h, t - s.at, 9, 44, (i) => (-26 + i * 9) * 1.4);
  else if (k === 'meteor') { specks(h, t - s.at, 9, 20, (i) => 24 + i * 12); specks(h, t - s.at, 9, -26, (i) => -24 - i * 12); }
  else if (k === 'dash' || k === 'bloodRush') specks(h, t - s.t1, 6, 14, (i) => 30 + i * 12);
  else if (k === 'rise') specks(h, t - s.t0 - 0.02, 8, 4, (i) => 20 + i * 14);
}
/** 瘟魂阵 (BACKLOG 273): what the hand pushes into the floor is squeezed out flat all round it. */
function press(h: Hero, L: Line, t: number): void {
  const at = L.keys.find((o) => o.hit >= 0)?.t ?? 0, q = (t - at) / 0.22; if (q <= 0 || q >= 1) return; const a = g.globalAlpha, r = 5 + 15 * (1 - (1 - q) ** 2); g.globalAlpha = a * (1 - q * q);
  g.strokeStyle = POISON; g.lineWidth = 2; g.beginPath(); g.ellipse(17, 0, r, r * 0.34, 0, 0, Math.PI * 2); g.stroke(); px(12, -2, 10, 3, POISON);
  for (let i = 0; i < 8; i++) { const u = i / 8 * Math.PI * 2 + spot(h, i); px(17 + Math.cos(u) * r * 1.15, Math.sin(u) * r * 0.4 - 7 * Math.sin(Math.PI * q) * spot(h, i + 3), 2, 2, i % 3 ? POISON : DIRT); } g.globalAlpha = a;
}
/** 裂骨斩 pulled out of the ground: a string of drops off the point. */
function drops(h: Hero, L: Line, t: number): void {
  const at = t - L.cancel, q = at / 0.16; if (h.mkey !== 'cleave' || q <= 0 || q >= 1) return;
  const { tip } = swordAt(keyAt(L, L.cancel, null), L.r, 30), a = g.globalAlpha; g.globalAlpha = a * (1 - q * q);
  for (let i = 0; i < 6; i++) { const u = at * (60 + i * 22); px(tip[0] - u, Math.min(-1, tip[1] - u * 1.1 + 260 * at * at), i % 3 ? 1 : 2, 2, i % 2 ? BLOOD : LIT); } g.globalAlpha = a;
}
/** 炎魂阵: small flames where the point has just been along the floor, and up after the last flick. */
function flames(L: Line, t: number): void {
  const s = L.strokes[0], a = g.globalAlpha;
  for (let i = 0; i <= 8; i++) {
    const born = s.t0 + (s.t1 - s.t0) * i / 8, age = t - born, q = age / 0.2; if (q < 0 || q >= 1) continue;
    const { tip } = swordAt(keyAt(L, born, null), L.r, 30), tall = Math.round(5 * Math.sin(Math.PI * (0.25 + 0.75 * q)));
    g.globalAlpha = a * (1 - q); px(tip[0] - 1, tip[1] - tall - age * 30, 2, tall + 1, FIRE[i % 2]); px(tip[0], tip[1] - tall - 2 - age * 30, 1, 2, FIRE[1]);
  }
  g.globalAlpha = a;
}
/** 饮血突进: a blood-red band as long as the way come, running out from behind him at the hip, thin at its tail. */
function band(h: Hero): void {
  const d = h.move!, lu = d.lunge; if (!lu) return; const way = lu[2] * clamp(h.mt - lu[0], 0, lu[1] - lu[0]), gone = clamp((h.mt - lu[1]) / 0.12, 0, 1); if (way < 2 || gone >= 1) return;
  const a = g.globalAlpha, from = way * gone;
  for (let x = Math.floor(from); x < way; x += 2) {
    const q = x / way, near = way - x, tall = Math.round(2 + 11 * q), y = -13 - tall / 2; // `near`: how far behind where he is
    g.globalAlpha = a * (0.3 + 0.5 * q) * (1 - gone); px(4 - near, y, 2, tall, BLOOD); if (q > 0.25) { g.globalAlpha = a * q * (1 - gone); px(4 - near, y, 2, 1, q > 0.7 ? STAR : LIT); px(4 - near, y + tall * 0.6, 2, 1, LIT); }
  }
  g.globalAlpha = a;
}
/** 血星坠: the blow on the floor runs out in a jagged crack to where the star came down. */
function crack(h: Hero, L: Line): void {
  const f = skillSpec('bloodStar')?.unleash?.fall, at = L.strokes[0].at, age = h.mt - at; if (!f || age < 0 || age > 0.5) return;
  const x0 = 34, end = x0 + (f.ahead - x0) * clamp(age / 0.08, 0, 1), a = g.globalAlpha; g.globalAlpha = a * (1 - clamp((age - 0.2) / 0.3, 0, 1));
  for (let x = x0; x < end; x += 3) { const y = Math.round(3 * Math.sin(x * 0.55) * Math.sin(x * 0.17 + 1)); px(x, y - 1, 4, 4, NIGHT); px(x, y, 3, 2, x % 2 ? BLOOD : LIT); } g.globalAlpha = a;
}
/** 坠星斩 (BACKLOG 241): the air torn in long streaks over him as he drops, longer the faster. */
function plunge(h: Hero, L: Line, t: number): void {
  const at = L.strokes[0]?.at ?? 0, q = clamp((t - at * 0.72) / (at * 0.28), 0, 1); if (h.z <= 0 || q <= 0) return; const a = g.globalAlpha;
  for (let i = 0; i < 9; i++) { const x = -20 + i * 6 + spot(h, i) * 4, n = Math.round((24 + 36 * spot(h, i + 3)) * q), y = -34 - spot(h, i + 5) * 16; g.globalAlpha = a * q; px(x, y - n * 0.5, 2, n * 0.5, STAR); g.globalAlpha = a * 0.6 * q; px(x, y - n, 1, n * 0.5, STAR); }
  g.globalAlpha = a;
}
/** 灰烬 5 件's last cut (BACKLOG 241): ash thrown all the way round, a grain and a longer flake by turns. */
function ashes(h: Hero, L: Line, t: number): void {
  const s = L.strokes[0], a = g.globalAlpha, R0 = (L.hits?.[0]?.[1] ?? 44) * ASH_OUT, v = (t - s.t0) / 0.26;
  if (v > 0 && v < 1) { // one broad arc of it right round him with the blade, a size over 旋刃's ring (BACKLOG 273)
    const go = Math.min(1, v * 2.2), from = Math.PI * 0.9, to = from - Math.PI * 1.9 * go, tail = Math.min(from, to + Math.PI * 1.5 * (1 - v * 0.5)); g.lineCap = 'butt';
    for (const [w, r, c, k] of [[9, -4, DIRT, 0.45], [5, -1, ASH, 0.75], [1.5, 2, STAR, 0.95]] as const) { g.globalAlpha = a * k * (1 - v * v); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, -16, R0 + r, (R0 + r) * 0.4, 0, tail, to, true); g.stroke(); }
  }
  const q = (t - s.at) / 0.3; g.globalAlpha = a; if (q <= 0 || q >= 1) return; g.globalAlpha = a * (1 - q);
  for (let i = 0; i < 28; i++) { const u = i / 28 * Math.PI * 2 + spot(h, i), r = R0 * 0.7 + 38 * q * (0.6 + spot(h, i + 4)); px(Math.cos(u) * r, -14 + Math.sin(u) * r * 0.42 - 9 * Math.sin(Math.PI * q) * spot(h, i + 2), i % 3 ? 2 : 3, i % 2 ? 1 : 2, i % 4 === 3 ? FIRE[0] : i % 4 ? ASH : DIRT); }
  g.globalAlpha = a;
}
/** 轮斩 (BACKLOG 241): the one done with flashes home at the back, the next out at the hip. */
function change(L: Line, t: number): void {
  const a = g.globalAlpha;
  L.strokes.forEach((s, i) => {
    if (!i || s.w === L.strokes[i - 1].w) return; const q = (t - s.t0 + 0.05) / 0.1; if (q <= 0 || q >= 1) return; const r = Math.round(5 * Math.sin(Math.PI * q));
    g.globalAlpha = a * 0.9; for (const [x, y] of [[-17, -38], [-15, -12]]) { px(x - r, y, r * 2 + 1, 1, STAR); px(x, y - r, 1, r * 2 + 1, STAR); px(x - 1, y - 1, 3, 3, GOLD); }
  });
  g.globalAlpha = a;
}
/** Behind the body (`far`) and before it, in the hero's own frame. */
export function drawMarks(h: Hero, far: boolean): void {
  const L = lineOf(h); if (!L) return; const t = clockOf(h, L), k = h.mkey;
  if (far) { if (k === 'bloodRush') band(h); if (k === 'bloodStar' && L.strokes.length) crack(h, L); return; }
  dirt(h, L, t); if (k === 'plagueCircle') press(h, L, t); stone(h, L, t); click(L, t); drops(h, L, t); if (k === 'fireCircle') flames(L, t);
  if (k === 'meteor' && L.lands !== undefined) plunge(h, L, t); if (k === 'wheel') change(L, t); if (k === 'spin' && setFxOf(h.move)?.kind === 'finish') ashes(h, L, t);
}

/** Light that climbs the blade to its point (BACKLOG 240): 裂空波 gathering, 镇魂斩's runes under the hand, 降灵 going into the sword: [from, there, gone, colour]. */
const CLIMB: Record<string, [number, number, number, string]> = { rift: [0.12, 0.27, 0.36, GOLD], requiem: [0.02, 0.12, 0.3, GHOST], possess: [0.15, 0.24, 0.35, GHOST] };
function climb(h: Hero, k: string): void {
  const [from, to, end, col] = CLIMB[k]; if (h.mt < from || h.mt > end) return;
  const q = clamp((h.mt - from) / (to - from), 0, 1), n = Math.round(26 * q), a = g.globalAlpha; g.globalAlpha = a * (1 - clamp((h.mt - to) / (end - to), 0, 1) ** 2);
  px(11, -2, n, 3, col); px(11 + Math.max(0, n - 5), -3, Math.min(5, n), 5, STAR); g.globalAlpha = a;
}
/** In the sword's own frame (render/heroSprite.ts `weapon`: the blade 11 to 37 px out): 鲜血链接's blood wiped along it, 血星's climbing it to the point. */
export function bladeBlood(h: Hero): void {
  if (h.state === 'charge' && heroWeapon() === 'light') { const n = Math.round(20 * (chargeNow()?.p ?? 0)), a = g.globalAlpha; g.globalAlpha = a * 0.8; px(8, -3, n, 5, GOLD); px(8 + Math.max(0, n - 3), -4, Math.min(3, n), 7, STAR); g.globalAlpha = a; return; } // 光剑's 拔刀术: the light climbs from the grip to the point
  if (h.state === 'move' && h.mkey && CLIMB[h.mkey]) { climb(h, h.mkey); return; }
  if (h.state !== 'move' || (h.mkey !== 'bloodLink' && h.mkey !== 'bloodStar')) return; const L = lineOf(h); if (!L || L.strokes.length) return;
  const [from, to, end] = h.mkey === 'bloodLink' ? [0.03, 0.09, 0.2] : [0.1, 0.32, 0.6]; if (h.mt < from || h.mt > end) return;
  const q = clamp((h.mt - from) / (to - from), 0, 1), n = Math.round(26 * q), a = g.globalAlpha; g.globalAlpha = a * (1 - clamp((h.mt - to) / (end - to), 0, 1) ** 2);
  px(11, -1, n, 2, BLOOD); px(11 + Math.max(0, n - 4), -2, Math.min(4, n), 3, LIT); if (q >= 1 && h.mkey === 'bloodStar') { px(35, -3, 5, 5, BLOOD); px(36, -2, 3, 3, LIT); px(37, -1, 1, 1, STAR); } g.globalAlpha = a;
}
