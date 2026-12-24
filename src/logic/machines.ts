// 发条师's machines (BACKLOG 205, SPEC M8 6., docs/CLASS.md 机械的规矩): one table of every machine out — which, where, how much
// spring is left, how often it was wound (BACKLOG 208 winds). They act on the hero's word: a 哨戒炮台 fires only within
// `moves.gunner.active` s of the hero's own last hit, at the enemy the hero is fighting, else at the nearest it reaches; the
// 发条兵 is sent by the press itself. No actors: they take no hits, block nobody and have no outline. What they strike is the
// skill's (damage module, stats). Numbers: data/skills.json `machine`. 亡灵骑士's table (knight.ts) is its own.
import { game, W, sfx } from './state';
import { ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dust, shake } from './fx';
import { hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { bigOf } from './pace';
import { statusOf } from './status';
import { blast } from './blast';
import type { MachineSpec, MoveSpec } from './data';
import type { Hero, Mon } from './types';

type Runner = Extract<MachineSpec, { kind: 'windup' }>;
type Gun = Extract<MachineSpec, { kind: 'turret' }>;
/** `left` of `life`: spring left, s; `loose`: how many times it was wound again; `big`: its range factor; `ran`: px a 发条兵 has run; `next`: s to a 炮台's next shot; `shot`: its last one, for the picture. */
export interface Machine { M: MachineSpec; src: string; cast: number; x: number; y: number; face: number; left: number; life: number; loose: number; big: number; t: number; ran: number; next: number; target: Mon | null; shot: { at: number; x: number; y: number; z: number } | null }

const S = { all: [] as Machine[], /** the enemy the hero struck last, and when */ foe: null as Mon | null, at: -Infinity, /** a machine is striking now */ mine: false, /** the cast that set the last one down */ cast: -1 };
/** A new run, 一键复位, another branch or class: none. */
export function resetMachines(): void { Object.assign(S, { all: [], foe: null, at: -Infinity, mine: false, cast: -1 }); }
/** Every machine out, oldest first (the picture, state(), the tests). */
export const machinesOut = (): readonly Machine[] => S.all;
/** How high a 炮台's muzzle is, px. */
export const BARREL = 15;

/** Every hit of the hero's side on an enemy (logic/combat.ts): one of the hero's own is what the machines wait for. False: a machine's. */
export function foeStruck(m: Mon): boolean { if (S.mine) return false; S.foe = m; S.at = game.atime; return true; }
/** The hero has struck an enemy within the last `active` s. */
export const machinesActive = (): boolean => game.atime - S.at <= W.D.moves.gunner.active;

/** Something a machine may strike: a living enemy that has come in and can be hurt; no story prop. */
const foe = (m: Mon): boolean => !m.dead && !m.remove && m.kind !== 'prop' && m.state !== 'spawn' && statusOf(m) !== 'inv';
const gap = (q: Machine, m: Mon): number => Math.max(0, Math.abs(m.x - q.x) - m.w / 2);
/** The one it goes for within `reach` px: whom the hero is fighting, else the nearest (`ahead`: only on the side it faces). */
function pick(q: Machine, reach: number, ahead = false): Mon | null {
  const ok = (m: Mon): boolean => foe(m) && gap(q, m) <= reach;
  if (S.foe && machinesActive() && W.ents.includes(S.foe) && ok(S.foe)) return S.foe;
  return W.ents.filter((m) => ok(m) && (!ahead || (m.x - q.x) * q.face + m.w / 2 >= 0)).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0] ?? null;
}
/** What a machine strikes counts as its own, not as the hero's hand. */
function striking<T>(f: () => T): T { S.mine = true; try { return f(); } finally { S.mine = false; } }

/** Each step of a move that sets one down: at `machine.t`, `ahead` px in front. */
export function machineMove(h: Hero, d: MoveSpec, t: number): void {
  const M = d.machine; if (!M || t < M.t || S.cast === h.cast) return;
  S.cast = h.cast;
  const x = clamp(h.x + h.face * M.ahead, 20, ROOM.w - 20);
  S.all.push({ M, src: h.mkey ?? 'other', cast: h.cast, x, y: h.y, face: h.face, left: M.life, life: M.life, loose: 0, big: bigOf(h), t: 0, ran: 0, next: 0, target: null, shot: null });
  dust(x, h.y, 5); sfx('windkey');
}

/** Each step (game time): springs run down, a 发条兵 runs, a 炮台 turns and fires. One whose spring is out falls apart. */
export function machineTick(h: Hero, dt: number): void {
  if (!S.all.length) return;
  for (const q of [...S.all]) {
    q.t += dt; q.left -= dt;
    if (q.left <= 0) { drop(q); scrap(q); continue; }
    if (q.M.kind === 'windup') run(q, q.M, dt); else guard(q, q.M, h, dt);
  }
}
const drop = (q: Machine): void => { S.all = S.all.filter((o) => o !== q); };

