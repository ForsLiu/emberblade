// The 通用防具套 on a 魔法师 (BACKLOG 256, SPEC M9 魔法师的套装和史诗, docs/CLASS.md 四套通用防具套，穿在魔法师身上): 巡夜者 changes 引星 (3 件 its
// radius; 5 件 held, the star hangs overhead and grows, the spot goes the way held, let go it comes down), 灰烬 扫光 (3 件 its reach; 5 件 the
// light goes once round the hero like a beacon's, then the finisher of logic/setMoves.ts), 黄铜 闪现 (3 件 how far; 5 件 three balls of fire
// along the way in place of its burst), 晨曦 气浪 (logic/setForms.ts: the reach, the pillar). These are the skill itself (改技能本身的). Numbers: data/sets.json.
import { walked } from './eyed';
import { game, sfx, W } from './state';
import { inp } from './input';
import { ROOM } from './consts';
import { clamp } from './util';
import { burst, dbgPush, shake } from './fx';
import { hitTarget } from './combat';
import { blast } from './blast';
import { inEllipse } from './zones';
import { strikeSpots } from './choice';
import { statusOf } from './status';
import { heroSpeeds } from './pace';
import { crowdSpot, WALL } from './arcane';
import { noteBurst } from './setForms';
import { byHim, pastDoes, pastName, type Past } from './past';
import { lerp } from './blade';
import { skillBonus } from './sets';
import type { Hoard, MoveSpec, StarSpec, Sweep, Trail } from './data';
import type { Hero, Mon } from './types';

/** A move as these sets make it. */
export type MageMove = MoveSpec & { hoard?: Hoard; sweep?: Sweep; trail?: Trail };
const FIRE = '#ff8a2a', LAMP = '#ffb347', STAR = '#fff6d8', GOLD = '#ffd36b';

/** Skill move `d` as bonus `b` of the set that changes it makes it (logic/setMoves.ts setMove, before 技能范围). */
export function mageForm(b: Record<string, unknown>, d: MoveSpec): MoveSpec {
  const wide = b.blast as number | undefined, far = b.range as number | undefined, dist = b.dist as number | undefined, H = b.hoard as Hoard | undefined, S = b.sweep as Sweep | undefined, T = b.trail as Trail | undefined;
  if (wide && d.star) d = { ...d, star: { ...d.star, r: d.star.r * wide } };
  if (H && d.star) d = { ...d, hoard: H } as MageMove;
  if (far && d.multi && d.moveY) { const m = d.multi.box; d = { ...d, multi: { ...d.multi, box: [m[0], m[1] * far, m[2], m[3], m[4]] } }; }
  // round once, then the finisher: nothing cuts it short before (as 快枪's ring, BACKLOG 211)
  if (S && d.multi) { const m = d.multi, to = m.from + S.time, r = S.r * (far ?? 1); d = { ...d, dur: to + S.every, cancel: to + S.every + 1, sweep: { ...S, r }, multi: { ...m, to, box: [-r, r, r * S.yScale, m.box[3], m.box[4]] } } as MageMove; }
  if (dist && d.blink) d = { ...d, blink: { ...d.blink, dist: d.blink.dist * dist, deep: d.blink.deep * dist } };
  if (T && d.blink) d = { ...d, trail: T } as MageMove;
  return d;
}

// ---- 巡夜者 5 件

