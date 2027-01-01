// BACKLOG 170 (SPEC M6 11.), `npm run balance -- shadow [--cls gunner|mage] [--branch blood] [--seeds 1,…]`: 你的影子's room alone, the three branches ×
// 0, 3, 6, 12 lamps × three trios of the hero's most used skills (shadowRun.ts SETS), 10 trips each (seeds 1–10), the walking bot with
// a person's reactions. Prints the time, HP taken, falls, 夜潮 (interrupted while drawn in, lamps held up, landed) per cell and
// every copied move's wind-ups and hits. Checks (SPEC M6 验收“平衡” shadow, 验收“你的影子”): `shadowChecks`.
import fs from 'node:fs';
import path from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { expect, it } from 'vitest';
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { hooks } from '../../src/logic/state';
import { HP, hpOf, SETS, SET_NAME, shadowTrip, type SetKind, type ShadowTrip } from './shadowRun';
import { BRANCHES, CLS } from '../cls';

/** The 枪手 never stops shooting: lamps cost no time and save none, so no step up in them may cost more than 5% (BACKLOG 228). */
const GUN = CLS !== 'swordsman'; // the 魔法师 too: from afar as well (BACKLOG 270)
const LAMPS = [0, 3, 6, 12], KINDS = Object.keys(SET_NAME) as SetKind[];
// (the 枪手's take a small part of what the 剑士's do: 60 trips a cell, or the lamps drown in chance, BACKLOG 228, 245; the 刺客, who are struck least: 240, 307)
const seeds = (process.env.SEEDS || Array.from({ length: CLS === 'assassin' ? 240 : GUN ? 60 : 10 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const brs = process.env.BRANCH && process.env.BRANCH !== 'all' ? [process.env.BRANCH as BranchId] : [...BRANCHES];
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
interface Cell { b: BranchId; k: SetKind; lamps: number; t: ShadowTrip[] }
const hurt = (cs: Cell[]): number => mean(cs.flatMap((c) => c.t.map((x) => x.hurt)));
const time = (cs: Cell[]): number => mean(cs.flatMap((c) => c.t.map((x) => x.time)));

function shadowChecks(cs: Cell[], moves: Record<string, { starts: number; hits: number; echoHits: number }>): string[] {
  const bad: string[] = [], at = (n: number): Cell[] => cs.filter((c) => c.lamps === n), h0 = hurt(at(0)), h12 = hurt(at(12)), t0 = time(at(0)), t12 = time(at(12));
  console.log(`12 盏灯比 0 盏：少挨 ${((1 - h12 / h0) * 100).toFixed(0)}% 的打，用时 ${t0.toFixed(0)} → ${t12.toFixed(0)} 秒`);
  if (!(h12 <= h0 * 0.75)) bad.push(`12 盏灯只少挨 ${((1 - h12 / h0) * 100).toFixed(0)}% 的打，要 ≥ 25%`);
  if (!(t12 <= t0 * (GUN ? 1.05 : 1))) bad.push(`12 盏灯用时 ${t12.toFixed(0)} 秒，比 0 盏的 ${t0.toFixed(0)} 秒长`);
  // BACKLOG 171: every step up in lamps is felt, all branches and trios together (one cell is only 10 trips)
  const won = (n: number): number => mean(at(n).flatMap((c) => c.t.map((x) => x.clear)).filter(Number.isFinite)), lifted = (n: number): number => mean(at(n).flatMap((c) => c.t.map((x) => x.lamps))), held = lifted(12);
  console.log(`灯 ${LAMPS.join(' / ')}：挨打 ${LAMPS.map((n) => hurt(at(n)).toFixed(2)).join(' / ')}，打赢那次 ${LAMPS.map((n) => won(n).toFixed(0)).join(' / ')} 秒；12 盏一趟举 ${held.toFixed(1)} 盏`);
  for (let i = 1; i < LAMPS.length; i++) {
    const [a, b] = [LAMPS[i - 1], LAMPS[i]];
    // (the 枪手 meet five or six 夜潮 a trip: six lamps are enough for them, and more that are never lifted cannot help; BACKLOG 228)
    const more = !GUN || lifted(b) - lifted(a) >= 1;
    // BACKLOG 314 (Q231): a 刺客 whom the 夜潮 hardly strikes any more has little left for a lamp to save him; half of what is left at least, or the lamps are broken
    const struck = (n: number): number => mean(at(n).flatMap((c) => c.t.map((x) => x.tideHits))), few = CLS === 'assassin' && more && struck(a) < 0.25, less = few ? 5 : more ? 10 : 0;
    if (!(hurt(at(b)) <= hurt(at(a)) * (1 - less / 100))) bad.push(`${b} 盏灯比 ${a} 盏只少挨 ${((1 - hurt(at(b)) / hurt(at(a))) * 100).toFixed(0)}% 的打，要 ≥ ${less}%`);
    if (few && !(struck(b) <= struck(a) / 2)) bad.push(`${b} 盏灯夜潮打中 ${struck(b).toFixed(2)} 次，${a} 盏 ${struck(a).toFixed(2)} 次，要至少减半`);
    if (GUN ? !(won(b) <= won(0) * 1.05) : !(won(b) <= won(a))) bad.push(GUN ? `${b} 盏灯打赢那次 ${won(b).toFixed(0)} 秒，比 0 盏的 ${won(0).toFixed(0)} 秒长过 5%` : `${b} 盏灯打赢那次 ${won(b).toFixed(0)} 秒，比 ${a} 盏的 ${won(a).toFixed(0)} 秒长`);
  }
  if (!(held >= 3.5)) bad.push(`12 盏灯一趟只举 ${held.toFixed(1)} 盏，要 ≥ 3.5`);
  for (const c of at(0)) { const n = c.t.filter((x) => x.won && x.falls <= 3).length; if (n < c.t.length * 0.8) bad.push(`${c.b} ${SET_NAME[c.k]} 0 盏灯：${c.t.length} 趟里只有 ${n} 趟在 3 次陨落以内打过`); }
  const per = KINDS.map((k) => hurt(cs.filter((c) => c.k === k))), r = Math.max(...per) / Math.min(...per);
  console.log(`三套常用技能的平均挨打：${KINDS.map((k, i) => `${SET_NAME[k]} ${per[i].toFixed(2)}`).join('，')}；最多 / 最少 ${r.toFixed(2)}`);
  if (!(r <= 1.6)) bad.push(`三套常用技能挨打最多 / 最少 ${r.toFixed(2)} > 1.6`);
  for (const c of cs) if (c.t.some((x) => x.stuck)) bad.push(`${c.b} ${SET_NAME[c.k]} ${c.lamps} 盏灯：有一趟打了 10 分钟没有结果`);
  if (brs.length === BRANCHES.length) for (const k of Object.keys(DEFAULT_DATA.bosses.shadow.copies!).filter((k) => (DEFAULT_DATA.skills[k].cls ?? 'swordsman') === CLS)) {
    const m = moves[k]; if (!m || m.hits + m.echoHits < 1) bad.push(`${k}：一次也没打中`); else if (m.hits >= m.starts) bad.push(`${k}：一次也没躲开`);
  }
  return bad;
}

it('shadow: 你的影子 with 0, 3, 6 and 12 lamps (SPEC M6 11.)', () => {
  hooks.writeSave = () => {};
  // BACKLOG 228: one branch and trio is a part of its own (balance.mjs plays them side by side)
  const name = (b: BranchId, k: SetKind): string => `${b}-${k}`, only = process.env.PART?.split(/[\\/]/).pop();
  const play = (b: BranchId, k: SetKind): Cell[] => LAMPS.map((lamps) => ({ b, k, lamps, t: seeds.map((s) => shadowTrip(b, SETS[b][k], lamps, s)) }));
  const real = (b: BranchId): ShadowTrip[] => seeds.map((s) => shadowTrip(b, SETS[b].usual, 12, s, true, 1));
  if (only) { const [b, k] = only.split('-') as [BranchId, SetKind]; fs.writeFileSync(process.env.PART!, serialize({ cells: play(b, k), real: GUN && k === 'usual' ? real(b) : [] })); return; }
  const part = (b: BranchId, k: SetKind): { cells: Cell[]; real: ShadowTrip[] } => (process.env.PARTS ? deserialize(fs.readFileSync(path.join(process.env.PARTS, name(b, k)))) : { cells: play(b, k), real: GUN && k === 'usual' ? real(b) : [] });
  const reals: { b: BranchId; t: ShadowTrip[] }[] = [];
  const cs: Cell[] = [], moves: Record<string, { starts: number; hits: number; echoHits: number; broke: number }> = {};
  for (const b of brs) for (const k of KINDS) { const p = part(b, k); cs.push(...p.cells); if (p.real.length) reals.push({ b, t: p.real }); }
  for (const c of cs) for (const t of c.t) for (const [k, m] of Object.entries(t.moves)) { const o = (moves[k] ??= { starts: 0, hits: 0, echoHits: 0, broke: 0 }); o.starts += m.starts; o.hits += m.hits; o.echoHits += m.echoHits; o.broke += m.broke; }
  const out = [`\n你的影子那一间（${HP === 1 ? '' : `影子的生命 ×${brs.map((b) => hpOf(b)).join('、')}，`}Lv41 同档稀有，“真人反应”的走位机器人，不保血，陨落就再来；每格 ${seeds.length} 趟）`, '| 派 | 影子学来的三招 | 灯 | 用时(秒，含陨落) | 打赢那次(秒) | 挨打 ÷ 最大生命 | 陨落 | 夜潮起手 / 吸气打断 / 举灯 / 打中 | 打断 |', '|---|---|---|---|---|---|---|---|---|'];
  for (const c of cs) { const f = (g: (t: ShadowTrip) => number, n = 1): string => mean(c.t.map(g).filter(Number.isFinite)).toFixed(n); out.push(`| ${DEFAULT_DATA.branches[c.b].name} | ${SET_NAME[c.k]}（${SETS[c.b][c.k].map((s) => DEFAULT_DATA.skills[s].name).join('、')}） | ${c.lamps} | ${f((t) => t.time, 0)} | ${f((t) => t.clear, 0)} | ${f((t) => t.hurt, 2)} | ${f((t) => t.falls, 2)} | ${f((t) => t.tides)} / ${f((t) => t.broke)} / ${f((t) => t.lamps)} / ${f((t) => t.tideHits)} | ${f((t) => t.breaks)} |`); }
  out.push('\n| 招式 | 起手 | 第一下打中 | 慢半拍打中 | 被打断 |', '|---|---|---|---|---|');
  for (const [k, m] of Object.entries(moves).sort((x, y) => y[1].hits / y[1].starts - x[1].hits / x[1].starts)) out.push(`| ${DEFAULT_DATA.skills[k]?.name ?? { mow: '大横斩', whip: '烟鞭', tide: '夜潮' }[k] ?? k} | ${m.starts} | ${m.hits}（${((m.hits / m.starts) * 100).toFixed(0)}%） | ${m.echoHits} | ${m.broke} |`);
  console.log(out.join('\n'));
  const bad = shadowChecks(cs, moves);
  // the real one, 12 lamps: no branch may knock it over at once (BACKLOG 228)
  for (const { b, t } of reals) { const won = mean(t.map((x) => x.clear).filter(Number.isFinite)); console.log(`真实生命、12 盏灯：${DEFAULT_DATA.branches[b].name} 打赢 ${won.toFixed(1)} 秒`); if (!(won >= 25)) bad.push(`${b}：真实生命打赢只要 ${won.toFixed(1)} 秒，要 ≥ 25`); }
  if (bad.length) console.log(bad.join('\n'));
  expect(bad).toEqual([]);
});
