// The tables and the checks of `npm run balance:ch1` (SPEC M8 验收 自动 · 第一段 平衡 · 第一章): what fails, one line each.
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(`data/${f}.json`, 'utf8'));
const DG = read('dungeons'), SK = read('skills'), BR = read('branches');
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN), sum = (xs) => xs.reduce((a, b) => a + b, 0);
const f = (x, k = 1) => (Number.isFinite(x) ? x.toFixed(k) : '—'), pct = (x) => `${f(x * 100)}%`;
const table = (head, rows) => console.log([`| ${head.join(' | ')} |`, `|${head.map(() => '---|').join('')}`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n'));

/** The five first clears, on average over the seeds. */
function firstTable(name, runs) {
  console.log(`\n${name}（第一章首通，${runs.length} 个种子，走位机器人，不保血）`);
  table(['地下城', '单次通关(秒)', '含陨落(秒)', '陨落', '受到伤害', '÷ 最大生命', '首领房(秒)', '打断首领', '原地没动', '因等级重打（最多）', '首通后等级'], [0, 1, 2, 3, 4].map((d) => {
    const rs = runs.map((r) => r.rows[d]).filter(Boolean), m = (g) => mean(rs.map(g));
    return [DG[d].name, f(m((r) => r.clearTime ?? NaN)), f(m((r) => r.time)), f(m((r) => r.falls), 2), f(m((r) => r.dmgTaken), 0), f(m((r) => r.dmgTaken / r.maxHp), 2), f(m((r) => r.bossTime ?? NaN)), f(m((r) => r.interrupts), 2), pct(sum(rs.map((r) => r.branch.still)) / sum(rs.map((r) => r.branch.fightT))), `${f(m((r) => r.lvReplays))}（${Math.max(...rs.map((r) => r.lvReplays))}）`, `${f(m((r) => r.lv), 2)}（${f(Math.min(...rs.map((r) => r.lv)), 2)}–${f(Math.max(...rs.map((r) => r.lv)), 2)}）`];
  }));
}
/** The estimate of a first playthrough, minutes, as playthrough.sim.ts `estimates`. */
const estimate = (r) => (sum([...r.rows, ...r.extra].map((x) => x.time)) * 1.3) / 60 + 5 + 8 + 3 + r.extra.length;
/** Chapter 1 with branch `b`: every first clear, every replay and the two after 拜师, minutes in the dungeons. */
const chapter = (r, b) => sum([...r.rows, ...r.extra, ...(r.after[b] ?? [])].map((x) => x.time)) / 60;

/** SPEC M3.6 平衡, as playthrough.sim.ts checks it: levels, replays, single clears, falls, the estimate. */
function oldChecks(bad, name, runs) {
  const inside = (what, x, lo, hi) => { if (!(x >= lo && x <= hi)) bad.push(`${name} ${what} ${f(x, 2)}，要 ${lo}–${hi}`); };
  for (const r of runs) {
    if (r.rows.length < 5 || r.rows.some((x) => !x.ok)) { bad.push(`${name} 种子 ${r.seed} 没打通`); continue; }
    inside(`种子 ${r.seed} 打完黄铜大厅的等级`, r.rows[4].lv, 20, 21 + r.rows[4].falls); inside(`种子 ${r.seed} 拜师的等级`, r.pickLv, 20, 21 + r.rows[4].falls); // each fall in it plays rooms again: more EXP (BACKLOG 232)
    inside(`种子 ${r.seed} 一座最多重打几次`, Math.max(...r.rows.map((x) => x.lvReplays)), 0, 1);
  }
  inside('打完黄铜大厅的平均等级', mean(runs.map((r) => r.rows[4]?.lv ?? NaN)), 20, 20.8);
  inside('因等级重打平均', mean(runs.map((r) => sum(r.rows.map((x) => x.lvReplays)))), 0, 2);
  for (let d = 0; d < 5; d++) inside(`${DG[d].name} 单次通关(秒)`, mean(runs.map((r) => r.rows[d]?.clearTime ?? NaN)), 0, 230);
  const fall = (d) => mean(runs.map((r) => r.rows[d]?.falls ?? NaN)); inside('黄铜大厅陨落', fall(4), fall(0), 1);
  for (let d = 0; d < 4; d++) if (mean(runs.map((r) => r.rows[d + 1].lvReplays)) < 0.5) inside(`${DG[d].name} 首通后比下一座进入等级高`, mean(runs.map((r) => r.rows[d].lv)) - DG[d + 1].lv, 0.1, 99);
  inside('估算首通(分钟)', mean(runs.map(estimate)), 30, 60);
}

export function report({ sword, gun, wells }) {
  const bad = [], inside = (what, x, lo, hi) => { if (!(x >= lo && x <= hi)) bad.push(`${what} ${f(x, 2)}，要 ${lo}–${hi}`); };
  if (sword.length) firstTable('剑士', sword);
  if (!gun.length) return bad;
  firstTable('枪手', gun); oldChecks(bad, '枪手', gun);
  const rowsOf = (runs) => runs.flatMap((r) => [...r.rows, ...r.extra]), B = (b) => gun.flatMap((r) => r.after[b] ?? []), of = Object.keys(BR).filter((b) => gun.some((r) => r.after[b]));

  // the six base skills before 拜师: every one of them in every seed from which it could be used
  const base = Object.entries(SK).filter(([, s]) => s.cls === 'gunner' && s.school !== 'common' && ('level' in s.from || DG.slice(0, 5).some((d) => d.boss === s.from.core)));
  const all = rowsOf(gun), dealt = sum(all.map((r) => r.dmgDealt)), src = {};
  for (const r of all) for (const [k, m] of Object.entries(r.moves)) { const o = (src[k] ??= { name: m.name, dmg: 0, uses: 0 }); o.dmg += m.dmg; o.uses += m.uses; }
  console.log('\n枪手（拜师以前，每个种子平均）'); table(['招', '次数', '伤害', '占比'], Object.values(src).sort((a, b) => b.dmg - a.dmg).slice(0, 16).map((m) => [m.name, f(m.uses / gun.length), f(m.dmg / gun.length, 0), pct(m.dmg / dealt)]));
  for (const [k, s] of base) {
    const late = s.from.core === DG[4].boss; // learned as chapter 1 ends: in the replays after 拜师
    for (const r of gun) if (!sum([...r.rows, ...r.extra, ...(late ? Object.values(r.after).flat() : [])].map((x) => x.moves[k]?.uses ?? 0))) bad.push(`种子 ${r.seed} 一次没用过${s.name}`);
  }

  console.log('\n三派拜师以后再打一次（每座平均）');
  table(['派', '地下城', '通关(秒)', '陨落', '受到伤害', '本派技能占比', '排热', '排热时热量', '过热', '热量 ≥ 50(秒)', '机械(台)', '上发条', '齐射', '机械伤害占比', '换弹', '用过几种', '贴近伤害占比', '打断首领'], of.flatMap((b) => [3, 4].map((d) => {
    const rs = B(b).filter((r) => r.d === d), m = (g) => mean(rs.map(g)), S = (g) => sum(rs.map(g));
    return [BR[b].name, DG[d].name, f(m((r) => r.time)), f(m((r) => r.falls), 2), f(m((r) => r.dmgTaken), 0), pct(m((r) => sum(Object.keys(r.moves).filter((k) => SK[k]?.school === b).map((k) => r.moves[k].dmg)) / r.dmgDealt)), f(m((r) => r.branch.vents)), f(S((r) => r.branch.ventHeat) / S((r) => r.branch.vents), 0), f(m((r) => r.branch.overheats)), f(m((r) => r.branch.heatT)), f(m((r) => r.branch.machines), 2), f(m((r) => r.branch.winds)), f(m((r) => r.branch.rallies)), pct(S((r) => r.branch.machineDmg) / S((r) => r.dmgDealt)), f(m((r) => r.branch.ammoSwaps)), f(m((r) => Object.values(r.branch.ammoT).filter((t) => t > 0).length)), pct(S((r) => r.branch.nearDmg) / S((r) => r.dmgDealt)), f(m((r) => r.interrupts), 2)];
  })));
  for (const b of of) for (const d of [3, 4]) {
    const rs = B(b).filter((r) => r.d === d), m = (g) => mean(rs.map(g)), n = `${BR[b].name} ${DG[d].name}`;
    if (b === 'cannon') inside(`${n} 排热`, m((r) => r.branch.vents), 4, 999);
    if (b === 'clock') { inside(`${n} 场上机械`, m((r) => r.branch.machines), 1.5, 99); inside(`${n} 上发条`, m((r) => r.branch.winds), 4, 999); }
    if (b === 'pistol') { inside(`${n} 换弹`, m((r) => r.branch.ammoSwaps), 6, 999); inside(`${n} 用过几种子弹`, m((r) => Object.values(r.branch.ammoT).filter((t) => t > 0).length), 3, 5); }
  }
  const mins = (runs, b) => mean(runs.map((r) => chapter(r, b))), t = of.map((b) => mins(gun, b));
  console.log(`\n第一章总用时（地下城里，分钟）：${of.map((b, i) => `${BR[b].name} ${f(t[i])}`).join('，')}`); inside('三派第一章总用时最慢 / 最快', Math.max(...t) / Math.min(...t), 1, 1.3);
  const alone = of.map((b) => mean(B(b).map((r) => r.time))); console.log(`只看拜师以后那两趟（秒）：${of.map((b, i) => `${BR[b].name} ${f(alone[i])}`).join('，')}；最慢 / 最快 ${f(Math.max(...alone) / Math.min(...alone), 2)}`);
  if (sword.length) {
    const sb = Object.keys(BR).filter((b) => sword.some((r) => r.after[b])), s = mean(sb.map((b) => mins(sword, b))), g = mean(t);
    console.log(`枪手三派平均 ${f(g)} 分钟，剑士三派平均 ${f(s)} 分钟`); inside('枪手和剑士的第一章用时比', g / s, 0.75, 1.25);
    const every = (runs, bs) => runs.flatMap((r) => [...r.rows, ...bs.flatMap((b) => r.after[b] ?? [])]), hurt = (rs) => mean([0, 1, 2, 3, 4].map((d) => mean(rs.filter((r) => r.d === d).map((r) => r.dmgTaken / r.maxHp / r.attempts)))), still = (rs) => sum(rs.map((r) => r.branch.still)) / sum(rs.map((r) => r.branch.fightT));
    const G = every(gun, of), S = every(sword, sb), first = (runs) => runs.flatMap((r) => r.rows), raw = (runs) => mean(first(runs).map((r) => r.dmgTaken));
    console.log(`每座受到伤害（首通）：枪手 ${f(raw(gun), 0)}，剑士 ${f(raw(sword), 0)}，${f(raw(gun) / raw(sword), 2)} 倍；每次进门挨打 ÷ 最大生命：枪手 ${f(hurt(G), 2)}，剑士 ${f(hurt(S), 2)}；原地没动：枪手 ${pct(still(G))}，剑士 ${pct(still(S))}；打断首领每座：枪手 ${f(mean(first(gun).map((r) => r.interrupts)), 2)}，剑士 ${f(mean(first(sword).map((r) => r.interrupts)), 2)}`);
    inside('枪手每座挨打 ÷ 剑士', raw(gun) / raw(sword), 0.5, 99); inside('枪手原地没动的占比 ÷ 剑士', still(G) / still(S), 0, 1.2);
  }
  const W = Object.entries(wells);
  if (W.length) {
    console.log('\n刚拜完师下巡井（整章种子 1 的存档，每派 20 趟，不保血）');
    table(['派', '趟数', '巡完', '陨落', '到第几层', '机器人(分钟)', '史诗/趟'], W.map(([b, o]) => [BR[b].name, o.length, o.filter((x) => x.end === 'home').length, o.filter((x) => x.end === 'fall').length, f(mean(o.map((x) => x.d)), 2), f(mean(o.map((x) => x.time / 60))), f(mean(o.map((x) => x.epics)), 2)]));
    for (const [b, o] of W) { inside(`${BR[b].name} 巡井陨落率`, o.filter((x) => x.end === 'fall').length / o.length, 0, 0.5); if (o.some((x) => x.end === null)) bad.push(`${BR[b].name} 巡井有一趟走不完`); }
  }
  return bad;
}
