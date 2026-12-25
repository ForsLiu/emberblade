// BACKLOG 216: 王道关, 星塔 and 审判庭地牢 as the 枪手 first clears them, each of his three branches, by the walking bot: beaten, the core
// taken in is that branch's skill, and what only a 枪手 (or that branch) is told is said.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { markCleared } from '../../src/logic/rooms';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { setBot } from '../../src/logic/bot';
import { learned } from '../../src/logic/absorb';
import { runStats } from '../../src/logic/stats';

const TOLD = ['d6.gun', 'd7.clock', 'd8.cannon'], WHO = [null, 'clock', 'cannon'];
afterEach(() => { fixSeed(null); setBot(false); game.god = false; Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

for (const [b, ks] of [['cannon', ['gatling', 'mortar', 'starCannon']], ['clock', ['bees', 'ironGuard', 'overload']], ['pistol', ['gunDance', 'twinRun', 'deadeye']]] as const) it(`${b}: the three of chapter two, one after the other`, { timeout: 40_000 }, () => {
  // still in the first gun: a sixth of everybody's HP (how long it takes is npm run balance's to say)
  W.D = clone(DEFAULT_DATA); for (const m of [...Object.values(W.D.monsters), ...Object.values(W.D.bosses)]) m.hp /= 6; hooks.writeSave = () => {}; Object.assign(save, newSave('gunner'), { started: true, finished: true, branch: b, cleared: 5, lv: 24 }); fixSave();
  [5, 6, 7].forEach((d, i) => {
    save.lv = 26 + i * 5; expect(learned(ks[i]), ks[i]).toBe(false); fixSeed(216 + d); Object.assign(game, { dojo: null, train: null }); resetRun(); game.dungeon = d; game.god = true; nextWave(); setBot(true, 'walk');
    let t = 0; for (; t < 900 && game.mode === 'play'; t += STEP) tick(STEP);
    expect(game.mode, DEFAULT_DATA.dungeons[d].name).toBe('result'); markCleared(); expect(save.cleared).toBe(d + 1); expect(learned(ks[i]), ks[i]).toBe(true);
    expect(save.flags.seen.includes(TOLD[i]), TOLD[i]).toBe(WHO[i] === null || WHO[i] === b); if (i) expect(runStats().moves[ks[i - 1]]?.dmg ?? 0, `${ks[i - 1]} used`).toBeGreaterThan(0); setBot(false);
  });
});
