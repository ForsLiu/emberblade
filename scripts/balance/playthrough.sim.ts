// BACKLOG 15 / 38: simulates first playthroughs headless with the real game loop and prints the balance table.
// A "player" = the walking bot (BACKLOG 23) with the HP guard OFF (real falls), who after each run wears the best piece
// per slot and forges the worn weapon whenever the smithy is open (Bruno lit) and gold allows. A fall means 再来.
// Targets (SPEC "M2 验收·平衡"): a single clear averages ≤ 230 s per dungeon; falls roughly rise, 黄铜大厅 ≤ 1.0;
// estimated first playthrough (dungeon time incl. falls × 1.3 + 1 min per dungeon + 8 min) within 30–60 min.
// Run: npm run balance -- playthrough   (SEEDS=1,2,3 to choose seeds, default 1–20; BOT=fast for the old auto-fighter)
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { forgeOnce, wear } from '../../src/logic/gear';
import { forgeOpen } from '../../src/logic/props';
import { runStats } from '../../src/logic/stats';

const MAX_TICKS = 60 * 900;

function bestGear(): void {
  for (const slot of ['weapon', 'armor', 'trinket'] as const) {
    let best = -1, score = -1;
    save.bag.forEach((b, i) => {
      const q = W.D.equipment[b.id]; if (q.slot !== slot) return;
      const s = (q.atk || 0) * (1 + b.lv * W.D.enhance.bonus) + (q.hp || 0) / 1000 + (q.crit || 0);
      if (s > score) { score = s; best = i; }
    });
    if (best >= 0) wear(best);
  }
  // 能强化就强化: forge while the smithy is open and gold allows; failures never lose a level
  while (forgeOpen() && forgeOnce() !== null) { /* keep forging */ }
}

interface Row {
  seed: number; d: number; dungeon: string; attempts: number; falls: number; fallRooms: number[]; time: number; clearTime: number;
  bossTime: number; dmgTaken: number; interrupts: number; maxHp: number; gold: number; gear: string; ok: boolean;
}

interface Attempt { ok: boolean; ticks: number; boss: number; room: number; dmg: number; interrupts: number }

function attempt(d: number, seed: number): Attempt {
  // every run gets its own seed: with one fixed seed a retry would replay the fall exactly
  fixSeed(seed); resetRun(); game.dungeon = d; nextWave(); setBot(true, process.env.BOT === 'fast' ? 'fast' : 'walk');
  let i = 0, boss = 0;
  for (; i < MAX_TICKS && game.mode === 'play'; i++) { tick(STEP); if (game.room === W.D.dungeons[d].rooms.length - 1) boss++; }
  setBot(false, 'fast');
  const s = runStats();
  return { ok: game.mode === 'result', ticks: i, boss, room: game.room, dmg: s.dmgTaken, interrupts: s.bossInterrupts };
}

function playthrough(seed: number, maxAttempts = 8): Row[] {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
  bot.guard = false;
  const rows: Row[] = [];
  for (let d = 0; d < W.D.dungeons.length; d++) {
    const gold0 = save.gold, fallRooms: number[] = [];
    let attempts = 0, ticks = 0, dmg = 0, last: Attempt | null = null;
    while (!last?.ok && attempts < maxAttempts) {
      attempts++;
      last = attempt(d, seed * 1000 + d * 100 + attempts); ticks += last.ticks; dmg += last.dmg;
      if (!last.ok) { fallRooms.push(last.room); bestGear(); }
    }
    const gear = (['weapon', 'armor', 'trinket'] as const).map((sl) => { const b = save.bag[save.worn[sl]]; return b ? W.D.equipment[b.id].name + (sl === 'weapon' ? '+' + b.lv : '') : '-'; }).join(' / ');
    const ok = !!last?.ok;
    rows.push({ seed, d, dungeon: W.D.dungeons[d].name, attempts, falls: fallRooms.length, fallRooms, time: ticks * STEP, clearTime: ok ? last!.ticks * STEP : NaN,
      bossTime: ok ? last!.boss * STEP : NaN, dmgTaken: dmg, interrupts: ok ? last!.interrupts : 0, maxHp: W.hero!.maxHp, gold: save.gold - gold0, gear, ok });
    if (!ok) break;
    bestGear();
  }
  bot.guard = true; fixSeed(null);
  return rows;
}

