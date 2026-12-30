// More of what 你的影子's copied skills look like (BACKLOG 183, docs/ART.md 特效·影子学招), so that each one reads as the
// hero's own: 裂空波's tall standing crescent over the strip it hits, 轮斩's four weapons (one after another through the
// wind-up, all at once in the blow), the straight line 拔刀术 leaves and the scattered ink 饮血突进 leaves, and what stands up
// out of each of 灵阵师's circles as it goes off. All night ink with a cold cyan edge, never the hero's white-gold. Looks only:
// what hits, and when, is logic/boss.ts and the warnings on the floor.
import type { BossAttack, WeaponId } from '../logic/data';
import { ROOM } from '../logic/consts';
import { wellZone } from '../logic/pluck';
import { moveOf } from '../logic/shadowCopy';
import { game, W } from '../logic/state';
import type { Mark, Mon } from '../logic/types';
import { clamp } from '../logic/util';
import { drawTo, ell, g, px, setShades, setTint, tintColor } from './gfx';
import { saintSword } from './saint';
import { GUN_BURST, gunFalls, gunLine, runTrail } from './shadowGuns';
import { fangTrail, KNIFE_BURST, knifeFalls, knifeLine } from './shadowKnives';
import { STAFF_BURST, staffFalls, staffLine, wolfTrail } from './shadowStaffs';

export const INK = '#0b0d18', SMOKE = '#2b3050', CYAN = '#5fd0e0', CYAN_L = '#a8eef6';

/** The hero's colours as shades of ink, light ones a little paler: hair, coat, belt and blade can still be told apart. */
const shades = new Map<string, string>();
export function ink(c: string): string {
  let out = shades.get(c); if (out) return out;
  const n = parseInt(c.slice(1), 16), k = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
  out = `rgb(${Math.round(12 + k * 58)},${Math.round(15 + k * 70)},${Math.round(35 + k * 98)})`;
  shades.set(c, out); return out;
}

/** 光剑's blade of light is a blade of ink here, as long as the hero's, with a cold bright heart: saintSword alone draws only the 短剑 in it (playtest 183). */
const LIGHT = 30;
export function shape(w: WeaponId): void { if (w === 'light') { px(0, -1.2, 6, 2.4, '#4a3020'); px(6, -3, 2, 6, '#b08d57'); px(8, -2.5, LIGHT - 8, 5, '#4a5068'); } else saintSword(w); }
/** The four weapons as painted, one small picture for each size and edge (a status outline draws them nine times over a frame). */
const pics = new Map<string, HTMLCanvasElement>();
/** Room in a picture before the hilt and either side of the blade, px. */
export const PAD = 12, SIDE = 46;
function picture(w: WeaponId, k: number, edge: string, flat: boolean): HTMLCanvasElement {
  const key = `${w} ${k} ${edge} ${flat}`; let c = pics.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = Math.ceil(44 * k) + PAD * 2; c.height = SIDE * 2; const o = c.getContext('2d')!, was = tintColor();
  o.translate(PAD, SIDE); o.scale(k, k);
  drawTo(o, () => {
    setTint(edge); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.save(); g.translate(dx * 1.2 / k, dy * 1.2 / k); shape(w); g.restore(); }
    setTint(null); if (!flat) { setShades(ink); shape(w); setShades(null); if (w === 'light') px(9, -0.5, LIGHT - 11, 1, CYAN_L); }
  });
  setTint(was); pics.set(key, c); return c; // kept once it is whole (BACKLOG 186)
}
/** One of 剑圣's four weapons in ink, pointing along `a` from HUB, its hilt OUT px off it (clear of the hollow in the chest), `k` times the hero's, `edge` round it. In a status outline's pass it is part of the silhouette (docs/PILLARS.md 状态提示). */
function inkWeapon(w: WeaponId, a: number, k: number, edge: string): void {
  const outer = tintColor(), sm = g.imageSmoothingEnabled; g.save(); g.translate(0, HUB); g.rotate(a); g.imageSmoothingEnabled = false; g.drawImage(picture(w, k, outer ?? edge, !!outer), OUT - PAD, -SIDE); g.restore(); g.imageSmoothingEnabled = sm;
}

