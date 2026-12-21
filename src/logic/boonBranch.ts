// 残光, third batch (BACKLOG 154, SPEC M5.5 残光总表, docs/CLASS.md 残光): two for each branch, hung on its own skills.
// 血刃: 放血 (暴走's roar presses HP down to `to` of max; each 1 % cut gives this 暴走 `per` % more "deal more", the cut a
// 代价 the hero paid: 血星, `hpSpent`, 血怒 all see it) and 血债 (a 鲜血链接 line snapping hits its enemy and those round it
// with what that line moved, × `mul`, as 转嫁). 灵阵师: 回阵 (each circle 降灵 takes falls back at the hero's feet `delay` s
// later as it was, not one the hero laid: no 镇魂 ghost, no 阵眼, not counted) and 阵眼 (a circle laid strikes those inside).
// 剑圣: 剑鸣 (a weapon picked sends that weapon's 剑气斩 at × `mult`, 双刀's two × `dual`, at most one each `gap` s) and 蓄锋
// (拔刀术 held `over` s past full; each `every` s held past full, one more light along the cut at × `mult` of it).
// Every hit is 跟出来的 (the boon's name is its key: logic/sets.ts isExtra), counted under the boon.
import { game, W, sfx } from './state';
import { boonDmg, boonOn, boonTally } from './boons';
import { boonFx, boonHit } from './boonHits';
import { extraBig } from './extraHit';
import { addNum, burst } from './fx';
import { transfer } from './ways';
import { branchTally, recordCost } from './stats';
import { starStore } from './bloodStar';
import { CIRCLE_COL, circles, insideOf, type Circle } from './rune';
import { skillSpec } from './branch';
import { slashWaves, weaponPct } from './blade';
import { spawnWaveP } from './projectiles';
import { weaponSpec } from './saint';
import type { HitSpec, WeaponId } from './data';
import type { Hero, Mon } from './types';

const B = (id: string): Record<string, number> => W.D.well.boons[id] as unknown as Record<string, number>;
const nameOf = (id: string): string => W.D.well.boons[id]?.name ?? id;
const BLOOD = '#b3202a', WHITE = '#fff6d8', GOLD = '#e8c872';
const spec = (b: Record<string, number>, mult = b.mult): HitSpec => ({ mult, ...(b.lift ? { lift: b.lift } : {}), ...(b.knock ? { knock: b.knock } : {}), stun: b.stun } as HitSpec);

/** 回阵's circles on their way back (s left, as they were); 蓄锋's lights (s until each leaves, then flying); 剑鸣's last (game time). */
export interface BackCircle { left: number; c: Circle }
export interface EdgeLight { wait: number; x: number; y: number; face: number; went: number; far: number; mult: number; hit: Set<Mon>; i: number }
export const boonBr = { back: [] as BackCircle[], edge: [] as EdgeLight[], call: -Infinity };
/** A new room (`keep`: 剑鸣's gap goes on) or run: nothing on its way. */
export function resetBoonBranch(keep = false): void { boonBr.back = []; boonBr.edge = []; if (!keep) boonBr.call = -Infinity; }

/**
 * 放血: 暴走's roar went off (logic/frenzy.ts) with the hero at `h.hp`: above `to` of max HP it is pressed down to that,
 * the cut paid as a 代价 (the "-N" over the head, 血星 stores it, `hpSpent`). Returns the "deal more" it adds to this 暴走.
 */
export function boonBleed(h: Hero): number {
  if (!boonOn('bleedOut') || h.dead) return 0;
  const b = B('bleedOut'), floor = h.maxHp * b.to; if (h.hp <= floor + 1e-9) return 0;
  const cut = h.hp - floor; h.hp = floor;
  recordCost(cut); branchTally.hpSpent += cut; starStore(cut); addNum(h, '-' + Math.round(cut), 'cost');
  boonTally('bleedOut');
  burst(h.x, h.y, h.z + 20, 16, BLOOD, 110, 0.5, 2); // a burst of blood-red mist (docs/ART.md 残光的特效)
  return (cut / h.maxHp) * b.per;
}

/**
 * 血债: the 鲜血链接 line to `e` snapped (logic/bloodLink.ts) after moving `moved` HP onto it: that × `mul` as 转嫁 on it
 * (if still standing) and every enemy within `r` (× 技能范围) of where it is, each once. Nothing when the line moved none.
 */
export function boonDebt(e: Mon, moved: number): void {
  if (!boonOn('bloodDebt') || moved <= 0 || !W.hero || !W.ents.includes(e)) return; // left behind in another room: nothing
  const b = B('bloodDebt'), r = b.r * extraBig(), v = moved * b.mul, name = nameOf('bloodDebt'), x = e.x, y = e.y;
  boonTally('bloodDebt');
  const near = W.ents.filter((m) => !m.dead && m.kind !== 'prop' && (m === e || (Math.abs(m.x - x) <= r && Math.abs(m.y - y) <= r * W.D.well.boonDepth)));
  for (const m of near) { const got = transfer(m, v, name); if (got > 0) boonDmg('bloodDebt', got); }
  burst(x, y, e.z + e.h * 0.55, 14, BLOOD, 120, 0.45, 2);
  boonFx.rings.push({ x, y, r, t: 0, max: 0.4, w: 3, col: BLOOD });
}

/** 回阵: 降灵 took circles `cs` (logic/possess.ts): each comes back `delay` s later at the hero's feet. */
export function boonCircleBack(cs: readonly Circle[]): void {
  if (!boonOn('circleBack') || !cs.length) return;
  for (const c of cs) boonBr.back.push({ left: B('circleBack').delay, c: { ...c } });
  boonTally('circleBack');
}

