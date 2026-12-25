import { test, expect } from '@playwright/test';
import { collectErrors, enterDungeon, openGame, VIEWPORTS } from './helpers';

// BACKLOG 03: broken saved data falls back to defaults and shows a closable Chinese notice; only with ?dev, where such data comes from (BACKLOG 234)
test('bad saved data shows a notice and the game still starts with defaults', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await openGame(page);
  await page.evaluate(() => localStorage.setItem('ember-trial-data', '{"dungeons":[{"name":"黑泥洼","rooms":[[[["dragon",1]]]]}]}'));
  await page.reload(); // a player: the defaults, nothing said
  await expect(page.locator('#ovTitle')).toHaveClass(/show/); await page.waitForFunction(() => !!window.__game);
  expect(await page.evaluate(() => window.__game.D.dungeons[0].rooms[0][0][0][0])).not.toBe('dragon');
  await expect(page.locator('#dataNotice')).toHaveCount(0);
  await openGame(page, '?dev');
  await expect(page.locator('#dataNotice')).toBeVisible();
  await expect(page.locator('#dataNotice')).toContainText('dragon');
  await page.locator('#dataNotice').getByRole('button', { name: '知道了' }).click();
  await expect(page.locator('#dataNotice')).toBeHidden();
  expect(await page.evaluate(() => window.__game.D.dungeons[0].rooms[0][0][0][0]), 'defaults are used').not.toBe('dragon');
  await enterDungeon(page);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  expect(errors).toEqual([]);
  await ctx.close();
});
