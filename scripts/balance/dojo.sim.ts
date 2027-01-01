// BACKLOG 53 / 98 (SPEC "M3.6 验收·平衡"): each branch runs its fixed sequence (data/dojo.json `seq`) for 60 s on the
// boss-size post in the 修炼场 at hero level `seqLv` (the same loop as `npm run dojo`, fixed seed, starting sword +0,
// every skill learned). Checks: the highest damage per second is at most 1.25 × the lowest; every skill in the sequence
// dealt damage (降灵 and 换剑 deal none: they are counted by their uses); the top three damage sources differ pairwise.
// BACKLOG 117 (SPEC "M4 验收·平衡"): each branch's `seqAwake` (open the 觉醒技, a round in its state, the 解放) at `seqAwakeLv`,
// next to its `seq` at the same level: the highest damage per second at most 1.35 × the lowest (QUESTIONS Q141 5; was 1.25), each at least 1.2 × its own
// `seq`, every skill of it (the 解放 too: `stats().awake.releases`) dealt damage or was counted.
// Run: npm run balance -- dojo
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { isSkillKey, setBranch, skillSpec } from '../../src/logic/branch';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, setClass, setHeroLv, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { moveName, runStats } from '../../src/logic/stats';
import { setStages } from '../../src/logic/holy';
import { setBox } from '../../src/logic/sins';
import { nightOn } from '../../src/logic/night';
import { awakeStats } from '../../src/logic/awake';
import { classOf } from '../../src/logic/classes';
import { BRANCHES, CLS } from '../cls';

/** The branch's sequence from data/dojo.json (BACKLOG 98). */
export const seqOf = (b: BranchId, awake = false): string[] => ((DEFAULT_DATA.dojo[awake ? 'seqAwake' : 'seq'] as Partial<Record<BranchId, string>>)[b] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const SECONDS = 60;
/** The skill ids a sequence names (`draw:1` → draw, `swap:tachi` → swap; moves like atk left out). */
const seqSkills = (seq: string[]): string[] => [...new Set(seq.map((s) => s.split(':')[0]).filter(isSkillKey))];

interface Out { b: BranchId; seq: string[]; dps: number; total: number; top: string[]; topText: string; moves: Record<string, { dmg: number }>; possess: number; swaps: number; ammo: number; settles: number; echoes: number; drifts: number; beats: number; opens: number; releases: number; /** what 发条师's machines dealt */ machine: number }

function run(b: BranchId, seq = seqOf(b), lv = DEFAULT_DATA.dojo.seqLv, cls = CLS, each?: () => void): Out {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(cls), { started: true }); hooks.writeSave = () => {};
  fixSeed(1); startDojo('title', true); if (cls !== CLS) setClass(cls); setLv(0); setHeroLv(lv); setBranch(b);
  let done = false;
  startRun({ seq, seconds: SECONDS, post: 'boss' }, () => { done = true; });
  for (let i = 0; i < SECONDS * 600 && !done; i++) { each?.(); tick(STEP); }
  expect(done).toBe(true);
  const x = dojoExport(), br = runStats().branch, aw = awakeStats(), drifts = runStats().moves.drift?.uses ?? 0; fixSeed(null); setBranch(null);
  const sorted = Object.entries(x.moves).sort((a, c) => c[1].dmg - a[1].dmg);
  const top = sorted.slice(0, 3).map(([k]) => k);
  const topText = sorted.slice(0, 3).map(([k, m]) => `${moveName(k)} ${(m.share * 100).toFixed(1)}%`).join('，');
  return { b, seq, opens: aw.opens, releases: aw.releases, dps: x.dps, total: x.total, top, topText, moves: x.moves, possess: br.possess.ice + br.possess.fire + br.possess.plague, swaps: br.swaps, ammo: br.ammoSwaps, settles: br.settles, echoes: br.echoes, drifts, beats: br.beats, machine: br.machineDmg };
}

