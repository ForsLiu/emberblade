// The 通用防具套 that change 弧光斩 and 挑天斩 (BACKLOG 132, SPEC M5 6. and 套装总表, docs/CLASS.md 剑士的通用防具套):
// - 黄铜 (弧光斩): 3 件 the wave flies × `range` and reaches × `depth` off its row; 5 件 it goes out as a fan of `fan.n`
//   waves (the middle one as before, the others drifting `drift` px off the row per px flown), each × `fan.mult`, each
//   bursting at the first enemy it hits (`fan.burst`, around that spot) and ending there. With 光剑 in hand the waves carry
//   its 百分比掉血 (logic/blade.ts fireWave), the bursts do not.
// - 晨曦 (挑天斩): 3 件 its hit reaches forward × `reach`; 5 件 it is a pillar `pillar.at` px ahead: for `pull.time` s the
//   enemies around it are dragged to its edge (an elite part way, a boss not at all) while it rises, then it strikes once
//   (heavy: it interrupts a wind-up by the interrupt rules; a large boss is only pushed back, logic/combat.ts).
// On a 枪手 (BACKLOG 211) 黄铜 changes 散弹 (its reach and depth; 5 件 three balls, the same bursts) and 晨曦 上踢 (the same as 挑天斩).
// These are the skill itself (改技能本身的): its key, 剑域's swords, 统领's 亡灵版本, 饮血, 连斩心得 as usual; 技能范围
// grows them. Cooldowns (2 件) go through sets.ts skillCd. Every number comes from data/sets.json.
import { inert } from './consts';
import { game, W, sfx } from './state';
import { rangeK } from './pace';
import { statusOf } from './status';
import { tierOf } from './afflict';
import { skillBonus } from './sets';
import type { Box, Burst, Fan, MeleeHit, MoveSpec, Pillar, WaveSpec } from './data';
import type { Hero, Mon } from './types';

/** Skill `k`'s 黄铜 5 件 fan while it works, else null. */
export const fanOf = (k: string | null | undefined): Fan | null => (k ? (skillBonus(k).fan as Fan | undefined) ?? null : null);
/** Skill `k`'s 晨曦 5 件 pillar while it works, else null. */
export const pillarOf = (k: string | null | undefined): Pillar | null => (k ? (skillBonus(k).pillar as Pillar | undefined) ?? null : null);

/** A move made into the pillar (挑天斩's own move with 晨曦 5 件): `pil` marks it. */
export type PillarMove = MoveSpec & { pil?: true };
/** Whether `d` is a pillar move. */
export const isPillar = (d: MoveSpec | null | undefined): boolean => !!(d as PillarMove | null)?.pil;

/**
 * Skill `key`'s own move as 黄铜 3 件 and 晨曦 3、5 件 change it (logic/setMoves.ts setMove, before 技能范围): the wave's
 * reach and depth, the hits' forward reach; the pillar takes the place of the hits (and of the step forward: it stands
 * where it rises), its hit `rise` s in, the move as long as before. 技能范围 widens the pillar around the same spot (`at` px
 * ahead, BACKLOG 138: scaling the spot too put it past a boss standing close, who is never dragged): the box is laid out
 * so that startMove's × 技能范围 lands it there.
 */
