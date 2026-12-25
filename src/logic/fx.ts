// Feel and feedback: hit-stop, shake, banners, floating numbers, particles, hitbox recording.
import { keptWeapon } from './saintGear';
import { game, W, dbg } from './state';
import { clamp, rnd, irnd } from './util';
import { noData, type MobKind, type MonKind } from './consts';
import type { Box, Flaw, MeleeHit } from './data';
import type { Facing, Mon, NumKind, Pos } from './types';
import { gashNow, mergeInto, merges, mergeSrc } from './numMerge';

/** Hit-stop: freezes the simulation for t seconds (the longest request wins). */
export const stop = (t: number): void => { game.freeze = Math.max(game.freeze, t); };
export const shake = (m: number): void => { game.shake = Math.max(game.shake, m); };

export function dbgPush(lo: number, hi: number, y: number, depth: number, z0: number, z1: number, team: number, life: number): void {
  if (!game.showBoxes) return;
  dbg.boxes.push({ lo, hi, y, depth, z0, z1, team, life, max: life }); if (dbg.boxes.length > 90) dbg.boxes.shift();
}
export function dbgBox(a: Facing & { team: number }, box: Box, life?: number): void {
  const f = a.face, lo = f > 0 ? a.x + box[0] : a.x - box[1], hi = f > 0 ? a.x + box[1] : a.x - box[0];
  dbgPush(lo, hi, a.y, box[2], a.z + box[3], a.z + box[4], a.team, life || 0.15);
}

export function banner(t: string, boss = false): void { game.banner = { text: t, t: 0, ...(boss ? { boss } : {}) }; }
/** A line at the top of the screen; none from 你的影子 kneeling on (BACKLOG 171): the result lists what was picked up. */
export function msg(t: string, c?: string): void { if (game.choice) return; game.msgs.push({ text: t, col: c || '#efe6d8', t: 0 }); if (game.msgs.length > 4) game.msgs.shift(); }

export function addNum(o: Pos & { h?: number }, v: string | number, kind: NumKind, col?: string): void {
  // 破绽's 重创 (BACKLOG 145): its own number, never merged (render/numLook.ts draws it larger, held, with its gash)
  const gash = typeof v === 'number' && merges(kind) && gashNow();
  // 合并的数字 (BACKLOG 126): a hit from a many-hit source adds to its last number on this enemy
  const src = !gash && typeof v === 'number' && merges(kind) ? mergeSrc() : null;
  if (src && mergeInto(W.nums, o, v as number, kind, src, game.atime, W.D.view.mergeGap)) return;
  let k = 0; for (const n of W.nums) if (n.ref === o && n.t < 0.3) k++;
  // "打断！" over a 重创 just dealt on the same one steps `brkUp` px above it (docs/ART.md 重创), not into the usual stack
  const g = kind === 'brk' ? W.nums.find((n) => n.ref === o && n.gash && n.t < 0.3) : undefined;
  const z = g ? g.z + (W.D.epics.flaw as Flaw).num.brkUp : o.z + (o.h || 20) + (k % 5) * 9;
  W.nums.push({ x: o.x + rnd(-8, 8), y: o.y, z, v: String(v), kind, t: 0, ref: o, ...(col ? { col } : {}), ...(src ? { src, n: 1, at: game.atime } : {}), ...(gash ? { gash: true as const } : {}) }); if (W.nums.length > 70) W.nums.shift();
}
/** Short text over the hero ("冷却中"), at most every 0.6 s. */
export function note(t: string): void { if (game.time - game.lastNote < 0.6) return; game.lastNote = game.time; addNum(W.hero!, t, 'note'); }

export function burst(x: number, y: number, z: number, n: number, col: string, spd: number, life: number, size: number): void {
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), s = rnd(spd * 0.4, spd); W.parts.push({ t: 'spark', x, y, z, vx: Math.cos(a) * s, vy: 0, vz: Math.sin(a) * s + 30, life, max: life, size, col, g: 220 }); }
}
export function dust(x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) W.parts.push({ t: 'dust', x: x + rnd(-8, 8), y, z: 1, vx: rnd(-40, 40), vz: rnd(5, 25), life: 0.45, max: 0.45, size: rnd(2, 4), col: '#5d4e57' });
}
export function arcFx(x: number, y: number, z: number, face: number, r: number, a0: number, a1: number, col: string, life?: number, w?: number): void {
  W.parts.push({ t: 'arc', x, y, z, face, r, a0, a1, col, life: life || 0.16, max: life || 0.16, w: w || 4 });
}
/** Sword trail angles [from, to] per move. */
const ARC: Record<string, [number, number]> = { atk1: [-1.5, 0.9], atk2: [1.2, -1.0], atk3: [-2.1, 1.3], dash: [-0.3, 0.3], air: [-0.7, 1.7], A: [1.5, -1.8] };
export function slashFx(e: Facing, k: string | null, h: MeleeHit | undefined): void {
  const a = ARC[k as string]; if (!a || !h || !h.box) return;
  const r = Math.max(18, (h.box[1] - h.box[0]) * 0.6);
  arcFx(e.x + e.face * 6, e.y, e.z + 22, e.face, r, a[0], a[1], (k === 'atk3' || k === 'rise') ? '#ffcf8a' : '#dff0ff', k === 'atk3' ? 0.2 : 0.15, k === 'atk3' ? 5 : 4);
  if (e === W.hero) keptShadow(e, r, a);
}
/** The faint ivory of the shadow a weapon put away leaves on the slashes (白冠 3 件, docs/ART.md: looks only). */
const SHADE = '#9c927e';
/**
 * 白冠 3 件 (BACKLOG 137, docs/ART.md 套装和史诗的特效): while the weapon put away keeps its mark, each slash of the hero
 * carries its shadow beside the one in hand: 巨剑's wide arc, 太刀's thin line, 双刀's crossing pair, 光剑's light blade.
 */
