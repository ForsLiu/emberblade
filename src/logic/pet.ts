// 火花, the 龙骑士's own (BACKLOG 324, docs/CLASS.md 龙骑士, docs/ART.md 龙「火花」): she flies behind his shoulder, is struck by nobody, stands in nobody's way and does nothing unless he presses a key. A 龙技 with `pet`
// sends her: fire from over somebody's head, or a leap at them that holds them down; what 盾砸 strikes she bites (as his shield: a mouthful of fire on each). All of it is his own blow. What has been begun goes on to its
// end whatever she is by then. Numbers: `forms` in data/skills.json, `dragon.core.shapes` in data/branches.json.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { afflict, has } from './afflict';
import { blast } from './blast';
import { hitTarget } from './combat';
import { shake } from './fx';
import { biteFx, landFx, pillarFx } from './petFx';
import { roomX } from './physics';
import { strikable } from './props';
import { heroShape, shapeCore } from './shapes';
import { statusOf } from './status'; import { leapsBack } from './dragonGear';
import type { MoveSpec, PetSpec } from './data';
import type { Hero, Mon } from './types';

/** Her row on the damage counts (data/moves.json `knight.pet`). */
const KEY = 'pet';
/** Where she flies: behind him and over his shoulder, px; how soon she is there, 1/s; farther off than this she is there at once. */
const BEHIND = 24, UP = 38, SOON = 10, LOST = 320;
/** He stands still so long, s, nobody to fight within `calm` px: she comes round before him, `ahead` px, `up` px high, to have her chin scratched; so long, and she is down on the floor there (docs/ART.md 火花落地). */
const WAIT = { chin: 1.2, sit: 6, calm: 200, ahead: 27, up: 31, low: 7 };
/** She stays over whom she bites or holds for so long, s. */
const BITE_T = 0.16;
type Fire = Extract<PetSpec, { kind: 'fire' }>; type Pounce = Extract<PetSpec, { kind: 'pounce' }>;
/** Fire called down: `t` s since he called, `i` times it has come; whom it goes after. */
export interface PetFire { K: Fire; t: number; i: number; x: number; y: number; high: number; m: Mon | null; cast: number; big: number }
/** A leap: from where, at whom. */
interface Leap { K: Pounce; t: number; x0: number; y0: number; z0: number; x: number; y: number; m: Mon | null; cast: number; big: number; done: boolean; /** 红鳞 5 件 (BACKLOG 340): she is to leap once more, so far out and in so long; `out`: px of the way out she is on now */ more?: { fly: number; past: number }; out?: number; fly?: number }
interface Bite { m: Mon; t: number; cast: number; d: number; x0: number; y0: number; z0: number }
const P = { x: 0, y: 0, z: 0, face: 1, /** he has stood so long, s (she comes down and sits) */ rest: 0, here: false, held: null as { m: Mon; left: number } | null, leap: null as Leap | null, bit: -Infinity, mine: false, biting: null as Bite | null, /** s she still takes her time (off the wall of the 训练场, BACKLOG 326) */ slow: 0 };
let fires: PetFire[] = [], bites: Bite[] = [];
export function resetPet(): void { Object.assign(P, { rest: 0, here: false, held: null, leap: null, bit: -Infinity, mine: false, biting: null, slow: 0 }); fires = []; bites = []; }
/** Another room: what was going on stays behind, she is with him. */
export function petLeaves(h: Hero): void { const r = P.rest; resetPet(); P.rest = r; if (shapeCore()) petBack(h); }
/** At his shoulder, there and then. */
export function petBack(h: Hero): void { Object.assign(P, { x: roomX(h.x - h.face * BEHIND), y: h.y, z: h.z + UP, face: h.face, here: true, held: null, leap: null, biting: null }); }

/** She comes to him from `from`, in `t` s or so. */
export function petFrom(h: Hero, from: { x: number; y: number; z: number }, t: number): void { petBack(h); Object.assign(P, from, { slow: t }); }

