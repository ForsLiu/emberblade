// 手雷 (BACKLOG 204, docs/CLASS.md 枪手·通用技能, SPEC M8 枪手技能总表): the hero's own thrown thing, apart from the enemies'
// bombs (logic/projectiles.ts). It leaves the hand, lands, rolls on with a small bounce and goes off when its fuse is out; one
// of the hero's bullets, the 枪托 or any other blow of the gun sets it off at once, for more. Numbers: the skill's `lob`.
import { W, sfx } from './state';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dust, shake } from './fx';
import { boxHit } from './combat';
import { blast } from './blast';
import { inp } from './input';
import { isSkillKey } from './branch';
import { bigOf } from './pace';
import { bombletsOf } from './setMoves';
import { thunderBlast } from './thunderFlaw';
import type { Box, LobSpec, MoveSpec } from './data';
import type { GrenadeProj, Hero, WaveProj } from './types';

/** Where the bots and the 修炼场 sequence want the next throw: −1 near, 0 as it is, 1 far (a player holds the way). */
const aim: { way: number | null } = { way: null };
export function aimLob(way: number | null): void { aim.way = way; }

/** The body of a grenade on the floor, for whatever may strike it: [half its width, its height]. */
const BODY = [6, 10] as const;

/** The throw the way held asks for: 1 far, −1 near, 0 plain. A stick is never quite straight, so the way it leans most counts (review 204). */
function held(e: Hero): number {
  const x = Math.abs(inp.ax), y = Math.abs(inp.ay);
  return y > x ? (inp.ay > 0 ? -1 : 0) : Math.sign(inp.ax) * e.face;
}
/** Each step of a move that throws: at `lob.t` it leaves the hand, farther with the way ahead held, nearer with down alone, or the way back (on the feet that has turned the hero already: only out of another move). */
export function lobStep(e: Hero, d: MoveSpec, t: number): void {
  const L = d.lob; if (!L || t < L.t || e.hitDone.has(-1)) return;
  e.hitDone.add(-1);
  const way = aim.way ?? held(e), dist = way > 0 ? L.far : way < 0 ? L.near : L.dist; aim.way = null;
  W.projs.push({ isProj: true, k: 'grenade', x0: e.x + e.face * 10, z0: e.z + 28, x: e.x + e.face * 10, y: e.y, z: e.z + 28, land: e.x + e.face * dist, face: e.face, t: 0, L, cast: e.cast, src: e.mkey ?? 'other', big: bigOf(e), down: false });
  sfx('swing');
}

/** Where it is `t` s after it left the hand: an arc to the floor, then the roll, slowing, with two bounces dying out. */
function place(p: GrenadeProj): void {
  const L = p.L, f = p.face;
  if (p.t < L.air) { const u = p.t / L.air; p.x = p.x0 + (p.land - p.x0) * u; p.z = p.z0 * (1 - u) + 4 * 26 * u * (1 - u); }
  else { const u = Math.min(1, (p.t - L.air) / L.rollTime); p.x = p.land + f * L.roll * (1 - (1 - u) ** 2); p.z = Math.abs(Math.sin(u * Math.PI * 2)) * 9 * (1 - u) ** 2; }
  p.x = clamp(p.x, 12, ROOM.w - 12);
}

/** One step of a grenade (logic/projectiles.ts updateProjs, which has already added to `t`). */
export function updateGrenade(p: GrenadeProj): void {
  place(p);
  if (!p.down && p.t >= p.L.air) { p.down = true; dust(p.x, p.y, 3); sfx('land'); }
  if (p.t >= p.L.fuse) blow(p, 1);
}