/** Every skill of the sequence dealt damage (降灵 and 换剑 counted by their uses; a 觉醒技 opened and let go: BACKLOG 117). */
function usedAll(r: Out): void {
  for (const k of seqSkills(r.seq)) {
    if (k === 'possess') expect.soft(r.possess, `${r.b}: 降灵 used`).toBeGreaterThan(0);
    else if (k === 'swap') expect.soft(r.swaps, `${r.b}: 换剑 used`).toBeGreaterThan(0);
    else if (k === 'ammo') expect.soft(r.ammo, `${r.b}: 换弹 used`).toBeGreaterThan(0);
    else if (k === 'halt') expect.soft(r.settles, `${r.b}: 时停 settled`).toBeGreaterThan(0); // what is in the book counts under the skill that dealt it (BACKLOG 254)
    else if (k === 'drift') expect.soft(r.drifts, `${r.b}: 时差 laid`).toBeGreaterThan(0); // it strikes nobody (BACKLOG 274)
    else if (k === 'pray') expect.soft(r.beats, `${r.b}: 祈祷, beats`).toBeGreaterThan(0); // (BACKLOG 321)
    else if (k === 'corridor') expect.soft(r.echoes, `${r.b}: 时空回廊, the 旧我 went off`).toBeGreaterThan(0); // its blows count under 旧我
    else if (k === 'hunt') expect.soft(r.moves['hunt.unleash']?.dmg ?? 0, `${r.b}: 终猎 dealt damage`).toBeGreaterThan(0); // the state itself strikes nobody: its traps count under theirs (BACKLOG 307)
    else expect.soft(r.moves[k]?.dmg ?? 0, `${r.b}: ${skillSpec(k)?.name} (${k}) dealt damage`).toBeGreaterThan(0);
    if (skillSpec(k)?.awaken) {
      expect.soft(r.opens, `${r.b}: ${skillSpec(k)?.name} opened`).toBeGreaterThan(0);
      expect.soft(r.releases, `${r.b}: ${skillSpec(k)?.name} let go (解放)`).toBeGreaterThan(0);
    }
  }
}

// (the 枪手's 觉醒技: BACKLOG 217–220)
it.skipIf(!BRANCHES.length || BRANCHES.some((b) => !seqOf(b, true).length))('修炼场 after the 镜湖: seqAwake within 1.35 ×, each ≥ 1.2 × its seq at the same level, every skill used (BACKLOG 117)', () => {
  const lv = DEFAULT_DATA.dojo.seqAwakeLv, awake = BRANCHES.map((b) => run(b, seqOf(b, true), lv)), plain = BRANCHES.map((b) => run(b, seqOf(b), lv));
  console.log(`\n修炼场（觉醒）：三派各用 data/dojo.json 的 \`seqAwake\`，对照同等级的 \`seq\`，Lv${lv}，学会全部技能，首领体型木桩，${SECONDS} 秒，种子 1`);
  console.log('| 分支 | 总伤害 | 每秒伤害 | 同等级 `seq` 每秒伤害 | 倍数 | 最多的三招 | 开启 / 解放 |\n|---|---|---|---|---|---|---|');
  awake.forEach((r, i) => console.log(`| ${DEFAULT_DATA.branches[r.b].name} | ${r.total} | ${r.dps.toFixed(1)} | ${plain[i].dps.toFixed(1)} | ${(r.dps / plain[i].dps).toFixed(3)} | ${r.topText} | ${r.opens} / ${r.releases} |`));
  const hi = Math.max(...awake.map((r) => r.dps)), lo = Math.min(...awake.map((r) => r.dps));
  console.log(`最高 / 最低 ${(hi / lo).toFixed(3)}`);
  awake.forEach((r, i) => { usedAll(r); expect.soft(r.dps / plain[i].dps, `${r.b}: seqAwake ≥ 1.2 × seq at Lv${lv}`).toBeGreaterThanOrEqual(1.2); });
  // QUESTIONS Q141 5: without gear only a guard against drift (1.35); fairness is the own-gear table's 1.25 (dojoGear.sim.ts)
  expect.soft(hi / lo, 'seqAwake: highest ≤ 1.35 × lowest').toBeLessThanOrEqual(1.35);
});

it.skipIf(!BRANCHES.length)('修炼场: the three branches within 1.25 ×, every skill of the sequence used, top three differ', () => {
  const rows = BRANCHES.map((b) => run(b));
  console.log(`\n修炼场：三派各用 data/dojo.json 的 \`seq\`，Lv${DEFAULT_DATA.dojo.seqLv}，学会全部技能，首领体型木桩，${SECONDS} 秒，种子 1`);
  console.log('| 分支 | 序列 | 总伤害 | 每秒伤害 | 最多的三招 | 降灵 / 换剑次数 |\n|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${DEFAULT_DATA.branches[r.b].name} | \`${seqOf(r.b).join(',')}\` | ${r.total} | ${r.dps.toFixed(1)} | ${r.topText} | ${r.possess} / ${r.swaps} |`);
  const hi = Math.max(...rows.map((r) => r.dps)), lo = Math.min(...rows.map((r) => r.dps));
  console.log(`最高 / 最低 ${(hi / lo).toFixed(3)}`);
  for (const r of rows) usedAll(r);
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = new Set(rows[i].top), same = rows[j].top.every((k) => a.has(k)) && a.size === rows[j].top.length;
    expect.soft(same, `top three damage sources of ${rows[i].b} and ${rows[j].b} differ`).toBe(false);
  }
  expect(hi / lo).toBeLessThanOrEqual(1.25);
});

