import { test } from '@playwright/test';
import { SECOND, THIRD, VIEWPORTS } from './helpers';
import { endTitle, lakeToEnd } from './lakeToEnd';

// BACKLOG 304: the 镜湖 open to the 刺客, one branch each from it to an ending and on down the well (lakeToEnd.ts).
const USES = { raven: { shadowKill: 160, linkChain: 130, sweep: 110, jabs: 60 }, venom: { rend: 160, acid: 130, knifeFan: 110, sweep: 60 }, hunter: { fullDraw: 160, arrowRain: 130, beartrap: 110, sweep: 60 } } as const;
const AWAKE = { raven: 'twinShade', venom: 'nest', hunter: 'hunt' } as const;
for (const [tag, vp, tap, branch, end] of [['d', VIEWPORTS.desktop, false, 'raven', 'cut'], [...SECOND, 'venom', 'moon'], [...THIRD, 'hunter', 'star']] as const) {
  test(`${tag}: the 刺客 (${branch}) from the 镜湖 to ${endTitle(end)}, then 捞星 and 探底`, async ({ browser }) => {
    test.setTimeout(900_000);
    await lakeToEnd(browser, { tag, vp, tap, cls: 'assassin', branch, uses: USES[branch], awake: AWAKE[branch], end, cut: 'd10.cutKnife', shot: '304', lake: 'knife' });
  });
}
