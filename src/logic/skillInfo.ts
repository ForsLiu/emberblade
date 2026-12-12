// Skill info (BACKLOG 77, docs/STORY.md M3.5 用的文案·技能信息): what the box shows for a skill, line by line. Every number
// comes from the skill data and the functions the fight uses: damage from damage.plainDmg (the formula with no defense
// and no crit), HP costs and heals from blood.ts, 霸体 and 无敌 windows from status.moveSpan, the sword's 弧光斩 from
// saint.bladeMove. Text from data/text.json `tip`. ui/skillTip.ts places and draws it.
import { W, save } from './state';
import { STEP } from './consts';
import { fill, TXT } from './text';
import { plainDmg, heroUp, heroAtkOf } from './damage';
import { tickDmg } from './afflict';
import type { Mon } from './types';
import { hpCostOf, healOf, lowHpOf } from './blood';
import { moveSpan } from './status';
import { bladeMove, heroBlade } from './saint';
import { cdOf, heroSpeeds, realTime } from './pace';
import { isBranchKey } from './branch';
import { PEOPLE } from './story';
import { trialCd, trialFree } from './train';
import type { BranchId, MoveSpec, SkillKey } from './data';

/** One line of the box: `col` 'mp' (blue), 'hp' (red), 'dim' (small print), 'say' (the description). */
export interface InfoLine { text: string; col?: 'mp' | 'hp' | 'dim' | 'say' }
/** One damage part: its name, multiplier, hits and the number per hit. */
export interface InfoPart { part: string; mult: number; n: number; dmg: number }
export interface SkillInfo {
  name: string;
  lines: InfoLine[];
  /** The numbers behind the lines (tests). */
  parts: InfoPart[]; mp: number; hp: number; cd: number; armor: [number, number] | null; inv: [number, number] | null;
}

type Hit = { mult?: number; t?: number };
type Timed = { mult?: number; t: number };
/** Skill data as the info reads it: a base skill or a branch skill, maybe with a sword's 弧光斩 waves. */
type Spec = MoveSpec & {
  name: string; desc?: string; lv: number; mp?: number; cd?: number; hp?: number; lowHp?: number; heal?: number; from?: string;
  circle?: { t: number; erupt: Hit; status: string; freeze?: number }; detonate?: Timed; cut?: Timed; blade?: string; waves?: Timed[];
};

/** A target with nothing on it, for a damage-over-time tick with no poison or break. */
const zeroTarget = { fx: {} } as unknown as Mon;

/** Up to `d` decimals, no trailing zeros (0.24, 2, 1.4). */
const num = (v: number, d = 2): string => String(Number(v.toFixed(d)));

/** Hits a `multi` deals to an enemy that stays in it the whole time: the same timer as logic/hero.ts runMove, one step at a time. */
export function multiHits(m: { from: number; to: number; every: number; once?: boolean }): number {
  if (m.once) return 1;
  let t = 0, timer = 0, n = 0;
  for (let i = 0; i < 100000; i++) {
    t += STEP; if (t > m.to + 1e-9) break;
    if (t >= m.from) { timer -= STEP; if (timer <= 0) { timer = m.every || 0.1; n++; } }
  }
  return n;
}

/** The skill data key `k` stands for in branch `b`: a base skill, or that branch's skill once it has its effect. */
function specOf(k: SkillKey, b: BranchId | null): Spec | undefined {
  if (!isBranchKey(k)) return W.D.skills[k] as Spec;
  const s = b ? W.D.branches[b]?.skills[k] : undefined;
  return s && s.dur !== undefined ? (s as Spec) : undefined;
}

/** The damage parts of `s` as [text key, multiplier, hits], in the order the move deals them. */
function partsOf(s: Spec): [keyof typeof TXT.tip.parts, number, number][] {
  const out: [keyof typeof TXT.tip.parts, number, number][] = [];
  // the same multipliers in a row count as one part with several hits (弯刀's two waves)
  const add = (p: keyof typeof TXT.tip.parts, mult: number | undefined, n = 1): void => {
    if (!mult) return; const l = out[out.length - 1];
    if (l && l[0] === p && l[1] === mult) l[2] += n; else out.push([p, mult, n]);
  };
  for (const h of s.hits ?? []) add('hits', h.mult);
  if (s.multi) add('hits', s.multi.mult, multiHits(s.multi));
  if (s.cut) add('hits', s.cut.mult);
  if (s.wave) add('hits', s.wave.mult);
  for (const w of s.waves ?? []) add('hits', w.mult);
  if (s.slam) { add('slam', s.slam.mult); add('slamWave', s.slam.wave?.mult); }
  if (s.circle) add('erupt', s.circle.erupt.mult);
  if (s.detonate) add('detonate', s.detonate.mult);
  // a skill with only one striking part calls it 伤害
  if (out.length === 1 && out[0][0] === 'hits') out[0][0] = 'hit';
  return out;
}

/** Where skill `k` comes from: 开局, a boss's star core, or the master on picking the branch. */
function fromLine(k: SkillKey, s: Spec, b: BranchId | null): string | null {
  const D = W.D, T = TXT.tip;
  const coreOf = (boss: string): string | null => { const d = D.dungeons.find((x) => x.boss === boss); return d ? fill(T.fromCore, { 地下城: d.name }) : null; };
  if (!isBranchKey(k)) { const d = D.dungeons.find((x) => D.bosses[x.boss]?.skill === k); return d ? coreOf(d.boss) : T.fromStart; }
  if (s.from === 'class') { const m = b ? D.branches[b]?.master : undefined; return fill(T.fromMaster, { 师父名: (m && PEOPLE[m]?.name) || '' }); }
  return s.from ? coreOf(s.from) : null;
}