/** Where she is and what she is about (the drawing, the tests); null: she is no 伙伴 now. */
export function petNow(): { x: number; y: number; z: number; face: number; rest: number; act: 'fly' | 'chin' | 'sit' | 'fire' | 'leap' | 'hold' | 'bite'; fire: PetFire | null } | null {
  if (heroShape() !== 'free' || !P.here) return null; const f = fires.at(-1) ?? null;
  return { x: P.x, y: P.y, z: P.z, face: P.face, rest: P.rest, act: P.leap && !P.leap.done ? 'leap' : P.held ? 'hold' : P.biting ? 'bite' : f ? 'fire' : P.rest >= WAIT.sit ? 'sit' : P.rest >= WAIT.chin ? 'chin' : 'fly', fire: f };
}
export const petFires = (): readonly PetFire[] => fires;
/** A blow being dealt is hers (stats().branch.petDmg). */
export const petStrikes = (): boolean => P.mine;
function hers<T>(f: () => T): T { const was = P.mine; P.mine = true; try { return f(); } finally { P.mine = was; } }

/** Whom she goes to: the nearest before him, else the nearest behind. */
export function petFoe(h: Hero, K: { reach: number; deep: number }): Mon | null {
  let best: Mon | null = null, d = Infinity;
  for (const m of W.ents) { if (m.dead || m.remove || inert(m.kind) || m.state === 'spawn' || !strikable(m) || statusOf(m) === 'inv' || Math.abs(m.y - h.y) > K.deep) continue; const dx = (m.x - h.x) * h.face, q = Math.abs(dx) + (dx < 0 ? K.reach : 0); if (Math.abs(dx) - m.w / 2 <= K.reach && q < d) { best = m; d = q; } }
  return best;
}
/** Each step of a move with `pet`: he lets her go, once. */
export function petStep(h: Hero, d: MoveSpec, t: number): void {
  const K = (d as { pet?: PetSpec }).pet; if (!K || h.waved || t < K.t) return; h.waved = true;
  const m = petFoe(h, K), x = m ? m.x : roomX(h.x + h.face * K.plain), y = m ? m.y : h.y, big = (d as { big?: number }).big ?? 1; P.rest = 0; if (!P.here) petBack(h);
  if (K.kind === 'fire') { fires.push({ K, t: 0, i: 0, x, y, high: m ? m.h : 44, m, cast: h.cast, big }); sfx('petIn'); }
  else { P.held = null; P.biting = null; P.leap = { K, t: 0, x0: P.x, y0: P.y, z0: P.z, x, y, m, cast: h.cast, big, done: false, more: leapsBack(d) }; sfx('petLeap'); }
}

/** 盾砸 has landed on `m` (logic/combat.ts): what comes with it. */
export function petHit(m: Mon, key: string, cast: number): void {
  const C = shapeCore(), s = heroShape(), h = W.hero; if (!C || !h || key !== 'atk3' || (s !== 'free' && s !== 'ward') || (m.hp <= 0 && m.kind !== 'post') /* (felled by it: her teeth are for the next) */) return;
  const q: Bite = { m, t: C[s].bite.after, cast, d: Math.abs(m.x - h.x), x0: P.x, y0: P.y, z0: P.z }; if (s === 'ward') { bites.push(q); return; }
  const was = bites.find((o) => o.cast === cast); if (!was) bites.push(q); else if (q.d < was.d) Object.assign(was, q); // (one mouth: the nearest)
}
function bite(h: Hero, q: Bite): void {
  const C = shapeCore(); if (!C || q.m.dead || q.m.remove || !W.ents.includes(q.m)) return; const ward = heroShape() === 'ward', K = ward ? C.ward.bite : C.free.bite;
  hers(() => hitTarget(h, q.m, { mult: K.mult, light: true, still: true, stop: 0, flash: 0.06, ...(K.status ? { status: K.status } : {}) }, h.x, KEY, q.cast)); P.bit = game.atime; biteFx(h, q.m, ward); sfx(ward ? 'breath' : 'petBite');
}

