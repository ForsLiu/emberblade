import { it } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { enterRoom, resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { press } from '../../src/logic/input';
import { setShape } from '../../src/logic/shapes';
import { tidyLayout } from '../../src/logic/skillbar';
import { under } from '../../src/logic/burrow';
import { moveName } from '../../src/logic/stats';
import { storyLine, STORY } from '../../src/logic/story';
import { statusInfo } from '../../src/logic/statusInfo';
import { giftStore } from '../../src/logic/gift';
it.each([['dragonBreath', 0], ['dragonRush', 0], ['dragonBreath', 4]])('door %s', (key, room) => {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 20, cleared: 5, branch: 'dragon', pet: '小红' }); fixSave(); save.bar = tidyLayout(); for (const k of ['shape','dragonBreath','dragonRush']) if (!save.bar.includes(k)) save.bar[save.bar.indexOf(null)] = k;
  resetRun(); game.dungeon = 0; enterRoom(0); game.cleared = true; game.doorOpen = true; W.ents = []; const h = W.hero!; setShape('drill'); h.x = ROOM.w - 150; h.face = 1; h.mp = h.maxMp;
  press(key as never); let last = game.room; for (let i = 0; i < 60; i++) { tick(STEP); const u = under(h); if (i % 4 === 0 || game.room !== last) console.log(i, 'room', game.room, 'x', h.x.toFixed(0), 'mt', h.mt.toFixed(2), h.mkey, 'under', u?.toFixed(2), 'door', game.doorOpen); last = game.room; }
  console.log(['atk1','atk2','atk3','pet'].map(moveName)); giftStore(3, true); console.log(JSON.stringify(statusInfo({ id: 'gift' } as never)!.lines), JSON.stringify(statusInfo({ id: 'pet' } as never)));
  save.pet = '$&'; STORY.lines['d1.lit'] = ['hock', '{龙名}的饭']; console.log(storyLine('d1.lit')!.text);
});
