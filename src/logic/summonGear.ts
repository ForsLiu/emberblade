// 召唤师's own gear (BACKLOG 267, SPEC M9 魔法师的套装和史诗, docs/CLASS.md 召唤师 专属装备):
// - 立约人 (替身): 2 件 each 精灵 holds `hold` of its share; 3 件 替身's cooldown (logic/sets.ts skillCd); 5 件 `one.n` of a kind become one big one: it strikes × `mult`, its line
//   `half` px wider, and it counts and holds for all of them. Whoever has to give way: the small ones first; then a big one comes apart, and one of its three goes (logic/spirits.ts).
// - 音叉: 2 件 `bond` instead of 共鸣's own for each more of a kind; 3 件 whoever a line sweeps goes along with it, `drag.time` s at most, then `drag.rest` s not; an elite half as far, a boss not at all.
// - 共鸣宝珠: lines `wide` × as wide; each skill he uses goes off wherever two pieces of line cross, each enemy once (跟出来的伤害: under the staff's name, setting nothing off).
// - 引路灯: a mote of light on his shoulder: every `every`th sweep (`low`th under `under` of his HP) gives him `heal` of it; however many one sweep strikes it is one, `gap` s apart at least.
// Numbers: data/sets.json, data/epics.json.
import { game, sfx, W } from './state';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst } from './fx';
import { roomX } from './physics';
import { healHero } from './blood';
import { extraBig, extraHit } from './extraHit';
import { epicName, setBonus } from './sets';
import { recordEpicFx, recordSetFx } from './stats';
import { tierOf } from './afflict';
import { foe, striking } from './machines';
import { inEllipse } from './zones';
import { oncePerStep } from './stepMemo';
import type { Line } from './bond';
import type { Spirit } from './spirits';
import type { BondCore, ChorusOrb, Drag, GuideLamp, OneBig, SpiritSpec } from './data';
import type { Hero, Mon } from './types';

type End = Hero | Spirit;
export interface Pt { x: number; y: number }
const kin = oncePerStep((): { hold?: number; one?: OneBig } => setBonus('covenant')), fork = oncePerStep((): { bond?: number; drag?: Drag } => setBonus('tuningFork'));
const orb = (): ChorusOrb | null => (epicName('chorusOrb') ? (W.D.epics.chorusOrb as ChorusOrb) : null), lamp = (): GuideLamp | null => (epicName('guideLamp') ? (W.D.epics.guideLamp as GuideLamp) : null);

/** The share of his MP one with the data `M` holds (立约人 2 件). */
export const holdOf = (M: SpiritSpec): number => M.hold * holdK();
export const holdK = (): number => kin().hold ?? 1;
/** 立约人 5 件; null: not worn. */
export const oneBig = (): OneBig | null => kin().one ?? null;
/** 共鸣: so much more for each more of a kind (音叉 2 件). */
export const upEach = (C: BondCore): number => fork().bond ?? C.up;
/** 音叉 3 件 is worn (the drawing). */
export const humming = (): boolean => fork().bond !== undefined;
/** The lines are so many times as wide (共鸣宝珠). */
export const lineK = (): number => orb()?.wide ?? 1;

/** `drag`: whom a line has hold of: the piece, how far along it, for how long; `t` past `drag.time`: let go, and not taken again yet. */
interface Held { a: End; b: End; u: number; t: number; /** px/s it goes (the drawing) */ v: Pt }
const S = { drag: new Map<Mon, Held>(), burst: { at: -Infinity, pts: [] as Pt[] }, lamp: { n: 0, at: -Infinity, healed: -Infinity } };
export function resetSummonGear(): void { S.drag.clear(); S.burst = { at: -Infinity, pts: [] }; S.lamp = { n: 0, at: -Infinity, healed: -Infinity }; }
/** A new room: whom it dragged stays in the last one; what the light has gathered comes along. */
export function summonGearLeaves(): void { S.drag.clear(); S.burst.pts = []; }

