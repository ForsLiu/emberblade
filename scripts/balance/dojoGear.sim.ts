// BACKLOG 138 (SPEC M5 验收“装备的平衡”): the equipment table of `npm run balance -- dojo`. The sequence bot (the same
// loop as dojo.sim.ts) at data/dojo.json `gear.lv`, the weapon at +`gear.plus`, `gear.seconds` on the boss-size post (on
// `gear.crowd` small posts for `seqCrowd`), fixed seed, real cooldowns. The base (底子) is 同档稀有: every slot the Lv40
// rare, the weapon the rare of the same item level as the 史诗 it is set against.
// Checks: each 史诗 on its sequence (`gear.epics`; a 通用 one on every branch, a branch's own on that branch) deals 15 % to
// 80 % more per second than its base; each 5 件 防具 set (on `seqCrowd`): its skill's mean damage per cast (the skill's own
// and what the set adds under its name) at least 1.3 × with 3 pieces, the whole sequence at most 1.6 × per second without
// the set; each branch in its own two sets (5 + 3) and either of its own 史诗 on `seqAwake` (all six side by side): the highest
// at most 1.25 × the lowest.
// 天气房 (BACKLOG 279): 5 件 above 3 件 on every sequence, 1.1 × on one.
// BACKLOG 170: 神器 and 史诗 count as their own level here, whatever the hero's (growth.json `grow` off): the ranges above weigh an
// effect against 稀有 of the same item level, as it is met on the way up; grown, an old 史诗 would be set against rares 20 levels below it.
// BACKLOG 145 (SPEC M5.5 1e): every step's skill goes on the bar first (拔刀术 in 血刃's and 灵阵师's `seqDraw` is 剑圣's on
// the bar, as a player wearing 雷鸣 would drag it there); the 史诗 table prints "去掉词条只看效果" (the 史诗's effect on its
// base: the weapon's grade and affix those of the 同档稀有 one), and 雷鸣 on 血刃 and 灵阵师 must stay above the base so.
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SET_SLOTS, SLOTS, type BranchId, type Equip, type Slot } from '../../src/logic/data';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, setGear, setHeroLv, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { setBranch } from '../../src/logic/branch';
import { runStats } from '../../src/logic/stats';
import { setsNow, epicNow } from '../../src/logic/sets';
import { isSkillKey } from '../../src/logic/branch';
import { learned } from '../../src/logic/absorb';
import { placeNew } from '../../src/logic/skillbar';
import { BRANCHES, CLS } from '../cls';

