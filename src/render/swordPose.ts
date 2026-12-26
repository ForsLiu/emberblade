// How the 剑士 stands and swings (BACKLOG 238, docs/ART.md 剑士的动作): runs the 动作卡 of swordCards.ts along the move's own
// clock, and goes from one state to the next without a jump. Moves whose card is not done yet keep heroPose.ts's turned arm.
import { game, save } from '../logic/state';
import { lookBranch } from '../logic/branch';
import { clamp } from '../logic/util';
import type { MoveSpec } from '../logic/data';
import type { Hero } from '../logic/types';
import type { Pose } from './heroPose';
import { aim, BALL, CARDS, FLAT, mix, near, RUNE_REST, STILL, swordAt, type Card, type Key, type Reach } from './swordCards';

type At = { t: number; hit: number; key: Key };
/** One blow drawn with a trail: from the wind-up's end `t0` to the stop `t1`; which hit it is; a thrust. */
export interface Stroke { t0: number; t1: number; hit: number; stab: boolean }
interface Line { keys: At[]; strokes: Stroke[]; r: Reach; cancel: number; dur: number; air: boolean }

/** A second and third blow of a weapon with more hits than the card (双刀, until BACKLOG 240): the other 普攻's swing back. */
const OTHER: Record<string, string[]> = { atk1: ['atk2'], atk2: ['atk1'], atk3: ['atk1', 'atk2'], dash: ['atk2', 'atk1'] };
const smooth = (q: number): number => q * q * (3 - 2 * q);

/** 三派的味道: 血刃 winds further back and swings further through; 灵阵师 stays upright, the runed hand held up ahead. */
function flavour(list: At[], b: string | null): void {
  list.forEach((o, i) => {
    const k = (o.key = { ...o.key }), next = list[i + 1], prev = list[i - 1], winds = !!next && next.hit >= 0 && o.hit < 0, ends = !!prev && prev.hit >= 0 && o.hit < 0;
    if (b === 'blood' && winds !== ends) {
      const from = (winds ? next : prev).key;
      if (Math.abs(k.u - from.u) > 0.2) k.u += Math.sign(k.u - from.u) * 0.3;
      if (winds) { k.lean += Math.sign(k.lean) * 2; if (k.liftA + k.liftB === 0) { k.crouch += 1; k.cy += 1; } }
    }
    if (b === 'rune') { k.lean -= Math.sign(k.lean) * Math.min(2, Math.abs(k.lean)); k.twist /= 2; if (!k.both) k.far = [9 + Math.round(Math.cos(k.u)), -28 + Math.round(Math.sin(k.u))]; }
  });
}
/** The card's keys on this move's own clock: every blow at the moment its hit really comes. */
function timeline(d: MoveSpec, mkey: string, b: string | null): Line {
  const c: Card = CARDS[mkey], hits = (d.hits ?? []).filter((h) => h.box), blows = c.keys.filter((o) => o.hit).map((o) => o.t), n = Math.min(blows.length, hits.length || blows.length);
  const at = (i: number): number => hits[i]?.t ?? blows[i], last = blows[n - 1] ?? 0, lastAt = n ? at(n - 1) : 0;
  const when = (t: number): number => { if (!n) return t; if (t >= last) return lastAt + (t - last) * (lastAt / last); let a = 0, A = 0; for (let i = 0; i < n; i++) { if (t <= blows[i]) return A + (t - a) * (at(i) - A) / (blows[i] - a); a = blows[i]; A = at(i); } return t; };
  const keys: At[] = []; let hit = 0;
  for (const o of c.keys) {
    if (n < blows.length && o.t > last) break; // fewer hits than the card: it ends with the last there is
    keys.push({ t: when(o.t), hit: o.hit ? hit++ : -1, key: o.key });
  }
  if (n < blows.length) { const k = keys[keys.length - 1]; keys.push({ t: k.t + 0.05, hit: -1, key: { ...k.key, crouch: k.key.crouch + 1, cy: k.key.cy + 1 } }); }
  for (let i = n; i < hits.length; i++) {
    const s = CARDS[OTHER[mkey]?.[(i - n) % OTHER[mkey].length] ?? 'atk1'].keys, t = hits[i].t, p = hits[i - 1].t, gap = t - p, end = keys[keys.length - 1];
    end.t = Math.min(end.t, p + gap * 0.4); const turn = near(s[0].key.u, end.key.u) - s[0].key.u;
    for (const [when2, h2, o] of [[p + gap * 0.6, -1, s[0]], [t, i, s[1]], [t + 0.04, -1, s[2]]] as const) keys.push({ t: when2, hit: h2, key: { ...o.key, u: o.key.u + turn } });
  }
  flavour(keys, b);
  const strokes: Stroke[] = keys.flatMap((o, i) => (o.hit < 0 ? [] : [{ t0: keys[i - 1].t, t1: keys[i + 1].t, hit: o.hit, stab: c.keys[1]?.hit && mkey === 'dash' && o.hit === 0 }]));
  const box = hits[hits.length - 1]?.box, r = box ? { front: box[1], depth: box[2] } : FLAT;
  return { keys, strokes, r, cancel: Math.max(d.cancel, keys[keys.length - 1].t), dur: d.dur, air: !!c.air };
}
/** Kept by what it was made of: the tuning panel changes a move's times and box in place. */
const lines = new WeakMap<MoveSpec, { id: string; line: Line }>();
/** The hero's move on its card, or null: no move, or one whose card is not done. 灰烬 5 件's finisher and the like have keys of their own. */
export function lineOf(h: Hero): Line | null {
  const d = h.move, k = h.mkey; if (h.state !== 'move' || !d || !k || !CARDS[k]) return null;
  const id = `${k} ${save.branch} ${d.cancel} ${d.dur} ${d.hits?.map((q) => `${q.t} ${q.box}`)}`, had = lines.get(d); if (had?.id === id) return had.line;
  const line = timeline(d, k, save.branch); lines.set(d, { id, line }); return line;
}

