// The 精灵 (BACKLOG 250, SPEC M9 7., docs/CLASS.md 精灵的规矩): one table of all that are out, as the 枪手's machines have theirs
// (logic/machines.ts). They fight on the hero's word only: within `active` s of the hero's own last hit, and only the one the hero
// is fighting, from its far side. Else they keep about the hero, through every door. No actors: nothing strikes them, they
// block nobody, they have no outline. What they strike is the skill's. How many there are has no limit. They stay `life` s; a 召唤师's stay
// for good, each holding some of his MP (立约, logic/bond.ts, BACKLOG 253). A 雷鸟 flies over whom he fights and dives once for every few blows of his own hand; a 石魔像
// stays where it was put and strikes whoever comes near it (BACKLOG 260). Numbers: `spirit` in data/skills.json, `mage.spirits` in data/moves.json.
import { game, sfx, W } from './state';
import { ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { boxHit, hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { bigOf } from './pace';
import { bondCore, bondMoved, crowded, firstOut, heldSum, tradedWith } from './bond';
import { holdK, holdOf, oneBig } from './summonGear';
import { comeTogether, netNow } from './resonate';
import { riding, stagRuns, trailAt } from './stag';
import { boonHome } from './boonMage';
import { skillSpec } from './branch';
import { byHim, leavesPast, pastDoes, pastK, pastName } from './past';
import { corridorNow } from './corridor';
import { save } from './state';
import { blowsNow, foe, gap, lastStruck, striking } from './machines';
import { blast } from './blast';
import { inEllipse } from './zones';
import type { Box, MoveSpec, SkillKey, SpiritSpec } from './data';
import type { Hero, Mon } from './types';

const GOLD = '#ffd36b', GREEN = '#3fcf6e', FIRE = '#ff8a2a', LAMP = '#ffb347', ICE = '#bcd7ff', BOLT = '#e6d98a', STONE = '#8b8794';
/** `left`: s it still stays; `next`: s until it may strike again; `t`: s since it was called; `ran`: px it has gone (its legs); `row`: which of those about the hero (looks and place); `rest`: it is where it belongs;
 * `act`: striking at `m`, `t` s into it, `from` where it leapt off, `done`: it has struck; `prints`: where a 冰狼 last trod. */
export interface Spirit { M: SpiritSpec; src: string; /** how many of its kind it is made of (立约人 5 件, BACKLOG 267); `met`: when they came together, and from where (the drawing) */ n: number; met?: { at: number; from: { x: number; y: number }[] }; /** what it was one of till `at`, a big one at (x, y), and all it fell into (the drawing, BACKLOG 272) */ split?: { at: number; x: number; y: number; of: Spirit[] }; /** a 旧我 called it: its blows are his (时空回廊, BACKLOG 265) */ past?: true; cast: number; x: number; y: number; z: number; face: number; big: number; left: number; t: number; next: number; ran: number; rest: boolean; target: Mon | null; act: { m: Mon; t: number; gone: number; done: boolean; /** its blow × this (共鸣爆发) */ k: number; /** where a 雷鸟 dives from */ from: { x: number; y: number; z: number }; /** px off its row a 冰狼 comes down, so several do not lie on one spot */ off: number } | null; prints: { x: number; y: number; at: number }[]; /** 立约: it stays, and holds some of his MP. */ bound: boolean; /** on its way out at the end of 共鸣核心 */ parts?: true; /** Game time the line up to it last swept somebody. */ swept: number; /** The hero's blows it has dived for (雷鸟); one it still owes. */ blows: number; due: boolean; /** 共鸣爆发 called on it: it strikes at once, × `k`, as soon as somebody is in reach, until then. */ again: { k: number; until: number; /** 共鸣核心's 完美格挡: this one and nobody else, it goes there */ at: Mon | null } | null; /** A 石魔像 that changed places: s it still falls, and whose cast it is. */ fall: { left: number; cast: number } | null }

const S = { all: [] as Spirit[], /** the cast that called the last one */ cast: -1, /** which side of `m` they keep to, and for how long the hero has been on that same side */ side: { m: null as Mon | null, dir: 1, wrong: 0, /** game time it last changed */ at: -Infinity }, /** 立约人 2 件 as it was a step ago */ hold: 1 };
/** A new run, 一键复位, another branch or class: none. */
export function resetSpirits(): void { S.all = []; S.cast = -1; S.side = { m: null, dir: 1, wrong: 0, at: -Infinity }; }
/** Every one that is out, the first come first. */
export const spiritsOut = (): readonly Spirit[] => S.all;

/** How long a 火蜥蜴 goes on spitting once it began, s; how far off a wall they keep, px. */
export const SPIT = 0.25;
const WALL = 20;
/** Three abreast, then the next row behind. */
const ABREAST = 3;
/** px of its way between two prints; how many stay. */
const STRIDE = 22, PRINTS = 3;

const made = (h: Hero, M: SpiritSpec, src: string, x: number, y: number, bound: boolean): Spirit => ({ M, src, n: 1, cast: -1, x, y, z: 0, face: h.face, big: bigOf(h), left: Infinity, t: 0, next: 0.2, ran: 0, rest: false, target: null, act: null, prints: [], bound, swept: -Infinity, blows: blowsNow(), due: false, again: null, fall: null });
/** Each step of a move that calls one: at `spirit.t`, up out of the floor `ahead` px in front. */
export function spiritMove(h: Hero, d: MoveSpec, t: number): void {
  const M = d.spirit; if (!M || t < M.t || S.cast === h.cast) return; S.cast = h.cast;
  const src = h.mkey ?? 'other', bound = !!bondCore() && skillSpec(src as never)?.school === save.branch;
  if (bound) while (crowded(holdOf(M))) if (!gives(true)) break; // no room: the first come gives its place up
  for (let i = 0; i < (bound ? comeTogether(M.kind) : 1); i++) comes(h, M, src, bound, i); // two at a time in 共鸣核心 (BACKLOG 263)
  if (leavesPast(src)) { const k = pastK(h.cast), big = bigOf(h), stay = corridorNow()?.stay ?? 0, own: SpiritSpec = { ...M, life: Math.min(M.life, stay), hit: { ...M.hit, mult: (M.hit.mult ?? 1) * k } }; pastDoes(h, (q) => { comes({ ...h, x: q.x, y: q.y, face: q.face, cast: q.cast }, own, src, false, 0); Object.assign(S.all.at(-1)!, { big, past: true }); }); } // 时空回廊 (BACKLOG 265)
}
function comes(h: Hero, M: SpiritSpec, src: string, bound: boolean, i: number): void {
  const x = clamp(h.x + h.face * (M.ahead - i * 6), WALL, ROOM.w - WALL), y = i ? clamp(h.y + (h.y + 16 > ROOM.bot ? -16 : 16), ROOM.top, ROOM.bot) : h.y;
  const q = made(h, M, src, x, y, bound); q.cast = h.cast; q.left = bound ? Infinity : M.life; S.all.push(q);
  if (M.kind === 'bird') { q.z = 46; burst(x, y, 50, 10, BOLT, 90, 0.35, 2); burst(x, y, 50, 5, GREEN, 60, 0.3, 2); sfx('bird'); return; }
  if (M.kind === 'golem') { q.rest = true; dust(x, y, 14); burst(x, y, 8, 12, STONE, 110, 0.45, 3); burst(x, y, 10, 8, GREEN, 80, 0.4, 2); shake(4); sfx('golemUp'); return; }
  dust(x, y, 6); burst(x, y, 6, 8, GREEN, 70, 0.35, 2); burst(x, y, 6, 5, GOLD, 50, 0.3, 2); sfx(M.kind === 'wolf' ? 'wolf' : 'lizard');
}

/** 卢恩's in the 训练场 (BACKLOG 255): `n` of skill `src` beside the hero at once, bound to him for as long as they are out, holding none of his MP. */
export function lendSpirits(h: Hero, src: SkillKey, n: number): void {
  const M = skillSpec(src)?.spirit; if (!M) return;
  for (let i = 0; i < n; i++) { const q = made(h, { ...M, hold: 0 }, src, h.x - h.face, h.y, true); S.all.push(q); Object.assign(q, place(q, S.all.length - 1, h, null)); burst(q.x, q.y, 6, 8, GREEN, 70, 0.35, 2); }
  sfx('lizard');
}

/** One goes: a puff of light. */
function leaves(q: Spirit): void { burst(q.x, q.y, q.z + 8, 10, GOLD, 60, 0.45, 2); if (q.bound || q.parts) { burst(q.x, q.y, q.z + 6, 6, GREEN, 60, 0.4, 2); sfx('partWays'); } }

/** The first come of those that hold some of his MP gives it back at once and goes `wait` s later (the end of 共鸣核心). False: there is none. */
export function spiritsPart(wait: number): boolean { const o = oneOut(); if (!o) return false; o.bound = false; o.parts = true; o.again = null; o.left = wait + 0.05; return true; }

// ---- 立约人 5 件 (BACKLOG 267)
/** How long three that become one go round one another before it stands there, s: it strikes nobody meanwhile. */
export const MEET = 0.36;
/** A big one is as many again as it was made of, side by side. */
function parts(q: Spirit): Spirit[] {
  const w = q.M.kind === 'golem' ? 24 : 14, big = oneBig()?.big ?? q.big / bigOf(W.hero!), l = Array.from({ length: q.n }, (_, i): Spirit => { const k = i - (q.n - 1) / 2; return { ...q, n: 1, met: undefined, big: q.big / big, act: null, fall: null, again: q.again && { ...q.again }, prints: [], x: clamp(q.x + k * w, WALL, ROOM.w - WALL), y: clamp(q.y + (i % 2 ? 8 : 0), ROOM.top, ROOM.bot), z: q.M.high ? q.z : 0 }; });
  for (const o of l) o.split = { at: game.atime, x: q.x, y: q.y, of: l }; S.all.splice(S.all.indexOf(q), 1, ...l); return l;
}
/** The one whose turn it is to give its place up; of a big one, one of the three. */
function oneOut(): Spirit | null { const o = firstOut(); return o && (o.n > 1 ? parts(o)[0] : o); }
/** `called`: for a new one (归巢, BACKLOG 269: it throws itself at somebody first). */
function gives(called = false): boolean { const o = oneOut(); if (!o) return false; if (!called || !boonHome(o)) leaves(o); S.all = S.all.filter((q) => q !== o); return true; }
/** Each step: enough small ones of a kind are one big one, where the last of them stands; the set put away, they are small again, and who then holds more than there is goes. */
function gather(): void {
  const B = oneBig();
  if (!B) for (const q of S.all.filter((o) => o.n > 1)) parts(q);
  else for (const src of new Set(S.all.map((q) => q.src))) for (;;) {
    const l = S.all.filter((q) => q.bound && q.n === 1 && q.M.hold > 0 && q.src === src && !q.fall).slice(0, B.n), o = l.at(-1); if (l.length < B.n || !o) break;
    const again = l.map((q) => q.again).filter((a) => a !== null).sort((a, b) => b.k - a.k)[0] ?? null;
    const one: Spirit = { ...o, n: B.n, big: o.big * B.big, act: null, again, due: l.some((q) => q.due), next: Math.max(MEET, o.next), met: { at: game.atime, from: l.map((q) => ({ x: q.x, y: q.y })) } };
    S.all = S.all.flatMap((q) => (q === o ? [one] : l.includes(q) ? [] : [q])); sfx('chordBack');
  }
  const k = holdK(); if (k !== S.hold) { S.hold = k; if (!netNow()) while (heldSum() > 1 + 1e-9) if (!gives()) break; }
}

/** Whom they fight now: the one the hero's own hand struck last, for a while after. */
function fought(h: Hero): Mon | null {
  const { m, at } = lastStruck(); return !h.dead && m && game.atime - at <= W.D.moves.mage.spirits.active && !m.dead && !m.remove && W.ents.includes(m) ? m : null;
}
/** Which of three rows the `i`th keeps to: its middle, before it, behind it. */
const rowOf = (i: number): number => ((i + 1) % ABREAST) - 1;
/** Which side of `m` they belong on: the one the hero is not. */
function sideOf(h: Hero, m: Mon, dt: number): void {
  const s = S.side, P = W.D.moves.mage.spirits, to = Math.sign(m.x - h.x) || h.face; if (s.m !== m) { s.m = m; s.dir = to; s.wrong = 0; s.at = -Infinity; return; }
  if (to === s.dir) { s.wrong = 0; return; } s.wrong += dt; if (s.wrong >= P.stays || Math.abs(m.x - h.x) - m.w / 2 > P.past) { s.dir = to; s.wrong = 0; s.at = game.atime; }
}
/** The side the `i`th that is out keeps to now: they change over one after another, not all in one step (BACKLOG 275). */
const sideFor = (i: number): number => { const s = S.side, P = W.D.moves.mage.spirits; return game.atime - s.at < (i % P.turns) * P.apart - 1e-9 ? -s.dir : s.dir; };
/** Its place (the `i`th of its kind, on `side` of whom it fights; of all, with nobody to fight): beyond whom it fights, seen from the hero; with nobody to fight, behind the hero (on the side it is on already). */
function place(q: Spirit, i: number, h: Hero, m: Mon | null, side = S.side.dir): { x: number; y: number } {
  const P = W.D.moves.mage.spirits, row = rowOf(i), back = Math.floor(i / ABREAST); let x: number, y: number;
  if (m) {
    const half = m.w / 2, stand = standOf(q), room = side > 0 ? m.x < ROOM.w - WALL - 6 : m.x > WALL + 6 /* nowhere to stand beyond one at the wall */, near = room && (q.x - m.x) * side < 0 && Math.abs(q.x - m.x) < half + 30;
    x = m.x + side * (half + Math.min(stand + back * q.M.behind + (row + 1) * P.slant, farOff(q)) /* the last row too can reach */); y = m.y + (near ? (q.y < m.y ? -1 : 1) * 16 /* round it, not through it */ : row * q.M.row);
    if (x < WALL || x > ROOM.w - WALL) x = clamp(x, WALL, ROOM.w - WALL);
  } else { const side = Math.sign(q.x - h.x) || -h.face; x = h.x + side * (20 + (i + 1) * P.gap); if (x < WALL || x > ROOM.w - WALL) x = h.x - side * (20 + (i + 1) * P.gap); x = clamp(x, WALL, ROOM.w - WALL); y = h.y + (i % 2 ? P.row : -P.row); }
  return { x, y: clamp(y, ROOM.top, ROOM.bot) };
}
/** The farthest off it still can strike, px: a leap is as long however large it is (as `reaches` has it). */
const farOff = (q: Spirit): number => q.M.reach * (q.M.leap ? 1 : q.big) - 10;
/** px off whom it fights: a big one is longer. */
const standOf = (q: Spirit): number => q.M.stand * (q.n > 1 ? oneBig()?.big ?? 1 : 1);
/** On its feet, one step to (x, y); there: it rests until its place is well away again. */
function walk(q: Spirit, to: { x: number; y: number }, dt: number): void {
  const P = W.D.moves.mage.spirits, dx = to.x - q.x, dy = to.y - q.y, d = Math.hypot(dx, dy); if (d < (q.rest ? 9 : 2)) { q.rest = true; return; } q.rest = false;
  const go = Math.min(d, q.M.speed * (d > P.far ? P.hurry : 1) * dt); q.x += (dx / d) * go; q.y += (dy / d) * go; if (Math.abs(dx) > 2) q.face = Math.sign(dx);
  const was = Math.floor(q.ran / STRIDE); q.ran += go; if (q.M.kind === 'wolf' && Math.floor(q.ran / STRIDE) > was) { q.prints.push({ x: q.x, y: q.y, at: game.atime }); if (q.prints.length > PRINTS) q.prints.shift(); }
}
/** The fire of a 火蜥蜴, from its mouth on (the blow, and logic for the drawing). */
export const spitBox = (q: Spirit): Box => [0, q.M.reach * q.big, q.M.deep * q.big, 0, q.M.top * q.big];
/** The floor round a 石魔像 its fists strike. */
export const slamZone = (q: Spirit): { x: number; y: number; rx: number; ry: number } => ({ x: q.x, y: q.y, rx: q.M.reach * q.big, ry: q.M.deep * q.big });
/** It could strike `m` from where it is. */
function reaches(q: Spirit, m: Mon): boolean {
  if (q.M.kind === 'golem') return foe(m) && m.z < q.M.top && inEllipse(slamZone(q), m.x - Math.sign(m.x - q.x) * Math.min(m.w / 2, Math.abs(m.x - q.x)), m.y);
  if (!foe(m) || m.z >= q.M.top) return false; const dy = Math.abs(m.y - q.y);
  return q.M.leap ? gap(q, m) <= q.M.reach && dy <= q.M.deep : gap(q, m) <= q.M.reach * q.big - 6 && dy <= q.M.deep * q.big - 2;
}
/** One blow of `q`'s: the skill's own, several on one enemy in one number; a boss is not pushed about by it. */
function strike(h: Hero, q: Spirit, m: Mon): void { const kb = m.kb, k = (q.act?.k ?? 1) * (q.n > 1 ? oneBig()?.mult ?? 1 : 1), hit = k === 1 ? q.M.hit : { ...q.M.hit, mult: (q.M.hit.mult ?? 1) * k, pctK: k }; if (q.past) byHim(() => hitTarget(h, m, hit, q.x, pastName(), q.cast)); else striking(() => mergedFrom(q.src, () => hitTarget(h, m, hit, q.x, q.src, q.cast))); m.kb = kb; }

/** Each step of one that is striking. */
function acting(q: Spirit, h: Hero, dt: number): void {
  const A = q.act!, M = q.M, m = A.m; A.t += dt; if (A.t < M.wind) { if (Math.abs(m.x - q.x) > 1) q.face = Math.sign(m.x - q.x); return; }
  if (M.kind === 'salamander') {
    if (!A.done) {
      A.done = true; const b = spitBox(q), lo = q.x + q.face * b[0], hi = q.x + q.face * b[1]; dbgPush(Math.min(lo, hi), Math.max(lo, hi), q.y, b[2], b[3], b[4], 0, 0.12); sfx('spit');
      for (const o of W.ents) if (foe(o) && boxHit(q, b, o)) strike(h, q, o);
      for (let i = 0; i < 5; i++) W.parts.push({ t: 'ember', x: q.x + q.face * (12 + i * 7), y: q.y, z: 6 + rnd(0, 6), vx: q.face * rnd(20, 60), vz: rnd(10, 40), life: 0.3, max: 0.3, size: 2, col: i % 2 ? FIRE : LAMP });
    }
    if (A.t >= M.wind + SPIT) q.act = null; return;
  }
  if (M.kind === 'golem') { // both fists down: whoever is about it
    if (!A.done) {
      A.done = true; const z = slamZone(q); dbgPush(z.x - z.rx, z.x + z.rx, z.y, z.ry, 0, M.top, 0, 0.16); sfx('golemSlam'); shake(2); stones(q, z.rx);
      for (const o of [...W.ents]) if (reaches(q, o)) strike(h, q, o);
    }
    if (A.t >= M.wind + SLAM) q.act = null; return;
  }
  if (M.kind === 'bird') { // straight down on it, wherever it has gone; then up again on its own wings
    if (!foe(m)) { q.act = null; return; } const u = clamp((A.t - M.wind) / M.leap!, 0, 1), e = u * u, z = m.z + m.h * 0.55; q.x = clamp(A.from.x + (m.x - A.from.x) * e, WALL, ROOM.w - WALL); q.y = A.from.y + (m.y + 1 - A.from.y) * e; q.z = A.from.z + (z - A.from.z) * e;
    if (u >= 1) { A.done = true; strike(h, q, m); sfx('dive'); burst(q.x, q.y, q.z, 7, BOLT, 120, 0.25, 2); q.act = null; } return;
  }
  // the leap: at it, as far as `reach`; there it bites, once, and lands
  const T = M.leap!, u = clamp((A.t - M.wind) / T, 0, 1), step = (M.reach / T) * dt, dx = m.x - q.x, dy = clamp(m.y + A.off, ROOM.top, ROOM.bot) - q.y, off = Math.max(0, gap(q, m) - Math.abs(A.off) / 2);
  q.z = Math.sin(u * Math.PI) * 14;
  if (!A.done && A.gone < M.reach) {
    const d = Math.hypot(off, dy), go = Math.min(step, d); if (d > 0) { q.x = clamp(q.x + Math.sign(dx) * (off / d) * go, WALL, ROOM.w - WALL); q.y = clamp(q.y + (dy / d) * go, ROOM.top, ROOM.bot); } A.gone += step;
    if (d - go <= 3) { A.done = true; if (reaches(q, m)) { strike(h, q, m); sfx('bite'); burst(q.x + q.face * 8, q.y, 14, 6, ICE, 90, 0.3, 2); } }
  }
  if (u >= 1) { q.z = 0; q.act = null; dust(q.x, q.y, 1); }
}

/** How long its fists stay down, s. */
export const SLAM = 0.25;
function stones(q: Spirit, r: number): void {
  dust(q.x, q.y, 10); W.parts.push({ t: 'ringfx', x: q.x, y: q.y, z: 0, r: 6, vr: (r - 6) / 0.16, life: 0.18, max: 0.18, col: GREEN });
  for (let i = 0; i < 8; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-14, 14), y: q.y, z: 3, vx: rnd(-130, 130), vz: rnd(70, 190), life: 0.4, max: 0.4, size: rnd(2, 4), col: i % 3 ? STONE : GREEN, g: 460 });
}
/** Let go of at `at`, 石魔像 `q` would come down on `m` (logic/bond.ts partner, the bot). */
export const landsOn = (q: Spirit, at: { x: number; y: number }, m: Mon): boolean => { const L = q.M.land; return !!L && foe(m) && m.z < L.top && inEllipse({ x: at.x, y: at.y, rx: L.r * q.big, ry: L.r * L.yScale * q.big }, m.x - Math.sign(m.x - at.x) * Math.min(m.w / 2, Math.abs(m.x - at.x)), m.y); };
/** 替身 with a 石魔像 (logic/bond.ts): it drops where he stood, and what is there takes a 重击 of his. */
export function spiritFalls(q: Spirit, cast: number): void { if (q.M.kind !== 'golem') return; q.x = clamp(q.x, WALL, ROOM.w - WALL); q.act = null; q.fall = { left: q.M.fall!, cast }; q.z = FALL_Z; }
const FALL_Z = 34;
function falling(q: Spirit, dt: number): void {
  const F = q.fall!; F.left -= dt; q.z = Math.max(0, FALL_Z * (F.left / q.M.fall!)); if (F.left > 1e-9) return; q.z = 0; q.fall = null; q.next = Math.max(q.next, q.M.after!);
  striking(() => blast(q, q.M.land!, { big: q.big, src: q.src, cast: F.cast })); /* its own, not his hand's: whom he fights stays whom he fights */ stones(q, q.M.land!.r * q.big); shake(6); sfx('golemSlam');
}
/** 共鸣爆发 (logic/bond.ts): every one strikes once more, now, × `k`; one with nobody in reach has a moment to get there. One it owes already: the harder of the two. `only`: these; `at`: that one enemy (共鸣核心, logic/resonate.ts). */
export function spiritsAgain(k: number, wait: number, only: (q: Spirit) => boolean = () => true, at: Mon | null = null): void {
  for (const q of S.all) if (q.bound && only(q)) { const was = q.again && q.again.until >= game.atime ? q.again : null; q.again = { k: Math.max(k, was?.k ?? 0), until: game.atime + wait, at: at ?? was?.at ?? null }; }
}
/** Whom it has been sent at, while that lasts. */
const sentAt = (q: Spirit): Mon | null => (q.again?.at && q.again.until >= game.atime && foe(q.again.at) && W.ents.includes(q.again.at) ? q.again.at : null);
/** Up to where it belongs over (or about) somebody. */
function flutter(q: Spirit, m: Mon | null, dt: number): void { const to = (m ? m.h + m.z : 14) + q.M.high!; q.z += clamp(to - q.z, -260 * dt, 260 * dt); }
/** Whom `q` strikes now, or null: a 石魔像 whoever is near while he fights at all, a 雷鸟 whom he fights once it owes a dive, the others whom he fights. */
function prey(q: Spirit, m: Mon | null, h: Hero): { m: Mon; k: number; /** on top of its own time (共鸣爆发) */ more?: true } | null {
  if (q.met && game.atime - q.met.at < MEET) return null;
  const near = (): Mon | undefined => W.ents.filter((o) => reaches(q, o)).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0];
  if (q.again) { if (q.again.until < game.atime) q.again = null; else { const to = sentAt(q), o = to ? (reaches(q, to) ? to : undefined) : m && reaches(q, m) ? m : near(); if (o) { const k = q.again.k; q.again = null; return { m: o, k, more: true }; } } }
  if (q.next > 1e-9) return null;
  if (q.M.kind === 'golem') { const o = !h.dead && game.atime - lastStruck().at <= W.D.moves.mage.spirits.active ? near() : undefined; return o ? { m: o, k: 1 } : null; }
  if (!m || !reaches(q, m) || (q.M.blows && !q.due)) return null; q.due = false; return { m, k: 1 };
}