/** The 引星 held now: its cast, how full (0 to 1), where it is to come down, whether the player has moved that; `wx`, `wy`: the way already held when it began, which only walks until let go; `goal`: how full a bot lets it get (null: a player's, while the key is down). */
const G = { cast: -1, p: 0, x: 0, y: 0, own: false, out: false, goal: null as number | null, cd: 0, at: 0, seen: 0, wx: 0, wy: 0 };
/** A bot is about to press it and will hold it until `p` full. */
let wish: { p: number; at: number } | null = null;
/** Skill `k` can be held as the hero is dressed now (the 修炼场's sequence: for so many seconds). */
export const hoardOf = (k: string): Hoard | null => (skillBonus(k).hoard as Hoard | undefined) ?? null;
export function aimHoard(p: number): void { wish = { p, at: game.atime }; }
/** How often, s, the spot looks for the crowd again until it is moved by hand. */
const LOOK = 0.1;
const starAs = (S: StarSpec, H: Hoard, p: number): StarSpec => ({ ...S, mult: (S.mult ?? 1) * lerp(H.mult, p), r: S.r * lerp(H.r, p) });
/** A step of a move with `hoard`: true while the star is held, the move's clock standing still. The cooldown is kept full meanwhile, as of anything charged. */
export function hoardHolds(e: Hero, d: MageMove, t: number, mdt: number): boolean {
  const H = d.hoard, S = d.star, k = e.mkey; if (!H || !S || !k) return false;
  if (G.cast !== e.cast) { Object.assign(G, { cast: e.cast, p: 0, own: false, out: false, goal: wish && game.atime - wish.at < 0.1 ? wish.p : null, cd: e.cds[k as 'starcall'] ?? 0, at: game.atime, seen: -Infinity, wx: Math.sign(inp.ax), wy: Math.sign(inp.ay) }); wish = null; }
  if (Math.sign(inp.ax) !== G.wx) G.wx = 0; if (Math.sign(inp.ay) !== G.wy) G.wy = 0; const ax = G.wx ? 0 : inp.ax, ay = G.wy ? 0 : inp.ay;
  if (G.out || t < H.at) { G.at = game.atime; return false; }
  const big = (d as { big?: number }).big ?? 1, dt = game.atime - G.at; G.at = game.atime; G.p = Math.min(1, G.p + mdt / H.full); (e.cds as Record<string, number>)[k] = G.cd;
  if (G.goal === null && (ax || ay)) { if (G.seen < 0) look(e, S, H, big); G.own = true; G.x += ax * H.aim * dt; G.y += ay * H.aim * S.yScale * dt; } // (the floor is seen from the side: as slow up and down as the ring is flat)
  if (!G.own && game.atime - G.seen >= LOOK) look(e, S, H, big);
  G.x = clamp(e.x + e.face * clamp((G.x - e.x) * e.face, S.near, S.far), WALL, ROOM.w - WALL); G.y = clamp(G.y, ROOM.top, ROOM.bot);
  if (G.p >= (G.goal ?? 1) - 1e-9 || (G.goal === null && !inp.held[k])) { G.out = true; return false; }
  const v = W.D.hero.walk * H.walk * (1 + heroSpeeds().ms); e.vx = inp.ax * v; e.vy = inp.ay * v * 0.7; walked(e, e.vx, e.vy); // slower only while it is held: a tap walks as the plain one
  e.mt = H.at; return true;
}
function look(e: Hero, S: StarSpec, H: Hoard, big: number): void { const r = starAs(S, H, G.p).r * big, c = crowdSpot(e, S, r, r * S.yScale); G.x = c.x; G.y = c.y; G.seen = game.atime; }
/** 引星 of the move under way goes out: as it was gathered and where to; null: a plain one. */
export function hoarded(e: Hero, d: MageMove): { S: StarSpec; x: number; y: number; p: number } | null { return d.hoard && d.star && G.cast === e.cast ? { S: starAs(d.star, d.hoard, G.p), x: G.x, y: G.y, p: G.p } : null; }
/** The star held overhead now (the drawing, the tests): how full, where it is to come down and how wide; null: none. */
export function hoardNow(): { p: number; x: number; y: number; r: number; yScale: number } | null {
  const h = W.hero, d = h?.move as MageMove | null | undefined; if (!h || h.state !== 'move' || !d?.hoard || !d.star || G.cast !== h.cast || G.out || h.mt < d.hoard.at || G.seen < 0) return null;
  return { p: G.p, x: G.x, y: G.y, r: starAs(d.star, d.hoard, G.p).r * ((d as { big?: number }).big ?? 1), yScale: d.star.yScale };
}

// ---- 灰烬 5 件

