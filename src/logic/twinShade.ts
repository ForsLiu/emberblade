// 影缚 (BACKLOG 297, SPEC M10 三个觉醒, docs/CLASS.md 影舞者的觉醒技): 影舞者's 觉醒技 on the shared frame (logic/awake.ts). While it is on his shadow is up off the floor, on the 影印, or, with none near whom he
// fights, on that one's other side. It strikes `k` × what he strikes, as he does, from where it stands: one of the two is always at its back. It is not his hand: nobody turns round for it, nothing is
// drawn out or tied by it, no boss is held off or broken by it. Skill by skill:
// - 影印: at once, he and it change places (logic/shade.ts); 影步, 影杀: back in `cd` × their time; 影步 has it before the enemy as he is behind it; 影杀 is for everybody, whichever way they face (logic/decoy.ts);
// - 锁链钩: it hooks the same one, whom the two of them have between them; 缚链: the chain runs from his hand to its, whoever is on the line is tied; 影分身: that one strikes with him too, `more` × as hard;
// - 烟雾弹, 捕兽夹, 箭雨: one more where it stands; a 完美格挡: it stabs whoever struck in the back.
// Every 背刺 is counted. Pressed again: 影葬. The lamp out, a shadow up behind everybody in the picture, wave after wave, one more for each `per` 背刺; those that come after his hands are free come by
// themselves. Numbers: data/skills.json `twinShade`.
import { game, sfx, W } from './state';
import { inert, VW } from './consts';
import { clamp } from './util';
import { dbgPush, dust, shake } from './fx';
import { roomX } from './physics';
import { awakeNow, recordReact, type Awake } from './awake';
import { mergedFrom } from './numMerge';
import { skillSpec } from './branch';
import { boxHit, heroFoe, hitTarget } from './combat';
import { decoyAlso, type Stab } from './decoy';
import { imprintsNow } from './shade';
import { tie } from './chain';
import { strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { bigOf } from './pace';
import { statusOf } from './status';
import type { Box, HitSpec, KnifeSpec, MoveSpec, SkillKey, SkillSpec } from './data';
import type { Attacker, Hero, KnifeProj, Mon } from './types';

export type TwinSpec = NonNullable<NonNullable<SkillSpec['awaken']>['twin']>;
type Burial = NonNullable<NonNullable<SkillSpec['unleash']>['burial']>;
export const TWIN = 'twinShade';
/** Its blows: his side's, not his own hand's. */
const SHADOW: Attacker = { team: 0 };
/** 影葬 under way: `t` s since the lamp went out for good (below 0: not yet), `i` of `n` waves come. */
export interface BurialRun { R: Burial; k: SkillKey; cast: number; n: number; i: number; t: number }
type Where = 'mark' | 'foe' | 'hero';
const S = {
  state: null as Awake | null, x: 0, y: 0, face: 1, born: -Infinity, /** where it is, by whom, on which side of them he is */ at: 'hero' as Where, foe: null as Mon | null, side: 1, /** s of its way there, and from where */ t: 1, x0: 0, y0: 0,
  /** whom a move of his has just set it by */ pin: null as { m: Mon; cast: number } | null, gone: null as { x: number; y: number; face: number; at: number } | null,
  /** the last it hooked, and those it has stabbed (the drawing) */ hook: null as { m: Mon; at: number } | null, stabs: null as { at: number; on: Stab[] } | null, run: null as BurialRun | null, /** his move by which it last chose whom to be by */ seen: -1, /** the last of the numbers its stabs go by */ guards: -3e6,
};
/** A new run, another room, 一键复位, another branch or class: it is by him again at the next step, if the state is on. */
export function resetTwin(): void { Object.assign(S, { state: null, at: 'hero', foe: null, t: 1, pin: null, gone: null, hook: null, stabs: null, run: null, seen: -1 }); }

/** The state's data while it is on, else null. */
export const twinSpec = (): TwinSpec | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.twin ?? null : null; };
/** His shadow, up; null: none. `on`: whose side it is at. */
export const twinNow = (): { x: number; y: number; face: number; on: Where; foe: Mon | null; born: number; walk: number } | null => (S.state && twinSpec() ? { x: S.x, y: S.y, face: S.face, on: S.at, foe: S.foe, born: S.born, walk: S.t } : null);
export const twinSeen = (): Readonly<typeof S> => S;
export const burialNow = (): Readonly<BurialRun> | null => S.run;

