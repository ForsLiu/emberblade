// 元素轮转 (BACKLOG 262, SPEC M9 三个觉醒, docs/CLASS.md 元素师的觉醒技): 元素师's 觉醒技 on the shared frame (logic/awake.ts). While it is on:
// - each of his 元素 skills leaves an orb of its colour round him, for `life` s, as many as there are;
// - one of another colour than the last sends every orb of another colour than its own out at whoever is about, one each, over again from the
//   nearest if there are more of them (nobody about: they stay), and goes on `cd` × its cooldown itself;
// - an orb leaves its mark and sets reactions off; so do 大飞弹 and every skill that is no 元素 skill, in the colour his 飞弹 carry (logic/reaction.ts);
// - a 完美格挡 answers with an orb of each colour, at whoever struck.
// Pressed again: 元素天灾. Ice, thunder and fire come down by turns on everyone in the picture, each wave a cast of its own for the reactions; every
// `per` orbs about him as he calls it are one wave more, and all of them go into it. He stands through the first three; the rest fall while he goes on.
// The state over: his orbs are gone. Numbers: data/skills.json `cycle`.
import { game, W, sfx } from './state';
import { VW } from './consts';
import { fxRandom } from './rng';
import { burst, dust, shake } from './fx';
import { awakeNow, recordReact, type Awake } from './awake';
import { isSkillKey, skillSpec } from './branch';
import { strikeSpots } from './choice';
import { hitTarget } from './combat';
import { foe, striking } from './machines';
import { mergedFrom } from './numMerge';
import { rangeK } from './pace';
import { dyeNow, markOf, MARKS, PUT, type Mark } from './reaction';
import { stormOnWall } from './elementGear';
import type { SkillKey, SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type Cycle = NonNullable<NonNullable<SkillSpec['awaken']>['cycle']>;
export type StormSpec = NonNullable<NonNullable<SkillSpec['unleash']>['storm']>;
export interface Orb { mark: Mark; left: number; /** s since it was left */ t: number }
/** An orb on its way to `m`: from (`x`, `y`, `z`), there at `T`; below 0, `t` waits its turn. `id`: the cast its reactions count under, `cast`: the hero's move that sent it. */
export interface Thrown { mark: Mark; m: Mon; x: number; y: number; z: number; t: number; T: number; id: number; cast: number; seed: number }
/** A 元素天灾: `n` waves, `i` of them down; `t`: s since it was let loose (below 0: still in his hands). */
export interface Storm { R: StormSpec; k: SkillKey; n: number; i: number; t: number; cast: number; /** where everyone stood whom the last wave struck, `top` their heads (the lightning) */ on: { x: number; y: number; top: number }[] }
/** The colours of its waves, by turns. */
const ORDER: readonly Mark[] = ['ice', 'thunder', 'fire'];
export const waveMark = (i: number): Mark => ORDER[i % ORDER.length];

const S = { state: null as Awake | null, orbs: [] as Orb[], last: null as Mark | null, out: [] as Thrown[], storm: null as Storm | null, id: 0 };
/** A new run, 一键复位, another branch or class. (`id` goes on: a number is never used twice.) */
export function resetOrbs(): void { Object.assign(S, { state: null, orbs: [], last: null, out: [], storm: null }); }
/** A new room: what was in the air stays in the last one, the orbs about him come along. */
export function orbsLeave(): void { S.out = []; S.storm = null; }

/** The state's data while it is on, else null. */
export const cycleNow = (): Cycle | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.cycle ?? null : null; };
export const orbsNow = (): readonly Orb[] => S.orbs;
export const thrownNow = (): readonly Thrown[] => S.out;
export const stormNow = (): Storm | null => S.storm;
/** The colour of the last 元素 skill (the bots). */
export const lastMark = (): Mark | null => (cycleNow() ? (S.state === awakeNow() ? S.last : dyeNow()?.mark ?? null) : null);
/** The mark of `k` if it is one of his own 元素 skills. */
const ownMark = (k: string): Mark | null => (isSkillKey(k) && skillSpec(k)?.school === skillSpec(awakeNow()?.key ?? '')?.school ? markOf(k) : null);
/** Skill `k` is of another colour than the last: it would go on the short cooldown now (its key is lit: render/hud.ts). */
export const cycleFor = (k: string): boolean => { const m = cycleNow() && ownMark(k), l = lastMark(); return !!m && !!l && m !== l; };
/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const cycleCd = (k: string): number => (cycleFor(k) ? cycleNow()!.cd : 1);
/** A blow of `key`, a skill that is no 元素 skill, takes the colour of his 飞弹 now, and sets reactions off in it. */
export const borrowed = (key: string): Mark | null => (cycleNow() && isSkillKey(key) && !markOf(key) && !skillSpec(key)?.awaken ? dyeNow()?.mark ?? null : null);

