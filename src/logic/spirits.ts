// The 精灵 (BACKLOG 250, SPEC M9 7., docs/CLASS.md 精灵的规矩): one table of all that are out, as the 枪手's machines have theirs
// (logic/machines.ts). They fight on the hero's word only: within `active` s of the hero's own last hit, and only the one the hero
// is fighting, from its far side. Else they keep about the hero, through every door. No actors: nothing strikes them, they
// block nobody, they have no outline. What they strike is the skill's. How many there are has no limit. They stay `life` s; a 召唤师's stay
// for good, each holding some of his MP (立约, logic/bond.ts, BACKLOG 253). Numbers: `spirit` in data/skills.json, `mage.spirits` in data/moves.json.
import { game, sfx, W } from './state';
import { ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dbgPush, dust } from './fx';
import { boxHit, hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { bigOf } from './pace';
import { bondCore, bondMoved, crowded, tradedWith } from './bond';
import { skillSpec } from './branch';
import { save } from './state';
import { foe, gap, lastStruck, striking } from './machines';
import type { Box, MoveSpec, SkillKey, SpiritSpec } from './data';
import type { Hero, Mon } from './types';

const GOLD = '#ffd36b', GREEN = '#3fcf6e', FIRE = '#ff8a2a', LAMP = '#ffb347', ICE = '#bcd7ff';
/** `left`: s it still stays; `next`: s until it may strike again; `t`: s since it was called; `ran`: px it has gone (its legs); `row`: which of those about the hero (looks and place); `rest`: it is where it belongs;
 * `act`: striking at `m`, `t` s into it, `from` where it leapt off, `done`: it has struck; `prints`: where a 冰狼 last trod. */
export interface Spirit { M: SpiritSpec; src: string; cast: number; x: number; y: number; z: number; face: number; big: number; left: number; t: number; next: number; ran: number; rest: boolean; target: Mon | null; act: { m: Mon; t: number; gone: number; done: boolean; /** px off its row a 冰狼 comes down, so several do not lie on one spot */ off: number } | null; prints: { x: number; y: number; at: number }[]; /** 立约: it stays, and holds some of his MP. */ bound: boolean; /** Game time the line up to it last swept somebody. */ swept: number }

const S = { all: [] as Spirit[], /** the cast that called the last one */ cast: -1, /** which side of `m` they keep to, and for how long the hero has been on that same side */ side: { m: null as Mon | null, dir: 1, wrong: 0 } };
/** A new run, 一键复位, another branch or class: none. */
export function resetSpirits(): void { S.all = []; S.cast = -1; S.side = { m: null, dir: 1, wrong: 0 }; }
/** Every one that is out, the first come first. */
export const spiritsOut = (): readonly Spirit[] => S.all;

/** How long a 火蜥蜴 goes on spitting once it began, s; how far off a wall they keep, px. */
export const SPIT = 0.25;
const WALL = 20;
/** Three abreast, then the next row behind. */
const ABREAST = 3;
/** px of its way between two prints; how many stay. */
const STRIDE = 22, PRINTS = 3;

/** Each step of a move that calls one: at `spirit.t`, up out of the floor `ahead` px in front. */
export function spiritMove(h: Hero, d: MoveSpec, t: number): void {
  const M = d.spirit; if (!M || t < M.t || S.cast === h.cast) return; S.cast = h.cast;
  const x = clamp(h.x + h.face * M.ahead, WALL, ROOM.w - WALL), y = h.y, src = h.mkey ?? 'other', bound = !!bondCore() && skillSpec(src as never)?.school === save.branch;
  if (bound) while (crowded(M.hold)) { const o = S.all.find((q) => q.bound && q.M.hold > 0); if (!o) break; leaves(o); S.all = S.all.filter((q) => q !== o); } // no room: the first come gives its place up
  S.all.push({ M, src, cast: h.cast, x, y, z: 0, face: h.face, big: bigOf(h), left: bound ? Infinity : M.life, t: 0, next: 0.2, ran: 0, rest: false, target: null, act: null, prints: [], bound, swept: -Infinity });
  dust(x, y, 6); burst(x, y, 6, 8, GREEN, 70, 0.35, 2); burst(x, y, 6, 5, GOLD, 50, 0.3, 2); sfx(M.kind === 'wolf' ? 'wolf' : 'lizard');
}

/** 卢恩's in the 训练场 (BACKLOG 255): `n` of skill `src` beside the hero at once, bound to him for as long as they are out, holding none of his MP. */
export function lendSpirits(h: Hero, src: SkillKey, n: number): void {
  const M = skillSpec(src)?.spirit; if (!M) return;
  for (let i = 0; i < n; i++) { const q: Spirit = { M: { ...M, hold: 0 }, src, cast: -1, x: h.x - h.face, y: h.y, z: 0, face: h.face, big: bigOf(h), left: Infinity, t: 0, next: 0.2, ran: 0, rest: false, target: null, act: null, prints: [], bound: true, swept: -Infinity }; S.all.push(q); Object.assign(q, place(q, S.all.length - 1, h, null)); burst(q.x, q.y, 6, 8, GREEN, 70, 0.35, 2); }
  sfx('lizard');
}

/** One goes: a puff of light. */
function leaves(q: Spirit): void { burst(q.x, q.y, q.z + 8, 10, GOLD, 60, 0.45, 2); if (q.bound) { burst(q.x, q.y, q.z + 6, 6, GREEN, 60, 0.4, 2); sfx('partWays'); } }

/** Whom they fight now: the one the hero's own hand struck last, for a while after. */
function fought(h: Hero): Mon | null {
  const { m, at } = lastStruck(); return !h.dead && m && game.atime - at <= W.D.moves.mage.spirits.active && !m.dead && !m.remove && W.ents.includes(m) ? m : null;
}
/** Which of three rows the `i`th keeps to: its middle, before it, behind it. */
const rowOf = (i: number): number => ((i + 1) % ABREAST) - 1;
/** Which side of `m` they belong on: the one the hero is not. */
function sideOf(h: Hero, m: Mon, dt: number): void {
  const s = S.side, P = W.D.moves.mage.spirits, to = Math.sign(m.x - h.x) || h.face; if (s.m !== m) { s.m = m; s.dir = to; s.wrong = 0; return; }
  if (to === s.dir) { s.wrong = 0; return; } s.wrong += dt; if (s.wrong >= P.stays || Math.abs(m.x - h.x) - m.w / 2 > P.past) { s.dir = to; s.wrong = 0; }
}
/** Its place (the `i`th of its kind; of all, with nobody to fight): beyond whom it fights, seen from the hero; with nobody to fight, behind the hero (on the side it is on already). */
function place(q: Spirit, i: number, h: Hero, m: Mon | null): { x: number; y: number } {
  const P = W.D.moves.mage.spirits, row = rowOf(i), back = Math.floor(i / ABREAST); let x: number, y: number;
  if (m) {
    const side = S.side.dir, half = m.w / 2, room = side > 0 ? m.x < ROOM.w - WALL - 6 : m.x > WALL + 6 /* nowhere to stand beyond one at the wall */, near = room && (q.x - m.x) * side < 0 && Math.abs(q.x - m.x) < half + 30;
    x = m.x + side * (half + Math.min(q.M.stand + back * q.M.behind + (row + 1) * P.slant, q.M.reach * q.big - 10) /* the last row too can reach */); y = m.y + (near ? (q.y < m.y ? -1 : 1) * 16 /* round it, not through it */ : row * q.M.row);
    if (x < WALL || x > ROOM.w - WALL) x = clamp(x, WALL, ROOM.w - WALL);
  } else { const side = Math.sign(q.x - h.x) || -h.face; x = h.x + side * (20 + (i + 1) * P.gap); if (x < WALL || x > ROOM.w - WALL) x = h.x - side * (20 + (i + 1) * P.gap); x = clamp(x, WALL, ROOM.w - WALL); y = h.y + (i % 2 ? P.row : -P.row); }
  return { x, y: clamp(y, ROOM.top, ROOM.bot) };
}
/** On its feet, one step to (x, y); there: it rests until its place is well away again. */
function walk(q: Spirit, to: { x: number; y: number }, dt: number): void {
  const P = W.D.moves.mage.spirits, dx = to.x - q.x, dy = to.y - q.y, d = Math.hypot(dx, dy); if (d < (q.rest ? 9 : 2)) { q.rest = true; return; } q.rest = false;
  const go = Math.min(d, q.M.speed * (d > P.far ? P.hurry : 1) * dt); q.x += (dx / d) * go; q.y += (dy / d) * go; if (Math.abs(dx) > 2) q.face = Math.sign(dx);
  const was = Math.floor(q.ran / STRIDE); q.ran += go; if (q.M.kind === 'wolf' && Math.floor(q.ran / STRIDE) > was) { q.prints.push({ x: q.x, y: q.y, at: game.atime }); if (q.prints.length > PRINTS) q.prints.shift(); }
}
/** The fire of a 火蜥蜴, from its mouth on (the blow, and logic for the drawing). */
export const spitBox = (q: Spirit): Box => [0, q.M.reach * q.big, q.M.deep * q.big, 0, q.M.top * q.big];
/** It could strike `m` from where it is. */
function reaches(q: Spirit, m: Mon): boolean {
  if (!foe(m) || m.z >= q.M.top) return false; const dy = Math.abs(m.y - q.y);
  return q.M.kind === 'wolf' ? gap(q, m) <= q.M.reach && dy <= q.M.deep : gap(q, m) <= q.M.reach * q.big - 6 && dy <= q.M.deep * q.big - 2;
}
/** One blow of `q`'s: the skill's own, several on one enemy in one number; a boss is not pushed about by it. */
function strike(h: Hero, q: Spirit, m: Mon): void { const kb = m.kb; striking(() => mergedFrom(q.src, () => hitTarget(h, m, q.M.hit, q.x, q.src, q.cast))); m.kb = kb; }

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
  // the leap: at it, as far as `reach`; there it bites, once, and lands
  const T = M.leap!, u = clamp((A.t - M.wind) / T, 0, 1), step = (M.reach / T) * dt, dx = m.x - q.x, dy = clamp(m.y + A.off, ROOM.top, ROOM.bot) - q.y, off = Math.max(0, gap(q, m) - Math.abs(A.off) / 2);
  q.z = Math.sin(u * Math.PI) * 14;
  if (!A.done && A.gone < M.reach) {
    const d = Math.hypot(off, dy), go = Math.min(step, d); if (d > 0) { q.x = clamp(q.x + Math.sign(dx) * (off / d) * go, WALL, ROOM.w - WALL); q.y = clamp(q.y + (dy / d) * go, ROOM.top, ROOM.bot); } A.gone += step;
    if (d - go <= 3) { A.done = true; if (reaches(q, m)) { strike(h, q, m); sfx('bite'); burst(q.x + q.face * 8, q.y, 14, 6, ICE, 90, 0.3, 2); } }
  }
  if (u >= 1) { q.z = 0; q.act = null; dust(q.x, q.y, 1); }
}