// BACKLOG 245 (SPEC M9 3.): 发条师's `seqStill` is his `seq` without the roll: whoever never winds a machine loses this much of what they deal.
// (Some four tenths of the damage here is his own guns', which no spring touches: the line is on the machines', with a lower one on all of it, Q213.)
const STILL = 0.3, STILL_ALL = 0.2;
it.skipIf(!BRANCHES.includes('clock'))('修炼场: 发条师 who never winds his machines gets at least 30 % less out of them, and deals 20 % less in all', () => {
  const still = (DEFAULT_DATA.dojo.seqStill as Partial<Record<BranchId, string>>).clock!.split(',');
  console.log('\n修炼场：发条师上不上发条（`seq` 对 `seqStill`，60 秒，种子 1）\n| 等级 | 每秒伤害，上 → 不上 | 其中机械的，上 → 不上 | 机械少了 |\n|---|---|---|---|');
  for (const lv of [30, 40, 50]) {
    const a = run('clock', seqOf('clock'), lv), b = run('clock', still, lv), less = 1 - b.machine / a.machine;
    console.log(`| ${lv} | ${a.dps.toFixed(1)} → ${b.dps.toFixed(1)}（−${((1 - b.dps / a.dps) * 100).toFixed(0)}%） | ${(a.machine / SECONDS).toFixed(1)} → ${(b.machine / SECONDS).toFixed(1)} | ${(less * 100).toFixed(0)}% |`);
    expect.soft(less, `Lv${lv}: seqStill, the machines' damage`).toBeGreaterThanOrEqual(STILL); expect.soft(1 - b.dps / a.dps, `Lv${lv}: seqStill, all the damage`).toBeGreaterThanOrEqual(STILL_ALL);
  }
}, 60_000);

// BACKLOG 288 (SPEC M10 验收 占便宜的打法打不下去): 毒牙's `seqKite` throws all the 飞刀 and never goes in. The line (45 %) is BACKLOG 293's; here only the table.
// 猎人's (BACKLOG 289): only shoots, from as far.
it.skipIf(!BRANCHES.includes('venom'))('修炼场: 毒牙, 猎人 who only throw or shoot and keep away', () => {
  for (const k of ['venom', 'hunter'] as const) {
    console.log(`\n修炼场：${k === 'venom' ? '毒牙扔完刀' : '猎人只射箭'}不进去（\`seq\` 对 \`seqKite\`，60 秒，种子 1）\n| 等级 | 每秒伤害，打 → 只扔 | 只扔的占 |\n|---|---|---|`);
    for (const lv of [10, 20, 30]) { const a = run(k, seqOf(k), lv), b = run(k, DEFAULT_DATA.dojo.seqKite[k].split(','), lv); expect(b.dps).toBeGreaterThan(0); console.log(`| ${lv} | ${a.dps.toFixed(1)} → ${b.dps.toFixed(1)} | ${((100 * b.dps) / a.dps).toFixed(0)}% |`); }
  }
}, 60_000);