type SeqKey = 'seq' | 'seqAwake' | 'seqDraw' | 'seqBreak' | 'seqCrowd';
const G = DEFAULT_DATA.dojo.gear, EQ = DEFAULT_DATA.equipment as Equip[], BR: Record<BranchId, string> = { blood: '血刃', rune: '灵阵师', saint: '剑圣', cannon: '重炮手', clock: '发条师', pistol: '双枪客', element: '元素师', summon: '召唤师', chrono: '奇术师', raven: '影舞者', venom: '毒牙', hunter: '猎人', paladin: '圣骑士', judge: '惩戒骑士', dragon: '龙骑士' };
const seqOf = (k: SeqKey, b: BranchId): string[] => ((DEFAULT_DATA.dojo[k] as Partial<Record<BranchId, string>>)[b] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
/** The branches with that sequence and a class whose 史诗 and sets work: 重炮手's come with BACKLOG 212, 214, 217 and 221. */
const withSeq = (k: SeqKey): BranchId[] => BRANCHES.filter((b) => seqOf(k, b).length > 0);
// (the weapon a 剑士's for the 枪手 too: their saved tables were made so; the 魔法师's own 法杖, BACKLOG 274)
const rare = (slot: Slot, lv: number): number => { const i = EQ.findIndex((q) => q.slot === slot && q.tier === 2 && q.lv === lv && ((CLS !== 'mage' && CLS !== 'assassin') || !q.cls || q.cls === CLS)); if (i < 0) throw new Error(`no rare ${slot} Lv${lv}`); return i; };
const epicId = (fx: string): number => EQ.findIndex((q) => q.tier === 4 && q.fx === fx && (!q.cls || q.cls === CLS));
const setPieces = (set: string): number[] => EQ.map((q, i) => (q.set === set ? i : -1)).filter((i) => i >= 0);

/** `bare`: the 史诗 `weapon` with the grade and affix of the rare weapon of its item level (its effect only, BACKLOG 145); `gap`: the posts' spacing (default the 修炼场's). */
interface Gear { weapon?: number; weaponLv?: number; pieces?: number[]; bare?: boolean; gap?: number }
interface Out { dps: number; total: number; moves: Record<string, { dmg: number }>; uses: Record<string, number>; interrupts: number; sets: string; epic: string | null }

/** `mobs`: small posts, as `seqCrowd` has them, for another sequence. */
function run(b: BranchId, seqKey: SeqKey, g: Gear, mobs = false): Out {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(CLS), { started: true }); hooks.writeSave = () => {};
  W.D.growth.grow.from = W.D.growth.maxLv + 1;
  if (g.bare && g.weapon !== undefined) { const q = EQ[g.weapon], r = EQ[rare('weapon', q.lv)]; W.D.equipment[g.weapon] = { ...q, tier: r.tier, affix: r.affix }; }
  fixSeed(Number(process.env.SEED ?? 1)); startDojo('title', true); setHeroLv(G.lv); setBranch(b);
  for (const k of seqOf(seqKey, b).map((s) => s.split(':')[0])) if (isSkillKey(k) && learned(k)) placeNew(k); // BACKLOG 145
  for (const slot of SLOTS) setGear(slot, rare(slot, G.lv));
  setGear('weapon', g.weapon ?? rare('weapon', g.weaponLv ?? G.lv));
  for (const i of g.pieces ?? []) setGear(EQ[i].slot, i);
  setLv(G.plus);
  const crowd = mobs || seqKey === 'seqCrowd';
  let done = false;
  startRun({ seq: seqOf(seqKey, b), seconds: G.seconds, post: crowd ? 'mob' : 'boss', posts: crowd ? G.crowd : 1, gap: g.gap, hitBack: seqKey === 'seqBreak' }, () => { done = true; });
  const uses0 = { ...runStats().moves };
  for (let i = 0; i < G.seconds * 600 && !done; i++) tick(STEP);
  expect(done).toBe(true);
  const x = dojoExport(), st = runStats(), sets = Object.entries(setsNow()).map(([k, v]) => `${W.D.sets[k].name}${v.on}`).join(' '), epic = epicNow();
  const uses = Object.fromEntries(Object.entries(st.moves).map(([k, m]) => [k, m.uses - (uses0[k]?.uses ?? 0)]));
  fixSeed(null); setBranch(null);
  return { dps: x.dps, total: x.total, moves: x.moves, uses, interrupts: x.interrupts, sets, epic };
}
const pct = (a: number, b: number): string => `${a >= b ? '+' : ''}${((a / b - 1) * 100).toFixed(1)}%`;

