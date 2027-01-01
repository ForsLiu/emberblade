// The tables and the checks of `npm run balance:ch1` (SPEC M8, M9 验收 自动 · 第一段 平衡 · 第一章): what fails, one line each.
import fs from 'node:fs';

const read = (f) => JSON.parse(fs.readFileSync(`data/${f}.json`, 'utf8'));
const DG = read('dungeons'), SK = read('skills'), BR = read('branches'), CL = read('classes');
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

/** What the table after 拜师 shows of each class's branches: heads, and the cells from a branch's rows of one dungeon (`m` mean, `S` sum). */
const COLS = {
  gunner: { heads: ['排热', '排热时热量', '过热', '热量 ≥ 50(秒)', '机械(台)', '上发条', '齐射', '机械伤害占比', '换弹', '用过几种', '贴近伤害占比'], cells: (m, S) => [f(m((r) => r.branch.vents)), f(S((r) => r.branch.ventHeat) / S((r) => r.branch.vents), 0), f(m((r) => r.branch.overheats)), f(m((r) => r.branch.heatT)), f(m((r) => r.branch.machines), 2), f(m((r) => r.branch.winds)), f(m((r) => r.branch.rallies)), pct(S((r) => r.branch.machineDmg) / S((r) => r.dmgDealt)), f(m((r) => r.branch.ammoSwaps)), f(m(kinds)), pct(S((r) => r.branch.nearDmg) / S((r) => r.dmgDealt))] },
  mage: { heads: ['擦过去', '水晶亮满', '反应（蒸汽 / 冻裂 / 过载）', '连锁', '精灵(只)', '线伤占比', '扫过去占线伤次数', '替身', '旧我', '旧我伤害占比', '结账', '结账伤害占比'], cells: (m, S) => [f(m((r) => r.branch.grazes)), f(m((r) => r.branch.crystals)), `${f(m(reacts))}（${KINDS.map((k) => f(m((r) => r.branch.reacts[k]))).join(' / ')}）`, f(m((r) => r.branch.chains)), f(m((r) => r.branch.spirits), 2), pct(S((r) => r.branch.lineDmg) / S((r) => r.dmgDealt)), pct(S((r) => r.branch.sweepHits) / S((r) => r.branch.lineHits)), f(m((r) => r.branch.trades)), f(m((r) => r.branch.echoes)), pct(S((r) => r.branch.echoDmg) / S((r) => r.dmgDealt)), f(m((r) => r.branch.settles)), pct(S((r) => r.branch.settleDmg) / S((r) => r.dmgDealt))] },
  assassin: { heads: ['拔出来(把)', '愣', '背刺占打中', '背刺伤害占比', '跳影印', '引爆', '引爆时几种', '持续掉血加引爆', '踩响 / 放了', '陷阱加扎深', '猎物吃到'], cells: (m, S) => [f(m((r) => r.branch.pulled)), f(m((r) => r.branch.stared)), pct(backs(S)), pct(S((r) => r.branch.backDmg) / S((r) => r.dmgDealt)), f(m((r) => r.branch.jumps)), f(m((r) => r.branch.detonates)), f(sorts(S), 2), pct(S((r) => r.branch.dotDmg + r.branch.settleDmg) / S((r) => r.dmgDealt)), `${f(m((r) => r.branch.traps))} / ${f(m((r) => r.moves.beartrap?.uses ?? 0))}`, pct(S((r) => r.branch.trapDmg + (r.moves.pin?.dmg ?? 0)) / S((r) => r.dmgDealt)), pct(S((r) => r.branch.preyDmg) / S((r) => r.dmgDealt))] },
};
COLS.knight = { heads: ['完美 / 按住', '还礼', '还礼占比', '撞墙', '祈祷(拍)', '平均几阶', '被打灭', '惩戒时几条', '化身', '变身占战斗', '夜罚者伤害占比', '换形', '解放 / 盾形 / 剑形', '火花伤害占比'], cells: (m, S) => [`${f(m((r) => r.branch.perfects))} / ${f(m((r) => r.branch.blocks))}`, f(m((r) => r.branch.gifts)), pct(S((r) => r.branch.giftDmg) / S((r) => r.dmgDealt)), f(m((r) => r.branch.walls)), f(m((r) => r.branch.beats)), f(stages(S), 2), f(m((r) => r.branch.snuffed)), f(crimes(S), 2), f(m((r) => r.branch.nights)), pct(S((r) => r.branch.nightT) / S((r) => r.branch.fightT)), pct(S((r) => r.branch.nightDmg) / S((r) => r.dmgDealt)), f(m((r) => r.moves.shape?.uses ?? 0)), FORMS.map((k) => pct(formShare(S, k))).join(' / '), pct(S((r) => r.branch.petDmg) / S((r) => r.dmgDealt))] };
/** 圣骑士: how many stages on the average while fighting; 惩戒骑士: how many 罪状 each time he punishes; 龙骑士: how much of the fighting in each of 火花's shapes. */
const stages = (S) => S((r) => r.branch.stageT) / S((r) => r.branch.fightT), crimes = (S) => S((r) => r.branch.sins) / S((r) => r.branch.punishes), FORMS = ['free', 'ward', 'drill'], formShare = (S, k) => S((r) => r.branch.formT[k]) / S((r) => sum(Object.values(r.branch.formT)));
/** 影舞者: of the blows that landed, those from behind; 毒牙: how many sorts were on, each time a 引爆 went off in somebody. */
const backs = (S) => S((r) => r.branch.backHits) / S((r) => r.direct.hits), sorts = (S) => S((r) => r.branch.kinds) / S((r) => r.branch.snapped);
const KINDS = ['steam', 'shatter', 'overload'], reacts = (r) => sum(KINDS.map((k) => r.branch.reacts[k])), kinds = (r) => Object.values(r.branch.ammoT).filter((t) => t > 0).length;