function run(q: Machine, M: Runner, dt: number): void {
  if (!q.target || !foe(q.target) || !W.ents.includes(q.target)) q.target = pick(q, M.sight, true);
  const tg = q.target, step = M.speed * dt; q.ran += step;
  if (tg) {
    const dx = tg.x - q.x, dy = tg.y - q.y, d = Math.hypot(dx, dy), s = d > 0 ? Math.min(1, step / d) : 0;
    if (Math.abs(dx) > 1) q.face = Math.sign(dx);
    q.x += dx * s; q.y += dy * s;
    if (gap(q, tg) <= M.touch && Math.abs(tg.y - q.y) <= M.touch) blow(q, M);
    return;
  }
  q.x += q.face * step;
  if (q.ran >= M.run || q.x <= 20 || q.x >= ROOM.w - 20) { q.x = clamp(q.x, 20, ROOM.w - 20); blow(q, M); }
}
function blow(q: Machine, M: Runner): void {
  drop(q); shake(3); sfx('boom'); fireFx(q.x, q.y, M.blast.r * q.big);
  striking(() => blast(q, M.blast, { big: q.big, src: q.src, cast: q.cast, own: false }));
}

function guard(q: Machine, M: Gun, h: Hero, dt: number): void {
  q.next = Math.max(0, q.next - dt);
  q.target = !h.dead && machinesActive() ? pick(q, M.range * q.big) : null;
  const tg = q.target; if (!tg) return;
  if (Math.abs(tg.x - q.x) > 1) q.face = Math.sign(tg.x - q.x);
  if (q.next > 0) return;
  q.next = M.every; q.shot = { at: game.atime, x: tg.x - q.face * tg.w / 4, y: tg.y, z: tg.z + Math.min(tg.h * 0.6, 30) };
  const { mult, knock, stun, stop } = M, x = q.x + q.face * 12;
  for (const [size, col] of [[5, FIRE], [2, GOLD]] as const) W.parts.push({ t: 'spark', x, y: q.y, z: BARREL, vx: 0, vz: 0, life: 0.034, max: 0.034, size, col });
  W.parts.push({ t: 'smoke', x, y: q.y, z: BARREL + 2, vx: q.face * rnd(4, 12), vz: rnd(8, 16), life: 0.35, max: 0.35, size: 2, col: SMOKE });
  sfx('turret');
  // several of them on one enemy show one number (合并的数字, BACKLOG 126)
  striking(() => mergedFrom(q.src, () => hitTarget(h, tg, { mult, knock, stun, stop }, q.x, q.src, q.cast)));
}

/** A new room (logic/flow.ts): the 炮台 whose spring still runs come along, set up in front of the hero; a 发条兵 stays behind. */
export function machinesFollow(h: Hero): void {
  const F = W.D.moves.gunner.follow; S.foe = null; S.at = -Infinity;
  S.all = S.all.filter((q) => q.M.kind !== 'windup');
  S.all.forEach((q, i) => Object.assign(q, { x: clamp(h.x + h.face * (F.ahead + i * F.gap), 20, ROOM.w - 20), y: clamp(h.y + (i % 2 ? F.row : -F.row), ROOM.top, ROOM.bot), face: h.face, target: null, shot: null }));
}

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', IRON = '#565668', BRASS = '#b08d57', SMOKE = '#5a5a68';
/** A shell or a 发条兵 going off (docs/ART.md: a ball of lamp orange, bits of iron and brass). */
export function fireFx(x: number, y: number, r: number): void {
  const at = { x, y };
  W.parts.push({ t: 'ringfx', ...at, z: 0, r: 6, vr: (r - 6) / 0.2, life: 0.2, max: 0.2, col: LAMP });
  burst(x, y, 10, 12, FIRE, 110, 0.2, 5); burst(x, y, 10, 6, GOLD, 60, 0.16, 4);
  for (let i = 0; i < 18; i++) W.parts.push({ t: 'spark', ...at, z: 6, vx: rnd(-r * 2, r * 2), vz: rnd(40, 180), life: 0.38, max: 0.38, size: rnd(2, 4), col: [BRASS, LAMP, FIRE, IRON][i % 4], g: 460 });
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'smoke', x: x + rnd(-12, 12), y, z: rnd(3, 20), vx: rnd(-20, 20), vz: rnd(12, 30), life: 0.6, max: 0.6, size: rnd(4, 7), col: SMOKE });
}
/** Its spring is out: the parts clatter to the floor and are gone 0.6 s later. */
function scrap(q: Machine): void {
  for (let i = 0; i < 12; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-5, 5), y: q.y, z: rnd(4, 18), vx: rnd(-45, 45), vz: rnd(10, 80), life: 0.6, max: 0.6, size: rnd(2, 4), col: i % 3 ? BRASS : IRON, g: 420 });
  dust(q.x, q.y, 3); sfx('scrap');
}