/** 轮斩's four: which, the angle it comes from (0 ahead, π behind, up negative) and the one it ends on, its size. Ahead they end inside 112 px, behind inside 90 (its box). */
export const WHEEL: readonly { w: WeaponId; from: number; to: number; k: number; back: boolean }[] = [
  { w: 'great', from: -1, to: 0.3, k: 2, back: false }, { w: 'tachi', from: Math.PI + 1, to: Math.PI - 0.25, k: 1.8, back: true },
  { w: 'dual', from: 0.38, to: -0.4, k: 2.4, back: false }, { w: 'light', from: Math.PI - 0.4, to: Math.PI + 0.45, k: 2.1, back: true },
];
/** The height of the middle they turn about, and how far off it the hilts are. */
export const HUB = -38, OUT = 26;
/** The wind-up, `k` 0 to 1: each weapon in turn flashes out where its cut will start and stays, its edge gone dim, as the next one does. */
export function wheelWind(k: number): void { WHEEL.forEach((q, i) => { const u = k * 4 - i; if (u > 0) inkWeapon(q.w, q.from, q.k, u < 1 || i === 3 ? CYAN_L : '#3a4678'); }); }
/** The blow, `k` 0 to 1 of its first moment: four straight cuts at once, two ahead and two behind. */
export function wheelCut(k: number): void { for (const q of WHEEL) inkWeapon(q.w, q.from + (q.to - q.from) * k, q.k, CYAN_L); }
/** The short sweep of ink after each, behind everyone (drawRifts): in the shadow's own layer it covered a hero a little farther in (playtest 183). */
export function wheelSweep(k: number, box: readonly number[]): void {
  for (const q of WHEEL) {
    const d = q.to < q.from ? -1 : 1, a = q.from + (q.to - q.from) * k, r = (q.back ? -box[0] : box[1]) - 1;
    const fan = (in0: number, span: number, c: string): void => { g.fillStyle = c; g.beginPath(); g.arc(0, HUB, r, a, a - d * span, d > 0); g.lineTo(Math.cos(a) * in0, HUB + Math.sin(a) * in0); g.closePath(); g.fill(); };
    fan(40, 0.75, SMOKE); fan(52, 0.6, INK);
    g.strokeStyle = CYAN; g.lineWidth = 1.5; g.beginPath(); g.arc(0, HUB, r, a, a - d * 0.6, d > 0); g.stroke();
  }
}

/** Behind a charge, facing right, `gone` px run: 拔刀术 a dead straight thin line all the way back, 饮血突进 ink scattered in drops. */
export function dashTrail(mv: string, gone: number, fade: number): void {
  g.save(); const a = g.globalAlpha * fade;
  if (mv === 'twinRun') { g.globalAlpha = a; runTrail(gone); }
  else if (mv === 'iceWolf') { g.globalAlpha = a; wolfTrail(gone); }
  else if (mv === 'fang') { g.globalAlpha = a; fangTrail(gone); }
  else if (mv === 'draw') {
    const x0 = -gone, x1 = 40;
    g.globalAlpha = a * 0.55; g.fillStyle = SMOKE; g.beginPath(); g.moveTo(x0, -58); g.lineTo(x1, -65); g.lineTo(x1, -51); g.closePath(); g.fill();
    g.globalAlpha = a; px(x0, -60, x1 - x0, 5, INK); px(x0, -59, x1 - x0, 3, CYAN); px(x0 + gone * 0.4, -58, x1 - x0 - gone * 0.4, 1, CYAN_L);
  } else for (let i = 0; i < 26; i++) {
    const back = 14 + i * 7 + (i * 37 % 11); if (back > gone + 14) break;
    const u = back / 200, y = -8 - (i * 53 % 74) + u * 16, r = (6.5 - (i * 29 % 4)) * (1 - u * 0.55);
    g.globalAlpha = a * (1 - u * 0.7); for (const [d, c] of [[1.2, '#5a6aa8'], [0, INK]] as const) { g.fillStyle = c; g.beginPath(); g.arc(-back, y, r * 0.75 + d, -Math.PI / 2, Math.PI / 2); g.lineTo(-back - r * 3 - d * 2, y - r * 0.4); g.closePath(); g.fill(); } // a drop flung forward, its tail behind
  }
  g.restore();
}

