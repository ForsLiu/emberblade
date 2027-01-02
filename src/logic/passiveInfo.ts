// 被动的信息 (BACKLOG 89, docs/STORY.md M3.6 被动的信息): what the info box shows for a branch's passive on the 拜师 panel,
// 落星镇's 转职 and the skill page. Text from data/text.json `passive` (lines by the passive's name in data/branches.json);
// every number comes from the branch's `core` in data/branches.json, the same numbers the fight reads.
import { W } from './state';
import { fill, TXT } from './text';
import { heatNow, heatUp, lockSecs } from './heat';
import { legionNow } from './machines';
import { ammoSpec, heroAmmo } from './ammo';
import { heroStats } from './heroStats';
import { faithPower, faithTime } from './damage';
import { chainOf } from './optionInfo';
import { holdOf, upEach } from './summonGear';
import { selfK } from './chronoGear'; import { stabUp } from './ravenGear'; import { stageSpan } from './paladinGear'; import { sinWorth } from './judgeGear'; import { preyArrow, preyBite } from './hunterGear';
import { petName } from './shapes';
import type { BranchData, BranchId } from './data';
import type { InfoLine } from './skillInfo';

export interface PassiveInfo { name: string; lines: InfoLine[] }

/** Up to `d` decimals, no trailing zeros. */
const num = (v: number, d = 1): string => String(Number(v.toFixed(d)));
const pct = (v: number): string => num(v * 100);

/**
 * The numbers each passive's lines take, in order ({百分比}, {秒}, {数字} and {个数} filled left to right). Keyed by the passive's name
 * as data/branches.json writes it; a passive whose numbers are not in the branch's core gets none (its lines are plain).
 */
