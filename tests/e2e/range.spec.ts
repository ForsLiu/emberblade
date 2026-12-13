import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 67: skill range in the 修炼场 (dev mode). With range +200 % (`__game.dojo.set({ attrs })`, the panel comes in 72)
// 裂空波 and 坠星斩 are three times as big, and the hitbox overlay (Shift+H) is as big as the effect; the same moves at +0 % next
// to them for comparison. Real key presses; the numbers are checked in tests/unit/pace.test.ts.

const place = (page: Page, dx: number) => page.evaluate((d) => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x + d; h.y = p.y; h.face = 1; }, dx);
const idle = (page: Page) => expect.poll(() => page.evaluate(() => window.__game.hero.mkey)).toBeNull();

test('d: 技能范围 +200 % — 裂空波 and 坠星斩 with the hitbox overlay', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&branch=saint');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { window.__game.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } }); });
  await page.keyboard.press('Shift+KeyH'); // H is a skill key since BACKLOG 83
  expect(await page.evaluate(() => window.__game.game.showBoxes)).toBe(true);

  for (const range of [0, 2]) {
    await page.evaluate((r) => { window.__game.dojo.set({ attrs: { range: r } }); }, range);
    expect(await page.evaluate(() => window.__game.state().stats.range)).toBeCloseTo(range, 9);
    // 裂空波: the wave and its red box
    await place(page, -260);
    await pressSkill(page, 'rift', false);
    await page.waitForFunction(() => window.__game.projs.some((p: { look?: string; t: number }) => p.look === 'tall' && p.t > 0.16));
    expect(await page.evaluate(() => window.__game.projs.find((p: { look?: string }) => p.look === 'tall').big ?? 1)).toBe(1 + range);
    await page.screenshot({ path: `${SHOTS}/d_range${range * 100}_wave.png` });
    await idle(page);
    await expect.poll(() => page.evaluate(() => window.__game.projs.filter((p: { k: string }) => p.k === 'wave' || p.k === 'gwave').length)).toBe(0);
    // 坠星斩: the landing ring, the shock waves and the slam's box
    await place(page, -40);
    await pressSkill(page, 'meteor', false);
    await page.waitForFunction(() => window.__game.projs.some((p: { k: string; t: number }) => p.k === 'gwave' && p.t > 0.08));
    expect(await page.evaluate(() => window.__game.projs.find((p: { k: string }) => p.k === 'gwave').big ?? 1)).toBe(1 + range);
    await page.screenshot({ path: `${SHOTS}/d_range${range * 100}_slam.png` });
    await idle(page);
    await expect.poll(() => page.evaluate(() => window.__game.projs.filter((p: { k: string }) => p.k === 'wave' || p.k === 'gwave').length)).toBe(0);
  }
  expect(await page.evaluate(() => window.__game.dojo.stats().moves.rift?.hits ?? 0)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await ctx.close();
});