/** A 霸体 or 无敌 line: the whole move, or from–to seconds (real seconds at the hero's speeds, `w` from spanNow); null when none. */
function spanLine(a: boolean | readonly [number, number] | null | undefined, w: [number, number] | null, tpl: string, all: string): string | null {
  if (!w) return null;
  return a === true ? all : fill(tpl, { 起: num(w[0]), 止: num(w[1]) });
}

/**
 * The info of skill `k` as branch `b` has it (default: the save's branch), for the hero as they are now; null when the
 * key has no skill there or there is no hero.
 */
export function skillInfo(k: SkillKey, b: BranchId | null = save.branch): SkillInfo | null {
  const h = W.hero, raw = specOf(k, b); if (!h || !raw) return null;
  const T = TXT.tip, mine = b === save.branch;
  // the sword in hand changes 剑圣's 弧光斩 (only for the branch the hero has)
  const s = (mine ? bladeMove(k, raw) : raw) as Spec;
  const type = s.type ?? 'phys', up = mine ? heroUp(null, k) : 0, low = lowHpOf(s, h), dur = s.dur;
  const lines: InfoLine[] = [];
  const push = (text: string | null, col?: InfoLine['col']): void => { if (text) lines.push(col ? { text, col } : { text }); };
  push(fill(T.head, { 派别: isBranchKey(k) ? (b ? W.D.branches[b]?.name ?? '' : '') : T.common, 类型: T[type] }));
  push(fill(TXT.level.need, { 等级: s.lv }));
  push(fromLine(k, s, b));
  push(s.desc ?? null, 'say');
  const parts: InfoPart[] = partsOf(s).map(([p, mult, n]) => ({ part: T.parts[p], mult, n, dmg: plainDmg(mult * low, type, up) }));
  for (const p of parts) {
    const v = { 部分: p.part, 倍率: num(p.mult * 100, 1), 数字: p.dmg, 段数: p.n };
    push(fill(p.n > 1 ? T.many : T.one, v));
  }
  if (parts.length) push(T.note, 'dim');
  // damage over time a circle puts on the enemies inside (none of the skills now; the template waits for later tasks)
  const st = s.circle?.status, dot = st === 'bleed' || st === 'burn' || st === 'poison' ? W.D.status[st] : null;
  if (dot && (st === 'bleed' || st === 'burn' || st === 'poison')) push(fill(T.dot, { 名称: T.dots[st], 数字: tickDmg(zeroTarget, st, heroAtkOf()), 次数: Math.round(dot.time / dot.tick) }));
  // special effects
  if (s.lowHp) { push(fill(T.lowHpMax, { 倍数: num(1 + s.lowHp) })); push(fill(T.lowHpNow, { 倍数: num(low) })); }
  if (s.heal) push(fill(T.heal, { 数字: Math.round(healOf(s, h)) }));
  const C = b ? W.D.branches[b]?.core?.circle : undefined;
  if (s.circle) {
    if (s.circle.freeze && C) push(fill(T.freeze, { 秒: num(C.tick), 百分比: num(s.circle.freeze * 100, 1) }));
    if (C) { push(fill(T.circle, { 秒: num(C.life) })); if (C.inBuff) push(fill(T.inBuff, { 百分比: num(C.inBuff * 100, 1) })); }
  }
  if (s.detonate) push(T.detonate);
  if (s.blade) { push(fill(T.blade, { 剑名: s.blade })); push(T.bladeRule); }
  if (mine && s.waves && save.branch === 'saint') push(fill(T.bladeNow, { 剑名: heroBlade() }));
  if (s.aspd) push(T.aspd);
  // costs, cooldown, 霸体 and 无敌
  // trying a master's skill in the 训练场 is free with a shorter cooldown (logic/hero.ts trySkill reads the same two functions)
  const free = mine && trialFree(k), mp = free ? 0 : s.mp ?? 0, hp = free ? 0 : hpCostOf(s, h);
  if (mp) push(fill(T.mp, { 数字: mp }), 'mp');
  if (hp) { push(fill(T.hp, { 百分比: num((s.hp ?? 0) * 100, 1), 数字: hp }), 'hp'); push(T.hpFloor, 'dim'); }
  // the cooldown cut and the speeds (BACKLOG 67): the same functions as logic/hero.ts, for the hero's own branch
  const cd = mine ? cdOf((s.cd ?? 0) * trialCd(k)) : s.cd ?? 0, sp = heroSpeeds();
  const spanNow = (a: typeof s.armor | typeof s.inv): [number, number] | null => {
    const w = moveSpan(a, dur); return w && mine ? [realTime(k, s, w[0], sp), realTime(k, s, w[1], sp)] : w;
  };
  const armor = spanNow(s.armor), inv = spanNow(s.inv);
  if (cd) push(fill(T.cd, { 秒: num(cd, Number.isInteger(cd) ? 0 : 1) }));
  push(spanLine(s.armor, armor, T.armor, T.armorAll));
  push(spanLine(s.inv, inv, T.inv, T.invAll));
  return { name: s.name, lines, parts, mp, hp, cd, armor, inv };
}
