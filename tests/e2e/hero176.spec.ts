import { test, expect } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 176 (SPEC M6 16., docs/ART.md M6 统一重画): the redrawn hero in the game itself, each branch standing, running and
// mid-swing in the 修炼场 (the pixel checks are tests/draw/hero176.test.ts), and `__game.perf()`: how long drawing takes.
test('d: the redrawn hero of each branch in the 修炼场; perf() times the drawing', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page);
  await page.goto('./?dev&dojo&learn=all'); await page.waitForFunction(() => !!window.__game);
  await expect.poll(() => page.evaluate(() => !!window.__game.state().hero)).toBe(true);
  for (const b of [null, 'blood', 'rune', 'saint'] as const) {
    await page.evaluate((id) => { const G = window.__game; G.branch(id); Object.assign(G.hero, { x: 200, y: 222, face: 1, state: 'idle', move: null, mkey: null }); }, b);
    await page.screenshot({ path: `${SHOTS}/d_176_${b ?? 'none'}_stand.png` });
    // a real double tap runs, a real key swings
    await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight');
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.state)).toBe('run');
    await page.screenshot({ path: `${SHOTS}/d_176_${b ?? 'none'}_run.png` });
    await page.keyboard.up('ArrowRight');
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.state)).toBe('idle');
    await page.keyboard.press('KeyX');
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.move), { intervals: [16] }).toBe('atk1');
    await page.screenshot({ path: `${SHOTS}/d_176_${b ?? 'none'}_swing.png` });
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.state)).toBe('idle');
  }
  const p = await page.evaluate(() => window.__game.perf(1));
  expect(p.frames).toBeGreaterThan(0); expect(p.avg).toBeGreaterThan(0); expect(p.max).toBeGreaterThanOrEqual(p.avg);
  expect(errors).toEqual([]);
  await ctx.close();
});
