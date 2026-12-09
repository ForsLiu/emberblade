import { test, expect } from '@playwright/test';
import { collectErrors, enterDungeon, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 18: a bomb imp next to the hero does not back away; it raises a bomb, slams it down in front of itself, and the
// blast radius shows on the ground until it goes off.
test('d: bomb imp slams a bomb at its feet instead of backing away', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await enterDungeon(page, 1); // 旧矿坑 has imps
  await page.evaluate(() => { window.__game.game.god = true; });
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string; state: string }) => e.kind === 'imp' && e.state !== 'spawn')), { timeout: 15000 }).toBe(true);

  // leave one imp, 40 px in front of the hero, ready to act
  const x0 = await page.evaluate(() => {
    const G = window.__game, h = G.hero, imp = G.ents.find((e: { kind: string }) => e.kind === 'imp')!;
    for (const e of G.ents) if (e !== imp) e.remove = true;
    h.x = 300; h.y = 222; h.face = 1; imp.x = 340; imp.y = 222; imp.state = 'idle'; imp.st = 0; imp.cd = 0;
    return imp.x;
  });
  await expect.poll(() => page.evaluate(() => window.__game.ents[0]?.state)).toBe('smash');
  await expect.poll(() => page.evaluate(() => { const e = window.__game.ents[0]; if (e.st > 0.25) window.__game.game.frozen = true; return window.__game.game.frozen; })).toBe(true);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_imp_smash_windup.png` });

  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => { const e = window.__game.ents[0]; if (e.hitDone) window.__game.game.frozen = true; return e.hitDone; })).toBe(true);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_imp_smash_marker.png` });
  expect(await page.evaluate(() => window.__game.ents[0].x), 'the imp stayed where it was').toBe(x0);
  expect(errors).toEqual([]);
  await ctx.close();
});