function keptShadow(e: Facing, r: number, a: [number, number]): void {
  const w = keptWeapon(), x = e.x + e.face * 6, z = e.z + 22; if (!w) return;
  if (w === 'great') arcFx(x, e.y, z, e.face, r * 1.3, a[0] - 0.2, a[1] + 0.2, SHADE, 0.22, 8);
  else if (w === 'tachi') arcFx(x, e.y, z + 2, e.face, r * 1.15, a[0], a[1], SHADE, 0.2, 1);
  else if (w === 'dual') { arcFx(x, e.y, z, e.face, r * 0.9, a[1], a[0], SHADE, 0.18, 2); arcFx(x, e.y, z, e.face, r * 0.8, a[0] * 0.6, a[1] * 0.6, SHADE, 0.18, 2); }
  else arcFx(x, e.y, z, e.face, r * 1.1, a[0], a[1], '#e8dcb8', 0.2, 2);
}
export function dissolve(e: Mon): void {
  const n = e.kind === 'boss' ? 40 : 14;
  for (let i = 0; i < n; i++) W.parts.push({ t: 'ember', x: e.x + rnd(-e.w / 2, e.w / 2), y: e.y, z: rnd(0, e.h), vx: rnd(-15, 15), vz: rnd(20, 70), life: rnd(0.5, 1.1), max: 1.1, size: 2, col: ['#ff7a2a', '#ffb347', '#b26bff'][irnd(0, 2)] });
}

export function updateParts(dt: number): void {
  for (const p of W.parts) {
    p.life -= dt;
    if (p.t === 'arc' || p.t === 'crack' || p.t === 'pillar' || p.t === 'streak' || p.t === 'gash' || p.t === 'beam') continue;
    if (p.t === 'ringfx') { p.r += p.vr * dt; continue; }
    p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; p.z += (p.vz || 0) * dt;
    if (p.g) { const fl = p.fl ?? 0; p.vz -= p.g * dt; if (p.z < fl) { p.z = fl; p.vz *= -0.3; p.vx *= 0.6; } }
    if (p.t === 'smoke') p.size += dt * 8;
  }
  W.parts = W.parts.filter((p) => p.life > 0);
  if (W.parts.length > 420) W.parts.splice(0, W.parts.length - 420);
}
export function updateNums(dt: number): void { for (const n of W.nums) n.t += dt; W.nums = W.nums.filter((n) => n.t < 0.95); }

/**
 * How high a flying monster (data `fly`, 夜蝠, BACKLOG 106) is drawn above its ground spot: the full height while it flies,
 * on the floor while knocked down, rising as it gets up, sinking as it falls. Drawing and effects only: every hit check
 * treats it as a ground monster (SPEC M4 4.).
 */
export function flyLift(e: { kind: MonKind | 'hero'; state: string; st: number }): number {
  if (e.kind === 'hero' || e.kind === 'boss' || noData(e.kind)) return 0;
  const f = W.D.monsters[e.kind as MobKind].fly ?? 0;
  if (!f || e.state === 'down') return 0;
  if (e.state === 'getup') return f * clamp(e.st / 0.3, 0, 1);
  if (e.state === 'dead') return f * clamp(1 - e.st / 0.4, 0, 1);
  return f;
}

/** docs/ART.md 石像鬼: stone chips knocked off a hit, grey grit falling to the floor. */
export function stoneChips(e: Mon): void {
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'spark', x: e.x + rnd(-e.w / 3, e.w / 3), y: e.y, z: e.z + rnd(e.h * 0.3, e.h * 0.8), vx: rnd(-60, 60), vz: rnd(40, 110), life: rnd(0.5, 0.8), max: 0.8, size: irnd(1, 2) + 1, col: ['#6a6870', '#8a8890', '#4e4c56'][irnd(0, 2)], g: 520 });
}
