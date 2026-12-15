// BACKLOG 23 boss mode: every boss room fought N times (BOSS_RUNS, default 20) by the walking bot, HP guard off.
// Prints each move's share of all wind-ups, interrupts, room time and fall rate; a share under the move's `freq` fails.
// Run: npm run balance -- bosses (`--boss augustine` for one boss)
import { it, expect } from 'vitest';
import { bossFights, moveShares, type FightResult } from './bossFights';
import { DEFAULT_DATA } from '../../src/logic/data';

it('boss move table (walking bot)', () => {
  const n = Number(process.env.BOSS_RUNS || 20), bad: string[] = [];
  console.log('| 首领 | 招式 | 占前摇 | freq | 打中主角 | 被打断 |');
  console.log('|---|---|---|---|---|---|');
  const sum: string[] = [];
  for (const bid of Object.keys(DEFAULT_DATA.bosses).filter((b) => !process.env.BOSS || b === process.env.BOSS)) {
    const fights: FightResult[] = bossFights(bid, n, { guard: false });
    const rows = moveShares(bid, fights);
    for (const r of rows) {
      const low = r.share < r.freq; if (low) bad.push(`${bid}.${r.move} ${(r.share * 100).toFixed(1)}% < ${(r.freq * 100).toFixed(0)}%`);
      const pct = `${(r.share * 100).toFixed(1)}%`;
      console.log(`| ${DEFAULT_DATA.bosses[bid].name} | ${r.move} | ${low ? `\x1b[31m${pct}\x1b[0m` : pct} | ${(r.freq * 100).toFixed(0)}% | ${r.hits} | ${r.interrupts} |`);
    }
    const avg = (f: (x: FightResult) => number) => fights.reduce((a, x) => a + f(x), 0) / fights.length;
    sum.push(`${DEFAULT_DATA.bosses[bid].name}: ${n} 场，首领房平均 ${avg((x) => x.time).toFixed(1)} 秒，陨落率 ${(avg((x) => (x.fell ? 1 : 0)) * 100).toFixed(0)}%，打断 ${avg((x) => x.interrupts).toFixed(1)} 次/场，后跳 ${avg((x) => x.backs).toFixed(1)}，跳跃 ${avg((x) => x.jumps).toFixed(1)}，受到伤害 ${avg((x) => x.dmgTaken).toFixed(0)}`);
  }
  for (const s of sum) console.log(s);
  if (bad.length) console.log('\x1b[31m低于 freq：' + bad.join('；') + '\x1b[0m');
  expect(bad).toEqual([]);
});
