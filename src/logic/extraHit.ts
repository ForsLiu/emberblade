// 跟出来的伤害 (BACKLOG 128, SPEC M5 3., docs/CLASS.md 两种效果): a hit a set or a 史诗 adds to the hero's action. It goes
// through the one damage formula like any hero hit (stats, 增伤, 血怒, the circle bonus, crits), but it brings no 剑域
// sword, no 统领 version, no 饮血 or other "hit brings HP back", no 连斩心得, and it interrupts nothing; its reach grows
// with 技能范围; its numbers merge (合并的数字) and its damage is counted under the set's or the 史诗's name.
import { W } from './state';
import { heroStats } from './heroStats';
import { hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { recordGear } from './stats';
export { isExtra } from './sets';
import type { HitSpec } from './data';
import type { Mon } from './types';

/** How much bigger an extra hit's reach is: 1 + 技能范围 (like a skill's, pace.rangeK). */
export const extraBig = (): number => 1 + Math.max(0, heroStats().range);
/**
 * One extra hit of set or 史诗 `name` on `t`, knocked away from `srcX`: the hero's hit with `h` under that name (no hit-stop
 * unless `h` asks). True if it landed.
 */
export function extraHit(t: Mon, h: HitSpec, srcX: number, name: string): boolean {
  const hero = W.hero; if (!hero || hero.dead || t.dead) return false;
  const hp0 = t.hp, ok = mergedFrom(name, () => hitTarget(hero, t, { stop: 0, ...h }, srcX, name));
  if (ok) recordGear(name, Math.max(0, hp0 - Math.max(0, t.hp)));
  return ok;
}
