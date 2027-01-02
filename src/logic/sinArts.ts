// A 惩戒骑士's three of chapter two (BACKLOG 331, SPEC M11 9., docs/CLASS.md 惩戒骑士). 焚罪: the sword into the floor, and a fire comes up under everybody near who has something against him, higher and
// fiercer the more there is; whoever has nothing stays as he is. 威压: one boot down; the small ones stand and shake (恐惧, logic/afflict.ts). 处刑: over his head, held there, and down: heavier for each
// 罪状 (the hit's `sin`, logic/combat.ts), and whoever it fells fills the box a little (`fells`, logic/sins.ts). Numbers: `burnSin`, `dread`, `verdict` in data/skills.json. The drawing: render/sinArts.ts.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { stoke } from './afflict';
import { boxHit, hitTarget } from './combat';
import { dbgPush, dust, shake } from './fx';
import { bigOf } from './pace';
import { statusOf } from './status';
import { countSins } from './sins'; import { sentenceSpec } from './sentence';
import { clamp, rnd } from './util';
import { inEllipse } from './zones';
import type { SkillSpec } from './data';
import type { Hero, Mon } from './types';

type SinFire = NonNullable<SkillSpec['sinFire']>;
/** One fire: under whom, where it came up, of how many 罪状, when. */
export interface Flame { m: Mon; x: number; y: number; n: number; at: number }
/** s one is seen. */
export const FLAME = 0.6;
/** 威压's wave and 处刑's cut in the floor: where, how far, when. */
export interface Mark { x: number; y: number; face: number; r: number; at: number }
const S = { flames: [] as Flame[], wave: null as Mark | null, cut: null as Mark | null, lit: 0, cast: -1 };
/** A new run, another room, another branch: nothing of them is left. */
export function resetSinArts(): void { Object.assign(S, { flames: [], wave: null, cut: null, lit: 0, cast: -1 }); }
export const flamesNow = (): readonly Flame[] => S.flames;
export const waveNow = (): Mark | null => S.wave;
export const cutNow = (): Mark | null => S.cut;

/** How much fiercer 焚罪 is, blow and burn, on somebody with `n` against him. */
export const flameK = (K: SinFire, n: number): number => 1 + K.more * Math.max(0, n - 1);

/** s into 处刑 the blade is up, and so long from one notch of it lit to the next. */
const UP = 0.16, NOTCH = 0.06;
/** Whoever 处刑 would strike now with the most against him: how many that is. */
function facing(h: Hero): number {
  const b = h.move?.hits?.[0]; if (!b) return 0; let n = 0; for (const m of W.ents) if (!m.dead && !inert(m.kind) && m.state !== 'spawn' && boxHit(h, b.box, m)) n = Math.max(n, countSins(m)); return n;
}
/** How many notches of the blade are lit, 处刑 held over his head (the drawing). */
export const notches = (h: Hero): number => (h.state === 'move' && h.mkey === 'verdict' && S.cast === h.cast ? S.lit : 0);

/** Each step of a move of his, `t` s in. */
export function sinStep(h: Hero, d: object, t: number): void {
  const K = (d as SkillSpec).sinFire;
  if (K && t >= K.t && !h.hitDone.has(-1)) { h.hitDone.add(-1); burnSins(h, K); }
  if (h.mkey !== 'verdict') return; if (S.cast !== h.cast) Object.assign(S, { cast: h.cast, lit: 0 });
  const hit = h.move?.hits?.[0]; if (hit && t >= UP && t < hit.t) S.lit = Math.min(facing(h), 1 + Math.floor((t - UP) / NOTCH));
}
function burnSins(h: Hero, K: SinFire): void {
  const big = bigOf(h), rx = K.r * big, z = { x: h.x, y: h.y, rx, ry: rx * K.yScale }, key = h.mkey!; dbgPush(h.x - rx, h.x + rx, h.y, z.ry, 0, K.top * big, 0, 0.25); let any = false;
  for (const m of [...W.ents]) {
    if (m.dead || m.remove || inert(m.kind) || m.state === 'spawn' || statusOf(m) === 'inv' || m.z >= K.top * big || !inEllipse(z, clamp(h.x, m.x - m.w / 2, m.x + m.w / 2), m.y)) continue;
    const n = countSins(m); if (!n && !sentenceSpec()) continue; /* 宣判 (BACKLOG 336): it takes everybody */ const k = flameK(K, n); any = true; S.flames.push({ m, x: m.x, y: m.y, n, at: game.atime });
    if (hitTarget(h, m, { ...K.hit, mult: (K.hit.mult ?? 1) * k }, h.x, key, h.cast) && !m.dead) stoke(m, k, key);
  }
  S.flames = S.flames.filter((q) => game.atime - q.at < FLAME); dust(h.x + h.face * 16, h.y, 5); shake(any ? 4 : 1); sfx(any ? 'sinFire' : 'maulDown');
}
/** 威压 as the boot comes down: a slow dark wave, `r` px. */
export function dreadFx(h: Hero, r: number): void { S.wave = { x: h.x + h.face * 10, y: h.y, face: h.face, r, at: game.atime }; shake(6); dust(h.x + h.face * 10, h.y, 10); sfx('dread'); }
/** 处刑 as it lands. */
export function verdictFx(h: Hero): void {
  const far = h.move?.hits?.[0].box[1] ?? 0; S.cut = { x: h.x + h.face * 18, y: h.y, face: h.face, r: far - 18, at: game.atime }; sfx('verdict'); dust(h.x + h.face * far * 0.7, h.y, 8);
  for (let i = 0; i < 12; i++) W.parts.push({ t: 'spark', x: h.x + h.face * rnd(24, far), y: h.y, z: 2, vx: rnd(-30, 30), vz: rnd(60, 190), life: 0.35, max: 0.35, size: i % 3 ? 2 : 3, col: i % 2 ? '#fff6d8' : '#7d92c4', g: 420 });
}
