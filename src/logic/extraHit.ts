// 跟出来的伤害 (BACKLOG 128, SPEC M5 3., docs/CLASS.md 两种效果): a hit a set or a 史诗 adds to the hero's action. It goes
// through the one damage formula like any hero hit (stats, 增伤, 血怒, the circle bonus, crits), but it brings no 剑域
// sword, no 统领 version, no 饮血 or other "hit brings HP back", no 连斩心得, and it interrupts nothing; its reach grows
// with 技能范围; its numbers merge (合并的数字) and its damage is counted under the set's or the 史诗's name.
import { W } from './state';
import { heroStats } from './heroStats';
import { hitTarget, lastHit } from './combat';
import { mergedFrom } from './numMerge';
import { recordGear } from './stats';
export { isExtra } from './sets';
import type { HitSpec } from './data';
import type { Mon } from './types';

/** How much bigger an extra hit's reach is: 1 + 技能范围 (like a skill's, pace.rangeK). */
export const extraBig = (): number => 1 + Math.max(0, heroStats().range);
/**
 * One extra hit of set or 史诗 `name` on `t`, knocked away from `srcX`: the hero's hit with `h` under that name (no hit-stop
 * unless `h` asks). True if it landed. `cast`: the move it came from, when that is not the one under way (a bullet's, BACKLOG 223).
 */
export function extraHit(t: Mon, h: HitSpec & { /** it follows on a blow: that one's stagger or launch is not cut short (影之牙, BACKLOG 300) */ trails?: true }, srcX: number, name: string, cast?: number): boolean {
  const hero = W.hero; if (!hero || hero.dead || t.dead) return false;
  const hp0 = t.hp, ok = mergedFrom(name, () => hitTarget(hero, t, { stop: 0, ...h }, srcX, name, cast));
  if (ok) recordGear(name, t.kind === 'post' && t.post?.hp === null ? lastHit.dmg /* it loses none: the number, as the hero's own (BACKLOG 41, 305d) */ : Math.max(0, hp0 - Math.max(0, t.hp)));
  return ok;
}

/**
 * Extra hits of `name` on every enemy around (`x`, `y`): within `r` px either side and `depth` px of row, both × extraBig()
 * (技能范围). Story props are left alone. Returns the enemies it struck. The sets' and 史诗's area effects use this.
 */
export function extraAround(x: number, y: number, r: number, depth: number, h: HitSpec, name: string): Mon[] {
  const big = extraBig(), out: Mon[] = [];
  for (const m of W.ents) if (!m.dead && m.kind !== 'prop' && Math.abs(m.x - x) <= r * big && Math.abs(m.y - y) <= depth * big && extraHit(m, h, x, name)) out.push(m);
  return out;
}
