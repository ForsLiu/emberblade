import { test, expect } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 68: the four ways of taking HP off, one screenshot each in the 修炼场 (dev mode): direct damage (yellow),
// damage over time (bleed red, burn orange, poison green, one size smaller), 百分比掉血 (ivory with a starlight-gold
// diamond on its left), 代价 (a small blood-red "-N" over the hero) and 转嫁 (blood red on the post). The game is frozen
// right after each so the number is on screen; the rules and looks are checked in tests/unit/ways.test.ts.

test('d: 修炼场 — the four ways of taking HP off look apart', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  // a post with plenty of (limited) HP, so 百分比掉血 has something to take a share of
  await page.evaluate(() => { window.__game.dojo.set({ post: { hp: 100000 } }); });
  await page.evaluate(() => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x - 90; h.y = p.y; h.face = 1; });
  const shot = async (name: string, act: () => Promise<unknown>, kind: string) => {
    await page.evaluate(() => { window.__game.nums.length = 0; window.__game.game.frozen = false; });
    await act();
    await page.waitForTimeout(120); // let the number rise a little and settle after its pop (real frames)
    await page.evaluate(() => { window.__game.game.frozen = true; });
    expect(await page.evaluate(() => window.__game.nums.map((n: { kind: string }) => n.kind))).toContain(kind);
    await page.screenshot({ path: `${SHOTS}/d_ways_${name}.png` });
  };
  await shot('direct', () => page.evaluate(() => window.__game.deal(0, 'direct', 123)), 'dmg');
  await shot('pct', () => page.evaluate(() => window.__game.deal(0, 'pct', 0.02)), 'pct');
  await shot('cost', () => page.evaluate(() => window.__game.deal(0, 'cost', 30)), 'cost');
  await shot('transfer', () => page.evaluate(() => window.__game.deal(0, 'transfer', 88)), 'transfer');
  await shot('dot', () => page.evaluate(() => { window.__game.status(0, 'bleed'); window.__game.status(0, 'burn'); window.__game.status(0, 'poison'); }).then(() => page.waitForFunction(() => window.__game.nums.some((n: { kind: string }) => n.kind === 'poison'))), 'poison');
  await page.evaluate(() => { window.__game.game.frozen = false; });
  const w = await page.evaluate(() => window.__game.stats().ways);
  for (const k of ['direct', 'dot', 'pct', 'cost', 'transfer']) expect(w[k], k).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await ctx.close();
});
