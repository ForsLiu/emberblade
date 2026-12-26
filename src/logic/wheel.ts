// 轮斩 (BACKLOG 96, SPEC M3.6 10.; docs/CLASS.md 剑圣): four weapons in turn, each striking once — 巨剑 a heavy smash, 太刀
// a draw whose crit bleeds, 双刀 a flurry of cuts, 光剑 a thrust with 百分比掉血. Each turn counts as a different skill for
// 连斩心得 (one cast, four stacks); the weapon in hand stays as it was. The turns are data/skills.json `turns`; the marks come
// from each weapon's own data (data/branches.json `saint.core.weapons`), so the fight, the info and the tests read the same.
import { W } from './state';
import { arcFx, burst, dust } from './fx';
import { skillSpec } from './branch';
import { saintTurn, weaponSpec } from './saint';
import type { HitSpec, MoveSpec, SkillSpec, WeaponId } from './data';
import type { Hero } from './types';

export type Turn = NonNullable<SkillSpec['turns']>[number];
type TurnsMove = MoveSpec & { turns?: Turn[] };

/** When turn `u` starts (its hit, or its first cut). */
export const turnStart = (u: Turn): number => u.t ?? u.from ?? 0;
/** The marks weapon `w` gives its turn (太刀: a crit bleeds; 光剑: 百分比掉血). */
export function turnMarks(w: WeaponId): Pick<HitSpec, 'pct' | 'critStatus'> {
  const s = weaponSpec(w); return { ...(s?.pct ? { pct: s.pct } : {}), ...(s?.critStatus ? { critStatus: s.critStatus } : {}) };
}
/** Turn `u` as a hit (without its own timing fields) with its weapon's marks. */
function turnHit(u: Turn): HitSpec & { box: Turn['box'] } {
  const { weapon, t: _t, from: _f, to: _to, every: _e, lunge: _l, ...hit } = u;
  return { ...hit, ...turnMarks(weapon) };
}

/**
 * A skill with `turns` as a move: each single turn a hit at its `t`, the many-cut turn a multi-hit, the turn with a lunge
 * the move's lunge. Any other move is returned as it is.
 */
export function turnsMove(d: MoveSpec): MoveSpec {
  const ts = (d as TurnsMove).turns; if (!ts) return d;
  const hits = ts.filter((u) => u.t !== undefined).map((u) => ({ t: u.t!, ...turnHit(u) }));
  const many = ts.find((u) => u.t === undefined), lunge = ts.find((u) => u.lunge)?.lunge;
  return { ...d, hits, ...(many ? { multi: { from: many.from!, to: many.to!, every: many.every!, ...turnHit(many) } } : {}), ...(lunge ? { lunge } : {}) };
}

/** Turns of the move running that have begun (by hero and cast: a new room's hero counts casts from 0 again), so each is counted once. */
const begun = { h: null as Hero | null, cast: -1, n: 0 };
const turnsOf = (h: Hero): Turn[] | undefined => (h.mkey ? skillSpec(h.mkey)?.turns : undefined);

/** Each step of a move with turns, before its hits: a turn that begins stacks 连斩心得 and shows its weapon's mark. */
export function wheelStep(h: Hero, t: number): void {
  const ts = turnsOf(h); if (!ts) return;
  if (begun.h !== h || begun.cast !== h.cast) { begun.h = h; begun.cast = h.cast; begun.n = 0; }
  while (begun.n < ts.length && t >= turnStart(ts[begun.n])) { const u = ts[begun.n++]; saintTurn(h.mkey!, u.weapon); turnFx(h, u); }
}
/** The weapon shown in hand during a move with turns (the turn under way), or null. */
export function wheelWeapon(h: Hero): WeaponId | null {
  const ts = turnsOf(h); if (!ts || h.state !== 'move') return null;
  let w = ts[0].weapon; for (const u of ts) if (h.mt >= turnStart(u) - 0.06) w = u.weapon;
  return w;
}
/** When the turn shown now began (the sword arm swings from there), or null. */
export function wheelTurnT(h: Hero): number | null {
  const ts = turnsOf(h); if (!ts) return null;
  let s = turnStart(ts[0]); for (const u of ts) if (h.mt >= turnStart(u) - 0.06) s = turnStart(u);
  return s;
}