/** Behind everyone. 轮斩's sweeps; 裂空波: over the strip that hits (drawn as before), a crescent as tall as the shadow standing on it, from the sword to the wall. */
export function drawRifts(cam: number): void {
  for (const e of W.ents) if (e.kind === 'boss' && e.copies && !e.dead) {
    for (const b of e.echo?.on ? [e, e.echo.g] : [e]) { const h = STANDS[b.mv], A = h && b.state === 'act' ? moveOf(b, b.mv) : undefined; if (A) moon(b, A, cam, h); else { sweep(b, cam); gunLine(b, cam); staffLine(b, cam); knifeLine(b, cam); } }
  }
}
/** 轮斩's ink on the floor layer while its blow is out, and thinning just after. */
function sweep(b: Mon, cam: number): void {
  const A = b.mv === 'wheel' ? moveOf(b, 'wheel') : undefined, a = b.state === 'act' ? 1 : b.state === 'recover' ? 1 - b.st / AFTER : 0; if (!A?.box || a <= 0) return;
  g.save(); g.globalAlpha *= a; g.translate(b.x - cam, b.y); g.scale(b.face, 1); wheelSweep(b.state === 'act' ? clamp(b.st / (A.hitAt ?? 0.05), 0.25, 1) : 1, A.box); g.restore();
}
/** How long a swing's ink thins after the blow (s). */
export const AFTER = 0.18;
/** How tall it stands: 裂空波 as tall as the shadow, 剑气斩 half that. */
export const MOON = 112;
const STANDS: Record<string, number> = { rift: MOON, slash: 60 };
/** Where the crescent of `b`'s 裂空波 or 剑气斩 is, `st` s into it: it leaves the sword's tip and reaches the wall as the strip goes out. */
export function moonX(b: { x: number; cdir: number; st: number }, A: BossAttack): number {
  const x0 = b.x + b.cdir * 40, wall = b.cdir > 0 ? ROOM.w : 0; return x0 + (wall - x0) * clamp(b.st / (A.active ?? 1), 0, 1);
}
function moon(b: Mon, A: BossAttack, cam: number, tall: number): void {
  const h = tall / 2, x = moonX(b, A) - cam, d = b.cdir, a = g.globalAlpha;
  g.save(); g.translate(x, b.y - h); g.scale(d, 1);
  const shape = (back: number): void => { g.beginPath(); g.moveTo(-26 - back, -h); g.quadraticCurveTo(30 - back, 0, -26 - back, h); g.quadraticCurveTo(-4 - back, 0, -26 - back, -h); g.closePath(); };
  for (let i = 3; i >= 1; i--) { g.globalAlpha = a * (0.5 - i * 0.12); g.fillStyle = SMOKE; shape(i * 14); g.fill(); }
  g.globalAlpha = a; g.fillStyle = INK; shape(0); g.fill(); g.strokeStyle = CYAN; g.lineWidth = 1.5; shape(0); g.stroke();
  g.strokeStyle = CYAN_L; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-26, -h); g.quadraticCurveTo(30, 0, -26, h); g.stroke();
  g.restore();
}