function fireStep(f: PetFire, dt: number): void {
  const K = f.K; f.t += dt; if (f.m && (f.m.dead || f.m.remove)) f.m = null;
  if (f.m) { const dx = f.m.x - f.x, dy = f.m.y - f.y, d = Math.hypot(dx, dy), go = f.t < K.wait ? d : Math.min(d, K.follow * dt); if (d > 0) { f.x += (dx / d) * go; f.y += (dy / d) * go; } f.high = f.m.h + f.m.z; } // (over its head till the fire comes, then only so fast)
  while (f.i < K.n && f.t >= K.wait + f.i * K.every - 1e-9) { f.i++; hers(() => blast(f, K.blast, { big: f.big, src: 'dragonBreath', cast: f.cast })); pillarFx(f, K.blast.r * f.big); sfx('petFire'); }
}
function leapStep(l: Leap, h: Hero, dt: number): void {
  const K = l.K; l.t += dt; if (l.m && !l.m.dead && !l.m.remove) { l.x = l.m.x; l.y = l.m.y; } const u = Math.min(1, l.t / (l.fly ?? K.fly)), to = l.m ? l.m.z + l.m.h * 0.7 : 16;
  P.face = l.x >= l.x0 ? 1 : -1; P.x = l.x0 + (l.x - l.x0) * u + (l.out ?? 0) * Math.sin(Math.PI * u); if (l.out && u > 0.5) P.face = -Math.sign(l.out); P.y = l.y0 + (l.y - l.y0) * u; P.z = l.z0 + (to - l.z0) * u + 26 * Math.sin(Math.PI * u); if (u < 1 || l.done) return;
  l.done = true; const m = l.m; if (!m || m.dead || m.remove || statusOf(m) === 'inv') { leapsOn(l, h, null); return; }
  const got = hers(() => hitTarget(h, m, K.hit, h.x, 'dragonRush', l.cast)); landFx(m); sfx('petBite'); shake(2);
  if (got && !m.dead && afflict(m, 'bind', 'dragonRush', K.pin)) P.held = { m, left: m.fx?.bind?.time ?? K.pin };
  leapsOn(l, h, got && !m.dead ? m : null);
}
/** 红鳞 5 件 (BACKLOG 340): through `m`, round, and at it again; it has fallen, before she came or by her: at the next. */
function leapsOn(l: Leap, h: Hero, m: Mon | null): void {
  const K = l.K, again = l.more && (m ?? petFoe(h, K)); if (!l.more || !again) return; P.held = null; P.leap = { K, t: 0, x0: P.x, y0: P.y, z0: P.z, x: again.x, y: again.y, m: again, cast: l.cast, big: l.big, done: false, out: Math.sign(l.x - l.x0 || h.face) * l.more.past, fly: l.more.fly }; sfx('petLeap');
}

/** Each step (logic/shapes.ts). */
export function petTick(h: Hero, dt: number): void {
  if (h.dead) { fires = []; bites = []; P.leap = null; P.held = null; P.biting = null; }
  for (const f of fires) fireStep(f, dt); if (fires.length) fires = fires.filter((f) => f.i < f.K.n);
  if (P.leap && !P.leap.done) leapStep(P.leap, h, dt); else P.leap = null;
  if (bites.length) { for (const q of bites) q.t -= dt; for (const q of bites) if (q.t <= 1e-9) { bite(h, q); if (heroShape() === 'free') P.biting = q; } else if (heroShape() === 'free' && !P.leap && !P.held) P.biting = q; bites = bites.filter((q) => q.t > 1e-9); }
  if (P.biting && game.atime - P.bit > BITE_T && !bites.includes(P.biting)) P.biting = null;
  if (P.held) { P.held.left -= dt; const m = P.held.m; if (P.held.left <= 0 || m.dead || m.remove || !has(m, 'bind')) P.held = null; }
  if (heroShape() !== 'free') return; if (!P.here || Math.abs(P.x - h.x) > LOST) petBack(h);
  P.rest = h.state === 'idle' && h.z <= 0 && !W.ents.some((m) => !m.dead && !inert(m.kind) && m.kind !== 'post' && Math.abs(m.x - h.x) < WAIT.calm) && !fires.length && !P.leap && !P.biting && !P.held ? P.rest + dt : 0; if (P.leap) return;
  const f = fires.at(-1), at = P.held?.m ?? P.biting?.m, chin = P.rest >= WAIT.chin, sit = P.rest >= WAIT.sit, off = chin ? WAIT.ahead : -BEHIND, tx = at ? at.x - P.face * 4 : f ? f.x - h.face * 10 : roomX(h.x + h.face * off), ty = at ? at.y : f ? f.y : h.y, tz = at ? at.z + at.h * 0.75 : f ? f.high + 26 : sit ? WAIT.low : chin ? WAIT.up : h.z + UP + Math.sin(game.atime * Math.PI) * 2;
  P.slow = at || f ? 0 : Math.max(0, P.slow - dt);
  const k = 1 - Math.exp(-(at || f ? SOON * 2.2 : P.slow > 0 ? SOON * 0.45 : SOON) * dt); P.x = roomX(P.x + (tx - P.x) * k); P.y += (ty - P.y) * k; P.z += (tz - P.z) * k; P.face = at || f ? ((at?.x ?? f!.x) >= P.x ? 1 : -1) : chin ? -h.face : h.face;
}