/** Each wave and each volley counts as a cast of its own. */
const newId = (): number => -1e6 - ++S.id;
const far = (a: { x: number; y: number }, m: Mon): number => Math.hypot(Math.max(0, Math.abs(m.x - a.x) - m.w / 2), m.y - a.y);
const about = (h: { x: number; y: number }, C: Cycle): Mon[] => W.ents.filter((m) => foe(m) && far(h, m) <= C.range * rangeK(S.state!.key)).sort((a, b) => far(h, a) - far(h, b));
/** Where the `i`th of `n` orbs is about him, from his feet: nine to a ring, the next ring farther out. */
export function orbAt(i: number, n: number): { x: number; y: number; z: number } {
  const ring = Math.floor(i / 9), on = Math.min(9, n - ring * 9), q = game.atime * (ring % 2 ? -2.2 : 2.6) + ((i % 9) / on) * Math.PI * 2; return { x: Math.cos(q) * (19 + 9 * ring), y: Math.sin(q) * (6 + 3 * ring), z: 19 + Math.sin(q * 2 + ring) * 2 };
}
/** `l` go out at `to`, one each and over again; one cast for them all. */
function send(h: Hero, l: { mark: Mark; at: { x: number; y: number; z: number } }[], to: Mon[], C: Cycle, cast: number): void {
  const id = newId(), k = rangeK(S.state!.key);
  l.forEach((o, i) => { const m = to[i % to.length]; S.out.push({ mark: o.mark, m, x: h.x + o.at.x, y: h.y + o.at.y, z: h.z + o.at.z, t: -i * C.gap, T: C.fly * (0.5 + 0.5 * Math.min(1, far(h, m) / (C.range * k))), id, cast, seed: i }); }); sfx('orbs');
}
/** The hero used skill `k` (logic/hero.ts; its cooldown is set). */
export function cycleReact(h: Hero, k: SkillKey): void {
  const C = cycleNow(); if (!C || skillSpec(k)?.awaken) return; const mark = ownMark(k); if (!mark) { if (borrowed(k)) recordReact(k); return; }
  recordReact(k); const go = cycleFor(k) ? S.orbs.filter((o) => o.mark !== mark) : [], to = go.length ? about(h, C) : [];
  if (to.length) { send(h, S.orbs.flatMap((o, i) => (o.mark !== mark ? [{ mark: o.mark, at: orbAt(i, S.orbs.length) }] : [])), to, C, h.cast); S.orbs = S.orbs.filter((o) => o.mark === mark); }
  S.orbs.push({ mark, left: C.life, t: 0 }); S.last = mark;
}
/** A 完美格挡 stopped a hit from `by` (combat.hitTarget): one of each colour at it. Nobody known (a bullet's): none. */
export function cycleGuard(by: Attacker): void {
  const C = cycleNow(), h = W.hero, m = by as Mon; if (!C || !h || !S.state || !W.ents.includes(m) || !foe(m)) return;
  send(h, MARKS.map((mark, i) => ({ mark, at: { x: h.face * (6 + i * 4), y: (i - 1) * 5, z: 26 + (i % 2) * 8 } })), [m], C, -1 /* no move of his: the last one's may be 元素天灾 */); recordReact('guard');
}

/** How many waves 元素天灾 comes to with `n` orbs about him. */
export const stormWaves = (R: StormSpec, n = S.orbs.length): number => R.waves + Math.floor(n / R.per);
/** The 解放 is pressed, its move `cast` has begun (logic/hero.ts): every orb goes into it. */
export function stormCall(k: SkillKey, cast: number): void { const R = skillSpec(k)?.unleash?.storm; if (!R) return; S.storm = { R, k, n: stormWaves(R), i: 0, t: -1, cast, on: [] }; S.orbs = []; }
/** Each step of a move of his: his hands come down, it is loose. */
export function stormMove(h: Hero): void { const q = S.storm; if (q && q.t < 0 && h.cast === q.cast && h.mt >= q.R.t) { q.t = 0; shake(3); sfx('storm'); } }
/** When wave `i` strikes, s after it was let loose. */
export const waveAt = (q: Storm, i: number): number => q.R.fall + i * q.R.every;
const onScreen = (x: number): boolean => x >= game.camX && x <= game.camX + VW;
function wave(h: Hero, q: Storm, i: number): void {
  const k = waveMark(i), mark = { k, id: newId() }; shake(5); game.flashT = Math.max(game.flashT, k === 'thunder' ? 0.12 : 0.05); sfx(k === 'ice' ? 'hail' : k === 'thunder' ? 'strike' : 'boom');
  q.on = W.ents.filter((m) => foe(m) && onScreen(m.x)).map((m) => ({ x: m.x, y: m.y, top: m.z + m.h }));
  mergedFrom('storm', () => { for (const m of [...W.ents]) if (foe(m) && onScreen(m.x)) hitTarget(h, m, { ...q.R.hit, status: PUT[k], mark }, h.x, q.k, q.cast); });
  stormOnWall(k, q.cast); // 天气房 5 件 (BACKLOG 266)
  if (game.choice) strikeSpots((s) => onScreen(s.x), { cast: q.cast, key: q.k });
}