/** Each step (game time): their time runs, they go where they belong and strike; its time over, one is gone in a puff of light. */
export function spiritTick(h: Hero, dt: number): void {
  if (!S.all.length) return; const m = fought(h), nth = new Map<string, number>(); if (m) sideOf(h, m, dt); else S.side.m = null;
  if (h.dead) { for (const q of S.all) if (q.bound) leaves(q); S.all = S.all.filter((q) => !q.bound); } // fallen: the bonds are gone
  S.all.forEach((q, i) => {
    const k = nth.get(q.src) ?? 0; nth.set(q.src, k + 1);
    q.t += dt; q.left -= dt; q.next = Math.max(0, q.next - dt); if (q.left <= 0) { leaves(q); return; }
    if (h.dead) { q.act = null; q.z = 0; q.target = null; return; }
    q.target = m; if (tradedWith(q)) return; if (q.act) { acting(q, h, dt); return; }
    if (m && q.next <= 1e-9 && reaches(q, m)) { q.act = { m, t: 0, gone: 0, done: false, off: rowOf(k) * W.D.moves.mage.spirits.row }; q.next = q.M.every; return; }
    walk(q, place(q, m ? k : i, h, m), dt); if (q.rest) { const at = m ? m.x - q.x : 0; q.face = at ? Math.sign(at) : h.face; }
  });
  S.all = S.all.filter((q) => q.left > 0);
}
/** A new room (logic/flow.ts): they come along, about the hero. */
export function spiritsFollow(h: Hero): void {
  bondMoved(); S.side.m = null;
  S.all.forEach((q, i) => { Object.assign(q, { x: h.x, y: h.y, z: 0, face: h.face, act: null, target: null, rest: false, prints: [] }); q.x = h.x - h.face; Object.assign(q, place(q, i, h, null)); });
}