function numbers(B: BranchData, name: string): { 百分比: string[]; 秒: string[]; 数字: string[]; 个数: string[]; 层数: string[]; 倍数: string[] } {
  const C = B.core ?? {}, out = { 百分比: [] as string[], 秒: [] as string[], 数字: [] as string[], 个数: [] as string[], 层数: [] as string[], 倍数: [] as string[] };
  // 血怒: each tier's "deal more" and speed; 饮血: the share healed and the cap per cast
  if (name === B.passives[0] && C.rage) for (const r of C.rage) out.百分比.push(pct(r.dmg - 1), pct(r.spd));
  if (C.leech !== undefined && name === B.passives[1]) out.百分比.push(pct(C.leech), pct(C.leechCap ?? 1));
  // 法阵: standing in a circle
  if (C.inBuff !== undefined && name === B.passives[0]) out.百分比.push(pct(C.inBuff));
  // 兵器精通 (BACKLOG 235): 巨剑's harder chain, 太刀's quick charge and its bleed, 双刀's cuts a round, 光剑's share
  const fai = heroStats().fai, S = W.D.status, w = C.weapons;
  if (w && name === B.passives[0]) {
    out.百分比.push(pct((w.great.atk?.mult ?? 1) - 1), pct(w.light.pct ?? 0)); out.个数.push(String(chainOf('dual').n));
    out.秒.push(num(W.D.skills.draw.charge!.full * (w.tachi.draw?.charge ?? 1), 2), num(faithTime(S.bleed.time, fai)));
  }
  // 连斩心得: per stack, how long each stays, how long without a skill clears them
  if (C.chain && name === B.passives[B.passives.length - 1]) { out.百分比.push(pct(C.chain.step)); out.秒.push(num(C.chain.life), num(C.chain.gap)); }
  // 过热 (BACKLOG 207): the heat now and what it gives (another branch, before 拜师: none yet), how long it locks
  if (C.heat && name === B.passives[0]) { out.数字.push(num(heatNow()?.v ?? 0, 0)); out.百分比.push(pct(heatUp())); out.秒.push(num(lockSecs() || C.heat.lock)); }
  // 发条军团 (BACKLOG 208): a machine's share, how many are out and what that gives them; 上发条: how long it works faster
  if (C.legion !== undefined && name === B.passives[0]) { const n = legionNow(); out.百分比.push(pct(C.legion), pct(C.legion * n)); out.个数.push(String(n)); }
  // 双枪, 五种子弹 (BACKLOG 209)
  if (C.twin && name === B.passives[0]) { out.个数.push(String(C.twin.mag)); out.百分比.push(pct(C.twin.up)); }
  if (C.ammo && name === B.passives[1]) { out.层数.push(String(C.ammo.glue.full)); out.百分比.push(...[S.burn.mult, S.slow.amt * faithPower(fai), C.ammo.burst.blast.mult ?? 1, C.ammo.pierce.pct, C.ammo.bounce.mult].map(pct)); out.秒.push(num(faithTime(S.burn.time, fai)), num(S.burn.tick), num(faithTime(S.bind.time, fai))); }
  // 元素反应 (BACKLOG 252): 蒸汽, 冻裂, 过载
  if (C.react && name === B.passives[0]) { const { steam: a, shatter: b, overload: c } = C.react; out.秒.push(num(a.time), num(a.every)); out.百分比.push(pct(a.mult), pct(b.own.mult ?? 1), pct(b.near.mult ?? 1), pct(c.mult ?? 1)); out.数字.push(num(b.frozen)); }
  // 立约, 共鸣 (BACKLOG 253)
  if (C.bond && name === B.passives[0]) out.百分比.push(pct(holdOf(W.D.skills.salamander.spirit!)), pct(holdOf(W.D.skills.stoneGolem.spirit!)));
  if (C.bond && name === B.passives[1]) { out.倍数.push(num(C.bond.sweep)); out.百分比.push(pct(upEach(C.bond))); out.秒.push(num(W.D.moves.mage.spirits.active)); }
  if (C.past && name === B.passives[0]) { out.秒.push(num(C.past.after)); out.百分比.push(pct(selfK(C.past.mult, false))); } // 旧我 (BACKLOG 254)
  if (C.back && name === B.passives[0]) out.百分比.push(pct(stabUp(C.back.up))); // 背刺 (BACKLOG 287)
  if (C.venom && name === B.passives[0]) out.秒.push(num(faithTime(C.venom.coat.time, fai))); // 淬毒, 五毒 (BACKLOG 288)
  if (C.venom && name === B.passives[1]) { out.百分比.push(pct(C.venom.five.up)); out.倍数.push(num(C.venom.five.full)); }
  if (C.hunt && name === B.passives[0]) out.个数.push(String(W.D.moves.assassin.quiver.n)); // 长弓, 狩猎标记 (BACKLOG 289)
  if (C.hunt && name === B.passives[1]) { out.百分比.push(pct(preyArrow(C.hunt.arrow))); out.倍数.push(num(preyBite(C.hunt.trap))); out.秒.push(num(C.hunt.early, 2)); }
  if (C.holy && name === B.passives[0]) { out.百分比.push(pct(C.holy.up), pct(C.holy.taken)); out.秒.push(num(faithTime(stageSpan(C.holy.time), fai))); } // 圣能 (BACKLOG 321)
  if (C.sins && name === B.passives[0]) out.百分比.push(pct(sinWorth(C.sins.up)), pct(C.sins.more)); // 罪状 (BACKLOG 322)
  if (C.wind && name === B.passives[1]) out.秒.push(num(C.wind.time));
  return out;
}

/** The info of passive `name` of branch `b`; null for an unknown branch or a passive with no text. */
export function passiveInfo(b: BranchId, name: string): PassiveInfo | null {
  const B = W.D.branches[b], T = TXT.passive, lines = T.lines[name];
  if (!B || !lines || !B.passives.includes(name)) return null;
  const v = numbers(B, name), at = { 百分比: 0, 秒: 0, 数字: 0, 个数: 0, 层数: 0, 倍数: 0 };
  // the numbers run on from line to line: each line takes the next ones for its placeholders
  const take = (l: string): string => {
    const vars: Record<string, string[]> = {};
    for (const k of ['百分比', '秒', '数字', '个数', '层数', '倍数'] as const) { const n = l.split(`{${k}}`).length - 1; vars[k] = v[k].slice(at[k], at[k] + n); at[k] += n; }
    return fill(l, { ...vars, 龙名: petName() });
  };
  // 五种子弹 (BACKLOG 209): the kind loaded now is marked
  const am = heroAmmo(), on = am && B.core?.ammo && name === B.passives[1] ? `${ammoSpec(am)!.name}：` : null;
  return {
    name,
    lines: [
      { text: fill(T.head, { 派别: B.name }) },
      ...lines.map((l): InfoLine => ({ text: (on && l.startsWith(on) ? TXT.tip.ammoHere : '') + take(l) })),
      { text: T.other, col: 'dim' },
    ],
  };
}