/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const twinCd = (k: string): number => twinSpec()?.cd[k] ?? 1;
/** 影印's in the state, whatever else there is; null: as ever. */
export const twinSwap = (k: string): number | null => (skillSpec(k)?.imprint ? twinSpec()?.swap ?? null : null);

const foe = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && statusOf(m) !== 'inv';
const there = (m: Mon | null | undefined): m is Mon => !!m && !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && W.ents.includes(m);
/** Whom he fights: whom a move has just set him by, whom he struck last (of several the nearest), else the nearest. */
function whom(h: Hero, C: TwinSpec): Mon | null {
  const near = (m: Mon): boolean => { const r = m === S.foe ? C.keep : C.see; return Math.abs(m.x - h.x) <= r && Math.abs(m.y - h.y) <= r; };
  if (S.pin && S.pin.cast === h.cast && there(S.pin.m) && near(S.pin.m)) return S.pin.m; const far = (m: Mon): number => Math.hypot(m.x - h.x, m.y - h.y), o = there(S.foe) && near(S.foe) ? S.foe : null, m = [...heroFoe.all].filter((q) => there(q) && near(q)).sort((p, q) => far(p) - far(q))[0] ?? heroFoe.m; // (of those his last move struck, the nearest)
  if (o && heroFoe.cast === S.seen) return o; S.seen = heroFoe.cast; // (only a new move of his takes it to another)
  if (there(m) && near(m)) return m;
  return W.ents.filter((m) => there(m) && near(m)).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] ?? null;
}
/** Where it belongs now. */
function goal(h: Hero, C: TwinSpec): { at: Where; foe: Mon | null; side: number; x: number; y: number } {
  const m = whom(h, C), d = m ? h.x - m.x : 0, side = m && Math.abs(d) >= W.D.moves.assassin.turn.near ? Math.sign(d) : m && m === S.foe ? S.side : -h.face;
  const I = imprintsNow().find((q) => !m || (Math.abs(q.x - m.x) <= C.stay && Math.abs(q.y - m.y) <= C.row && (q.x - m.x) * side < 0 /* not on his own side of them */)); if (I) return { at: 'mark', foe: m, side, x: I.x, y: I.y };
  return m ? { at: 'foe', foe: m, side, x: roomX(m.x - side * Math.max(C.off, m.w / 2 + C.body)), y: m.y } : { at: 'hero', foe: null, side, x: roomX(h.x - h.face * C.off), y: h.y };
}
/** One step of its way; `now`: it is there. */
function goes(h: Hero, C: TwinSpec, dt: number, now = false): void {
  const G = goal(h, C); if (now) S.t = 1; else if (G.at !== S.at || G.foe !== S.foe || (G.at === 'foe' && G.side !== S.side)) { S.t = 0; S.x0 = S.x; S.y0 = S.y; } else S.t = Math.min(1, S.t + dt / C.go);
  Object.assign(S, { at: G.at, foe: G.foe, side: G.side }); const u = 1 - (1 - S.t) ** 2; S.x = S.x0 + (G.x - S.x0) * u; S.y = S.y0 + (G.y - S.y0) * u; if (S.t >= 1) { S.x = G.x; S.y = G.y; }
  const d = G.foe ? G.foe.x - S.x : 0; S.face = Math.abs(d) >= 1 ? Math.sign(d) : G.foe ? S.face : -h.face; // back to back with him, nobody about
}
/** A move has just put him elsewhere (影步 behind `m`, 影印): it is on the other side in the same moment. */
export function twinSnap(h: Hero, m: Mon | null = null): void { const C = twinSpec(); if (!C || !S.state) return; if (m) S.pin = { m, cast: h.cast }; S.seen = heroFoe.cast; goes(h, C, 0, true); }