it.skipIf(!withSeq('seqCrowd').length)('装备的平衡: each 史诗 on its sequence 15 %–80 % over its base (同档稀有)', () => {
  console.log(`\n修炼场·史诗（Lv${G.lv}，全身 Lv${G.lv} 稀有，武器 +${G.plus}，底子是同等级的稀有武器，首领体型木桩（seqCrowd 是 ${G.crowd} 个小怪木桩），${G.seconds} 秒，种子 1；“去掉词条只看效果”：史诗的品级和词条换成底子的，只剩效果）`);
  console.log('| 史诗 | 分支 | 序列 | 底子每秒 | 史诗每秒 | 比底子 | 去掉词条只看效果 | 史诗名下的伤害 | 打断 |\n|---|---|---|---|---|---|---|---|---|');
  const bases = new Map<string, Out>();
  for (const [fx, seqKey] of Object.entries(G.epics)) {
    const i = epicId(fx); if (i < 0 && EQ.some((q) => q.fx === fx)) continue; // the other class's own
    const q = EQ[i]; expect(i, fx).toBeGreaterThanOrEqual(0);
    for (const b of withSeq(seqKey as SeqKey).filter((x) => !q.branch || x === q.branch)) {
      const gap = (G.gaps as Record<string, number>)[fx], key = `${b}/${seqKey}/${q.lv}/${gap ?? ''}`; // BACKLOG 158: 饿狼's posts stand close enough for 夺血 to grab more than one
      if (!bases.has(key)) bases.set(key, run(b, seqKey as SeqKey, { weaponLv: q.lv, gap }));
      const base = bases.get(key)!, r = run(b, seqKey as SeqKey, { weapon: i, gap });
      expect(r.epic, `${q.name} worn`).toBe(fx);
      const own = r.moves[q.name]?.dmg ?? 0, ratio = r.dps / base.dps, bare = run(b, seqKey as SeqKey, { weapon: i, bare: true, gap });
      console.log(`| ${q.name} | ${BR[b]} | ${seqKey} | ${base.dps.toFixed(1)} | ${r.dps.toFixed(1)} | ${pct(r.dps, base.dps)} | ${bare.dps.toFixed(1)}（${pct(bare.dps, base.dps)}） | ${own}（${((own / r.total) * 100).toFixed(1)}%） | ${base.interrupts} → ${r.interrupts} |`);
      expect.soft(ratio, `${q.name} (${b}, ${seqKey}) over its base`).toBeGreaterThanOrEqual(1.15);
      expect.soft(ratio, `${q.name} (${b}, ${seqKey}) over its base`).toBeLessThanOrEqual(1.8);
      // SPEC M5.5 1e: 雷鸣 on the other branches really strikes (its effect alone above the base)
      if (fx === 'thunder' && b !== 'saint') expect.soft(bare.dps, `雷鸣 (${b}) without its affix over its base`).toBeGreaterThan(base.dps);
    }
  }
});

it.skipIf(!withSeq('seqCrowd').length)('装备的平衡: each 5 件 set on seqCrowd: its skill ≥ 1.3 × per cast over 3 件, the sequence ≤ 1.6 × without', () => {
  console.log(`\n修炼场·防具套 5 件（seqCrowd：${G.crowd} 个小怪木桩，Lv${G.lv}，其余照上表）`);
  console.log('| 套装 | 分支 | 那一招 | 3 件每次施放 | 5 件每次施放 | 5 件 / 3 件 | 不穿每秒 | 5 件每秒 | 5 件 / 不穿 |\n|---|---|---|---|---|---|---|---|---|');
  for (const [id, s] of Object.entries(DEFAULT_DATA.sets)) {
    if (s.kind !== 'armor' || (s.branch && !BRANCHES.includes(s.branch))) continue;
    const skill = s.byCls?.[CLS]?.skill ?? s.byCls?.[CLS]?.move ?? s.skill; // on the 枪手 another skill (BACKLOG 211)
    const pieces = setPieces(id), slots = SET_SLOTS.armor as readonly Slot[];
    expect(pieces.length, id).toBe(5);
    const three = pieces.filter((i) => slots.indexOf(EQ[i].slot) < 3);
    for (const b of withSeq('seqCrowd').filter((x) => !s.branch || x === s.branch)) {
      const none = run(b, 'seqCrowd', {}), r3 = run(b, 'seqCrowd', { pieces: three }), r5 = run(b, 'seqCrowd', { pieces });
      const per = (r: Out): number => ((r.moves[skill]?.dmg ?? 0) + (r.moves[s.name]?.dmg ?? 0)) / Math.max(1, r.uses[skill] ?? 0);
      const p3 = per(r3), p5 = per(r5), deals = p3 > 0 && !G.buffSets.includes(id);
      console.log(`| ${s.name} | ${BR[b]} | ${skill}（${r3.uses[skill] ?? 0} / ${r5.uses[skill] ?? 0} 次） | ${p3.toFixed(0)} | ${p5.toFixed(0)} | ${deals ? (p5 / p3).toFixed(3) : '—'} | ${none.dps.toFixed(1)} | ${r5.dps.toFixed(1)} | ${(r5.dps / none.dps).toFixed(3)} |`);
      // a set whose 5 件 changes what the skill does to the others, not its own hits (`buffSets`: 血誓部, 荒野), the sequence check only
      if (deals) expect.soft(p5 / p3, `${s.name} (${b}): ${skill} per cast, 5 件 / 3 件`).toBeGreaterThanOrEqual(1.3);
      expect.soft(r5.dps / none.dps, `${s.name} (${b}): seqCrowd, 5 件 / none`).toBeLessThanOrEqual(1.6);
    }
  }
});