export function formMove(key: string, d: MoveSpec): MoveSpec {
  const b = skillBonus(key), rg = b.range as number | undefined, dp = b.depth as number | undefined, rc = b.reach as number | undefined, p = b.pillar as Pillar | undefined;
  if ((rg || dp) && d.wave) d = { ...d, wave: { ...d.wave, range: d.wave.range * (rg ?? 1), depth: (d.wave.depth ?? WAVE_DEPTH) * (dp ?? 1) } };
  // a 枪手's (BACKLOG 211): 快枪's bullets fly farther (灰烬); 散弹 reaches farther and wider (黄铜), and with the fan goes out as balls
  if (rg && d.shots) d = { ...d, shots: d.shots.map((s) => ({ ...s, range: s.range * rg })) };
  if ((rg || dp) && d.hits) d = { ...d, hits: d.hits.map((h) => ({ ...h, box: [h.box[0], h.box[1] * (rg ?? 1), h.box[2] * (dp ?? 1), h.box[3], h.box[4]] as Box })) };
  const f = b.fan as Fan | undefined; if (f?.speed && d.hits?.length) d = { ...d, hits: undefined, shots: ballsOf(f, d.hits[0], dp) };
  if (rc && d.hits) d = { ...d, hits: d.hits.map((h) => ({ ...h, box: [h.box[0], h.box[1] * rc, h.box[2], h.box[3], h.box[4]] as Box })) };
  if (p && d.hits?.length) {
    const h0 = d.hits[0], k = rangeK(key), box: Box = [p.at / k - p.w / 2 - (p.back ?? 0), p.at / k + p.w / 2, p.depth, 0, p.top];
    d = { ...d, lunge: undefined, hits: [{ t: p.rise, box, mult: p.mult, knock: h0.knock, lift: p.lift, stun: p.stun, stop: h0.stop, heavy: p.heavy, /* 盾击's (BACKLOG 327) */ ...(h0.gift ? { gift: h0.gift } : {}), ...(h0.punish ? { punish: h0.punish } : {}), ...(h0.daze ? { daze: h0.daze } : {}) }], pil: true } as PillarMove;
  }
  return d;
}
/** One of 散弹's balls (BACKLOG 211): a bullet that drifts `vy` px/s off the row, bursts at the first it strikes and keeps the rule of `close`. */
export type BallSpec = WaveSpec & { vy: number; burst: Burst; close?: NonNullable<MeleeHit['close']> };
/** 散弹's blow `h` as 黄铜 5 件 sends it: `n` balls as far and as high as it reached, each × `mult`, `depth` × `dp` off its row; the middle one first. */
export function ballsOf(f: Fan, h: MeleeHit, dp = 1): BallSpec[] {
  const sp = f.speed ?? 0, mid = (f.n - 1) / 2;
  return Array.from({ length: f.n }, (_, i) => i - mid).sort((a, b) => Math.abs(a) - Math.abs(b)).map((o) => ({ t: h.t, speed: sp, range: h.box[1], depth: (f.depth ?? WAVE_DEPTH) * dp, top: h.box[4], mult: (h.mult ?? 1) * f.mult, knock: h.knock, stun: h.stun, stop: o ? 0 : h.stop, vy: o * f.drift * sp, burst: f.burst, ...(h.close ? { close: h.close } : {}) }));
}
/** A hero wave's depth when its data has none (logic/projectiles.ts waveDepth for a `wave`). */
export const WAVE_DEPTH = 18;

/** One wave of a fan: its numbers, and how it drifts off its row (px/s); `burst` at its first enemy. */
export interface FanWave { w: WaveSpec; vy: number; burst: Burst; /** not the skill's own one in the middle */ extra?: true }
/**
 * The waves skill `k` sends from wave `w` (logic/blade.ts slashWaves: the fight and the skill info read the same): with
 * 黄铜 5 件 the fan, else null (one wave as before).
 */
export function fanWaves(k: string, w: WaveSpec): FanWave[] | null {
  const f = fanOf(k); if (!f) return null;
  const out: FanWave[] = [];
  for (let i = 0; i < f.n; i++) { const o = i - (f.n - 1) / 2; out.push({ w: { ...w, mult: (w.mult ?? 1) * f.mult }, vy: o * f.drift * w.speed, burst: f.burst, ...(i === Math.floor((f.n - 1) / 2) ? {} : { extra: true as const }) }); }
  return out;
}

/** Enemies the pillar drags: living, fighting, not invincible. */
const fighting = (m: Mon): boolean => !m.dead && !m.remove && !inert(m.kind) && m.state !== 'spawn' && statusOf(m) !== 'inv';
/** How far `m` is dragged: a mob all the way, an elite × `elite`, a boss × `boss` (a 修炼场 post by its size; the trial post not at all). */
function pullK(m: Mon, p: Pillar): number { if (m.kind === 'dummy') return 0; const t = tierOf(m); return t === 'boss' ? p.pull.boss : t === 'elite' ? p.pull.elite : 1; }
/** How far off the pillar's row a dragged enemy may land (px, looks: well inside its depth). */
const SPREAD = 6;

/** The pillar now: its cast, where it stands (x, y), its size at the move's range, when it began and struck, who it drags. */
const P = { cast: -1, endAt: Infinity, x: 0, y: 0, w: 0, depth: 0, top: 0, range: 0, rangeD: 0, rise: 0, at: -Infinity, hitAt: -Infinity, struck: false,
  dragged: [] as { m: Mon; fx: number; fy: number; tx: number; ty: number; k: number }[] };