/** The circles' spots seen last frame, and those that went off (the pale shadow is gone the very step its last one does, so the spots are remembered here). */
let seen: { m: Mark; k: string; r: number }[] = [];
const out: { m: Mark; k: string; r: number; at: number }[] = [];
/** Wells (引力井, BACKLOG 270) about to shut, last frame, and where. */
let wells = new Map<Mon, Mark>();
/** How long a burst stands (s). */
const STAND = 0.5;
/** The bursts standing now (tests). */
export const burstsOut = (): readonly { k: string; at: number }[] => out;
/** On the floor, behind the actors: what each of 灵阵师's circles (and the 枪手's, BACKLOG 225, the 魔法师's, 270, the 刺客's, 304) sends up where it goes off, and what comes down on it before. */
export function drawInkBursts(cam: number): void {
  const now: typeof seen = [], t = game.atime, shutting: typeof wells = new Map();
  for (const e of W.ents) if (e.kind === 'boss' && e.copies) for (const b of e.echo ? [e, e.echo.g] : [e]) if (b.mv === 'gravity') { staffFalls(b, cam); const D = moveOf(b, b.mv)!.drag!, z = wellZone(b, D); if (z && b.state === 'act' && b.st > D.time - 0.2) shutting.set(b, { x: z.x, y: z.y, at: 0, done: true }); } else if (burstOf(b.mv) && (b.state === 'wind' || b.state === 'act')) { gunFalls(b, cam); staffFalls(b, cam); knifeFalls(b, cam); for (const m of b.mk) if (!m.done) now.push({ m, k: b.mv, r: moveOf(b, b.mv)?.radius ?? 0 }); }
  for (const s of seen) if (s.m.done) out.push({ ...s, at: t });
  for (const [b, m] of wells) if (!shutting.has(b) && b.state === 'recover') out.push({ m, k: 'gravity', r: 50, at: t });
  wells = shutting; seen = now;
  for (let i = out.length - 1; i >= 0; i--) { const age = t - out[i].at; if (age > STAND || age < 0) out.splice(i, 1); }
  for (const q of out) { g.save(); g.translate(Math.round(q.m.x - cam), Math.round(q.m.y)); burstOf(q.k)!(q.r, (t - q.at) / STAND); g.restore(); }
}
/** Ink filled, the cold edge round it. */
export function inked(path: () => void, fill = INK): void { g.lineJoin = 'round'; g.beginPath(); path(); g.closePath(); g.strokeStyle = CYAN; g.lineWidth = 2.5; g.stroke(); g.fillStyle = fill; g.fill(); }
const up = (u: number): number => Math.min(1, u * 5) * (1 - Math.max(0, u - 0.6) / 0.4);
const burstOf = (k: string): ((r: number, u: number) => void) | undefined => BURST[k] ?? GUN_BURST[k] ?? STAFF_BURST[k] ?? KNIFE_BURST[k];
/** By skill: `r` the circle's radius, `u` 0 to 1 of its time. */
const BURST: Record<string, (r: number, u: number) => void> = {
  // 冰: spikes standing up out of the floor, the tallest in the middle, each with a lit side
  iceCircle: (r, u) => { for (const [x, h, w] of [[-0.8, 18, 6], [0.82, 20, 6], [-0.45, 34, 8], [0.48, 38, 8], [0, 52, 10]] as const) { const X = x * r, H = h * up(u), tip = X + x * 14; inked(() => { g.moveTo(X - w, 2); g.lineTo(tip, -H); g.lineTo(X + w, 2); }); g.fillStyle = SMOKE; g.beginPath(); g.moveTo(X, 2); g.lineTo(tip, -H); g.lineTo(X - w * 0.7, 2); g.closePath(); g.fill(); } },
  // 炎: tongues of ink licking up and curling over, no lamp orange
  fireCircle: (r, u) => { const t = u * 9; for (const [x, h] of [[-1, 28], [1, 32], [0, 48]] as const) { const X = x * r * 0.95, H = h * up(u), s = Math.sin(t + x * 5) * 5; inked(() => { g.moveTo(X - 9, 2); g.quadraticCurveTo(X - 13, -H * 0.45, X - 2 + s, -H * 0.62); g.quadraticCurveTo(X + 1 + s, -H * 0.8, X + 6 + s, -H); g.quadraticCurveTo(X + 7, -H * 0.6, X + 11, -H * 0.35); g.quadraticCurveTo(X + 12, -4, X + 8, 2); }); ell(X, -H * 0.24, 5, H * 0.2, '#46527e'); } },
  // 瘟: bubbles swelling out of the floor, rising, one after another bursting
  plagueCircle: (r, u) => { [[-0.6, 7], [0.55, 8], [-0.15, 11], [0.25, 6], [-0.85, 5], [0.85, 5]].forEach(([x, s], i) => { const v = clamp(u * 1.5 - i * 0.08, 0, 1); if (v <= 0) return; const X = x * r, y = -4 - v * (20 + s * 2.4), R = s * Math.min(1, v * 3); if (v > 0.8) { g.strokeStyle = CYAN; g.lineWidth = 1; for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3, q = R + (v - 0.8) * 20; g.beginPath(); g.moveTo(X + Math.cos(a) * q, y + Math.sin(a) * q); g.lineTo(X + Math.cos(a) * (q + 3), y + Math.sin(a) * (q + 3)); g.stroke(); } return; } ell(X, y, R + 1.25, R + 1.25, CYAN); ell(X, y, R, R, INK); ell(X - R * 0.35, y - R * 0.35, R * 0.3, R * 0.25, CYAN_L); }); },
  // 镇魂: a great sword driven down into the floor, point first, the hilt left standing
  requiem: (_r, u) => { const y = -90 * Math.max(0, 1 - u * 7), a = 1 - Math.max(0, u - 0.65) / 0.35; g.globalAlpha *= a; inked(() => { g.moveTo(-6, y - 50); g.lineTo(6, y - 50); g.lineTo(6, y - 6); g.lineTo(0, y + 4); g.lineTo(-6, y - 6); }); px(-1, y - 48, 2, 42, SMOKE); inked(() => { g.rect(-15, y - 55, 30, 5); }); inked(() => { g.rect(-2.5, y - 70, 5, 15); }); ell(0, y - 72, 4, 4, CYAN); ell(0, y - 72, 2.75, 2.75, INK); },
};