/** Of what the lines took off, the share of the sweeping blows (each × `sweep`), as near as the counts tell. */
function sweepShare(rs) { const k = BR.summon.core.bond.sweep, a = sum(rs.map((r) => r.branch.sweepHits)), n = sum(rs.map((r) => r.branch.lineHits)); return (a * k) / (a * k + n - a); }

export function report({ sword, cls, runs: gun, wells }) {
  const bad = [], NAME = CL.find((c) => c.id === cls).name, inside = (what, x, lo, hi) => { if (!(x >= lo && x <= hi)) bad.push(`${what} ${f(x, 2)}，要 ${lo}–${hi}`); };
  if (sword.length) firstTable('剑士', sword);
  if (!gun.length) return bad;
  firstTable(NAME, gun); oldChecks(bad, NAME, gun);
  const rowsOf = (runs) => runs.flatMap((r) => [...r.rows, ...r.extra]), B = (b) => gun.flatMap((r) => r.after[b] ?? []), of = Object.keys(BR).filter((b) => gun.some((r) => r.after[b]));

  // the six base skills before 拜师: every one of them in every seed from which it could be used
  const base = Object.entries(SK).filter(([, s]) => s.cls === cls && s.school !== 'common' && ('level' in s.from || DG.slice(0, 5).some((d) => d.boss === s.from.core)));
  const all = rowsOf(gun), dealt = sum(all.map((r) => r.dmgDealt)), src = {};
  for (const r of all) for (const [k, m] of Object.entries(r.moves)) { const o = (src[k] ??= { name: m.name, dmg: 0, uses: 0 }); o.dmg += m.dmg; o.uses += m.uses; }
  console.log(`\n${NAME}（拜师以前，每个种子平均）`); table(['招', '次数', '伤害', '占比'], Object.values(src).sort((a, b) => b.dmg - a.dmg).slice(0, 16).map((m) => [m.name, f(m.uses / gun.length), f(m.dmg / gun.length, 0), pct(m.dmg / dealt)]));
  for (const [k, s] of base) {
    const late = s.from.core === DG[4].boss; // learned as chapter 1 ends: in the replays after 拜师
    const never = gun.filter((r) => !sum([...r.rows, ...r.extra, ...(late ? Object.values(r.after).flat() : [])].map((x) => x.moves[k]?.uses ?? 0)));
    if (k === 'revive') console.log(`${s.name}用过的种子 ${gun.length - never.length} / ${gun.length}`), inside(`用过${s.name}的种子占`, 1 - never.length / gun.length, 0.8, 1); /* (pressed only when he is hurt: Q232) */ else for (const r of never) bad.push(`种子 ${r.seed} 一次没用过${s.name}`);
  }

  console.log('\n三派拜师以后再打一次（每座平均）');
  table(['派', '地下城', '通关(秒)', '陨落', '受到伤害', '本派技能占比', ...COLS[cls].heads, '打断首领'], of.flatMap((b) => [3, 4].map((d) => {
    const rs = B(b).filter((r) => r.d === d), m = (g) => mean(rs.map(g)), S = (g) => sum(rs.map(g));
    return [BR[b].name, DG[d].name, f(m((r) => r.time)), f(m((r) => r.falls), 2), f(m((r) => r.dmgTaken), 0), pct(m((r) => sum(Object.keys(r.moves).filter((k) => SK[k]?.school === b).map((k) => r.moves[k].dmg)) / r.dmgDealt)), ...COLS[cls].cells(m, S), f(m((r) => r.interrupts), 2)];
  })));
  for (const b of of) for (const d of [3, 4]) {
    const rs = B(b).filter((r) => r.d === d), m = (g) => mean(rs.map(g)), S = (g) => sum(rs.map(g)), n = `${BR[b].name} ${DG[d].name}`;
    if (b === 'cannon') inside(`${n} 排热`, m((r) => r.branch.vents), 4, 999);
    if (b === 'clock') { inside(`${n} 场上机械`, m((r) => r.branch.machines), d === 3 ? 1.4 : 1.5, 99); /* (1.5 until BACKLOG 314, Q231: he walks out of the boss's mark and lays a little less) */ inside(`${n} 机械伤害占比`, S((r) => r.branch.machineDmg) / S((r) => r.dmgDealt), 0.4, 1); inside(`${n} 上发条`, m((r) => r.branch.winds), 1, 999); }
    if (b === 'pistol') { inside(`${n} 换弹`, m((r) => r.branch.ammoSwaps), 6, 999); inside(`${n} 用过几种子弹`, m(kinds), 3, 5); }
    if (b === 'element') { inside(`${n} 反应`, m(reacts), 15, 9999); for (const k of KINDS) if (!S((r) => r.branch.reacts[k])) bad.push(`${n} 没有${k}`); }
    if (b === 'summon') { inside(`${n} 精灵`, m((r) => r.branch.spirits), 2, 99); inside(`${n} 扫过去占线伤`, sweepShare(rs), 0.3, 1); }
    if (b === 'chrono') { inside(`${n} 旧我`, m((r) => r.branch.echoes), 12, 9999); inside(`${n} 结账`, m((r) => r.branch.settles), 4, 9999); }
  }
  // the 刺客's: the two trips after 拜师 together (SPEC M10)
  for (const b of of) {
    const rs = B(b), two = (g) => 2 * mean(rs.map(g)), S = (g) => sum(rs.map(g)), n = `${BR[b].name} 拜师后那两趟`;
    if (b === 'raven') { inside(`${n} 背刺占打中的`, backs(S), 0.3, 1); inside(`${n} 背刺占伤害的`, S((r) => r.branch.backDmg) / S((r) => r.dmgDealt), 0.48, 1); inside(`${n} 跳影印`, two((r) => r.branch.jumps), 6, 999); }
    if (b === 'venom') { inside(`${n} 引爆`, two((r) => r.branch.detonates), 5, 999); for (const d of [3, 4]) inside(`${BR[b].name} ${DG[d].name} 引爆时几种`, sorts((g) => sum(rs.filter((r) => r.d === d).map(g))), 1.6, 5); }
    if (b === 'hunter') { inside(`${n} 踩响陷阱`, two((r) => r.branch.traps), 8, 999); inside(`${n} 猎物吃到的伤害`, S((r) => r.branch.preyDmg) / S((r) => r.dmgDealt), 0.45, 1); }
  }
  // the 骑士's (SPEC M11)
  for (const b of of) {
    const rs = B(b), two = (g) => 2 * mean(rs.map(g)), S = (g) => sum(rs.map(g)), n = `${BR[b].name} 拜师后那两趟`;
    if (BR[b].core?.sins || BR[b].core?.holy || BR[b].core?.shapes) console.log(`${n}：还礼占伤害 ${pct(S((r) => r.branch.giftDmg) / S((r) => r.dmgDealt))}${b === 'judge' ? `，惩戒时 ${f(crimes(S), 2)} 条，化身 ${f(two((r) => r.branch.nights), 2)} 次，变身占战斗 ${pct(S((r) => r.branch.nightT) / S((r) => r.branch.fightT))}，第一趟没变成的种子 ${gun.filter((r) => !r.after[b]?.[0]?.branch.nights).length}` : ''}`);
    if (b === 'paladin') { inside(`${n} 祈祷`, two((r) => r.branch.beats), 12, 9999); inside(`${n} 平均几阶`, stages(S), 1.2, 3); }
    if (b === 'judge') { inside(`${n} 惩戒时几条`, crimes(S), 1.7, 5); inside(`${n} 化身`, two((r) => r.branch.nights), 1.7, 999); inside(`${n} 变身占战斗`, S((r) => r.branch.nightT) / S((r) => r.branch.fightT), 0.12, 1); /* QUESTIONS Q232 */ }
    if (b === 'dragon') { inside(`${n} 换形`, two((r) => r.moves.shape?.uses ?? 0), 10, 999); for (const k of FORMS) inside(`${n} ${k} 占比`, formShare(S, k), 0.12, 1); }
  }
  // since BACKLOG 245 a machine is wound only with an enemy beside it: the two together, and once in each at the least (QUESTIONS Q216)
  if (of.includes('clock')) inside(`${BR.clock.name} 两座合起来上发条`, mean(B('clock').map((r) => r.branch.winds)), 2.5, 999);
  const mins = (runs, b) => mean(runs.map((r) => chapter(r, b))), t = of.map((b) => mins(gun, b));
  console.log(`\n第一章总用时（地下城里，分钟）：${of.map((b, i) => `${BR[b].name} ${f(t[i])}`).join('，')}`); inside('三派第一章总用时最慢 / 最快', Math.max(...t) / Math.min(...t), 1, 1.3);
  const alone = of.map((b) => mean(B(b).map((r) => r.time))); console.log(`只看拜师以后那两趟（秒）：${of.map((b, i) => `${BR[b].name} ${f(alone[i])}`).join('，')}；最慢 / 最快 ${f(Math.max(...alone) / Math.min(...alone), 2)}`);
  if (sword.length) {
    const sb = Object.keys(BR).filter((b) => sword.some((r) => r.after[b])), s = mean(sb.map((b) => mins(sword, b))), g = mean(t);
    console.log(`${NAME}三派平均 ${f(g)} 分钟，剑士三派平均 ${f(s)} 分钟`); inside(`${NAME}和剑士的第一章用时比`, g / s, 0.75, 1.25);
    const every = (runs, bs) => runs.flatMap((r) => [...r.rows, ...bs.flatMap((b) => r.after[b] ?? [])]), hurt = (rs) => mean([0, 1, 2, 3, 4].map((d) => mean(rs.filter((r) => r.d === d).map((r) => r.dmgTaken / r.maxHp / r.attempts)))), still = (rs) => sum(rs.map((r) => r.branch.still)) / sum(rs.map((r) => r.branch.fightT)), off = (rs) => sum(rs.map((r) => r.branch.stillOff)) / sum(rs.map((r) => r.branch.fightT));
    const G = every(gun, of), S = every(sword, sb), first = (runs) => runs.flatMap((r) => r.rows), raw = (runs) => mean(first(runs).map((r) => r.dmgTaken));
    console.log(`每座受到伤害（首通）：${NAME} ${f(raw(gun), 0)}，剑士 ${f(raw(sword), 0)}，${f(raw(gun) / raw(sword), 2)} 倍；每次进门挨打 ÷ 最大生命：${NAME} ${f(hurt(G), 2)}，剑士 ${f(hurt(S), 2)}；原地没动：${NAME} ${pct(still(G))}，剑士 ${pct(still(S))}；打断首领每座：${NAME} ${f(mean(first(gun).map((r) => r.interrupts)), 2)}，剑士 ${f(mean(first(sword).map((r) => r.interrupts)), 2)}`);
    console.log(`没有敌人在够得着的地方、还站着不动：${NAME} ${pct(off(G))}，剑士 ${pct(off(S))}`);
    inside(`${NAME}每座挨打 ÷ 剑士`, raw(gun) / raw(sword), { mage: 0.25, assassin: 0.4 }[cls] ?? 0.5 /* QUESTIONS Q214: whoever goes through a blow is not struck by it */, 99); if (cls === 'assassin' || cls === 'knight') inside('没有敌人在够得着的地方、还站着不动的占比', off(G), 0, 0.15); /* QUESTIONS Q222: his blows are struck from where he stands */ else inside(`${NAME}原地没动的占比 ÷ 剑士`, still(G) / still(S), 0, 1.2);
  }
  if (cls === 'mage') for (let d = 0; d < 5; d++) { // not a turret (SPEC M9)
    const rs = gun.map((r) => r.rows[d]).filter(Boolean), g = mean(rs.map((r) => r.branch.grazes)), c = mean(rs.map((r) => r.branch.crystals));
    console.log(`${DG[d].name}：擦过去 ${f(g)}，水晶亮满 ${f(c)}，白送的技能 ${f(mean(rs.map((r) => r.branch.freeCasts)))}，挡下一半 ${f(mean(rs.map((r) => r.branch.shields)))}`); inside(`${DG[d].name} 擦过去`, g, 3, 999); inside(`${DG[d].name} 水晶亮满`, c, 8, 999);
  }
  if (cls === 'assassin') for (let d = 0; d < 5; d++) { // in for the 飞刀 and past them, not from afar (SPEC M10)
    const rs = gun.map((r) => r.rows[d]).filter(Boolean), g = mean(rs.map((r) => r.branch.pulled)), c = mean(rs.map((r) => r.branch.stared));
    console.log(`${DG[d].name}：扔 ${f(mean(rs.map((r) => r.branch.thrown)))}，拔出来 ${f(g)}，愣 ${f(c)}`); inside(`${DG[d].name} 拔出来`, g, 12, 999); inside(`${DG[d].name} 愣`, c, 10, 999);
  }
  if (cls === 'knight') { // he takes it on the shield and gives it back (SPEC M11; the lines: Q232)
    const met = [], gave = [];
    for (let d = 0; d < 5; d++) {
      const rs = gun.map((r) => r.rows[d]).filter(Boolean), g = mean(rs.map((r) => r.branch.perfects)), c = mean(rs.map((r) => r.branch.gifts)), q = sum(rs.map((r) => r.branch.giftDmg)) / sum(rs.map((r) => r.dmgDealt));
      console.log(`${DG[d].name}：完美举盾 ${f(g)}，按住 ${f(mean(rs.map((r) => r.branch.blocks)))}，还礼 ${f(c)}，占伤害 ${pct(q)}`); inside(`${DG[d].name} 完美举盾`, g, 4, 999); inside(`${DG[d].name} 还礼`, c, 3, 999); met.push(g); gave.push(c);
    }
    console.log(`五座平均：完美举盾 ${f(mean(met), 2)}，还礼 ${f(mean(gave), 2)}`); inside('五座平均完美举盾', mean(met), 6, 999); inside('五座平均还礼', mean(gave), 5, 999);
    const q = sum(all.map((r) => r.branch.giftDmg)) / dealt; inside('还礼占伤害', q, 0.08, 0.3); console.log(`拜师以前还礼占伤害 ${pct(q)}`);
  }
  const W = Object.entries(wells);
  if (W.length) {
    console.log('\n刚拜完师下巡井（整章种子 1 的存档，每派 20 趟，不保血）');
    table(['派', '趟数', '巡完', '陨落', '到第几层', '机器人(分钟)', '史诗/趟'], W.map(([b, o]) => [BR[b].name, o.length, o.filter((x) => x.end === 'home').length, o.filter((x) => x.end === 'fall').length, f(mean(o.map((x) => x.d)), 2), f(mean(o.map((x) => x.time / 60))), f(mean(o.map((x) => x.epics)), 2)]));
    for (const [b, o] of W) { inside(`${BR[b].name} 巡井陨落率`, o.filter((x) => x.end === 'fall').length / o.length, 0, 0.5); if (o.some((x) => x.end === null)) bad.push(`${BR[b].name} 巡井有一趟走不完`); }
  }
  return bad;
}
