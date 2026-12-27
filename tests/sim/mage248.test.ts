// BACKLOG 248 (SPEC M9 6., 验收“还没开的门”): a 魔法师 with no 师父 through chapter 1 as it stands: every dungeon gets done, the 星核 whose
// skill is not made yet teach nothing, nobody else's skills, weapons, masters or lines turn up; then the gate, 第一章结尾 and 落星镇.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, startGate, tick } from '../../src/logic/flow';
import { setBot } from '../../src/logic/bot';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { gateWaits } from '../../src/logic/chapter';
import { chapterEndLines } from '../../src/logic/gate';
import { fixSeed } from '../../src/logic/rng';
import { learnedSkills } from '../../src/logic/absorb';
import { needsTraining } from '../../src/logic/train';
import { guideKey } from '../../src/logic/town';
import { STORY } from '../../src/logic/story';

beforeEach(() => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('mage'), { started: true }); fixSave(); game.god = true; });
afterEach(() => { setBot(false); game.god = false; game.gate = null; game.mode = 'title'; });

it('from 黑泥洼 to 第一章结尾', () => {
  const heard = new Set<string>(), E = DEFAULT_DATA.equipment;
  for (let d = 0; d < 5; d++) {
    save.lv = Math.max(save.lv, 1 + d * 5); botWear(); fixSeed(248 + d); resetRun(); game.dungeon = d; nextWave(); setBot(true, 'fast');
    let i = 0; for (; i < 60 * 400 && game.mode === 'play'; i++) { tick(STEP); if (game.talk[0]) heard.add(game.talk[0].key); expect(game.train).toBeNull(); }
    expect(game.mode, `${d}`).toBe('result'); expect(save.cleared).toBe(d + 1); setBot(false);
    for (const k of learnedSkills()) expect(DEFAULT_DATA.skills[k].cls ?? 'mage', k).toBe('mage'); expect(save.fresh.every((k) => (DEFAULT_DATA.skills[k].cls ?? 'mage') === 'mage')).toBe(true);
    for (const b of save.bag) expect(E[b.id].cls ?? 'mage', E[b.id].name).toBe('mage'); expect(needsTraining()).toBe(false); expect(guideKey(save)).not.toMatch(/masters|pick|town\.lv/);
  }
  expect([...heard].filter((k) => /^(m3|m36|m8|gun|wand)\.|\.gun/.test(k))).toEqual([]); expect(save.bag.some((b) => E[b.id].cls === 'mage' && E[b.id].lv > 1)).toBe(true);
  expect(gateWaits(save)).toBe(true); startGate(); for (let i = 0; i < 300; i++) tick(STEP); expect(game.gate).not.toBeNull(); expect(chapterEndLines().at(-1)).toBe(STORY.chapterEnd.at(-1));
});