/** The runed arm's place while nothing is done with it. */
const rest = (k: Key): Key => (lookBranch() === 'rune' ? { ...k, far: RUNE_REST } : k);
/** The breath's frame now. */
const breath = (): Key => rest(STILL.idle[Math.floor(game.atime * 3 / (Math.PI * 2) * 4) % 4]);
const to = (a: Key, b: Key, q: number, r: Reach = FLAT): Key => mix({ ...a, u: near(a.u, b.u) }, b, q, r);

/** The pose `t` seconds into a move; `from`: how the hero stood when it began. */
export function keyAt(L: Line, t: number, from: Key | null): Key {
  const K = L.keys, first = K[0], end = K[K.length - 1];
  if (t <= first.t) return to(from ?? breath(), first.key, smooth(clamp(t / first.t, 0, 1)), L.r);
  for (let i = 1; i < K.length; i++) if (t <= K[i].t) {
    const a = K[i - 1], b = K[i], q = (t - a.t) / (b.t - a.t);
    return mix(a.key, b.key, b.hit >= 0 ? q ** 1.3 : a.hit >= 0 ? q : smooth(q), L.r); // faster and faster into the blow
  }
  const on = L.air ? 0 : clamp((t - end.t) / Math.max(0.01, L.cancel - end.t), 0, 1), held: Key = on ? { ...end.key, lean: end.key.lean + 1.5 * on * Math.sign(end.key.lean || 1) } : end.key; // stopped, the body still goes on a little
  if (L.air || t <= L.cancel) return held;
  const late = save.branch === 'blood' ? 0.25 : 0; // 血刃 is half a beat late coming up
  return to(held, breath(), smooth(clamp(((t - L.cancel) / Math.max(0.01, L.dur - L.cancel) - late) / (1 - late), 0, 1)), L.r);
}

/** What was drawn last: the way into the next state starts from it. Only read when the state changes, so a frame drawn twice is the same twice. */
interface Mem { id: string; state: string; at: number; st: number; seen: number; from: Key | null; last: Key; was: string }
const mems = new WeakMap<Hero, Mem>();
/** Not drawn for this long (s), the hero starts afresh. */
const GAP = 0.3, BLEND = 0.08;
const CLOCKED = new Set(['hurt', 'air', 'down', 'getup', 'dead']);
function enter(h: Hero): Mem {
  const t = game.atime, m = mems.get(h), air = h.state === 'jump' && h.airAtk ? '*' : '', id = h.state === 'move' ? `${h.mkey} ${h.cast}` : h.state + air;
  if (m && m.id === id && t >= m.seen && t - m.seen < GAP && !(CLOCKED.has(h.state) && h.st < m.st)) { m.st = h.st; m.seen = t; return m; }
  const live = m && t >= m.seen && t - m.seen < GAP, n: Mem = { id, state: h.state, at: t, st: h.st, seen: t, from: live ? m.last : null, was: live ? (m.state === 'move' ? m.id.split(' ')[0] : m.state) : '', last: breath() };
  mems.set(h, n); return n;
}
/** What heroPose.ts posed the old way, remembered as a key pose. */
export function keepOld(h: Hero, p: Pose): void {
  enter(h).last = { k: 1, th: 0, cy: -26 + p.crouch, u: p.arm, reach: 9, lean: p.lean, crouch: p.crouch, twist: 0, legA: p.legA, legB: p.legB, liftA: p.liftA ?? 0, liftB: p.liftB ?? 0, far: p.far ?? [-7, -18], both: 0, rot: 0 };
}

