// 结算 recap (BACKLOG 36): 皮普's 3 to 5 sentences about the trip, picked from docs/STORY.md 结算模板 in the order of
// SPEC 8 (enter and time → who was lit → the level reached (BACKLOG 61) → boss interrupts → falls → best gear → longest combo → the ale joke), stopping at
// five. Every number comes from the run stats.
import { fill as fillText, lampCount, TXT, tierName } from './text';
import { W } from './state';
import { PEOPLE } from './story';
import { fmtTime } from './util';
import type { RunStats } from './stats';

/** Most sentences in a recap (docs/STORY.md 结算模板: 每次 3 到 5 句). */
export const RECAP_MAX = 5;

/** Fills the template's Chinese placeholders: fill('打断了{首领名}{次数}次。', { 首领名: '老霍克', 次数: 2 }). */
export const fill = (tpl: string, vars: Record<string, string | number>): string =>
  tpl.replace(/\{([^{}]+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

export type RecapStats = Pick<RunStats, 'time' | 'litWho' | 'bossInterrupts' | 'falls' | 'forgot' | 'tripLoot' | 'maxCombo' | 'dmgTaken'> & Partial<Pick<RunStats, 'lv' | 'lvUps' | 'broke'>>;
/** Who and where: the hero's name, the dungeon's name and its boss's name. */
export interface RecapPlace { name: string; dungeon: string; boss: string; /** 冒险 or 王者 (docs/STORY.md 结算（M5）); empty or absent on 普通 */ diff?: string; /** 天洞 (BACKLOG 167, docs/STORY.md 结算（终幕）): the names of the three skills 你的影子 took, and how many lamps stopped a 夜潮. */ shadow?: { copies: string[]; lamps: number; /** this character's first ending: how long it took (BACKLOG 190) */ took?: string } }

/** The best piece picked up: highest tier, the first one picked up among equals; null when nothing was. */
export function bestLoot(ids: readonly number[]): { tier: number; name: string } | null {
  let best: { tier: number; name: string } | null = null;
  for (const id of ids) { const q = W.D.equipment[id]; if (q && (!best || q.tier > best.tier)) best = { tier: q.tier, name: q.name }; }
  return best;
}

/** The boss interrupted most and how often (BACKLOG 160: a 百星井 run meets several bosses); the first met among equals, null when none is named. */
export function mostBroken(broke: Record<string, number> = {}): { name: string; n: number } | null {
  let best: { name: string; n: number } | null = null;
  for (const [name, n] of Object.entries(broke)) if (!best || n > best.n) best = { name, n };
  return best;
}

/** Mugs of ale the damage taken would buy: damage ÷ hero.aleHurt, rounded down, at least one. */
export const aleMugs = (dmgTaken: number): number => Math.max(1, Math.floor(dmgTaken / W.D.hero.aleHurt));

/** The recap sentences (without the closing ——皮普 记). */
export function recapLines(st: RecapStats, at: RecapPlace): string[] {
  const L = TXT.resultLines, join = (a: string[]): string => a.join(TXT.resultJoin);
  const out = [fill(at.diff ? L.enterDiff : L.enter, { 名字: at.name, 地下城名: at.dungeon, 用时: fmtTime(st.time), 难度: at.diff ?? '' })];
  if (at.shadow?.copies.length === 3) out.push(fillText(L.copies, { 技能: at.shadow.copies }));
  if (at.shadow?.took) out.push(fill(TXT.time.result, { 时长: at.shadow.took }));
  if (at.shadow?.lamps) out.push(fill(L.lamps, { 人数: lampCount(at.shadow.lamps) }));
  if (st.litWho.length) out.push(fill(L.lit, { 人名: join(st.litWho.map((w) => PEOPLE[w]?.name ?? w)) }));
  if (st.lvUps && st.lv) out.push(fill(L.lv, { 等级: st.lv.now })); // only when this trip went up a level (BACKLOG 61)
  const most = mostBroken(st.broke);
  out.push(st.bossInterrupts > 0 ? fill(L.broke, { 首领名: most?.name ?? at.boss, 次数: most?.n ?? st.bossInterrupts }) : L.noBreak);
  out.push(st.falls > 0 ? fill(L.fell, { 次数: st.falls, 小事: join(st.forgot) }) : L.noFall);
  const gear = bestLoot(st.tripLoot);
  if (gear) out.push(fill(L.gear, { 品级: tierName(gear.tier), 装备名: gear.name }));
  if (st.maxCombo > 0) out.push(fill(L.combo, { 最高连击: st.maxCombo }));
  out.push(fill(L.ale, { 数字: aleMugs(st.dmgTaken) }));
  return out.slice(0, RECAP_MAX);
}
