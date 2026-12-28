import { test } from '@playwright/test';
import { SECOND, THIRD, VIEWPORTS } from './helpers';
import { endTitle, lakeToEnd } from './lakeToEnd';

// BACKLOG 225: the 镜湖 open to the 枪手, one branch each from it to an ending and on down the well (lakeToEnd.ts).
const USES = { cannon: { gatling: 160, vent: 130, flamer: 110, kick: 60 }, clock: { overload: 160, turret: 130, windup: 110, grenade: 60 }, pistol: { gunDance: 160, twinRun: 130, scatter: 110, hover: 60 } } as const;
const AWAKE = { cannon: 'exosuit', clock: 'muster', pistol: 'twinChamber' } as const;

for (const [tag, vp, tap, branch, end] of [['d', VIEWPORTS.desktop, false, 'cannon', 'star'], [...SECOND, 'clock', 'cut'], [...THIRD, 'pistol', 'moon']] as const) {
  test(`${tag}: the 枪手 (${branch}) from the 镜湖 to ${endTitle(end)}, then 捞星 and 探底`, async ({ browser }) => {
    test.setTimeout(900_000);
    await lakeToEnd(browser, { tag, vp, tap, cls: 'gunner', branch, uses: USES[branch], awake: AWAKE[branch], end, cut: 'd10.cutGun', shot: '225', lake: 'gun' });
  });
}
