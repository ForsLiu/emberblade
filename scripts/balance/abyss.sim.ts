// BACKLOG 280 (SPEC M10 3.): 探底 alone at Lv40, for what 奇术师's 时停 and 时差 do to how deep he gets: `npm run balance -- abyss --cls mage --hold both --from 3001 --runs 10
// [--branch chrono] [--outfit rare|full]`. `--hold`: off (as before 280), halt, drift (only that one wears off), both (as data/skills.json has it); `--k`, `--fade after,by,to`: other
// numbers for them; `--own`: how fast 时差's own cooldown runs in it. Every run is from the same save, so it can be split by seeds and played side by side. Prints one ROW a run and the mean; no checks.
import { it } from 'vitest';
import { DEFAULT_DATA } from '../../src/logic/data';
import { hooks, save, W } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { fixSeed } from '../../src/logic/rng';
import { loadSave } from './playthrough';
import { dress, OUTFITS, type Outfit } from './outfit';
import { wellRun } from './wellRun';
import { BRANCHES } from '../cls';

const { HOLD, FROM = '3001', RUNS = '10', BRANCH, OUTFIT = 'rare', K, FADE, OWN } = process.env;

it.skipIf(!HOLD)('abyss: how deep, with 时停 and 时差 wearing off or not', () => {
  if (!['off', 'halt', 'drift', 'both'].includes(HOLD!) || !OUTFITS.includes(OUTFIT as Outfit)) throw new Error('--hold off|halt|drift|both, --outfit rare|full');
  hooks.writeSave = () => {};
  for (const D of [DEFAULT_DATA, W.D]) {
    const H = D.skills.halt.halt!, F = D.skills.drift.drift!; if (K) H.again.k = Number(K); if (OWN) F.own = Number(OWN); if (FADE) [F.fade.after, F.fade.by, F.fade.to] = FADE.split(',').map(Number);
    if (HOLD === 'off' || HOLD === 'drift') H.again.k = 1; if (HOLD === 'off' || HOLD === 'halt') F.fade.to = F.foe;
  }
  for (const b of BRANCHES.filter((x) => !BRANCH || x === BRANCH)) {
    dress(b, OUTFIT as Outfit); const kept = JSON.stringify(save), ds: number[] = [];
    for (let i = 0; i < Number(RUNS); i++) { loadSave(kept); setBranch(b); const o = wellRun('abyss', Number(FROM) + i); ds.push(o.d); console.log(`ROW ${HOLD} ${OUTFIT} ${b} ${o.seed} ${o.d} ${o.end} ${(o.time / 60).toFixed(1)}`); }
    const m = ds.reduce((a, x) => a + x, 0) / ds.length; console.log(`MEAN ${HOLD} ${OUTFIT} ${b} n=${ds.length} ${m.toFixed(2)}`);
  }
  fixSeed(null); setBranch(null);
}, 7.2e6);
