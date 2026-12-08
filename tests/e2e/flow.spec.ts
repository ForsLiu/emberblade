import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 06: every scene is reached by clicking real buttons, title → … → credits → title.
// The fights themselves are skipped with the debug hook (jump to the boss room, clear it, auto-walk through the door).

async function clearRoom(page: Page): Promise<void> {
  await page.evaluate(() => { const G = window.__game; G.room(99); G.wave(99); G.auto(true); });
  await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 20_000 }).toBe('result');
  await page.evaluate(() => window.__game.auto(false));
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
}

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: title → intro → 落星镇 → dungeon → result → ending → credits → title`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    await openGame(page);

    // 新游戏 plays the three opening lines, one per click
    await press('#ovTitle button[data-act="new"]');
    const intro = ['天上的星星，一直替我们挡着长夜。', '十二年前，一百颗星星坠落了。天上留下了一百个洞。', '有一颗星没有摔碎，变成了一个孩子。那个孩子就是你。'];
    for (const line of intro) {
      await expect(page.locator('#sLine')).toHaveText(line);
      if (line === intro[0]) await page.screenshot({ path: `${SHOTS}/${tag}_intro.png` });
      await press('#ovStory');
    }

    // 落星镇 → 出发 → the three dungeons
    await expect(page.locator('#townName')).toHaveText('落星镇');
    await page.screenshot({ path: `${SHOTS}/${tag}_town.png` });
    await press('#ovTown button[data-act="depart"]');
    await expect(page.locator('#dgList button')).toHaveText(['黑泥洼', '旧矿坑', '灰烬林']);
    await page.screenshot({ path: `${SHOTS}/${tag}_select.png` });
    await press('#ovSelect button[data-act="town"]');
    await departTo(page, 0, tap);
    expect(await page.evaluate(() => window.__game.state().dungeon)).toBe(0);

    // result of the first dungeon goes back to town
    await clearRoom(page);
    await expect(page.locator('#rTitle')).toHaveText('结算');
    await expect(page.locator('#rLine')).toHaveText(/^诺瓦进入黑泥洼，\d+:\d\d后归来。$/);
    await expect(page.locator('#rSign')).toHaveText('——皮普 记');
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await page.screenshot({ path: `${SHOTS}/${tag}_result.png` });
    await press('#rNext');

    // the last dungeon's result leads to the ending and the credits
    await departTo(page, 2, tap);
    await clearRoom(page);
    await expect(page.locator('#rLine')).toContainText('灰烬林');
    await expect(page.locator('#rNext')).toHaveText('继续');
    await press('#rNext');
    for (let i = 0; i < 4; i++) {
      await expect(page.locator('#ovStory')).toHaveClass(/show/);
      if (i === 0) { await expect(page.locator('#sLine')).toContainText('哈罗德'); await page.screenshot({ path: `${SHOTS}/${tag}_ending.png` }); }
      if (i === 3) await expect(page.locator('#sLine')).toHaveText('第一章《落星边境》· 未完');
      await press('#ovStory');
    }
    await expect(page.locator('#crTitle')).toHaveText('制作人员名单');
    await expect(page.locator('#crList')).toContainText('监制 Fors');
    await expect(page.locator('#crList')).toContainText('设计、程序、美术、测试 Claude');
    await page.screenshot({ path: `${SHOTS}/${tag}_credits.png` });
    await press('#ovCredits button[data-act="title"]');
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await expect(page.locator('#tLogo')).toHaveText('坠星');
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('keyboard: Enter / Space go through the menus', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await openGame(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('#ovStory')).toHaveClass(/show/);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Space');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#ovSelect')).toHaveClass(/show/);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__game.state())).toMatchObject({ mode: 'play', dungeon: 0 });
  expect(errors).toEqual([]);
  await ctx.close();
});
