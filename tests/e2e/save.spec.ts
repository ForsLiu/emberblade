import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 12: the game saves itself; after a reload 继续 brings back unlocks, gold, bag, worn gear and forge levels;
// 新游戏 asks before overwriting the save.
const snap = (page: Page) => page.evaluate(() => { const s = window.__game.state(); return { cleared: window.__game.save.cleared, gold: s.gold, bag: s.bag, lvs: s.lvs, worn: s.worn }; });

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: reload mid-game, 继续 keeps the progress; 新游戏 asks before overwriting`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    await openGame(page);
    // no save yet: no 继续, and 新游戏 goes straight to naming, then the opening lines
    await expect(page.locator('#tCont')).toBeHidden();
    await press('#ovTitle button[data-act="new"]');
    await press('#ovName button[data-act="nameOk"]');
    await press('#ovClass button[data-act="classOk"]');
    await expect(page.locator('#ovStory')).toHaveClass(/show/);
    for (let n = 0; n < 3; n++) await press('#ovStory');

    // clear 黑泥洼, wear a dropped piece, forge once
    await departTo(page, 0, tap);
    const atk0 = await page.evaluate(() => window.__game.D.hero.atk);
    await page.evaluate(() => { const G = window.__game; G.D.hero.atk = 420; G.auto(true); });
    await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 120_000, intervals: [500] }).toBe('result');
    // back to the shipped attack so 落星镇 shows the same numbers after the reload
    await page.evaluate((a) => { window.__game.auto(false); window.__game.D.hero.atk = a; }, atk0);
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press('#ovTown button[data-act="equip"]');
    await press('#eqBag button[data-bag]:not([disabled])');
    await page.evaluate(() => window.__game.flags({ rescued: { bruno: true } })); // forge open (BACKLOG 26)
    await press('#ovEquip button[data-act="town"]');
    await page.evaluate(() => window.__game.addGold(500));
    await press('#ovTown button[data-act="forgePanel"]');
    await press('#bForge');
    await press('#ovForge button[data-act="town"]');
    const before = await snap(page);
    expect(before.cleared).toBe(1);
    expect(before.bag.length).toBeGreaterThan(1);
    expect(before.worn).not.toEqual({ weapon: 0, armor: -1, trinket: -1 });
    const townText = await page.locator('#townMeta').textContent();

    // reload: 继续 is shown and highlighted, and brings everything back
    await page.reload();
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await expect(page.locator('#tCont')).toBeVisible();
    await expect(page.locator('#tCont')).toHaveText('继续');
    await expect(page.locator('#tCont')).toHaveClass(/pri/);
    await page.screenshot({ path: `${SHOTS}/${tag}_title_continue.png` });
    await press('#tCont');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect(page.locator('#townMeta')).toHaveText(townText!);
    expect(await snap(page)).toEqual(before);
    await press('#ovTown button[data-act="depart"]');
    await expect(page.locator('#dgList button[data-dg="1"]')).toBeEnabled();
    await expect(page.locator('#dgList button[data-dg="2"]')).toBeDisabled();
    await press('#ovSelect button[data-act="town"]');

    // 新游戏 with a save: confirm; 返回 keeps the save
    await press('#ovTown button[data-act="title"]');
    await press('#ovTitle button[data-act="new"]');
    await expect(page.locator('#ovConfirm')).toHaveClass(/show/);
    await expect(page.locator('#cfText')).toHaveText('已经有一份存档。开始新游戏会把它覆盖掉。');
    await page.screenshot({ path: `${SHOTS}/${tag}_confirm_new.png` });
    await press('#ovConfirm button[data-act="title"]');
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    expect(await snap(page)).toEqual(before);

    // 覆盖并开始: a fresh save, opening lines, then 落星镇 with nothing but 守灯人的旧剑
    await press('#ovTitle button[data-act="new"]');
    await press('#ovConfirm button[data-act="newYes"]');
    await press('#ovName button[data-act="nameOk"]');
    await press('#ovClass button[data-act="classOk"]');
    await expect(page.locator('#ovStory')).toHaveClass(/show/);
    for (let n = 0; n < 3; n++) await press('#ovStory');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await snap(page)).toEqual({ cleared: 0, gold: 0, bag: [0], lvs: [0], worn: { weapon: 0, armor: -1, trinket: -1 } });
    await page.reload();
    await expect(page.locator('#tCont')).toBeVisible();
    expect(await snap(page)).toEqual({ cleared: 0, gold: 0, bag: [0], lvs: [0], worn: { weapon: 0, armor: -1, trinket: -1 } });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