// BACKLOG 279 (SPEC M10 2.): the last two pieces of 天气房 are never worth less than nothing. A boss breaks the wall before any fire comes: there it is only the two pieces' own numbers
it.skipIf(!BRANCHES.includes('element'))('装备的平衡: 天气房 5 件 over 3 件 on seq (a boss, small posts) and seqCrowd, by 10 % on one of them at least', () => {
  const pieces = setPieces('weatherRoom'), three = pieces.filter((i) => (SET_SLOTS.armor as readonly Slot[]).indexOf(EQ[i].slot) < 3), over: number[] = [];
  console.log('\n天气房 5 件比 3 件\n| 序列 | 木桩 | 3 件每秒 | 5 件每秒 | 5 件 / 3 件 |\n|---|---|---|---|---|');
  for (const [k, mobs] of [['seq', false], ['seq', true], ['seqCrowd', true]] as const) {
    const r3 = run('element', k, { pieces: three }, mobs).dps, r5 = run('element', k, { pieces }, mobs).dps; over.push(r5 / r3);
    console.log(`| ${k} | ${mobs ? `${G.crowd} 个小怪` : '首领'} | ${r3.toFixed(1)} | ${r5.toFixed(1)} | ${(r5 / r3).toFixed(3)} |`); expect.soft(r5 / r3, `天气房 5 件 / 3 件 on ${k}`).toBeGreaterThan(1);
  }
  expect(Math.max(...over)).toBeGreaterThanOrEqual(1.1);
});

// BACKLOG 309: 蛇医's bog leaves 淬毒 and blows up with 引爆, never under 烟雾弹's name (`buffSets`): the whole sequence instead
it.skipIf(!BRANCHES.includes('venom'))('装备的平衡: 蛇医 5 件 ≥ 1.08 × 3 件 on seqCrowd', () => {
  const pieces = setPieces('snakeDoctor'), three = pieces.filter((i) => (SET_SLOTS.armor as readonly Slot[]).indexOf(EQ[i].slot) < 3), r3 = run('venom', 'seqCrowd', { pieces: three }).dps, r5 = run('venom', 'seqCrowd', { pieces }).dps;
  console.log(`\n蛇医 seqCrowd 每秒：3 件 ${r3.toFixed(1)}，5 件 ${r5.toFixed(1)}，5 件 / 3 件 ${(r5 / r3).toFixed(3)}`); expect(r5 / r3).toBeGreaterThanOrEqual(1.08);
});

it.skipIf(!withSeq('seqAwake').some((b) => EQ.some((q) => q.tier === 4 && q.branch === b)))('装备的平衡: each branch in its own two sets and one of its own 史诗 on seqAwake, the highest ≤ 1.25 × the lowest', () => {
  console.log(`\n修炼场·三派专属（seqAwake，首领体型木桩，防具套 5 件 + 首饰套 3 件 + 一把专属史诗，Lv${G.lv}）`);
  console.log('| 分支 | 套装 | 史诗 | 每秒伤害 |\n|---|---|---|---|');
  const rows: { b: BranchId; name: string; dps: number }[] = [];
  for (const b of withSeq('seqAwake')) {
    const own = Object.keys(DEFAULT_DATA.sets).filter((k) => DEFAULT_DATA.sets[k].branch === b).flatMap(setPieces);
    for (const i of EQ.map((q, j) => (q.tier === 4 && q.branch === b ? j : -1)).filter((j) => j >= 0)) {
      const r = run(b, 'seqAwake', { weapon: i, pieces: own });
      console.log(`| ${BR[b]} | ${r.sets} | ${EQ[i].name} | ${r.dps.toFixed(1)} |`);
      rows.push({ b, name: EQ[i].name, dps: r.dps });
    }
  }
  const hi = Math.max(...rows.map((r) => r.dps)), lo = Math.min(...rows.map((r) => r.dps));
  console.log(`六种放在一起：最高 / 最低 ${(hi / lo).toFixed(3)}`);
  expect.soft(hi / lo, 'seqAwake in the own gear: highest ≤ 1.25 × lowest over all six').toBeLessThanOrEqual(1.25);
});
