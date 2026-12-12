import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 70: 蒂莉的糖摊 (出售, 回购) and the forge's 分解 tab, all with real clicks (or taps); the debug hook only lights
// 蒂莉 and 布鲁诺 and gives pieces.

const st = (page: Page) => page.evaluate(() => window.__game.state());
const sellBtn = (page: Page, i: number) => page.locator(`#shList button[data-sell="${i}"]`);

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: sell a piece and buy it back, sell every 普通, break a piece; 史诗 asks first`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await page.evaluate(() => window.__game.goto('town'));
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // closed until 蒂莉 is lit
    await expect(page.locator('#bShop')).toBeDisabled();
    await expect(page.locator('#townNote')).toContainText('糖摊还没开张。');

    const ix = await page.evaluate(() => {
      const G = window.__game; G.flags({ rescued: { tilly: true, bruno: true } }); G.level(20);
      const out = Object.fromEntries(['补丁皮裤', '旧毡帽', '巡夜者斗篷', '星屑戒指', '流星雨'].map((n) => [n, G.give(n)]));
      G.goto('town'); return out;
    });
    await expect(page.locator('#bShop')).toBeEnabled();
    await expect(page.locator('#townNote')).not.toContainText('糖摊还没开张。');
    await press(page, '#bShop', tap);
    await expect(page.locator('#ovShop')).toHaveClass(/show/);
    await expect(page.locator('#shTitle')).toHaveText('蒂莉的糖摊');
    await expect(page.locator('#shLine')).toHaveText('旧东西我都收。反悔了，原价买回去。');
    for (const sel of ['#shTitle', '#ovShop button[data-act="town"]']) {
      const r = (await page.locator(sel).boundingBox())!;
      expect(r.y, `${sel} top`).toBeGreaterThanOrEqual(0);
      expect(r.y + r.height, `${sel} bottom`).toBeLessThanOrEqual(vp.height);
    }
    // the worn weapon is listed but cannot be sold
    await expect(sellBtn(page, 0)).toBeDisabled();
    await expect(sellBtn(page, ix['巡夜者斗篷'])).toHaveText('卖 60 金币');
    await page.screenshot({ path: `${SHOTS}/${tag}_shop70_sell.png` });
    for (const sel of ['#shTitle', '#shAll', '#ovShop button[data-act="town"]']) {
      const ok = await page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && !!t && (t === e || e.contains(t)); });
      expect(ok, `${sel} on screen and on top`).toBe(true);
    }

    // sell 巡夜者斗篷, then buy it back: gold and bag as before
    const s0 = await st(page);
    await press(page, `#shList button[data-sell="${ix['巡夜者斗篷']}"]`, tap);
    const s1 = await st(page);
    expect(s1.gold).toBe(s0.gold + 60);
    expect(s1.bag.length).toBe(s0.bag.length - 1);
    await press(page, '#shTabBack', tap);
    await expect(page.locator('#shBuy button[data-buy="0"]')).toHaveText('买回 60 金币');
    await expect(page.locator('#shRecent')).toHaveText('最近 1 件');
    await page.screenshot({ path: `${SHOTS}/${tag}_shop70_back.png` });
    await press(page, '#shBuy button[data-buy="0"]', tap);
    const s2 = await st(page);
    expect([s2.gold, s2.bag, s2.worn]).toEqual([s0.gold, s0.bag, s0.worn]);
    await expect(page.locator('#shBuy li.none')).toHaveText('还没有。');

    // filter 普通 and sell them all: two go (the worn weapon stays)
    await press(page, '#shTabSell', tap);
    await page.locator('#shTools select[data-f="tier"]').selectOption('0');
    await expect(page.locator('#shAll')).toHaveText('卖掉筛出来的 2 件');
    await press(page, '#shAll', tap);
    const s3 = await st(page);
    expect(s3.gold).toBe(s0.gold + 40);
    expect(s3.bag.length).toBe(s0.bag.length - 2);
    expect(s3.buyback.length).toBe(2);
    await expect(page.locator('#shAll')).toBeDisabled();
    await press(page, '#ovShop button[data-act="town"]', tap);

    // the forge's 分解 tab: 流星雨 asks first, 留着 keeps it; 巡夜者斗篷 breaks into 精铁 ×2
    await press(page, '#bForgePanel', tap);
    await expect(page.locator('#ovForge')).toHaveClass(/show/);
    await press(page, '#fTabSmash', tap);
    await expect(page.locator('#smLine')).toHaveText('拆了也是好料。一锤就拆开！');
    await expect(page.locator('#smMats .mat')).toHaveCount(5);
    await expect(page.locator('#smAll')).toHaveText('拆掉筛出来的 2 件');
    await page.screenshot({ path: `${SHOTS}/${tag}_smash70.png` });
    for (const sel of ['#smAll', '#ovForge button[data-act="town"]']) {
      const ok = await page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && !!t && (t === e || e.contains(t)); });
      expect(ok, `${sel} on screen and on top`).toBe(true);
    }
    const epic = (await st(page)).bag.indexOf(await page.evaluate(() => window.__game.D.equipment.findIndex((e: { name: string }) => e.name === '流星雨')));
    await expect(page.locator(`#smList button[data-smash="${epic}"]`)).toHaveText('拆成 星砂 ×5');
    await press(page, `#smList button[data-smash="${epic}"]`, tap);
    await expect(page.locator('#smAsk')).toBeVisible();
    await expect(page.locator('#smAskT')).toHaveText('这是史诗。真拆？');
    await page.screenshot({ path: `${SHOTS}/${tag}_smash70_ask.png` });
    // nothing covers the confirm buttons or 返回, and all are on screen
    for (const sel of ['#smYes', '#smNo', '#ovForge button[data-act="town"]', '#fTitle']) {
      const ok = await page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && !!t && (t === e || e.contains(t)); });
      expect(ok, `${sel} on screen and on top`).toBe(true);
    }
    await press(page, '#smNo', tap);
    await expect(page.locator('#smAsk')).toBeHidden();
    expect((await st(page)).mats).toEqual([0, 0, 0, 0, 0]);
    const cloak = (await st(page)).bag.indexOf(await page.evaluate(() => window.__game.D.equipment.findIndex((e: { name: string }) => e.name === '巡夜者斗篷')));
    await expect(page.locator(`#smList button[data-smash="${cloak}"]`)).toHaveText('拆成 精铁 ×2');
    await press(page, `#smList button[data-smash="${cloak}"]`, tap);
    const s4 = await st(page);
    expect(s4.mats).toEqual([0, 2, 0, 0, 0]);
    expect(s4.bag.length).toBe(s3.bag.length - 1);
    await expect(page.locator('#smMats [data-mat="1"]')).toHaveText('精铁 ×2');
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
