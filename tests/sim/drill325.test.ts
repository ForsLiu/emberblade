// BACKLOG 325: both bots of a 龙骑士 through a dungeon of the first chapter, all three shapes of 火花's in use; standing far off and letting her do the work alone is a poor way to fight. The rules: tests/sim/drill325rules.test.ts.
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

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.DRAGON;
function run(style: 'walk' | 'fast', d: number, seed: number, branch: 'dragon' | null = 'dragon'): { swaps: number; free: number; ward: number; drill: number; t: number; taken: number } {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 20, cleared: 5, branch }); fixSave(); botWear(); save.bar = tidyLayout(); for (const k of branch ? ['shape', 'dragonBreath', 'dragonRush'] : []) if (!save.bar.includes(k)) save.bar[save.bar.indexOf(null)] = k; fixSeed(seed); resetRun();
  game.dungeon = d; nextWave(); setBot(true, style); for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) tick(STEP);
  const r = runStats(), b = r.branch; expect(game.mode).toBe('result'); return { swaps: b.swaps, free: b.formT.free / b.fightT, ward: b.formT.ward / b.fightT, drill: b.formT.drill / b.fightT, t: b.fightT, taken: r.dmgTaken };
}
afterEach(() => { setBot(false); setBranch(null); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each([['walk', 3], ['fast', 3]] as const)('%s: dungeon %i to its end, a drill a good part of it, and she flies too', (style, d) => {
  const r = run(style, d, 325); expect(r.swaps).toBeGreaterThan(5); expect(r.drill).toBeGreaterThan(0.08); expect(r.free).toBeGreaterThan(0.08);
});
it.skipIf(!env)('beside the 骑士 of no branch', () => {
  for (const b of ['dragon', null] as const) for (const s of ['walk', 'fast'] as const) for (const d of [3, 4]) { const all = Array.from({ length: 4 }, (_, i) => run(s, d, i + 1, b)), m = (f: keyof (typeof all)[0]): string => (all.reduce((a, r) => a + r[f], 0) / all.length).toFixed(2); console.log(`${b} ${s} ${d}: swaps ${m('swaps')} free ${m('free')} ward ${m('ward')} drill ${m('drill')} fight ${m('t')}s taken ${m('taken')}`); }
}, 300_000);