// BACKLOG 323: a 惩戒骑士 who never changes, as he does by himself, and the 夜罚者 all the time (the same `seq`).
it.skipIf(!BRANCHES.includes('judge'))('修炼场: 惩戒骑士 before 化身 and after it', () => {
  console.log('\n修炼场：惩戒骑士变身前后各打多少（同一套 `seq`，60 秒，种子 1；“一直”是把罪匣定住）\n| 等级 | 一直不变身 | 自己变身 | 一直是夜罚者 |\n|---|---|---|---|');
  for (const lv of [20, 30, 40]) { const q = seqOf('judge'), no = run('judge', q, lv, CLS, () => setBox(0)).dps, own = run('judge', q, lv).dps, all = run('judge', ['avatar', ...q], lv, CLS, () => setBox(nightOn() ? 90 : 100)).dps; console.log(`| ${lv} | ${[no, own, all].map((v) => `${v.toFixed(1)}（×${(v / no).toFixed(2)}）`).join(' | ')} |`); expect(all).toBeGreaterThan(no); expect.soft(own, `Lv${lv}: 化身 pays`).toBeGreaterThan(no); }
}, 60_000);
// BACKLOG 321 (SPEC M11 9.): what 圣能 is worth: the same blows with so many stages on all the time and no 祈祷 in between, and as he gets them himself; then `seqPray`, nothing but 祈祷 and 复苏 before posts that strike (the line: BACKLOG 329).
it.skipIf(!BRANCHES.includes('paladin'))('修炼场: 圣骑士 with none, two, three stages; only 祈祷 and 复苏', () => {
  const seq = seqOf('paladin'), bare = seq.filter((s) => !s.startsWith('pray'));
  console.log('\n修炼场：圣骑士几阶圣能各打多少（同一套 `seq`；“一直 N 阶”去掉祈祷、把阶数定住，60 秒，种子 1）\n| 等级 | 一直零阶 | 一直两阶 | 一直三阶 | 自己祈祷 |\n|---|---|---|---|---|');
  for (const lv of [20, 30, 40]) { const at = [0, 2, 3].map((n) => run('paladin', bare, lv, CLS, () => setStages(n)).dps), own = run('paladin', seq, lv).dps; console.log(`| ${lv} | ${at.map((v) => `${v.toFixed(1)}（×${(v / at[0]).toFixed(2)}）`).join(' | ')} | ${own.toFixed(1)}（×${(own / at[0]).toFixed(2)}） |`); expect(at[2]).toBeGreaterThan(at[1]); expect(at[1]).toBeGreaterThan(at[0]); expect.soft(own, `Lv${lv}: 祈祷 pays`).toBeGreaterThan(at[0]); }
  const B = DEFAULT_DATA.dojo.seqPray.paladin.split(','); console.log('\n修炼场：圣骑士站着只祈祷和复苏（`seqPray`，三根会还手的小木桩，60 秒，种子 1）\n| 等级 | 伤害 | 掉的血 | 回的血 | 祈祷几拍，被打灭几次 |\n|---|---|---|---|---|');
  for (const lv of [10, 20, 30]) {
    W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(CLS), { started: true }); hooks.writeSave = () => {}; fixSeed(1); startDojo('title', true); setLv(0); setHeroLv(lv); setBranch('paladin'); let done = false; startRun({ seq: B, seconds: SECONDS, post: 'mob', posts: 3, hitBack: true, unfed: true }, () => { done = true; }); for (let i = 0; i < SECONDS * 600 && !done; i++) tick(STEP);
    const r = runStats(); console.log(`| ${lv} | ${dojoExport().total} | ${r.hurt} | ${Math.round(r.branch.healed)} | ${r.branch.beats}，${r.branch.snuffed} |`); fixSeed(null); setBranch(null);
  }
}, 60_000);

// BACKLOG 228 (SPEC M8 验收 平衡 · 全程): a class after the 剑士 is measured against the 剑士's own three branches at each of these levels.
const LEVELS = [30, 40, 50], BASE_CLS = 'swordsman';
it.skipIf(CLS === BASE_CLS || !BRANCHES.length || BRANCHES.some((b) => !seqOf(b, true).length) /* (a 骑士's 觉醒技: BACKLOG 335 to 337) */)('修炼场 at Lv30, 40 and 50: seq within 1.25 ×, seqAwake within 1.35 × and ≥ 1.2 × seq, the class 0.85–1.15 × the 剑士', () => {
  const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length, spread = (xs: number[]): number => Math.max(...xs) / Math.min(...xs);
  const dps = (cls: string, lv: number, awake: boolean): number[] => classOf(cls).branches.map((b) => run(b, seqOf(b, awake), lv, cls).dps);
  console.log(`\n修炼场（三个等级）：${BRANCHES.map((b) => DEFAULT_DATA.branches[b].name).join(' / ')}，和剑士三派平均比`);
  console.log('| 等级 | 序列 | 每秒伤害 | 最高 / 最低 | 三派平均 | 剑士三派平均 | 比剑士 |\n|---|---|---|---|---|---|---|');
  for (const lv of LEVELS) {
    const plain = dps(CLS, lv, false);
    for (const awake of [false, true]) {
      const mine = awake ? dps(CLS, lv, true) : plain, sword = avg(dps(BASE_CLS, lv, awake)), name = awake ? 'seqAwake' : 'seq', ratio = avg(mine) / sword;
      console.log(`| ${lv} | \`${name}\` | ${mine.map((x) => x.toFixed(1)).join(' / ')} | ${spread(mine).toFixed(3)} | ${avg(mine).toFixed(1)} | ${sword.toFixed(1)} | ${ratio.toFixed(3)} |`);
      expect.soft(spread(mine), `Lv${lv} ${name}: highest / lowest`).toBeLessThanOrEqual(awake ? 1.35 : 1.25);
      expect.soft(ratio, `Lv${lv} ${name}: against the 剑士, low`).toBeGreaterThanOrEqual(0.85);
      expect.soft(ratio, `Lv${lv} ${name}: against the 剑士, high`).toBeLessThanOrEqual(1.15);
      if (awake) mine.forEach((x, i) => expect.soft(x / plain[i], `Lv${lv} ${BRANCHES[i]}: seqAwake ≥ 1.2 × seq`).toBeGreaterThanOrEqual(1.2));
    }
  }
}, 60_000);
