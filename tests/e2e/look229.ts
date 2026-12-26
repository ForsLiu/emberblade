import type { Page } from '@playwright/test';
import { pressSkill } from './helpers';
import type { Act } from './strips';

/** BACKLOG 229's looks: `branch` in the 修炼场 with `bar`, the `sets` on and the gun `gun` in hand. */
export async function dress(page: Page, branch: string, bar: string[], sets: string[], gun?: string): Promise<void> {
  await page.evaluate(({ branch, bar, sets, gun }) => {
    const G = window.__game; if (G.cls() !== 'gunner') G.cls('gunner'); G.branch(branch); G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: true, infMp: true } }); G.awaken(); G.bar([...bar, ...Array(14 - bar.length).fill(null)]);
    const gear: Record<string, number> = {}; G.D.equipment.forEach((q: { set?: string; slot: string; name: string }, i: number) => { if ((q.set && sets.includes(q.set)) || (gun && q.name === gun)) gear[q.slot] = i; }); if (Object.keys(gear).length) G.dojo.set({ gear });
  }, { branch, bar, sets, gun });
}
export const cast = (k: string, n: number): Act => ({ name: k, n, has: [k], keys: (p) => pressSkill(p, k, false) });
export const steps = (p: Page, n: number): Promise<void> => p.evaluate(async (n) => { const g = window.__game.game; g.stepN = n; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }, n);
