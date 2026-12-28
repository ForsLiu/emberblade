import { test } from '@playwright/test';
import { SECOND, THIRD, VIEWPORTS } from './helpers';
import { endTitle, lakeToEnd } from './lakeToEnd';

// BACKLOG 270: the 镜湖 open to the 魔法师, one branch each from it to an ending and on down the well (lakeToEnd.ts).
const USES = { element: { stormCloud: 160, fireRain: 130, ray: 110, gust: 60 }, summon: { stoneGolem: 160, thunderbird: 130, gust: 110, starcall: 60 }, chrono: { gravity: 160, slit: 130, starcall: 110, gust: 60 } } as const;
const AWAKE = { element: 'cycle', summon: 'resonate', chrono: 'corridor' } as const;
for (const [tag, vp, tap, branch, end] of [['d', VIEWPORTS.desktop, false, 'element', 'cut'], [...SECOND, 'summon', 'moon'], [...THIRD, 'chrono', 'star']] as const) {
  test(`${tag}: the 魔法师 (${branch}) from the 镜湖 to ${endTitle(end)}, then 捞星 and 探底`, async ({ browser }) => {
    test.setTimeout(900_000);
    await lakeToEnd(browser, { tag, vp, tap, cls: 'mage', branch, uses: USES[branch], awake: AWAKE[branch], end, cut: 'd10.cutWand', shot: '270', lake: 'mage' });
  });
}
