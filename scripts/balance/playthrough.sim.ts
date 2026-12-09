// BACKLOG 15: simulates first playthroughs headless with the real game loop and prints a stats table.
// A "player" = the auto-fighter with the HP guard OFF (real falls), who after each clear wears the best piece per slot
// and forges the worn weapon while the success rate is 100% and gold allows. A fall means 再来 (same dungeon, room 1).
// Run: npm run balance -- playthrough   (SEEDS=1,2,3 to choose seeds; BOT=walk for the walking bot of BACKLOG 23)
import { it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { forgeInfo, forgeOnce, wear } from '../../src/logic/gear';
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
  for (;;) { const f = forgeInfo(); if (f.max || f.rate < 1 || save.gold < f.cost) break; forgeOnce(); }
}

interface Row { seed: number; dungeon: string; bossTime: number; attempts: number; falls: number; time: number; roomTime: number; dmgTaken: number; maxHp: number; gold: number; gear: string }

function attempt(d: number, seed: number): { ok: boolean; ticks: number; boss: number } {
  // every run gets its own seed: with one fixed seed a retry would replay the fall exactly
  fixSeed(seed); resetRun(); game.dungeon = d; nextWave(); setBot(true, process.env.BOT === 'walk' ? 'walk' : 'fast');
  let i = 0, boss = 0;
  for (; i < MAX_TICKS && game.mode === 'play'; i++) { tick(STEP); if (game.room === W.D.dungeons[d].rooms.length - 1) boss++; }
  setBot(false, 'fast');
  return { ok: game.mode === 'result', ticks: i, boss };
}

function playthrough(seed: number, maxAttempts = 8): Row[] {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
  bot.guard = false;
  const rows: Row[] = [];
  for (let d = 0; d < W.D.dungeons.length; d++) {
    let attempts = 0, falls = 0, ticks = 0, bossT = 0, roomTime = 0, dmg = 0, ok = false;
    const gold0 = save.gold;
    while (!ok && attempts < maxAttempts) {
      attempts++;
      const r = attempt(d, seed * 1000 + d * 100 + attempts); ticks += r.ticks; ok = r.ok; if (ok) bossT = r.boss * STEP;
      const s = runStats(); roomTime += s.time; dmg += s.dmgTaken;
      if (!ok) { falls++; bestGear(); }
    }
    const gear = (['weapon', 'armor', 'trinket'] as const).map((sl) => { const b = save.bag[save.worn[sl]]; return b ? W.D.equipment[b.id].name + (sl === 'weapon' ? '+' + b.lv : '') : '-'; }).join(' / ');
    rows.push({ seed, dungeon: W.D.dungeons[d].name, bossTime: bossT, attempts, falls, time: ticks * STEP, roomTime, dmgTaken: dmg, maxHp: W.hero!.maxHp, gold: save.gold - gold0, gear });
    if (!ok) break;
    bestGear();
  }
  bot.guard = true; fixSeed(null);
  return rows;
}

it('first playthrough table', () => {
  const seeds = (process.env.SEEDS || '1,2,3,4,5,6').split(',').map(Number);
  const all = seeds.flatMap((s) => playthrough(s));
  console.log('| 种子 | 地下城 | 进入次数 | 陨落 | 用时(秒) | 通关那次的首领房 | 受到伤害 | 最大生命 | 金币 | 打的时候穿着 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (const r of all) console.log(`| ${r.seed} | ${r.dungeon} | ${r.attempts} | ${r.falls} | ${r.time.toFixed(0)} | ${r.bossTime.toFixed(0)} | ${r.dmgTaken} | ${r.maxHp} | ${r.gold} | ${r.gear} |`);
  const names = [...new Set(all.map((r) => r.dungeon))];
  for (const n of names) {
    const rs = all.filter((r) => r.dungeon === n), avg = (f: (r: Row) => number) => (rs.reduce((a, r) => a + f(r), 0) / rs.length).toFixed(1);
    console.log(`平均 ${n}: 用时 ${avg((r) => r.time)} 秒，首领房 ${avg((r) => r.bossTime)} 秒，陨落 ${avg((r) => r.falls)}，受到伤害 ${avg((r) => r.dmgTaken)}`);
  }
  const tot = seeds.map((s) => all.filter((r) => r.seed === s).reduce((a, r) => a + r.time, 0));
  console.log(`整局（只算地下城里）平均 ${(tot.reduce((a, b) => a + b, 0) / tot.length / 60).toFixed(1)} 分钟`);
});
