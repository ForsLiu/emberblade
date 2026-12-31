// 影分身 (BACKLOG 294, SPEC M10 总表, docs/CLASS.md 影舞者): his shadow gets up and stands where he stood. Small ones and elites near it walk to it and strike at it instead of him (logic/face.ts aimOf);
// a boss only looks round at it once. Nothing hurts it, it is in nobody's way. With each of his 普攻 it strikes the nearest to it. The numbers are the skill's `decoy`.
// And 影杀: at its moment a shadow gets up behind everybody near him who has their back to him (`kill`).
import { game, save, sfx, W } from './state';
import { inert } from './consts';
import { tierOf } from './afflict';
import { behind } from './back';
import { boxHit, hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { twinSpec } from './twinShade';
import { dbgPush, dust, shake } from './fx';
import { bigOf } from './pace';
import { strikable } from './props';
import { strikeSpots } from './choice';
import { alleyKill } from './ravenGear';
import { ENDINGS } from './endings';
import { inEllipse } from './zones';
import type { Box, HitSpec, MoveSpec } from './data';
import type { Attacker, Facing, Hero, Mon } from './types';

const KEY = 'decoy';
/** What it does with him: whose move, since when (game time). */
export interface Act { key: string; move: MoveSpec; cast: number; at: number }
export interface Decoy { x: number; y: number; z: number; w: number; h: number; face: number; left: number; born: number; /** whom it holds, for how long yet, s */ lured: Map<Mon, number>; act: Act | null; done: Set<number>; /** when somebody last struck at it, from which side */ hit: { at: number; dir: number } | null }
const S = { d: null as Decoy | null, gone: null as { x: number; y: number; face: number; at: number } | null };
export const decoyNow = (): Readonly<Decoy> | null => S.d;
/** The last one that is no more: where and when (the drawing). */
export const decoyGone = (): typeof S.gone => S.gone;
/** A new run, another room: none, no paper of it either. */
export function resetDecoy(): void { S.d = null; S.gone = null; K.last = null; }
const spec = () => W.D.skills[KEY].decoy!;
const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);