// ---- 音叉 3 件
/** The piece from `a` to `b` swept `m`, `u` of the way along (logic/bond.ts): it has hold of it. */
export function snags(m: Mon, a: End, b: End, u: number): void {
  if (!fork().drag || S.drag.has(m) || inert(m.kind) || m.kind === 'post' || tierOf(m) === 'boss') return;
  S.drag.set(m, { a, b, u, t: 0, v: { x: 0, y: 0 } }); recordSetFx('tuningFork', 3);
}
/** Each step, once the lines have struck: whoever is held goes as its place on the line went since `was`. `all`: those on the lines, `far`: px a piece may be long. */
export function dragTick(dt: number, all: readonly End[], was: (q: End) => Pt, far: number, cut: boolean): void {
  if (!S.drag.size) return; const D = fork().drag;
  for (const [m, q] of S.drag) {
    q.t += dt; if (!D || m.dead || m.remove || q.t >= D.time + D.rest - 1e-9) { S.drag.delete(m); continue; }
    if (q.t >= D.time - 1e-9) continue; const { a, b, u } = q; if (cut || !foe(m) || !all.includes(a) || !all.includes(b) || Math.hypot(a.x - b.x, a.y - b.y) > far) { q.t = D.time; continue; }
    const a0 = was(a), b0 = was(b), k = tierOf(m) === 'elite' ? D.elite : 1, x0 = m.x, y0 = m.y; if (m.state === 'hurt') m.vx = 0; // it goes with the line, not with the blow
    m.x = roomX(m.x + ((a.x - a0.x) * (1 - u) + (b.x - b0.x) * u) * k); m.y = clamp(m.y + ((a.y - a0.y) * (1 - u) + (b.y - b0.y) * u) * k, ROOM.top, ROOM.bot); q.v = { x: (m.x - x0) / dt, y: (m.y - y0) / dt };
  }
}
/** A line has hold of `m` now: how fast it is drawn, px/s; else null. */
export const dragged = (m: Mon): Pt | null => { const q = S.drag.get(m), D = fork().drag; return q && D && q.t < D.time ? q.v : null; };

// ---- 共鸣宝珠
/**
 * Where two pieces of line lie across one another: the heart of one within the width of the other (the depth of the room counts × 1 / `ys`, as it does for whoever is on a line); at the point they
 * are nearest. Two lines both from his hand only begin together there; they cross where the end of one, a 精灵, stands in the other. Two pieces of one line that hang on the same 精灵 do not cross.
 */