/** Bursts (looks: render/setForms.ts): where and when (game time), how big. */
const B: { x: number; y: number; z: number; r: number; at: number }[] = [];

/** A new run, the 修炼场's 一键复位, a branch change: no pillar, no bursts. */
export function resetForms(): void { Object.assign(P, { cast: -1, endAt: Infinity, at: -Infinity, hitAt: -Infinity, struck: false, dragged: [] }); B.length = 0; }

/** Per step of the hero's move `t` s in (logic/setMoves.ts setMoveStep): a pillar move rises and drags. */
export function pillarStep(h: Hero, t: number): void {
  const p = pillarOf(h.mkey); if (!p || !isPillar(h.move)) return;
  const big = rangeK(h.mkey);
  if (P.cast !== h.cast) {
    const x = h.x + h.face * p.at, hw = (p.w / 2) * big; // the spot stays, the pillar widens (see formMove)
    Object.assign(P, { cast: h.cast, endAt: Infinity, x, y: h.y, w: p.w * big, depth: p.depth * big, top: p.top * big, range: p.pull.range * big, rangeD: p.pull.depth * big, rise: p.rise, at: game.atime, hitAt: -Infinity, struck: false });
    P.dragged = W.ents.filter((m) => fighting(m) && Math.abs(m.x - x) <= P.range && Math.abs(m.y - h.y) <= P.rangeD).map((m) => {
      const dx = m.x - x, dy = m.y - h.y;
      return { m, fx: m.x, fy: m.y, tx: Math.abs(dx) > hw ? x + Math.sign(dx) * hw : m.x, ty: h.y + Math.sign(dy) * Math.min(SPREAD, Math.abs(dy)), k: pullK(m, p) };
    });
    sfx('skill');
  }
  const e = Math.min(1, t / p.pull.time), ease = 1 - (1 - e) * (1 - e);
  for (const d of P.dragged) { if (d.m.dead || d.k <= 0 || P.struck) continue; d.m.x = d.fx + (d.tx - d.fx) * d.k * ease; d.m.y = d.fy + (d.ty - d.fy) * d.k * ease; d.m.vx = 0; d.m.vy = 0; }
  if (!P.struck && t >= p.rise) { P.struck = true; P.hitAt = game.atime; sfx('heavy'); }
}
/** How long the pillar fades once its move ends or is cancelled (looks, s; playtest 132: it no longer snaps off). */
export const PILLAR_FADE = 0.2;
/** Each step (logic/setMoves.ts setTick): the moment the pillar's move ends or is cancelled, it starts to fade. */
export function formsTick(): void {
  const h = W.hero;
  if (P.cast >= 0 && P.endAt === Infinity && !(h && P.cast === h.cast && isPillar(h.move))) P.endAt = game.atime;
}
/** What render/setForms.ts draws and the tests read: the pillar of the move now, or fading after it (`fade` 1 → 0); null when none. */
export function pillarNow(): { x: number; y: number; w: number; depth: number; top: number; range: number; rangeD: number; rise: number; at: number; hitAt: number; fade: number } | null {
  if (P.cast < 0) return null;
  const fade = P.endAt === Infinity ? 1 : 1 - (game.atime - P.endAt) / PILLAR_FADE; if (fade <= 0) return null;
  return { x: P.x, y: P.y, w: P.w, depth: P.depth, top: P.top, range: P.range, rangeD: P.rangeD, rise: P.rise, at: P.at, hitAt: P.hitAt, fade: Math.min(1, fade) };
}
/** The enemies the pillar drags (tests): each one and how far toward the edge (1 all the way). */
export const draggedNow = (): { m: Mon; k: number }[] => P.dragged.map((d) => ({ m: d.m, k: d.k }));

/** A burst happened (logic/projectiles.ts): for the looks. */
export function noteBurst(x: number, y: number, z: number, r: number): void { B.push({ x, y, z, r, at: game.atime }); if (B.length > 24) B.shift(); }
/** The bursts to draw (looks), the last `life` s. */
export const burstsNow = (life: number): { x: number; y: number; z: number; r: number; age: number }[] =>
  B.map((b) => ({ x: b.x, y: b.y, z: b.z, r: b.r, age: game.atime - b.at })).filter((b) => b.age >= 0 && b.age < life);
