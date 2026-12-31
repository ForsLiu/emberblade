// BACKLOG 308 (docs/CLASS.md 余毒): on somebody who does not fall, a 引爆 once all of them are on is worth pressing: the same order of moves without it deals no more.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { setBranch } from '../../src/logic/branch';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, endDojo, setHeroLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';

const SEQ = 'fang,atk,atk,atk,sand,acid,numbDart,rend,detonate,atk,atk,atk,knifeFan,sweep,atk,atk,atk'.split(',');
afterEach(() => { endDojo(); fixSeed(null); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });
/** 60 s of `seq`, the mean of four seeds. */
function dps(seq: string[], lv: number, posts: number): number {
  let sum = 0; hooks.writeSave = () => {};
  for (let seed = 1; seed <= 4; seed++) {
    W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true }); fixSeed(seed); startDojo('title', true); setHeroLv(lv); setBranch('venom'); let done = false; startRun({ seq, seconds: 60, post: posts > 1 ? 'mob' : 'boss', posts }, () => { done = true; });
    for (let i = 0; i < 36000 && !done; i++) tick(STEP); expect(done).toBe(true); sum += dojoExport().dps / 4;
  } return sum;
}
it.each([[30, 1], [30, 5], [40, 1], [40, 5]])('Lv%d, %d of them', (lv, posts) => {
  const on = dps(SEQ, lv, posts), off = dps(SEQ.filter((k) => k !== 'detonate'), lv, posts); console.log(`[308] Lv${lv} × ${posts}: 引爆 ${on.toFixed(1)}, without ${off.toFixed(1)}: ${(on / off).toFixed(3)}`); expect(on / off).toBeGreaterThanOrEqual(1.02);
});