/** Each step (game time): their time runs, they go where they belong and strike; its time over, one is gone in a puff of light. */
export function spiritTick(h: Hero, dt: number): void {
  if (!S.all.length) { S.hold = holdK(); return; } gather(); const m = fought(h), nth = new Map<string, number>(); const up = riding(h), ride = stagRuns(h); let drawn = 0; if (m) sideOf(h, m, dt); else S.side.m = null;
  if (h.dead) { for (const q of S.all) if (q.bound) leaves(q); S.all = S.all.filter((q) => !q.bound); } // fallen: the bonds are gone
  S.all.forEach((q, i) => {
    const k = nth.get(q.src) ?? 0; nth.set(q.src, k + 1);
    q.t += dt; q.left -= dt; q.next = Math.max(0, q.next - dt); if (q.left <= 0) { leaves(q); return; }
    if (h.dead) { q.act = null; q.z = 0; q.target = null; return; }
    q.target = m; if (q.M.blows && blowsNow() - q.blows >= q.M.blows) { q.blows += q.M.blows; q.due = true; } // one owed at a time
    if (up && q.bound && q.M.kind !== 'golem') { // 星灵 (BACKLOG 264): they look up as it rises, then are drawn along behind; none strikes of itself
      q.act = null; q.again = null; q.rest = !ride; if (q.M.high) flutter(q, null, dt); else q.z = 0; if (!ride) { q.face = Math.sign(h.x - q.x) || h.face; return; }
      const to = trailAt(h, ride, drawn++), s = Math.min(1, ride.trail.pull * dt), dx = (to.x - q.x) * s, dy = (to.y - q.y) * s; q.x += dx; q.y += dy; q.ran += Math.hypot(dx, dy); if (Math.abs(dx) > 0.5) q.face = Math.sign(dx); return;
    }
    if (tradedWith(q)) return; if (q.fall) { falling(q, dt); return; } if (q.act) { acting(q, h, dt); return; }
    const p = prey(q, m, h); if (p) { q.act = { m: p.m, k: p.k, t: 0, gone: 0, done: false, off: rowOf(k) * W.D.moves.mage.spirits.row, from: { x: q.x, y: q.y, z: q.z } }; if (!p.more) q.next = q.M.every; if (p.m.x !== q.x) q.face = Math.sign(p.m.x - q.x); return; }
    if (q.M.kind === 'golem') return; const to = sentAt(q) ?? (q.again && netNow() ? m : null); /* 共鸣核心: a blow asked of it, straight there */ if (q.M.high) flutter(q, to ?? m, dt);
    if (to) { q.rest = false; walk(q, { x: clamp(to.x + (Math.sign(q.x - to.x) || -h.face) * (to.w / 2 + Math.min(standOf(q), farOff(q))), WALL, ROOM.w - WALL), y: to.y }, dt); return; }
    walk(q, place(q, m ? k : i, h, m, sideFor(i)), dt); if (q.rest) { const at = m ? m.x - q.x : 0; q.face = at ? Math.sign(at) : h.face; }
  });
  S.all = S.all.filter((q) => q.left > 0);
}
/** A new room (logic/flow.ts): they come along, about the hero. */
export function spiritsFollow(h: Hero): void {
  bondMoved(); S.side.m = null;
  S.all.forEach((q, i) => { Object.assign(q, { x: h.x, y: h.y, z: 0, face: h.face, act: null, target: null, rest: q.M.kind === 'golem', prints: [], again: null, fall: null }); q.x = h.x - h.face; Object.assign(q, place(q, i, h, null)); });
}