/** What a blow of his does by its hand to whom his own has struck as well: the number only. */
const more = (b: HitSpec, k: number, both: boolean) => ({ mult: (b.mult ?? 1) * k, stop: 0, shade: true as const, quick: true as const, ...(b.status ? { status: b.status } : {}), ...(both ? { light: true as const, still: true as const } : { knock: b.knock, lift: b.lift, stun: b.stun }) });
/** A blow of his move with box `b.box` has struck (logic/hero.ts, logic/knives.ts): the same from where it stands, and from where the 影分身 does. */
export function twinBlow(e: Hero, b: HitSpec & { box: Box }): void {
  const C = twinSpec(); if (!C || !S.state || e !== W.hero) return; if (e.move?.chain) { line(e, C, b); decoyAlso(e, b, C.more); return; }
  const from = { x: S.x, y: S.y, z: e.z, face: S.face }, lo = from.face > 0 ? S.x + b.box[0] : S.x - b.box[1]; dbgPush(lo, lo + b.box[1] - b.box[0], S.y, b.box[2], b.box[3], b.box[4], e.z, 0.1);
  mergedFrom('twin', () => { for (const m of [...W.ents]) if (foe(m) && boxHit(from, b.box, m)) hitTarget(SHADOW, m, more(b, C.k, boxHit(e, b.box, m)), S.x, TWIN, e.cast); });
  decoyAlso(e, b, C.more);
}
/** 缚链: from his hand to its, all on the line are struck by it and tied. */
function line(e: Hero, C: TwinSpec, b: HitSpec & { box: Box }): void {
  const lo = Math.min(e.x, S.x), hi = Math.max(e.x, S.x), on = W.ents.filter((m) => foe(m) && m.x + m.w / 2 >= lo && m.x - m.w / 2 <= hi && m.z < b.box[4] && Math.abs(m.y - (hi - lo < 1 ? S.y : e.y + (S.y - e.y) * clamp((m.x - e.x) / (S.x - e.x || 1), 0, 1))) <= b.box[2]);
  mergedFrom('twin', () => { for (const m of on) if (hitTarget(SHADOW, m, more(b, C.k, true), S.x, TWIN, e.cast) && !m.dead) tie(m); });
}
/** He throws a 飞刀: so does it. None of the belt's: it sticks in nobody. */
export function twinThrow(e: Hero, s: KnifeSpec, up: { x: number; z: number }): void {
  const C = twinSpec(); if (!C || !S.state) return;
  W.projs.push({ isProj: true, k: 'knife', x: S.x + S.face * up.x, y: S.y, z: e.z + up.z + (s.up ?? 0), face: S.face, from: S.x, thrown: S.x, to: S.x + S.face * s.range * bigOf(e), t: 0, h: { ...s, mult: (s.mult ?? 1) * C.k }, src: TWIN, cast: e.cast, out: { left: 0, on: null, own: false }, shade: true });
}
/** That one has met `m`. */
export function twinSticks(p: KnifeProj, m: Mon): void { mergedFrom('twin', () => hitTarget(SHADOW, m, { ...more(p.h, 1 /* its own already: it may land after the state is over */, false), light: true }, p.x - p.face * 40, TWIN, p.cast)); }
/** 锁链钩 has caught `m`: so has its own. Where a small one is hauled to: between them, if it stands off on the 影印; null: before him as ever, and it is on the other side of it. */
export function twinHook(e: Hero, m: Mon, K: NonNullable<MoveSpec['hook']>): number | null {
  const C = twinSpec(); if (!C || !S.state) return null; S.hook = { m, at: game.atime };
  mergedFrom('twin', () => hitTarget(SHADOW, m, more(K, C.k, true), S.x, TWIN, e.cast)); decoyAlso(e, { ...K, box: [0, K.range, K.depth, 0, K.top] }, C.more, m); const mid = (e.x + S.x) / 2; return S.at === 'mark' && (mid - e.x) * e.face >= K.to ? mid : null;
}
/** Where it does the same once more (烟雾弹, 捕兽夹, 箭雨), as whom and how hard; null: nowhere. */
export const twinPlace = (): { x: number; y: number; face: number; k: number } | null => { const C = twinSpec(); return C && S.state ? { x: S.x, y: S.y, face: S.face, k: C.k } : null; };
/** The hero used skill `k` (logic/hero.ts): it takes part. */
export function twinReact(k: string): void { if (twinSpec() && !skillSpec(k)?.awaken) recordReact(k); }
/** One stab from behind `m`, whichever way it faces. */
const inBack = (m: Mon): Stab => ({ m, x: m.x, y: m.y, face: m.face, back: true });
/** A 完美格挡 stopped a hit from `by` (combat.hitTarget). Nobody known (a bullet's): nothing. */
export function twinGuard(by: Attacker): void {
  const C = twinSpec(), h = W.hero, m = by as Mon; if (!C || !h || !there(m) || !foe(m)) return; const q = inBack(m); S.stabs = { at: game.atime, on: [q] };
  mergedFrom('twin', () => hitTarget(SHADOW, m, { ...C.guard, shade: true, quick: true }, m.x - q.face * 20, TWIN, --S.guards)); /* no move of his: the last may be 影葬 */ sfx('shadeKill'); recordReact('guard');
}

