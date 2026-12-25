import { test, expect } from '@playwright/test';
import { collectErrors, enterDungeon, fastFights, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 08: equipment picked up goes into the bag; the result screen lists this run's equipment and gold,
// and the list matches how much the bag grew.
for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: result lists the equipment picked up and the bag grows by the same pieces`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page); await fastFights(page); // only the auto-fighter's 黑泥洼 (BACKLOG 184)
    const before: number[] = await page.evaluate(() => window.__game.state().bag);
    expect(before).toEqual([0]);
    await enterDungeon(page, 0, tap);
    await page.evaluate(() => { const G = window.__game; G.D.growth.slots.weapon.patk = [80, 0]; /* 400 × 0.2, BACKLOG 78 */ G.auto(true); });
    await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 120_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => window.__game.auto(false));
    await expect(page.locator('#ovResult')).toHaveClass(/show/);

    const s = await page.evaluate(() => { const G = window.__game, st = G.state(); return { bag: st.bag, loot: st.loot, names: G.D.equipment.map((e: any) => e.name), tiers: G.D.equipment.map((e: any) => e.tier), gold: G.game.stats.gold }; });
    expect(s.loot.length, 'the boss always drops one').toBeGreaterThanOrEqual(1);
    expect(s.bag).toEqual([...before, ...s.loot]);
    await expect(page.locator('#rLootTitle')).toHaveText('本次获得的装备');
    const items = page.locator('#rLoot li');
    await expect(items).toHaveCount(s.loot.length);
    const best = [...s.loot].sort((a, b) => s.tiers[b] - s.tiers[a]); // the best grade first (BACKLOG 227)
    for (let i = 0; i < best.length; i++) await expect(items.nth(i)).toContainText(s.names[best[i]]);
    await expect(page.locator('#rStats')).toContainText(`获得金币${s.gold}`);
    await page.screenshot({ path: `${SHOTS}/${tag}_result_loot.png` });

    // back in 落星镇 the bag still holds it all
    await (tap ? page.tap('#rNext') : page.click('#rNext'));
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await page.evaluate(() => window.__game.save.bag.length)).toBe(s.bag.length);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