const STAR = '#fff6d8';
/** docs/ART.md 轮斩: 巨剑 smashes the ground (debris), 太刀 one thin long arc, 光剑 one straight white-gold thrust; 双刀's cuts are drawn per cut (multiFx). */
function turnFx(h: Hero, u: Turn): void {
  const x = h.x + h.face * u.box[1] * 0.6;
  if (u.weapon === 'great') { dust(x, h.y, 8); burst(x, h.y, 2, 10, '#8a8290', 110, 0.45, 2); arcFx(h.x + h.face * 6, h.y, h.z + 24, h.face, u.box[1] * 0.6, -2.3, 1.3, STAR, 0.2, 5); }
  else if (u.weapon === 'tachi') arcFx(h.x + h.face * 6, h.y, h.z + 22, h.face, u.box[1] * 0.75, -0.5, 0.35, STAR, 0.2, 2);
  else if (u.weapon === 'light') W.parts.push({ t: 'streak', x: h.x + h.face * 10, y: h.y, z: h.z + 22, x1: h.x + h.face * u.box[1], life: 0.2, max: 0.2, col: STAR });
}
/**
 * One cut of a multi-hit (logic/hero.ts): 流光连斩 and 轮斩's 双刀 flash white-gold (docs/ART.md: a string of white-gold arcs; a
 * run of short crossing arcs); 旋刃's ring is the sword's own light (render/swordTrail.ts, BACKLOG 239); any other move keeps its warm arc.
 */
export function multiFx(h: Hero, r: number): void {
  const saint = h.mkey === 'flurry' || !!turnsOf(h);
  if (h.mkey === 'spin') return;
  if (!saint) { arcFx(h.x, h.y, h.z + 20, h.face, r, 0, Math.PI * 2 - 0.3, '#ffcf8a', 0.14, 3); return; }
  const a = (h.cast * 7 + Math.round(h.mt * 60)) % 2 ? 1 : -1;
  arcFx(h.x + h.face * 8, h.y, h.z + 22, h.face, r * 0.8, -1.1 * a, 0.9 * a, STAR, 0.14, 3);
  if (turnsOf(h)) arcFx(h.x + h.face * 10, h.y, h.z + 20, h.face, r * 0.6, 0.9 * a, -1.1 * a, STAR, 0.12, 2);
}

/**
 * The floor speed along x of a move that walks (data `move`) with `ax` held. With `lockFace` (流光连斩, BACKLOG 103) the hero
 * keeps facing the way it was cast: held backward it backs off at `backSpeed` × `move`; held forward it stops while an
 * enemy (not a prop) stands within `stopNear` px in front, so it cuts what is there instead of walking through it.
 */
export function walkVx(e: Hero, d: MoveSpec, ax: number): number {
  const v = ax * (d.move ?? 0); if (!(d.lockFace || d.hold) || !ax) return v; // (加特林 turned by 攻城营 2 件 stops short of them too, BACKLOG 221)
  if (Math.sign(ax) !== e.face) return v * (d.backSpeed ?? 1);
  return d.stopNear !== undefined && blockedAhead(e, d.stopNear, d.multi?.box[2] ?? 16) ? 0 : v;
}
/** An enemy whose near edge is at most `gap` px in front of the hero (within `depth` px across). */
const blockedAhead = (e: Hero, gap: number, depth: number): boolean =>
  W.ents.some((m) => !m.dead && m.kind !== 'prop' && Math.abs(m.y - e.y) <= depth && (m.x - e.x) * e.face >= 0 && (m.x - e.x) * e.face - m.w / 2 <= gap);