export function crossings(all: readonly Line[], ys = W.D.branches.summon.core!.bond!.yScale): Pt[] {
  const l = all.filter((L) => !L.cut).flatMap((L) => L.ways.map((w) => ({ w, kind: L.kind, half: L.half }))), out: Pt[] = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const [a, b] = l[i].w, [c, d] = l[j].w, near = Math.max(l[i].half, l[j].half), one = a === c || a === d || b === c || b === d; if (one && (l[i].kind === l[j].kind || a !== c)) continue;
    if (Math.max(a.x, b.x) + near < Math.min(c.x, d.x) || Math.max(c.x, d.x) + near < Math.min(a.x, b.x)) continue;
    const p = one ? standsIn(b, d, a, ys, near) : nearest(a, b, c, d, ys); if (p.d <= near) out.push({ x: p.x, y: p.y });
  }
  return out;
}
/** `b` and `d` hang on lines from `from`: the end of the shorter as it stands in the longer, well away from where both begin. */
function standsIn(b: Pt, d: Pt, from: Pt, ys: number, near: number): Pt & { d: number } {
  const far = (p: Pt): number => Math.hypot(p.x - from.x, (p.y - from.y) / ys), [p, q] = far(b) <= far(d) ? [b, d] : [d, b]; return far(p) <= near * 2 ? { ...p, d: Infinity } : nearest(p, p, from, q, ys);
}
/** Where the ways a–b and c–d are nearest to one another, half way between the two, and how far apart they are there. */
function nearest(a: Pt, b: Pt, c: Pt, d: Pt, ys: number): Pt & { d: number } {
  const rx = b.x - a.x, ry = (b.y - a.y) / ys, sx = d.x - c.x, sy = (d.y - c.y) / ys, wx = c.x - a.x, wy = (c.y - a.y) / ys, k = rx * sy - ry * sx;
  if (Math.abs(k) > 1e-6) { const t = (wx * sy - wy * sx) / k, v = (wx * ry - wy * rx) / k; if (t >= 0 && t <= 1 && v >= 0 && v <= 1) return { x: a.x + rx * t, y: a.y + ry * t * ys, d: 0 }; }
  let best = { x: 0, y: 0, d: Infinity }; // else one of the four ends is where they are nearest
  const end = (p: Pt, q: Pt, r: Pt): void => { const ux = r.x - q.x, uy = (r.y - q.y) / ys, px = p.x - q.x, py = (p.y - q.y) / ys, m = ux * ux + uy * uy, t = m ? clamp((px * ux + py * uy) / m, 0, 1) : 0, D = Math.hypot(px - ux * t, py - uy * t); if (D < best.d) best = { x: (p.x + q.x + ux * t) / 2, y: (p.y + q.y + uy * t * ys) / 2, d: D }; };
  end(a, c, d); end(b, c, d); end(c, a, b); end(d, a, b); return best;
}
export const orbHeld = (): boolean => !!orb();
/** The hero sent out a skill (logic/hero.ts startMove): every crossing goes off; each enemy once, however many are over it. It staggers nobody. */
export function orbStrikes(h: Hero, lines: () => readonly Line[]): void {
  const R = orb(), name = epicName('chorusOrb'); if (!R || !name) return; const pts = crossings(lines()); if (!pts.length) return;
  S.burst = { at: game.atime, pts }; sfx('pluck', { step: 4 }); const rx = R.r * extraBig(), ry = rx * R.yScale;
  for (const m of [...W.ents]) if (foe(m) && m.z < R.top && pts.some((p) => inEllipse({ x: p.x, y: p.y, rx, ry }, m.x - Math.sign(m.x - p.x) * Math.min(m.w / 2, Math.abs(m.x - p.x)), m.y))) { striking(() => extraHit(m, R.hit, h.x, name)); burst(m.x, m.y, m.z + m.h * 0.5, 5, LEAF, 100, 0.3, 2); }
}
/** How they went off last (the drawing). */
export const orbBurst = (): Readonly<typeof S.burst> => S.burst;

// ---- 引路灯
/** The lines swept somebody this step (logic/bond.ts). */
export function lampSwept(h: Hero): void {
  const L = lamp(), s = S.lamp; if (!L || h.dead || game.atime - s.at < L.gap - 1e-9) return; s.at = game.atime; s.n++;
  if (s.n < lampNeeds(h, L)) return; s.n = 0; s.healed = game.atime; recordEpicFx(epicName('guideLamp')!); healHero(h, h.maxHp * L.heal, false); sfx('crystal');
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'ember', x: h.x - h.face * 5 + rnd(-4, 4), y: h.y + 1, z: h.z + 44 + rnd(-3, 5), vx: h.face * rnd(4, 14), vy: 0, vz: rnd(-60, -40), life: 0.4, max: 0.4, size: 2, col: i % 2 ? GOLD : IVORY });
}
const lampNeeds = (h: Hero, L: GuideLamp): number => (h.hp < h.maxHp * L.under ? L.low : L.every);
/** The light on his shoulder: how full it is, 0 to 1, s since a sweep, s since it gave him HP; null: another staff. */
export const lampNow = (h: Hero): { full: number; swept: number; healed: number } | null => { const L = lamp(); return L && { full: Math.min(1, S.lamp.n / lampNeeds(h, L)), swept: game.atime - S.lamp.at, healed: game.atime - S.lamp.healed }; };
const LEAF = '#3fcf6e', GOLD = '#ffd36b', IVORY = '#efe3c8';