it('first playthrough table', () => {
  const seeds = (process.env.SEEDS || Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',').map(Number);
  const all = seeds.flatMap((s) => playthrough(s));
  if (process.env.ROWS) {
    console.log('| 种子 | 地下城 | 进入次数 | 陨落（第几间） | 用时含陨落(秒) | 通关那次(秒) | 首领房 | 受到伤害 | 打断 | 最大生命 | 金币 | 穿着 |');
    console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of all) console.log(`| ${r.seed} | ${r.dungeon} | ${r.attempts} | ${r.falls}${r.falls ? ` (${r.fallRooms.map((x) => x + 1).join(',')})` : ''} | ${r.time.toFixed(0)} | ${r.clearTime.toFixed(0)} | ${r.bossTime.toFixed(0)} | ${r.dmgTaken} | ${r.interrupts} | ${r.maxHp} | ${r.gold} | ${r.gear} |`);
  }
  console.log(`\n${seeds.length} 个种子，${process.env.BOT === 'fast' ? '快速机器人' : '走位机器人'}，不保血`);
  console.log('| 地下城 | 单次通关用时(秒) | 含陨落用时(秒) | 陨落 | 陨落在第 1/2/3 间 | 受到伤害 | 首领房(秒) | 打断首领 | 没通关的种子 |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (let d = 0; d < DEFAULT_DATA.dungeons.length; d++) {
    const rs = all.filter((r) => r.d === d), won = rs.filter((r) => r.ok);
    if (!rs.length) continue;
    const avg = (xs: Row[], f: (r: Row) => number) => (xs.length ? xs.reduce((a, r) => a + f(r), 0) / xs.length : NaN).toFixed(1);
    const fr = [0, 1, 2].map((k) => rs.reduce((a, r) => a + r.fallRooms.filter((x) => x === k).length, 0)).join(' / ');
    console.log(`| ${DEFAULT_DATA.dungeons[d].name} | ${avg(won, (r) => r.clearTime)} | ${avg(rs, (r) => r.time)} | ${avg(rs, (r) => r.falls)} | ${fr} | ${avg(rs, (r) => r.dmgTaken)} | ${avg(won, (r) => r.bossTime)} | ${avg(won, (r) => r.interrupts)} | ${rs.length - won.length} |`);
  }
  const nD = DEFAULT_DATA.dungeons.length;
  const est = seeds.map((s) => all.filter((r) => r.seed === s).reduce((a, r) => a + r.time, 0) * 1.3 / 60 + nD + 8);
  const inside = seeds.map((s) => all.filter((r) => r.seed === s).reduce((a, r) => a + r.time, 0) / 60);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  console.log(`地下城里合计平均 ${mean(inside).toFixed(1)} 分钟；估算首通（× 1.3 + 每座 1 分钟 + 8 分钟）平均 ${mean(est).toFixed(1)} 分钟（最短 ${Math.min(...est).toFixed(1)}，最长 ${Math.max(...est).toFixed(1)}）`);

  // BACKLOG 39: the SPEC targets are checked, not only printed
  const per = (d: number) => all.filter((r) => r.d === d), avgOf = (xs: Row[], f: (r: Row) => number) => xs.reduce((a, r) => a + f(r), 0) / xs.length;
  for (let d = 0; d < nD; d++) {
    const rs = per(d), won = rs.filter((r) => r.ok), name = DEFAULT_DATA.dungeons[d].name;
    expect(won.length, `${name}: every seed clears it`).toBe(rs.length);
    expect(avgOf(won, (r) => r.clearTime), `${name}: single clear ≤ 230 s`).toBeLessThanOrEqual(230);
  }
  const falls = (d: number) => avgOf(per(d), (r) => r.falls);
  expect(falls(nD - 1), '黄铜大厅: falls ≤ 1.0').toBeLessThanOrEqual(1);
  expect(falls(nD - 1), 'falls roughly rise: the last dungeon not easier than the first').toBeGreaterThanOrEqual(falls(0));
  expect(mean(est), 'estimated first playthrough ≥ 30 min').toBeGreaterThanOrEqual(30);
  expect(mean(est), 'estimated first playthrough ≤ 60 min').toBeLessThanOrEqual(60);
});
