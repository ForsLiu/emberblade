// BACKLOG 314 (SPEC M11 4., QUESTIONS Q231): three lines of the main story that 20 seeds cannot tell, asked of 40 (`--seeds 1,…,40`); with fewer they are only printed.
// Everything else is asked of seeds 1 to 20 and not here (one seed's own lines would be asked of twice as many).
import { expect } from 'vitest';
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { CLS } from '../cls';
import type { Playthrough } from './playthrough';

export const FORTY = 40;
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

/** `rage`: 血刃's damage in 血怒 in the trip after the 觉醒 (null: another branch); `react`: what the 觉醒's reactions are of the damage there. */
export function checkForty(rs: { branch: BranchId; runs: Playthrough[]; rage: number | null; react: number }[]): void {
  let n = 0; const ask = (what: string, x: number, lo: number, hi: number): void => { n++; console.log(`四十个种子 ${what} ${x.toFixed(4)}，要 ${lo}–${hi}`); expect.soft(x >= lo && x <= hi, `${what} ${x.toFixed(4)}`).toBe(true); };
  for (const r of rs) {
    if (r.rage !== null) ask(`${DEFAULT_DATA.branches[r.branch].name} 血怒里打出的伤害`, r.rage, 0.1, 1);
    if (r.branch === 'cannon') ask(`${DEFAULT_DATA.branches[r.branch].name} 觉醒反应伤害占比`, r.react, 0.14, 1);
  }
  if (CLS === 'gunner' && rs.length === 3) { const t = rs.map((r) => mean(r.runs.flatMap((p) => p.rows3).filter((x) => x.ok).map((x) => x.clearTime))); ask('天洞用时最慢 / 最快', Math.max(...t) / Math.min(...t), 1, 1.3); }
  expect(n, 'nothing is asked of 40 seeds of this class or branch').toBeGreaterThan(0);
}