/** The moment of a move with `decoy`. */
export function decoyStep(e: Hero, d: MoveSpec, t: number): void {
  const D = d.decoy; if (!D || t < D.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  S.d = { x: e.x, y: e.y, z: 0, w: e.w, h: e.h, face: e.face, left: D.time, born: game.atime, lured: new Map(), act: null, done: new Set(), hit: null }; dust(e.x, e.y, 4); sfx('decoy'); lure();
}
/** Whoever has come near enough is its for as long as that kind is. */
function lure(): void {
  const s = S.d!, D = spec(); for (const m of W.ents) if (there(m) && !s.lured.has(m) && Math.abs(m.x - s.x) <= D.near) s.lured.set(m, D.hold[tierOf(m)]);
}
/** Each step (game time): it stands its time out, no longer than he does. */
export function decoyTick(h: Hero, dt: number): void {
  const s = S.d; if (!s) return; s.left -= dt;
  if (s.left <= 0 || h.dead) { S.gone = { x: s.x, y: s.y, face: s.face, at: game.atime }; S.d = null; sfx('decoyOff'); return; }
  for (const [m, left] of s.lured) s.lured.set(m, left - dt); lure();
}
/** `e` takes it for him. */
export const lured = (e: Mon): boolean => (S.d?.lured.get(e) ?? 0) > 0;
/** Whom `e` walks to and strikes at instead of the hero; null: the hero. A boss is not taken in. */
export const lureOf = (e: Mon): Readonly<Decoy> | null => (S.d && lured(e) && tierOf(e) !== 'boss' ? S.d : null);
/** Which way a boss looks round at it, empty-handed (null: it does not); what it starts is at the hero. */
export const glance = (e: Mon): number | null => (S.d && lured(e) && tierOf(e) === 'boss' ? (S.d.x >= e.x ? 1 : -1) : null);
/** An enemy's blow with that box goes through it: it bends as paper does. */
export function decoyStruck(a: Facing & { x: number; y: number; z: number }, box: Box): void {
  const s = S.d; if (!s) return; const lo = a.face > 0 ? a.x + box[0] : a.x - box[1], hi = a.face > 0 ? a.x + box[1] : a.x - box[0];
  if (s.x + s.w / 2 >= lo && s.x - s.w / 2 <= hi && Math.abs(s.y - a.y) <= box[2] && a.z + box[3] <= s.h) s.hit = { at: game.atime, dir: Math.sign(s.x - a.x) || 1 };
}

/** A shadow of his strikes `m` from where it stands: his blow, but not his hand's (it turns nobody round, takes nothing of the smoke). */
const SHADOW: Attacker = { team: 0 };
const ATK = new Set(['atk1', 'atk2', 'atk3']);
/** 普攻 under way: each of its blows once more, by the one standing there, on whoever is nearest to it. */
export function decoyFollows(e: Hero, d: MoveSpec, t: number): void {
  const s = S.d; if (!s || e !== W.hero || !e.mkey || !ATK.has(e.mkey)) return; const D = spec();
  if (s.act?.cast !== e.cast) { s.act = { key: e.mkey, move: d, cast: e.cast, at: game.atime }; s.done.clear(); }
  (d.hits ?? d.knives ?? []).forEach((b, i) => {
    if (t < b.t || s.done.has(i)) return; s.done.add(i);
    const m = W.ents.filter((q) => there(q) && strikable(q) && Math.abs(q.x - s.x) - q.w / 2 <= D.reach && Math.abs(q.y - s.y) <= D.depth).sort((a, c) => Math.abs(a.x - s.x) - Math.abs(c.x - s.x))[0]; if (!m) return;
    if (Math.abs(m.x - s.x) > 1) s.face = Math.sign(m.x - s.x); dbgPush(Math.min(s.x, m.x), Math.max(s.x, m.x), s.y, D.depth, 0, 50, 0, 0.08);
    hitTarget(SHADOW, m, { mult: (b.mult ?? 1) * D.k, light: true, still: true, stop: 0, shade: true }, s.x, KEY, e.cast);
  });
}
/** 影缚 (BACKLOG 297): it strikes with the rest of his moves as well, `k` × as hard, from where it stands, at whoever is nearest. */
export function decoyAlso(e: Hero, b: HitSpec & { box: Box }, k: number, /** him alone (锁链钩) */ one: Mon | null = null): void {
  const s = S.d; if (!s || !e.mkey || !e.move || ATK.has(e.mkey)) return; const near = W.ents.filter((q) => there(q) && strikable(q)).sort((a, c) => Math.abs(a.x - s.x) - Math.abs(c.x - s.x))[0];
  if (s.act?.cast !== e.cast) { s.act = { key: e.mkey, move: e.move, cast: e.cast, at: game.atime }; s.done.clear(); } if (near && Math.abs(near.x - s.x) > 1) s.face = Math.sign(near.x - s.x);
  mergedFrom(KEY, () => { for (const m of [...W.ents]) if ((!one || m === one) && there(m) && strikable(m) && boxHit(s, b.box, m)) hitTarget(SHADOW, m, { mult: (b.mult ?? 1) * k, light: true, still: true, stop: 0, shade: true }, s.x, KEY, e.cast); });
}
/** What the HUD tells of it: null: none stands. */
export const decoyHud = (): { left: number; of: number } | null => (save.cls === 'assassin' && S.d ? { left: S.d.left, of: spec().time } : null);

/** One of 影杀: whom, the way it faced; `back`: from behind. */
export interface Stab { m: Mon; x: number; y: number; face: number; back: boolean }
const K = { last: null as { at: number; cast: number; on: Stab[] } | null };
/** Whom 影杀 would strike now from where `h` stands: all with their backs to him, else the nearest. */
export function killFoes(h: Hero, S0: NonNullable<MoveSpec['kill']>, big: number): Stab[] {
  const z = { x: h.x, y: h.y, rx: S0.r * big, ry: S0.r * big * S0.yScale }, all = W.ents.filter((m) => there(m) && strikable(m) && inEllipse(z, m.x, m.y)), as = (m: Mon, back: boolean): Stab => ({ m, x: m.x, y: m.y, face: m.face, back });
  const on = all.filter((m) => !!twinSpec() /* 影缚 (BACKLOG 297): whichever way they face */ || (lured(m) && tierOf(m) !== 'boss') /* its eyes are on the 影分身 (BACKLOG 308) */ || behind(m, h)); if (on.length) return on.map((m) => as(m, true));
  const near = all.sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; return near ? [as(near, false)] : [];
}
/** The feet lit while his fist is still closing (the drawing): who it will be, as they stand now. */
export const killMarks = (h: Hero): { on: Stab[]; u: number } | null => { const S0 = h.state === 'move' ? h.move?.kill : undefined; return S0 && h.mt < S0.t ? { on: killFoes(h, S0, bigOf(h)), u: h.mt / S0.t } : null; };
/** The last one: when, and whom it struck (the drawing). */
export const killed = (): typeof K.last => K.last;
/** The moment of a move with `kill`. */
export function killStep(e: Hero, d: MoveSpec, t: number): void {
  const S0 = d.kill; if (!S0 || t < S0.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  const big = bigOf(e), on = killFoes(e, S0, big), key = e.mkey ?? 'other', hit = { knock: S0.knock, stun: S0.stun, stop: S0.stop, shade: true as const }; K.last = { at: game.atime, cast: e.cast, on };
  dbgPush(e.x - S0.r * big, e.x + S0.r * big, e.y, S0.r * big * S0.yScale, 0, S0.top, 0, 0.2);
  for (const { m, face, back } of on) hitTarget(SHADOW, m, back ? { ...hit, mult: S0.mult, heavy: true } : { ...hit, mult: S0.one, fromBack: 0 }, back ? m.x - face * 20 : e.x, key, e.cast);
  alleyKill(e, key, on); // 无灯巷 (BACKLOG 300)
  if (game.choice) strikeSpots((q) => q.z < S0.top && Math.abs(q.x - e.x) - q.w / 2 <= ENDINGS.choice.near && inEllipse({ x: e.x, y: e.y, rx: S0.r * big, ry: S0.r * big * S0.yScale }, q.x, q.y), { heavy: true, cast: e.cast, key }); // (天洞's last blow: from close by, as with whatever reaches far)
  if (on.length) shake(Math.min(5, 2 + on.length)); sfx(on.length ? 'shadeKill' : 'slip');
}
