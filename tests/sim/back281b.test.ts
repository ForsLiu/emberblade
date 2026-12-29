// BACKLOG 281b (SPEC M10 4.): rolling to and fro through a boss for 20 s does not hold it still: it starts at least 80 % of the moves it starts on one who stands there.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';

afterEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); });
/** Moves started in 20 s, five seeds together. */
function starts(bid: string, rolls: boolean): { n: number; past: number } {
  let n = 0, past = 0;
  for (let seed = 1; seed <= 5; seed++) {
    endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); fixSeed(seed); startDojo('title', true); setClass('assassin'); setHeroLv(20);
    for (const e of posts()) e.remove = true; tick(STEP); const h = W.hero!, b = makeMon('boss', h.x + 240, h.y, bid); go(b, 'idle'); Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9, cd: 1 }); W.ents.push(b);
    let was = '', stare = false;
    for (let i = 0; i < 20 / STEP; i++) {
      const d = b.x - h.x, near = Math.abs(d) < 40; inp.pad = near ? null : { x: Math.sign(d), y: 0, run: false }; // up to it, then through it or not
      if (rolls && near && h.state === 'idle' && h.backCd <= 0) { h.face = Math.sign(d) || 1; press('roll'); }
      tick(STEP); if (b.state === 'wind' && was !== 'wind') n++; was = b.state; if (b.stare && !stare) past++; stare = !!b.stare;
    }
  }
  inp.buf = null; inp.pad = null; fixSeed(null); return { n, past };
}
it.each(['hawk', 'buck', 'harold'])('%s', (bid) => { const still = starts(bid, false), rolled = starts(bid, true); expect(rolled.past).toBeGreaterThan(20); expect(rolled.n / still.n, `${rolled.n} / ${still.n}`).toBeGreaterThanOrEqual(0.8); });