/** Each step, whatever the hero is at (logic/hero.ts). */
export function cycleTick(h: Hero, dt: number): void {
  const a = awakeNow(), C = cycleNow(), q = S.storm; if (h.dead) { resetOrbs(); return; }
  if (C && S.state !== a) { Object.assign(S, { state: a, orbs: [], last: dyeNow()?.mark ?? null }); open(h); }
  else if (!C && S.orbs.length) { S.orbs.forEach((o, i) => gone(h, o, i)); S.orbs = []; }
  if (S.orbs.length) { S.orbs.forEach((o, i) => { o.t += dt; o.left -= dt; if (o.left <= 1e-9) gone(h, o, i); }); S.orbs = S.orbs.filter((o) => o.left > 1e-9); }
  if (q) {
    if (q.t < 0) { if (h.cast !== q.cast || h.state !== 'move') S.storm = null; } // taken out of his hands before it was loose
    else { q.t += dt; while (q.i < q.n && q.t >= waveAt(q, q.i) - 1e-9) wave(h, q, q.i++); if (q.t > waveAt(q, q.n - 1) + LINGER) S.storm = null; }
  }
  fly(h, dt);
}
/** How long the last wave is still seen, s (the drawing). */
export const LINGER = 0.4;
/** Those on their way: there, each strikes; whom it was after fallen, on to the nearest; nobody left, it goes out. */
function fly(h: Hero, dt: number): void {
  if (!S.out.length) return; const C = S.state && skillSpec(S.state.key)?.awaken?.cycle; if (!C) { S.out = []; return; }
  for (const o of S.out) {
    if (!foe(o.m)) { const at = thrownAt(o), m = about(at, C)[0]; if (!m) { o.T = -Infinity; continue; } Object.assign(o, { m, x: at.x, y: at.y, z: at.z, t: Math.min(o.t, 0), T: C.fly * 0.5 }); }
    o.t += dt;
  }
  const due = S.out.filter((o) => o.t >= o.T - 1e-9 && o.T > 0); S.out = S.out.filter((o) => o.T > 0 && o.t < o.T - 1e-9);
  for (const o of due) {
    const x0 = o.x, col = COL[o.mark]; if (!foe(o.m)) continue;
    burst(o.m.x, o.m.y, o.m.z + o.m.h * 0.5, 11, col, 150, 0.32, 3); W.parts.push({ t: 'ringfx', x: o.m.x, y: o.m.y, z: 0, r: 4, vr: 120, life: 0.16, max: 0.16, col });
    striking(() => mergedFrom('orbs', () => hitTarget(h, o.m, { ...C.hit, status: PUT[o.mark], mark: { k: o.mark, id: o.id } }, x0, S.state!.key, o.cast)));
  }
}
/** Where an orb on its way is now: over in an arc, a little off to its own side. */
export function thrownAt(o: Thrown, back = 0): { x: number; y: number; z: number } {
  const u = Math.max(0, Math.min(1, (o.t - back) / o.T)), v = u * u * (3 - 2 * u), s = o.seed % 2 ? 1 : -1; return { x: o.x + (o.m.x - o.x) * v, y: o.y + (o.m.y - o.y) * v + s * 7 * Math.sin(u * Math.PI), z: o.z + (o.m.z + o.m.h * 0.5 - o.z) * v + (16 + 5 * (o.seed % 3)) * Math.sin(u * Math.PI) };
}

const COL: Record<Mark, string> = { fire: '#ff8a2a', ice: '#bcd7ff', thunder: '#e6d98a' };
/** Looks only: the fx stream, so they never change a seeded run. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);
/** Three colours well up out of the staff and round him. */
function open(h: Hero): void { sfx('cycle'); dust(h.x, h.y, 6); MARKS.forEach((k, i) => { W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 4 + i * 6, vr: 90, life: 0.3, max: 0.3, col: COL[k] }); for (let j = 0; j < 14; j++) { const q = (j / 14) * 2.2 + (i * Math.PI * 2) / 3; W.parts.push({ t: 'spark', x: h.x + Math.cos(q) * 16, y: h.y + Math.sin(q) * 5, z: h.z + 2 + j * 3, vx: -Math.sin(q) * 60, vz: rnd(60, 130), life: 0.55, max: 0.55, size: 4, col: COL[k], g: 120 }); } }); /* a strand of each, winding up */ }
/** An orb's time is up. */
function gone(h: Hero, o: Orb, i: number): void { const p = orbAt(i, S.orbs.length); burst(h.x + p.x, h.y + p.y, h.z + p.z, 3, COL[o.mark], 40, 0.25, 1); }
