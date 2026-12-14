import { test, expect } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, wearFromBag } from './helpers';

// BACKLOG 105: chapter two's pieces (Lv25–40) go through the equipment panel and 蒂莉的糖摊 like chapter one's: listed with
// their names and levels, worn by a real tap, sold at the price by level. The debug hook only gives pieces and a level.
const PIECES = ['阶晶钢大剑', '龙脊的牙坠', '星塔的星图坠', '狱卒的钥匙环', '关城的哨牌', '时砂钢戒指', '白钢手镯', '青钢链坠'];

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: chapter two pieces in the equipment panel and the 糖摊`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await page.evaluate(() => window.__game.goto('town'));
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const ix: Record<string, number> = await page.evaluate((names) => {
      const G = window.__game; G.flags({ rescued: { tilly: true, bruno: true } }); G.level(40);
      const out = Object.fromEntries(names.map((n) => [n, G.give(n)])); G.goto('town'); return out;
    }, PIECES);
    for (const n of PIECES) expect(ix[n], n).toBeGreaterThanOrEqual(0);

    // equipment panel: every piece listed with its name, none dark at Lv40; wear the Lv40 稀有 sword
    await press(page, '#ovTown button[data-act="equip"]', tap);
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    for (const n of PIECES) {
      const row = page.locator(`#eqBag button[data-bag="${ix[n]}"]`);
      await expect(row).toContainText(n);
      await expect(row).not.toHaveClass(/low/);
    }
    const atk0: number = await page.evaluate(() => window.__game.state().atk);
    await wearFromBag(page, ix['阶晶钢大剑'], tap);
    const s = await page.evaluate(() => window.__game.state());
    expect(s.worn.weapon).toBe(ix['阶晶钢大剑']);
    expect(s.atk).toBeGreaterThan(atk0);
    await page.screenshot({ path: `${SHOTS}/${tag}_105_equip.png` });
    await press(page, '#ovEquip button[data-act="panelBack"]', tap);

    // 糖摊: the Lv40 高级 necklace sells for 30 × 9 = 270
    await press(page, '#bShop', tap);
    await expect(page.locator('#ovShop')).toHaveClass(/show/);
    await page.locator('#shTools select[data-f="tier"]').selectOption('-1');
    await expect(page.locator(`#shList button[data-sell="${ix['龙脊的牙坠']}"]`)).toHaveText('卖 270 金币');
    await page.screenshot({ path: `${SHOTS}/${tag}_105_shop.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
