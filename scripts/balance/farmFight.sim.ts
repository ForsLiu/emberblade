// BACKLOG 139 (SPEC M5 11., 验收“平衡” farm), `npm run balance -- farm` part two: the real fight. From the 已通关 save
// (tests/fixtures/ch2end.json: Lv40, the Lv40 rares worn, weapon +8) each branch gets its own two sets (防具 5 + 首饰 3) and
// both of its own 史诗 (at the fixture weapon's +), dresses by the bots' rule (logic/botGear: the higher 史诗, the sets), and
// the walking bot with the HP guard OFF (real falls; a fall means 再来, counted) plays 星阶 and 观星台 on 冒险 and 王者,
// FARM_TRIPS times each (default 20, the 剑士 60, fixed seeds). Nothing it picks up is worn: the bag goes back after every trip; the
// 保底 count carries on from trip to trip (save.pity, per 难度).
// BACKLOG 144 (Q147): 王者 星阶, 血誓部 5 件 ≥ 2.0 and 狼牙 3 件 ≥ 1.5 a minute, 剑术院 5 件's cut back ≥ half the 拔刀术 casts.
// BACKLOG 146 (SPEC M5.5 2., Q151): two outfits, 满装 (as above) and 稀有 (ch2end.json as it is), and 格挡 like a person
// (`dojo.json` `farm.guard`). 挨打 = stats().hurt ÷ max HP per trip; each 难度's floor is measured on the outfit that comes to farm
// it, per branch over both dungeons and over the three: 稀有冒险 ≥ 0.30 each and ≥ 0.40 on average, 满装王者 ≥ 0.25 each and ≥ 0.45.
// 稀有王者 only has to stay sane: its 单次通关 ≤ 300 s per cell and ≤ 3 falls a trip per branch over both dungeons
// (BACKLOG 158, Q162: per cell printed only; not cleared and the time with falls printed only).
// 最低血线 (stats().lowHp, a fall 0) printed only; so are 血刃's 血怒 seconds in 血星.
// Checks: 王者 ≤ 300 s per trip on average (falls included), 冒险 ≤ 240 s, falls ≤ 1.0 per trip on average. Recorded:
// 史诗 and 神器 per trip, how often the 保底 gave the 史诗. Prints the table for reports/15-balance.md "M5（整章和刷图）".
import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { DEFAULT_DATA, type BranchId, type DiffId } from '../../src/logic/data';
import { save, hooks } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { bot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { play, type Row } from './playthrough';
import { dress, OUT_NAME, OUTFITS, type Outfit } from './outfit';
import { BRANCHES, CLS } from '../cls';

/** The 剑士 60 (BACKLOG 314): 血刃 in 稀有 goes along the line, and the mean of 20 trips swings across it. */
const TRIPS = Number(process.env.FARM_TRIPS || (CLS === 'swordsman' ? 60 : 20));
const DUNGEONS = ['星阶', '观星台'].map((n) => DEFAULT_DATA.dungeons.findIndex((d) => d.name === n));
const DIFFS: DiffId[] = ['adventure', 'king'];
/** SPEC M5 验收·平衡: the mean seconds per trip, falls included. */
const MAX_TIME: Partial<Record<DiffId, number>> = { adventure: 240, king: 300 };
const MAX_FALLS = 1;
/** BACKLOG 146 (SPEC M5.5 2.): the outfits, the falls allowed, the 挨打 floor and the 最低血线 check (a share of trips at or below a line). */
const FALLS: Record<Outfit, Partial<Record<DiffId, number>>> = { full: { adventure: MAX_FALLS, king: MAX_FALLS }, rare: { adventure: 0.5, king: 3 } };
/** Q151: the floor of 挨打 per 难度, on the outfit that comes to farm it: per branch (both dungeons' trips) and the three branches' mean. */
const HURT_MIN: Partial<Record<DiffId, { o: Outfit; each: number; mean: number }>> = { adventure: { o: 'rare', each: 0.3, mean: 0.4 }, king: { o: 'full', each: 0.25, mean: 0.45 } };
/** BACKLOG 229 (Q206): the 枪手 fights from afar and is struck less than the 剑士 the floors were made for: the floor of the three's mean × this. */
const HURT_K: number = CLS === 'swordsman' ? 1 : 0.7;
/** BACKLOG 230 (Q207): the 枪手's floor per branch is measured with a person's reactions instead: the usual bot sees every blow coming the
 * step it starts, and with machines fighting on for it hardly any lands. That bot is struck more: 王者's floor is the whole one again, still a looser check. */
const HURT_REACT = CLS !== 'swordsman', EACH_K: Partial<Record<DiffId, number>> = HURT_REACT ? { adventure: 0.7 } : {};
/** 最低血线: printed only (the trips at or below this line). */
const LOW_LINE = 0.35;
/** 稀有王者 (Q151): only these are checked: the mean seconds of the cleared runs and the falls. */
const sane = (o: Outfit, diff: DiffId): boolean => o === 'rare' && diff === 'king';
/** BACKLOG 144 (Q147): per minute of the trips, 王者 星阶 in full gear; 'half' = at least half the 拔刀术 casts. */
const FX_MIN: Record<BranchId, Record<string, number | 'half'>> = { blood: { '血誓部（5 件）': 2.0, '狼牙（3 件）': 1.5 }, rune: {}, saint: { '剑术院（5 件）': 'half' }, cannon: {}, clock: {}, pistol: {}, element: {}, summon: {}, chrono: {}, raven: {}, venom: {}, hunter: {}, paladin: {}, judge: {}, dragon: {} };
const BR: Record<BranchId, string> = { blood: '血刃', rune: '灵阵师', saint: '剑圣', cannon: '重炮手', clock: '发条师', pistol: '双枪客', element: '元素师', summon: '召唤师', chrono: '奇术师', raven: '影舞者', venom: '毒牙', hunter: '猎人', paladin: '圣骑士', judge: '惩戒骑士', dragon: '龙骑士' };
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

interface Cell { b: BranchId; o: Outfit; d: number; diff: DiffId; rows: Row[]; /** BACKLOG 170: 满装王者 again with a person's reactions (`bot.react`), printed only (the 枪手's 挨打: checked). */ react?: Row[] }

it('farm: Lv40 trips on 冒险 and 王者 (SPEC M5 验收·平衡)', () => {
  hooks.writeSave = () => {};
  const cells: Cell[] = [], worn: Record<string, string> = {};
  for (const b of BRANCHES) for (const o of OUTFITS) {
    const name = `${o}-${b}`, { PART, PARTS } = process.env; if (PART && path.basename(PART) !== name) continue; // (BACKLOG 309)
    if (PARTS) { const p = deserialize(fs.readFileSync(path.join(PARTS, name))) as { worn: string; cells: Cell[] }; worn[b + o] = p.worn; cells.push(...p.cells); continue; }
    worn[b + o] = dress(b, o);
    for (const k in inp.held) inp.held[k] = false;
    bot.guard = false;
    const n0 = save.bag.length, lv0 = save.lv, exp0 = save.exp; // BACKLOG 146 (playtest): every trip at the save's level (Lv40), no climbing to 50
    for (const d of DUNGEONS) for (const diff of DIFFS) {
      const c: Cell = { b, o, d, diff, rows: [] };
      for (let t = 0; t < TRIPS; t++) {
        c.rows.push(play(t + 1, d, 80 + DIFFS.indexOf(diff), { diff, regear: false }));
        save.bag.length = n0; // nothing picked up is kept (the worn pieces sit below n0)
        Object.assign(save, { lv: lv0, exp: exp0 });
      }
      const pity = { ...save.pity };
      if ((o === 'full' && diff === 'king') || (HURT_REACT && o === 'rare' && diff === 'adventure')) c.react = Array.from({ length: TRIPS }, (_, t) => {
        const r = play(t + 1, d, 80 + DIFFS.indexOf(diff), { diff, regear: false, react: true });
        save.bag.length = n0; Object.assign(save, { lv: lv0, exp: exp0 }); return r;
      });
      save.pity = pity; // (the trips after these go on from the count before them)
      cells.push(c);
    }
    bot.guard = true; fixSeed(null); setBranch(null);
    if (PART) { fs.writeFileSync(PART, serialize({ worn: worn[b + o], cells })); return; }
  }
  const { chance, bossChance } = DEFAULT_DATA.dojo.farm.guard;
  console.log(`\n刷图（Lv40，走位机器人，不保血，格挡 ${chance} / 首领 ${bossChance}；满装 = 同档稀有 + 本派专属两套 + 专属史诗，稀有 = 同档稀有；每格 ${TRIPS} 趟，固定种子）`);
  for (const b of BRANCHES) console.log(`${BR[b]}满装穿着：${worn[b + 'full']}`);
  console.log('| 派 | 装备 | 地下城 | 难度 | 每趟(秒，含陨落) | 单次通关(秒) | 陨落/趟 | 没打通 | 挨打 / 最大生命 | 最低血线（平均） | 最低血线 ≤ 35% 的趟 | 史诗/趟 | 其中保底给的 | 神器/趟 | 保底触发（趟） |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const bad: string[] = [], pct = (x: number): string => `${(x * 100).toFixed(0)}%`;
  for (const c of cells) {
    const name = DEFAULT_DATA.dungeons[c.d].name, dn = DEFAULT_DATA.difficulty[c.diff].name, r = c.rows, won = r.filter((x) => x.ok);
    const time = mean(r.map((x) => x.time)), falls = mean(r.map((x) => x.falls)), epics = mean(r.map((x) => x.loot.epics)), pity = r.filter((x) => x.loot.pity > 0).length;
    const hurt = mean(r.map((x) => x.dmgTaken / x.maxHp)), low = mean(r.map((x) => x.lowHp)), lowN = r.filter((x) => x.lowHp <= LOW_LINE).length;
    console.log(`| ${BR[c.b]} | ${OUT_NAME[c.o]} | ${name} | ${dn} | ${time.toFixed(1)} | ${mean(won.map((x) => x.clearTime)).toFixed(1)} | ${falls.toFixed(2)} | ${r.length - won.length} | ${pct(hurt)} | ${pct(low)} | ${lowN} / ${r.length} | ${epics.toFixed(2)} | ${mean(r.map((x) => x.loot.pity)).toFixed(2)} | ${mean(r.map((x) => x.loot.artifacts)).toFixed(2)} | ${pity} / ${r.length} |`);
    const tag = `${BR[c.b]} ${OUT_NAME[c.o]} ${name} ${dn}`;
    const clear = mean(won.map((x) => x.clearTime));
    if (won.length !== r.length && !sane(c.o, c.diff)) bad.push(`${tag}: ${r.length - won.length} 趟没打通`);
    if (sane(c.o, c.diff) ? !(clear <= MAX_TIME[c.diff]!) : time > MAX_TIME[c.diff]!) bad.push(`${tag}: ${sane(c.o, c.diff) ? `单次通关 ${clear.toFixed(1)}` : `每趟 ${time.toFixed(1)}`} 秒 > ${MAX_TIME[c.diff]}`);
    if (!sane(c.o, c.diff) && falls > FALLS[c.o][c.diff]!) bad.push(`${tag}: 陨落 ${falls.toFixed(2)} > ${FALLS[c.o][c.diff]}`);
  }
  // BACKLOG 158 (Q162): 稀有王者's falls per branch over both dungeons (a cell's 20 trips swing with the few that hit the attempt cap)
  for (const b of BRANCHES) {
    const n = mean(cells.filter((c) => c.b === b && sane(c.o, c.diff)).flatMap((c) => c.rows.map((x) => x.falls)));
    console.log(`${BR[b]} 稀有王者陨落/趟（两座合起来）：${n.toFixed(2)}`);
    if (n > FALLS.rare.king!) bad.push(`${BR[b]} 稀有王者: 陨落（两座合起来） ${n.toFixed(2)} > ${FALLS.rare.king}`);
  }
  // Q151: 挨打 per branch over both dungeons, and the three branches' mean, on the outfit each 难度 is measured with
  console.log(`\n挨打 / 最大生命（每派两座合起来；冒险量稀有、王者量满装${HURT_REACT ? '；原来的机器人 → “真人反应”：每派看后一个，平均看前一个' : ''}）`);
  console.log('| 难度 | 装备 | ' + BRANCHES.map((b) => BR[b]).join(' | ') + ' | 三派平均 | 门槛（每派 / 平均） |\n|---|---|---|---|---|---|---|');
  for (const diff of DIFFS) {
    const H0 = HURT_MIN[diff]!, H = { ...H0, each: H0.each * (EACH_K[diff] ?? 1), mean: H0.mean * HURT_K };
    const per = (react: boolean): number[] => BRANCHES.map((b) => mean(cells.filter((c) => c.b === b && c.o === H.o && c.diff === diff).flatMap((c) => (react ? c.react! : c.rows).map((x) => x.dmgTaken / x.maxHp)))), usual = per(false), each = HURT_REACT ? per(true) : usual, avg = mean(usual);
    console.log(`| ${DEFAULT_DATA.difficulty[diff].name} | ${OUT_NAME[H.o]} | ${usual.map((x, i) => (HURT_REACT ? `${pct(x)} → ${pct(each[i])}` : pct(x))).join(' | ')} | ${pct(avg)} | ${pct(H.each)} / ${pct(H.mean)} |`);
    BRANCHES.forEach((b, i) => { if (each[i] < H.each) bad.push(`${BR[b]} ${OUT_NAME[H.o]}${DEFAULT_DATA.difficulty[diff].name}: 挨打 ${(each[i] * 100).toFixed(1)}% < ${pct(H.each)}`); });
    if (avg < H.mean) bad.push(`${OUT_NAME[H.o]}${DEFAULT_DATA.difficulty[diff].name}: 三派平均挨打 ${(avg * 100).toFixed(1)}% < ${pct(H.mean)}`);
  }
  // Q141 4.: 血刃's 血怒 seconds in 血星, the playthrough's way (awake.starRageT ÷ awake.time), printed only
  console.log('\n血刃：血星状态里处在血怒（只打印，和 playthrough 同一个口径）\n| 装备 | 地下城 | 难度 | 血怒(秒) / 血星(秒) | 占比 |\n|---|---|---|---|---|');
  for (const c of cells.filter((x) => x.b === 'blood')) {
    const inRage = c.rows.reduce((a, x) => a + x.awake.starRageT, 0), inStar = c.rows.reduce((a, x) => a + x.awake.time, 0);
    console.log(`| ${OUT_NAME[c.o]} | ${DEFAULT_DATA.dungeons[c.d].name} | ${DEFAULT_DATA.difficulty[c.diff].name} | ${(inRage / TRIPS).toFixed(1)} / ${(inStar / TRIPS).toFixed(1)} | ${pct(inRage / Math.max(1e-9, inStar))} |`);
  }
  // BACKLOG 144 (SPEC M5.5 1d., Q147): 王者 星阶 in full gear, the exclusive sets go off in a real fight; per minute over the
  // trips (sum of counts ÷ sum of seconds, falls included), 剑术院's cut back against the 拔刀术 casts
  console.log('\n专属套装在真实战斗里（王者星阶，满装）\n| 派 | 效果 | 每趟次数 | 每分钟 | 拔刀术施放/趟 |\n|---|---|---|---|---|');
  for (const c of cells.filter((x) => x.o === 'full' && x.diff === 'king' && DEFAULT_DATA.dungeons[x.d].name === '星阶')) {
    for (const [name, min] of Object.entries(FX_MIN[c.b])) {
      const n = mean(c.rows.map((x) => x.fx[name] ?? 0)), draws = mean(c.rows.map((x) => x.moves.draw?.uses ?? 0));
      const perMin = (c.rows.reduce((a, x) => a + (x.fx[name] ?? 0), 0) / Math.max(1e-9, c.rows.reduce((a, x) => a + x.time, 0))) * 60;
      console.log(`| ${BR[c.b]} | ${name} | ${n.toFixed(2)} | ${perMin.toFixed(2)} | ${draws.toFixed(2)} |`);
      if (min === 'half' ? n < draws / 2 : perMin < min) bad.push(`${BR[c.b]} 王者星阶: ${name} ${min === 'half' ? `每趟 ${n.toFixed(2)} < 拔刀术的一半 ${(draws / 2).toFixed(2)}` : `每分钟 ${perMin.toFixed(2)} < ${min}`}`);
    }
  }
  // BACKLOG 170 (Q163 11., Q148): printed only
  console.log('\n满装王者，“真人反应”的机器人重跑（只打印）\n| 派 | 地下城 | 每趟(秒) | 陨落/趟 | 挨打 / 最大生命（原来的机器人 → 真人反应） | 三层以上暴走占的时间（原来 → 真人反应） |\n|---|---|---|---|---|---|');
  for (const c of cells) if (c.react && c.o === 'full') {
    const hurt = (rs: Row[]): string => pct(mean(rs.map((x) => x.dmgTaken / x.maxHp))), three = (rs: Row[]): string => `${((rs.reduce((a, x) => a + x.frenzy3, 0) / rs.reduce((a, x) => a + x.time, 0)) * 100).toFixed(1)}%`;
    console.log(`| ${BR[c.b]} | ${DEFAULT_DATA.dungeons[c.d].name} | ${mean(c.react.map((x) => x.time)).toFixed(1)} | ${mean(c.react.map((x) => x.falls)).toFixed(2)} | ${hurt(c.rows)} → ${hurt(c.react)} | ${c.b === 'blood' ? `${three(c.rows)} → ${three(c.react)}` : '—'} |`);
  }
  if (bad.length) console.log('\x1b[31m' + bad.join('\n') + '\x1b[0m');
  expect(bad).toEqual([]);
});
