import { it } from 'vitest';
import { STEP } from '../../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../../src/logic/state';
import { inp, keys, press } from '../../../src/logic/input';
import { startDojo, tick } from '../../../src/logic/flow';
import { fixSeed, overrideRandom } from '../../../src/logic/rng';
import { setBranch } from '../../../src/logic/branch';
import { makeMon, go } from '../../../src/logic/combat';
function fresh(branch: any) {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null; hooks.writeSave = () => {};
  fixSeed(67); overrideRandom(() => 0.5); startDojo('town', true); setBranch(branch);
  for (const e of W.ents) e.remove = true; W.ents = [];
}
it('trace', () => {
  const lines: string[] = [];
  for (const [br, seq] of [[null, ['atk','atk','atk','A','F','S','D']], ['blood', ['Q','W','atk','atk']], ['saint', ['Q','W','atk']], ['rune', ['Q','W','atk','atk','atk']]] as const) {
    fresh(br); const h = W.hero!; h.x = 500; h.face = 1; h.inv = 99; h.mp = 1e6;
    const m = makeMon('slime', 540, h.y); m.hp = m.maxHp = 1e9; go(m, 'idle'); m.cd = 999; W.ents.push(m);
    let si = 0;
    for (let f = 0; f < 600; f++) {
      if (f % 9 === 0 && si < seq.length) { press(seq[si] as any); si++; }
      if (f === 300) { inp.ax = -1; inp.run = true; }
      if (f === 330) { inp.ax = 1; press('atk'); }
      if (f === 340) { inp.ax = 0; inp.run = false; }
      tick(STEP);
      lines.push([br, f, h.state, h.mkey, h.mt?.toFixed(6), h.x.toFixed(6), h.vx.toFixed(6), h.y.toFixed(4), h.z.toFixed(4), h.face, m.hp, m.x.toFixed(4)].join(' '));
    }
  }
  require('fs').writeFileSync(process.env.OUT!, lines.join('\n'));
});
