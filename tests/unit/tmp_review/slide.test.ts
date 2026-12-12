import { it } from 'vitest';
import { STEP } from '../../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../../src/logic/state';
import { inp, keys } from '../../../src/logic/input';
import { startDojo, tick } from '../../../src/logic/flow';
import { startMove } from '../../../src/logic/hero';
import { fixSeed, overrideRandom } from '../../../src/logic/rng';
import { setAttrs } from '../../../src/logic/dojo';
import { setBranch } from '../../../src/logic/branch';
function fresh(branch: any, attrs: any) {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null; hooks.writeSave = () => {};
  fixSeed(67); overrideRandom(() => 0.5); startDojo('town', true); setBranch(branch);
  for (const e of W.ents) e.remove = true; W.ents = []; setAttrs(attrs);
}
it('travel', () => {
  for (const [br, key] of [[null,'dash'],[null,'atk1'],[null,'S'],['saint','Q'],['blood','W'],[null,'back']] as const) {
    const out: string[] = [];
    for (const a of [{}, { aspd: 0.005 }, { cspd: 0.005 }, { aspd: 1 }]) {
      fresh(br, a); const h = W.hero!; h.x = 600; h.face = 1; h.state = 'idle';
      const d = key in W.D.moves ? (W.D.moves as any)[key] : (br ? (W.D.branches as any)[br].skills[key] : (W.D.skills as any)[key]);
      startMove(h, d, key); const x0 = h.x;
      for (let i = 0; i < 120; i++) tick(STEP);
      out.push(`${JSON.stringify(a)}:${(h.x - x0).toFixed(1)}`);
    }
    require('fs').appendFileSync('/tmp/claude-0/-home-user-emberblade/49efa0ce-bef3-5754-82fa-a3f429d883fd/scratchpad/slide.txt', br+' '+key+' '+out.join('  ')+'\n');
  }
});