/** A 背刺 has landed, whoever's hand it was (combat.hitTarget). */
export function twinBack(): void { const a = awakeNow(); if (a && twinSpec() && !a.released) a.store++; }
/** How many waves 影葬 comes to with `n` 背刺 this 觉醒. */
export const burialWaves = (R: Burial, n = twinSpec() ? awakeNow()!.store : 0): number => R.waves + Math.floor(n / R.per);
/** The 解放 is pressed, its move `cast` has begun (logic/hero.ts). */
export function burialCall(k: SkillKey, cast: number): void { const R = skillSpec(k)?.unleash?.burial; if (!R) return; S.run = { R, k, cast, n: burialWaves(R), i: 0, t: -1 }; }
/** When wave `i` comes, s after the first: those over the first few faster, one on another. */
export const burialAt = (R: Burial, i: number): number => Math.min(i, R.waves - 1) * R.every + Math.max(0, i - R.waves + 1) * R.later;
const onScreen = (x: number): boolean => x >= game.camX && x <= game.camX + VW;
function wave(h: Hero, q: BurialRun): void {
  const first = q.i === 0, on = W.ents.filter((m) => foe(m) && onScreen(m.x)).map(inBack), H = q.R.hit; S.stabs = { at: game.atime, on };
  mergedFrom('burial', () => { for (const { m, face } of on) hitTarget(SHADOW, m, { ...H, shade: true, ...(first ? { heavy: true, stop: q.R.stop } : { quick: true as const }) }, m.x - face * 20, q.k, q.cast); });
  if (game.choice) strikeSpots((s) => Math.abs(s.x - h.x) - s.w / 2 <= ENDINGS.choice.near /* from close by, as 影杀 */, { heavy: first, cast: q.cast, key: q.k }); shake(first ? 5 : 2); sfx('burialWave', { step: Math.min(q.i, 8) });
}
/** Each step, whatever he is at (logic/hero.ts). */
export function twinStep(h: Hero, dt: number): void {
  const a = awakeNow(), C = twinSpec(), q = S.run; if (h.dead) { if (S.state || q) { const g = S.state ? { x: S.x, y: S.y, face: S.face, at: game.atime } : null; resetTwin(); S.gone = g; } return; }
  if (C && a && S.state !== a) {
    const fresh = a.time - a.left < 0.1; Object.assign(S, { state: a, x: h.x, y: h.y, x0: h.x, y0: h.y, born: game.atime + (fresh ? C.up : 0), t: 0, at: 'hero', foe: null, side: -h.face, face: h.face, gone: null }); if (fresh) { h.cds.imprint = 0; dust(h.x, h.y, 5); sfx('twin'); } if (!fresh) goes(h, C, 0, true);
  } else if (!C && S.state) { S.state = null; S.gone = { x: S.x, y: S.y, face: S.face, at: game.atime }; sfx('decoyOff'); }
  else if (C && game.atime >= S.born) goes(h, C, dt); else if (C) { S.x = S.x0 = h.x; S.y = S.y0 = h.y; } // (still at his feet)
  if (!q) return;
  if (q.t < 0) { if (h.cast !== q.cast || h.state !== 'move') S.run = null; else if (h.mt >= q.R.t) { q.t = 0; q.i = 0; wave(h, q); q.i = 1; } return; }
  q.t += dt; while (q.i < q.n && q.t >= burialAt(q.R, q.i) - 1e-9) { wave(h, q); q.i++; } if (q.t > burialAt(q.R, q.n - 1) + q.R.linger) S.run = null;
}
