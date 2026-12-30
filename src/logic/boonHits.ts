// What the 残光 do (BACKLOG 152, SPEC M5.5 残光总表): each hangs on an action of the player's — 星尾 on a 后跳 or 前滚翻
// setting off, 追光 on a 重劈 (普攻 third hit) landing, 迸光 on the hero's own hit felling an enemy, 重落 on landing from
// `fall` px up. Their hits are 跟出来的伤害 (logic/extraHit.ts rules: the boon's name is the hit's key, so combat.ts
// isExtra keeps 饮血, 剑域, 统领, 连斩心得, 收招 and 迸光 itself out), physical, reach × (1 + 技能范围), depth radius × 0.35,
// numbers merged under the boon's name, damage counted for `stats().well.boons` and the 修炼场's rows.
import { W } from './state';
import { hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { extraBig } from './extraHit';
import { burst } from './fx';
import { boonDmg, boonNums, boonOn, boonTally } from './boons';
import type { HitSpec } from './data';
import type { Hero, Mon } from './types';

/** A 残光's numbers (well.json `boons`, checked by wellSchema). */
const B = (id: string): Record<string, number> => W.D.well.boons[id] as unknown as Record<string, number>;
/** One hit of boon `id` (`h`) on `t`, knocked away from `srcX`: no hit-stop, counted under the boon. True if it landed. */
export function boonHit(id: string, t: Mon, h: HitSpec & { /** follows on a blow, whose stagger or launch it does not cut short (BACKLOG 303) */ trails?: true }, srcX: number, cast?: number): boolean {
  const hero = W.hero, name = W.D.well.boons[id]?.name; if (!hero || hero.dead || t.dead || !name || t.kind === 'prop') return false;
  const hp0 = t.hp, ok = mergedFrom(name, () => hitTarget(hero, t, { stop: 0, ...h }, srcX, name, cast));
  if (ok) boonDmg(id, Math.max(0, hp0 - Math.max(0, t.hp)));
  return ok;
}
/** Boon `id`'s ring at (x, y): every enemy within its radius (× 技能范围) along the room and radius × `boonDepth` of depth. */
export function boonRing(id: string, x: number, y: number, h: HitSpec, r: number): Mon[] {
  const big = extraBig(), out: Mon[] = [];
  for (const m of W.ents) if (!m.dead && m.kind !== 'prop' && Math.abs(m.x - x) <= r * big && Math.abs(m.y - y) <= r * W.D.well.boonDepth * big && boonHit(id, m, h, x)) out.push(m);
  return out;
}
/** The hit a boon's numbers make (`mult`, `lift`, `knock`, `stun`; `k` × mult). */
const spec = (b: Record<string, number>, k = 1): HitSpec => ({ mult: b.mult * k, ...(b.lift ? { lift: b.lift } : {}), ...(b.knock ? { knock: b.knock } : {}), stun: b.stun } as HitSpec);

/**
 * Light `l` (`went` px on its way, `step` of them this step) passes `m`, by its centre: `m` is on the stretch just flown, or was
 * ahead a step ago and came the other way past the tip (BACKLOG 229; at most a step's length behind it: one that leapt over is not struck).
 */
export function lightPasses(l: { x: number; y: number; face: number; went: number; hit: Set<Mon>; ahead: Set<Mon> }, m: Mon, step: number, depth: number): boolean {
  const past = l.went - (m.x - l.x) * l.face; // how far the tip is beyond it
  if (past < 0) { l.ahead.add(m); return false; }
  const met = past <= step || (l.ahead.has(m) && past <= step * 2); l.ahead.delete(m);
  return met && !l.hit.has(m) && Math.abs(m.y - l.y) <= depth;
}

/** What is under way: 星尾's stars waiting to burst, 追光's flying lights, 迸光's rings due next step, the jump's height and air slash. */
export interface StarMine { x: number; y: number; t: number }
export interface ChaseLight { x: number; y: number; face: number; went: number; hit: Set<Mon>; /** still in front of it */ ahead: Set<Mon> }
export const boonFx = { stars: [] as StarMine[], lights: [] as ChaseLight[], bursts: [] as { x: number; y: number }[], rings: [] as { x: number; y: number; r: number; t: number; max: number; w: number; col?: string }[], peak: 0, air: false, cast: -1 };
/** A new room or run: nothing under way. */
export function resetBoonFx(): void { Object.assign(boonFx, { stars: [], lights: [], bursts: [], rings: [], peak: 0, air: false, cast: -1 }); }

const GOLD = '#e8c872', WHITE = '#fff6d8';
/** A ring drawn flat on the floor (render/boons.ts), spreading to `r` over `max` s; `w` its line. */
function ringFx(x: number, y: number, r: number, w = 2): void { boonFx.rings.push({ x, y, r: r * extraBig(), t: 0, max: 0.35, w }); }

/** 星尾: a 后跳 or 前滚翻 sets off (logic/hero.ts evade): a star is left where it began. */
export function boonEvade(h: Hero): void { if (boonOn('starTail')) boonFx.stars.push({ x: h.x, y: h.y, t: B('starTail').delay }); }
/** 追光: a hit of a 重劈 (`atk3`, any weapon's) landed (logic/hero.ts): the first one of each cast sends a light ahead, from `from` px (behind the hero, 161b: what is right on the hero is swept too). `cast`, `face`: a 枪手's 重弹 lands after its move may be over and the hero turned (BACKLOG 212). */
export function boonHeavy(h: Hero, cast = h.cast, face = h.face): void {
  if (!boonOn('chaseLight') || boonFx.cast === cast) return;
  boonFx.cast = cast;
  boonFx.lights.push({ x: h.x + face * B('chaseLight').from, y: h.y, face, went: 0, hit: new Set(), ahead: new Set() }); boonTally('chaseLight');
}
/** 迸光: the hero's own hit (not a 跟出来的 one: combat.ts) felled `m`: a ring bursts at its feet next step. */
export function boonKill(m: Mon): void { if (boonOn('burst')) boonFx.bursts.push({ x: m.x, y: m.y }); }
/** 重落: the hero touched down (logic/physics.ts) from a jump or an air move; from `fall` px up the floor rings (× `air` after an 空中斩). */
export function boonLand(h: Hero): void {
  const peak = boonFx.peak, air = boonFx.air; boonFx.peak = 0; boonFx.air = false;
  if (!boonOn('heavyLand') || peak < B('heavyLand').fall) return;
  const b = B('heavyLand'), k = air ? b.air : 1;
  boonTally('heavyLand'); boonRing('heavyLand', h.x, h.y, spec(b, k), b.r);
  ringFx(h.x, h.y, b.r, air ? 4 : 2); burst(h.x, h.y, 2, 10, GOLD, 120, 0.35, 2);
}

/** One step: the jump's height and air slash noted, stars burst, lights fly, 迸光's rings go off, the drawn rings spread. */
export function boonTick(dt: number): void {
  const h = W.hero;
  if (h && !h.dead) {
    if (h.z > 0) { boonFx.peak = Math.max(boonFx.peak, h.z); if (h.mkey === 'air') boonFx.air = true; }
    else if (h.state !== 'jump' && h.mkey !== 'air') { boonFx.peak = 0; boonFx.air = false; }
  }
  if (boonFx.stars.length) {
    const b = B('starTail');
    for (const s of boonFx.stars) { s.t -= dt; if (s.t <= 0) { boonTally('starTail'); boonRing('starTail', s.x, s.y, spec(b), b.r); ringFx(s.x, s.y, b.r); burst(s.x, s.y, 4, 12, GOLD, 110, 0.35, 2); } }
    boonFx.stars = boonFx.stars.filter((s) => s.t > 0);
  }
  if (boonFx.lights.length) {
    const b = B('chaseLight'), big = extraBig(), far = b.range * big;
    for (const l of boonFx.lights) {
      const step = Math.min(b.speed * dt, far - l.went); l.went += step; const x1 = l.x + l.face * l.went;
      for (const m of W.ents) if (!m.dead && m.kind !== 'prop' && lightPasses(l, m, step, b.depth * big)) { l.hit.add(m); boonHit('chaseLight', m, spec(b), x1 - l.face); }
    }
    boonFx.lights = boonFx.lights.filter((l) => l.went < far - 1e-6);
  }
  if (boonFx.bursts.length) {
    const b = boonNums('burst') as Record<string, number>, list = boonFx.bursts; boonFx.bursts = [];
    for (const p of list) { boonTally('burst'); boonRing('burst', p.x, p.y, spec(b), b.r); ringFx(p.x, p.y, b.r); burst(p.x, p.y, 2, 12, WHITE, 130, 0.4, 2); }
  }
  for (const r of boonFx.rings) r.t += dt;
  boonFx.rings = boonFx.rings.filter((r) => r.t < r.max);
}