/** It goes off, × `k`: everything within its ellipse is struck once, thrown outward. A 重击. */
function blow(p: GrenadeProj, k: number): void {
  if (p.dead) return; p.dead = true;
  shake(4); sfx('boom'); blowFx(p, p.L.r * p.big, k > 1);
  blast(p, p.L, { k, big: p.big, src: p.src, cast: p.cast });
  if (!p.small) { thunderBlast(p.src, p.x, p.y, p.L.r * p.big, p.L.r * p.L.yScale * p.big); scatter(p); } // 惊雷 (BACKLOG 212): after the blast, so its mark is for the next hit
  else if (k > 1) { cutCd(p); for (const g of live()) if (g.small && Math.abs(g.x - p.x) <= p.L.r * p.big) blow(g, k); } // one shot by the hero's gun takes those beside it along (BACKLOG 229)
}
/** 巡夜者 5 件: a small one the gun set off takes a little off the 手雷's own cooldown (BACKLOG 244). */
function cutCd(p: GrenadeProj): void {
  const cds = W.hero?.cds as Record<string, number> | undefined; if (cds && cds[p.src] > 0) cds[p.src] = Math.max(0, cds[p.src] - (bombletsOf(p.src)?.cdCut ?? 0));
}
/** 巡夜者 5 件 (BACKLOG 211): small ones hop out where it went off, one each way, the third toward the side with more enemies, a little off the row. */
function scatter(p: GrenadeProj): void {
  const B = bombletsOf(p.src); if (!B) return;
  const foes = W.ents.filter((m) => !m.dead && !m.remove && !inert(m.kind) && m.state !== 'spawn'), more = foes.filter((m) => m.x > p.x).length - foes.filter((m) => m.x < p.x).length, side = Math.sign(more) || p.face;
  const L: LobSpec = { t: 0, dist: B.hop, far: B.hop, near: B.hop, ...B };
  for (let i = 0; i < B.n; i++) {
    const f = i < 2 ? (i ? 1 : -1) : side, y = clamp(p.y + (i < 2 ? 0 : B.row * (p.y > (ROOM.top + ROOM.bot) / 2 ? -1 : 1)), ROOM.top, ROOM.bot);
    W.projs.push({ isProj: true, k: 'grenade', x0: p.x, z0: p.z + 4, x: p.x, y, z: p.z + 4, land: p.x + f * B.hop, face: f, t: 0, L, cast: p.cast, src: p.src, big: p.big, down: false, small: true });
  }
}

const live = (): GrenadeProj[] => W.projs.filter((p): p is GrenadeProj => p.k === 'grenade' && !p.dead);
/** A bullet at `p` (its step done; `from`: where it set out, on its first step) meets a grenade: it goes off, for more. True: the bullet is spent (巡夜者's small ones do not stop it: one shot sets off a row, BACKLOG 229). */
export function shotAt(p: WaveProj, depth: number, top: number): boolean {
  for (const g of live()) {
    const d = (g.x - p.x) * p.face, back = p.from === undefined ? d > -14 - BODY[0] : (g.x - p.from) * p.face > -BODY[0];
    if (back && d < 14 + BODY[0] && Math.abs(g.y - p.y) < depth && g.z < top) { blow(g, g.L.shot); if (!g.small) return true; }
  }
  return false;
}
/** A blow of the gun up close (a hit marked `gun`: the 枪托, 散弹, 跃射, …) that reaches a grenade sets it off too. */
export function blowAt(e: Hero, box: Box): void {
  for (const g of live()) if (boxHit(e, box, { ...g, w: BODY[0] * 2, h: BODY[1], state: '', kind: 'prop' } as unknown as Parameters<typeof boxHit>[2])) blow(g, g.L.shot);
}

const STAR = '#fff6d8', FIRE = '#ff8a2a', LAMP = '#ffb347', IRON = '#565668', SMOKE = '#3b3340';
/** docs/ART.md 手雷: fire and bits of its iron shell; set off by a bullet, a ring of star white first. */
function blowFx(p: GrenadeProj, r: number, shot: boolean): void {
  const at = { x: p.x, y: p.y };
  if (shot) { W.parts.push({ t: 'ringfx', ...at, z: 0, r: 8, vr: r * 6, life: 0.12, max: 0.12, col: STAR }); burst(p.x, p.y, p.z + 6, 8, STAR, 150, 0.2, 2); }
  W.parts.push({ t: 'ringfx', ...at, z: 0, r: 6, vr: (r - 6) / 0.22, life: 0.22, max: 0.22, col: LAMP });
  burst(p.x, p.y, p.z + 8, 14, FIRE, 120, 0.22, 5); burst(p.x, p.y, p.z + 8, 8, LAMP, 70, 0.18, 4);
  for (let i = 0; i < 26; i++) W.parts.push({ t: 'spark', ...at, z: 5, vx: rnd(-r * 2, r * 2), vz: rnd(50, 210), life: 0.4, max: 0.4, size: rnd(2, 4), col: i % 3 === 0 ? IRON : i % 3 === 1 ? LAMP : FIRE, g: 460 });
  for (let i = 0; i < 9; i++) W.parts.push({ t: 'smoke', x: p.x + rnd(-14, 14), y: p.y, z: rnd(3, 22), vx: rnd(-24, 24), vz: rnd(12, 34), life: 0.7, max: 0.7, size: rnd(4, 8), col: SMOKE });
}

/** Skill `k` throws a grenade. */
export const lobOf = (k: string): LobSpec | undefined => (isSkillKey(k) ? W.D.skills[k].lob : undefined);
/** How far in front a throw goes off, for each way: near, plain, far. */
export const lobSpots = (L: LobSpec): [number, number][] => [[-1, L.near + L.roll], [0, L.dist + L.roll], [1, L.far + L.roll]];