const through = (list: readonly Key[], v: number, hi: number): Key => (v >= hi ? list[0] : v >= 0 ? to(list[1], list[0], v / hi) : v >= -hi ? to(list[1], list[2], -v / hi) : list[2]);
/** The pose of a state that is no move, `t` seconds in; `p` has the legs of a step in it already. */
function still(h: Hero, m: Mem, p: Pose): Key {
  const t = game.atime - m.at, s = h.state, from = m.from, S = STILL;
  const into = (k: Key, over = BLEND): Key => (from && t < over ? to(from, k, smooth(t / over)) : k), legs = { legA: p.legA, legB: p.legB, liftA: p.liftA ?? 0, liftB: p.liftB ?? 0 };
  if (s === 'walk') return into({ ...rest(S.walk), ...legs });
  if (s === 'run') return into(rest({ ...S.run, ...legs, far: [2 - p.legA, -20 - Math.round(Math.abs(p.legA) * 0.3)] })); // the empty hand swings against the leg
  if (s === 'jump') {
    if (h.airAtk && m.was === 'air' && from) return from; // the 空中斩 leaves the sword low until the floor
    return into(through([S.jump.up, S.jump.top, S.jump.fall].map(rest), h.vz, 150));
  }
  if (s === 'hurt') {
    const all = h.st + Math.max(0, h.stun || 0), half = Math.max(0.04, all / 2), out = Math.max(half, all - 0.08), [a, b, c] = S.hurt;
    const k = h.st < 0.03 ? to(from ?? breath(), a, h.st / 0.03) : h.st < half ? to(a, b, smooth((h.st - 0.03) / (half - 0.03))) : h.st < out ? b : to(b, c, clamp((h.st - out) / 0.08, 0, 1));
    return h.vx * h.face > 1 ? { ...k, lean: -k.lean } : k; // struck from behind: thrown forward
  }
  if (s === 'air') return into({ ...through(S.air, h.vz, 150), rot: h.vz >= 0 ? -1.35 + 0.85 * clamp(h.vz / 200, 0, 1) : -1.35 - 0.35 * clamp(-h.vz / 200, 0, 1) });
  if (s === 'down' || s === 'dead') return into({ ...S.down, rot: -Math.PI / 2 }, s === 'dead' ? 0.14 : BLEND);
  if (s === 'getup') {
    const lying: Key = { ...S.down, rot: -Math.PI / 2 }, [a, b] = S.getup;
    return h.st < 0.1 ? to(from ?? lying, a, smooth(h.st / 0.1)) : h.st < 0.2 ? to(a, b, (h.st - 0.1) / 0.1) : to(b, breath(), smooth(clamp((h.st - 0.2) / 0.1, 0, 1)));
  }
  const stop = m.was === 'run' ? S.brake : m.was === 'jump' || m.was === 'air' ? S.jump.land : null, dt = m.was === 'run' ? 0.1 : BLEND; // the feet dug in; the knees giving on landing
  if (from && stop && t < dt * 2.2) return t < dt ? to(from, rest(stop), smooth(t / dt)) : to(rest(stop), breath(), smooth((t - dt) / (dt * 1.2)));
  return into(breath());
}

/** Fills `p` for the 剑士; false: a move without a card yet, the caller poses it the old way. */
export function swordPose(h: Hero, p: Pose): boolean {
  const L = lineOf(h); if (h.state === 'charge' || h.state === 'guard' || (h.state === 'move' && !L)) return false;
  const m = enter(h), k = L ? keyAt(L, h.mt, m.from) : still(h, m, p), r = L?.r ?? FLAT; m.last = k; if (h.state === 'idle') p.bob = 0; // the breath is in the card
  const ball = L && h.mkey === 'roll' && h.mt >= BALL[0] && h.mt <= BALL[1], [ax, ay] = aim(k, r);
  Object.assign(p, { lean: k.lean, crouch: k.crouch, legA: k.legA, legB: k.legB, liftA: k.liftA, liftB: k.liftB, arm: Math.atan2(ay, ax), rot: ball ? (h.mt - BALL[0]) / (BALL[1] - BALL[0]) * Math.PI * 2 : k.rot, twist: k.twist, far: k.far, cut: k, reach: r, off: h.z > 0 || Math.abs(k.rot) > 0.05 });
  if (ball) p.ball = true; else delete p.ball;
  if (L) p.whip = whip(L, h.mt, m.from);
  if (L && h.mkey === 'back') p.over = true;
  if (h.state === 'down' || h.state === 'dead') { if (h.st < 0.1) p.hop = Math.round(3 * Math.sin(Math.PI * h.st / 0.1)); if (h.state === 'dead' && h.z <= 0) p.drop = clamp((game.atime - m.at) / 0.25, 0, 1); }
  return true;
}
/** The rush of air of the swing, which the cloth feels 0.05 s late (px/s, as `follow` gives). */
function whip(L: Line, t: number, from: Key | null): number {
  const at = (s: number): [number, number] => swordAt(keyAt(L, Math.max(0, s), from), L.r, 30, 0, true).tip, a = at(t - 0.06), b = at(t - 0.04);
  return Math.min(200, Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02 * 0.1);
}