const TURN = Math.PI * 2;
/** Strikes of the light going round: those done of the cast under way, and how often each enemy was struck by it. */
const L = { cast: -1, n: 0, got: new Map<Mon, number>() }, pasts = new WeakMap<Past, Map<Mon, number>>();
/** Where the light points `t` s into the move, 0 straight ahead, a quarter toward the front of the picture, to a whole turn. */
export const sweepAt = (d: MageMove, t: number): number => clamp((t - (d.multi?.from ?? 0)) / d.sweep!.time, 0, 1) * TURN;
/** Whom the light at `turn` round (`o`) has just passed, on the floor's own terms: `hits` strikes' worth of the way behind it. */
function passed(o: { x: number; y: number; z: number; face: number }, S: Sweep, turn: number, big: number, top: number): Mon[] {
  const r = S.r * big, wide = TURN * S.every * S.hits / S.time;
  return W.ents.filter((m) => {
    if (m.dead || m.remove || m.state === 'spawn' || statusOf(m) === 'inv' || m.z - o.z >= top) return false;
    const dx = m.x - o.x; if (!inEllipse({ x: o.x, y: o.y, rx: r, ry: r * S.yScale }, o.x + Math.sign(dx) * Math.max(0, Math.abs(dx) - m.w / 2), m.y)) return false;
    const a = Math.atan2((m.y - o.y) / S.yScale, dx * o.face), back = (((turn - a) % TURN) + TURN) % TURN; return back < wide - 1e-6;
  });
}
/** Each step of a move with `sweep`: every strike whose time has come; an 奇术师's 旧我 does each again. */
export function sweepStep(e: Hero, d: MageMove, t: number): void {
  const S = d.sweep, M = d.multi; if (!S || !M) return; if (L.cast !== e.cast) { L.cast = e.cast; L.n = 0; L.got = new Map(); }
  const big = (d as { big?: number }).big ?? 1, all = Math.round(S.time / S.every), k = e.mkey ?? 'other', h = { mult: S.mult, knock: M.knock, stun: M.stun, stop: S.stop };
  while (L.n <= all && t >= M.from + L.n * S.every - 1e-9) {
    const turn = TURN * (L.n++) / all, r = S.r * big; dbgPush(e.x - r, e.x + r, e.y, r * S.yScale, 0, M.box[4], 0, S.every);
    for (const m of passed(e, S, turn, big, M.box[4])) { const n = L.got.get(m) ?? 0; if (n < S.hits && hitTarget(e, m, n ? h : { ...h, stop: S.first }, e.x, k, e.cast)) L.got.set(m, n + 1); }
    if (game.choice) strikeSpots((s) => inEllipse({ x: e.x, y: e.y, rx: r, ry: r * S.yScale }, s.x, s.y), { cast: e.cast, key: k });
    if (L.n % 3 === 1) sfx('ray', { step: Math.round((L.n / all) * (W.D.sfx.sounds.ray.scale!.length - 1)) });
    pastDoes(e, (q) => {
      let got = pasts.get(q); if (!got) pasts.set(q, got = new Map()); const now = W.hero, w = { ...h, mult: S.mult * q.k, stop: 0 }; if (!now) return;
      for (const m of passed(q, S, turn, big, M.box[4])) { const n = got.get(m) ?? 0; if (n < S.hits && byHim(() => hitTarget(now, m, w, q.x, pastName(), q.cast))) got.set(m, n + 1); }
    });
  }
}

// ---- 黄铜 5 件

/** The balls of fire lying along a 闪现's way, each going off at `at` (game time), a little bigger to look at than the one before. */
export interface Fire { x: number; y: number; at: number; lit: number; i: number; n: number; big: number; src: string; cast: number; B: Trail['blast'] }
let fires: Fire[] = [];
export const firesNow = (): readonly Fire[] => fires;
/** 闪现 is over, from (`x0`, `y0`) to where the hero stands. */
export function layTrail(e: Hero, T: Trail, x0: number, y0: number, big: number): void {
  for (let i = 0; i < T.n; i++) { const u = i / (T.n - 1); fires.push({ x: x0 + (e.x - x0) * u, y: y0 + (e.y - y0) * u, at: game.atime + T.first + i * T.every, lit: game.atime, i, n: T.n, big, src: e.mkey ?? 'other', cast: e.cast, B: T.blast }); }
}
/** The star held is lost when the hero is struck, or lets it go for a dodge, before it was thrown (BACKLOG 272): it comes apart over his head. */
function starLost(): void {
  const h = W.hero; if (!h || G.out || G.seen < 0 || G.cast < 0 || (h.state === 'move' && h.cast === G.cast)) return; G.out = true;
  const z = h.z + 58 + 8 * G.p, n = Math.round(8 + 14 * G.p); burst(h.x, h.y, z, n, GOLD, 110, 0.5, 3); burst(h.x, h.y, z, n >> 1, STAR, 70, 0.4, 2); sfx('glass');
}
/** Each step (logic/setMoves.ts setTick): those whose time has come go off. */
export function firesTick(): void {
  starLost();
  if (!fires.length) return; if (!W.hero || W.hero.dead) { fires = []; return; }
  const due = fires.filter((f) => game.atime >= f.at - 1e-9); if (!due.length) return; fires = fires.filter((f) => !due.includes(f));
  for (const f of due) {
    blast(f, f.B, { big: f.big, src: f.src, cast: f.cast }); noteBurst(f.x, f.y, 14, f.B.r * f.big); shake(2 + f.i); sfx('fireball');
    burst(f.x, f.y, 14, 10 + f.i * 4, FIRE, 130, 0.35, 3); burst(f.x, f.y, 14, 8, LAMP, 90, 0.4, 2); burst(f.x, f.y, 16, 4, f.i % 2 ? GOLD : STAR, 70, 0.25, 2);
  }
}
/** Another room: the fires stay behind; a star held, a light half-way round go on with him. */
export function firesOut(): void { fires = []; }
/** A new run, 一键复位, another branch or class. */
export function resetMageSets(): void { Object.assign(G, { cast: -1, out: false, seen: -Infinity }); wish = null; L.cast = -1; L.got = new Map(); fires = []; }