/** 阵眼: circle `z` was laid by the hero (logic/rune.ts lay, never 回阵's): its heart strikes every enemy inside once. */
export function boonEye(z: Circle): void {
  if (!boonOn('circleEye')) return;
  const b = B('circleEye'); boonTally('circleEye');
  for (const m of insideOf(z)) boonHit('circleEye', m, spec(b), z.x);
  W.parts.push({ t: 'pillar', x: z.x, y: z.y, z: 0, w: z.rx * 0.3, life: 0.25, max: 0.25, col: CIRCLE_COL.ice, tall: 0.5 }); // half 镇魂斩's: a short pillar
  boonFx.rings.push({ x: z.x, y: z.y, r: z.rx, t: 0, max: 0.3, w: 2, col: CIRCLE_COL.ice });
}

/**
 * 剑鸣: weapon `id` was picked (logic/swap.ts): it sends its own 剑气斩 (the weapon's look, flight and 百分比掉血) at × `mult`
 * (双刀's two crossing ones × `dual` each), at most once each `gap` s of game time.
 */
export function boonSwordCall(h: Hero, id: WeaponId): void {
  if (!boonOn('swordCall')) return;
  const b = B('swordCall'); if (game.atime - boonBr.call < b.gap - 1e-9) return;
  const w0 = skillSpec('slash')?.wave; if (!w0) return;
  boonBr.call = game.atime; boonTally('swordCall');
  const k = weaponSpec(id)?.slash?.twin ? b.dual : b.mult, pct = weaponPct('slash'), name = nameOf('swordCall');
  // the weapon's own waves, not 千刃's or a set's split (those hang on 剑气斩 itself)
  for (const o of slashWaves('slash', { ...w0, t: 0 }, false, true)) {
    const w = { ...o.w, mult: (o.w.mult ?? 1) * k, ...(pct && !o.w.pct ? { pct } : {}) };
    spawnWaveP(h, w, o.look, name, { dy: o.dy, vy: o.vy, push: o.push, merge: name, boon: 'swordCall' });
  }
}

/** 蓄锋: how long 拔刀术 can be held past full (`charge.over`, or `over` with the boon). */
export const overOf = (over: number): number => (boonOn('edgeHold') ? B('edgeHold').over : over);
/** 蓄锋: the lights a release held `over` s past full carries (0 without the boon). */
export const edgeLights = (over: number): number => (boonOn('edgeHold') ? Math.floor(over / B('edgeHold').every + 1e-6) : 0);
/**
 * 蓄锋: the first cut of a release that carries `n` lights (logic/draw.ts): they leave `gap` s apart from where the dash
 * began (`from`), along the cut through those it opened and `range` (× 技能范围) past where it ended, × `mult` of the cut's.
 */
export function boonEdge(h: Hero, n: number, cutMult: number, from = h.x): void {
  if (n <= 0 || !boonOn('edgeHold')) return;
  const b = B('edgeHold'), far = Math.abs(h.x - from) + b.range * extraBig();
  for (let i = 0; i < n; i++) boonBr.edge.push({ wait: i * b.gap, x: from, y: h.y, face: h.face, went: 0, far, mult: cutMult * b.mult, hit: new Set(), i });
  boonTally('edgeHold');
}

/** One step: 回阵's circles land at the hero's feet; 蓄锋's lights fly (each enemy once a light). */
export function boonBranchTick(dt: number): void {
  const h = W.hero;
  if (boonBr.back.length) {
    for (const p of boonBr.back) p.left -= dt;
    for (const p of boonBr.back.filter((q) => q.left <= 0)) {
      if (!h || h.dead) continue;
      const c: Circle = { ...p.c, x: h.x, y: h.y, life: p.c.max, tick: W.D.circles.tick };
      circles.push(c); // not one the hero laid: no 起阵 hit, no 镇魂 ghost, no 阵眼, not counted (SPEC M5.5 残光总表)
      W.parts.push({ t: 'ringfx', x: c.x, y: c.y, z: 0, r: c.rx * 0.5, vr: 120, life: 0.3, max: 0.3, col: CIRCLE_COL[c.kind] });
      burst(c.x, c.y, 4, 8, CIRCLE_COL[c.kind], 50, 0.4, 2); sfx('skill');
    }
    boonBr.back = boonBr.back.filter((q) => q.left > 0);
  }
  if (boonBr.edge.length) {
    const b = B('edgeHold'), big = extraBig();
    for (const l of boonBr.edge) {
      if (l.wait > 0) { l.wait -= dt; continue; }
      const far = l.far, x0 = l.x + l.face * l.went; l.went += Math.min(b.speed * dt, far - l.went);
      const x1 = l.x + l.face * l.went, lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      for (const m of W.ents) if (!m.dead && m.kind !== 'prop' && !l.hit.has(m) && m.x >= lo && m.x <= hi && Math.abs(m.y - l.y) <= b.depth * big) { l.hit.add(m); boonHit('edgeHold', m, spec(b, l.mult), l.x); }
      if (l.went >= far - 1e-6) burst(x1, l.y, 16, 6, WHITE, 80, 0.3, 2);
    }
    boonBr.edge = boonBr.edge.filter((l) => l.wait > 0 || l.went < l.far - 1e-6);
  }
}
/** Hero chest glow colour of a circle on its way back (render). */
export const backCol = (p: BackCircle): string => CIRCLE_COL[p.c.kind] ?? GOLD;
