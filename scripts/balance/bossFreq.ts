// The chapter 2 bosses' moves in 20 boss-room fights each (BACKLOG 120, out of playthrough.sim.ts in 228).
import { expect } from 'vitest';
import { DEFAULT_DATA } from '../../src/logic/data';
import { bossFights, moveShares } from './bossFights';
import { CH2, type Row } from './playthrough';
import { CLS } from '../cls';

const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
/**
 * SPEC M4 验收·平衡 "每个新首领每招比例不低于 freq", measured the way `freq` is defined (schema: the share of all wind-ups
 * the walking bot sees; SPEC M2, BACKLOG 118/119): 20 boss-room fights of the walking bot (`npm run balance -- bosses`)
 * per chapter 2 boss. The first clears above are printed alongside: there the branch bots fight from afar and the bosses'
 * close moves come up less (QUESTIONS Q122).
 * `first`: the class's first clears of chapter 2, every branch's.
 */
export function checkBossFreq(first: Row[]): void {
  console.log('\n第二章首领每招比例（走位机器人，首领房 20 场，`npm run balance -- bosses` 的做法）：\n| 首领 | 招式 | 占前摇 | freq |\n|---|---|---|---|');
  for (const d of CH2) {
    const bid = DEFAULT_DATA.dungeons[d].boss;
    const fights = bossFights(bid, 20, { guard: false }), shares = moveShares(bid, fights), A = DEFAULT_DATA.bosses[bid].attacks, seen = (k: string): number => fights.filter((x) => (x.moves[k]?.starts ?? 0) > 0).length;
    // against the 枪手 and the 魔法师 (BACKLOG 274), who beat them quicker and strike from outside the arm's length: a move with a `reach` or of the second phase
    // comes up at all in 20 fights (the 剑士 holds them to their freq, in `bosses`), the latter together as often as they should (BACKLOG 228)
    if (CLS !== 'swordsman') { const late = shares.filter((m) => A[m.move].rage), sum = (f: (m: (typeof late)[0]) => number): number => late.reduce((a, m) => a + f(m), 0); if (late.length) expect.soft(sum((m) => m.share), `${bid}: the second phase's moves together ≥ their freq`).toBeGreaterThanOrEqual(sum((m) => m.freq)); }
    for (const m of shares) {
      console.log(`| ${DEFAULT_DATA.bosses[bid].name} | ${m.move} | ${pct(m.share)} | ${pct(m.freq)} |`);
      const at = A[m.move]; if (CLS !== 'swordsman' && (at.rage || at.reach !== undefined)) { const n = 1; console.log(`（${m.move}：20 场里 ${seen(m.move)} 场出现）`); expect.soft(seen(m.move), `${bid}.${m.move}: seen in ≥ ${n} of 20 fights`).toBeGreaterThanOrEqual(n); continue; }
      // (the 刺客: those fights are with no branch, and nobody goes to chapter 2 so. Half of it as well, in the first clears of the three, QUESTIONS Q223)
      if (CLS === 'assassin') {
        const n = (k: string): number => first.reduce((a, r) => a + (r.d === d ? r.bossMoves[`${bid}.${k}`]?.starts ?? 0 : 0), 0), got = n(m.move) / Math.max(1, shares.reduce((a, q) => a + n(q.move), 0));
        console.log(`（${m.move}：三派首通里 ${pct(got)}）`); expect.soft(got, `${bid}.${m.move} ≥ half its freq ${m.freq} (the first clears)`).toBeGreaterThanOrEqual(m.freq / 2); continue;
      }
      // (the 魔法师 half of it: a move that asks for a certain distance comes up less against whoever goes up and down the row at 110 px, BACKLOG 274)
      if (CLS === 'mage') { expect.soft(m.share, `${bid}.${m.move} ≥ half its freq ${m.freq} (20 boss-room fights)`).toBeGreaterThanOrEqual(m.freq / 2); continue; }
      // (the 剑士: only printed since BACKLOG 314; `npm run balance -- bosses` holds them to it over 100 fights, 20 swing by five points)
    }
  }
}
