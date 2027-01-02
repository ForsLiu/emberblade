// BACKLOG 323: both bots of a 惩戒骑士 through dungeons of the first chapter: the box full, 化身, the 夜罚者's blows, and himself again at the end of it. The rules: tests/sim/night323rules.test.ts. With NIGHT=1 more seeds, and what share of the fight it is.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { tidyLayout } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';
import { setBot } from '../../src/logic/bot';
import { nightNow } from '../../src/logic/night';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.NIGHT;
function run(style: 'walk' | 'fast', d: number, seed: number): { nights: number; share: number; dmg: number; sins: number; back: number; opens: number; t: number } {
  W.D = clone(DEFAULT_DATA); if (env && env !== '1') { const [a, b] = env.split(',').map(Number), C = W.D.branches.judge.core!.sins!; C.box.each = a; C.night.leak = b; } hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 20, cleared: 5, branch: 'judge' }); fixSave(); botWear(); save.bar = tidyLayout(); if (!save.bar.includes('avatar')) save.bar[save.bar.indexOf(null)] = 'avatar'; fixSeed(seed); resetRun();
  game.dungeon = d; nextWave(); setBot(true, style); let on = false, back = 0; for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) { tick(STEP); const q = !!nightNow()?.on; if (on && !q) back++; on = q; }
  const r = runStats(), b = r.branch, all = Object.values(r.moves).reduce((a, m) => a + m.dmg, 0); expect(game.mode).toBe('result'); return { nights: b.nights, share: b.nightT / b.fightT, dmg: b.nightDmg / all, sins: b.sins / b.punishes, back, opens: b.opens, t: b.fightT };
}
afterEach(() => { setBot(false); setBranch(null); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each([['walk', 4], ['fast', 4]] as const)('%s: dungeon %i to its end, the 夜罚者 at least once and himself again', (style, d) => {
  const r = run(style, d, 323); expect(r.nights).toBeGreaterThan(0); expect(r.back).toBeGreaterThan(0); expect(r.dmg).toBeGreaterThan(0.05);
});
it.skipIf(!env)('what share of the fight', () => {
  for (const s of ['walk', 'fast'] as const) for (const d of [3, 4]) { const all = Array.from({ length: 6 }, (_, i) => run(s, d, i + 1)), m = (f: keyof (typeof all)[0]): string => (all.reduce((a, r) => a + r[f], 0) / all.length).toFixed(2); console.log(`${s} ${d}: nights ${m('nights')} share ${m('share')} dmg ${m('dmg')} sins ${m('sins')} opens ${m('opens')} fight ${m('t')}s`); }
}, 300_000);
