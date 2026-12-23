import { test, expect } from '@playwright/test';
import { collectErrors, fastFights, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 190 (SPEC M7 验收·影子和时长): a new character's play time in 皮普的本子, on three screens: it runs in 落星镇, is kept over
// a reload without anything else being saved, stands still in the 修炼场, for the auto-fighter and on the title; after the first
// ending the line is the other one; a character from before has none.
for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: the play time runs only while played, and 皮普's book tells it`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page), stored = () => page.evaluate(() => (window.__game.stored() as { time: number | null }).time), act = (p: string, a: string) => press(page, `#${p} button[data-act="${a}"]`, mobile);
    const title = async () => { await act('ovTown', 'title'); await expect(page.locator('#ovTitle')).toHaveClass(/show/); };
    const line = async (t: string | RegExp, shot: string) => { await act('ovTown', 'book'); await expect(page.locator('#bkTime')).toHaveText(t); await expect(page.locator('#bkTime')).toBeVisible(); await page.screenshot({ path: `${SHOTS}/${tag}_190_${shot}.png` }); await act('ovBook', 'town'); };
    await openGame(page);
    await press(page, '#tNew', mobile); await press(page, '#rsCards [data-new]', mobile); await act('ovName', 'nameOk'); await act('ovClass', 'classOk');
    for (let n = 0; n < 3; n++) await press(page, '#ovStory', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await stored()).toBe(0);

    // two seconds in 落星镇 and more, kept as the page goes away
    await page.waitForTimeout(2300); await page.reload(); await page.waitForFunction(() => !!window.__game);
    await press(page, '#tCont', mobile); const t0 = (await stored())!; expect(t0).toBeGreaterThanOrEqual(2); expect(t0).toBeLessThan(30);
    await line('你一共走了1 分。', 'book');

    // the title: the time so far goes in, then it stands still: what is added after is no more than the clock ran without the wait
    await title(); const t1 = (await stored())!; await page.waitForTimeout(1500); const c1 = Date.now();
    await press(page, '#tCont', mobile); await title(); const t2 = (await stored())!; expect(t2 - t1).toBeLessThanOrEqual((Date.now() - c1) / 1000 + 1);
    // the 修炼场 (from 落星镇) and the auto-fighter do not count
    const c2 = Date.now(); await press(page, '#tCont', mobile); const s0 = await page.evaluate(() => localStorage.getItem('ember-trial-roster'));
    await act('ovTown', 'dojo'); await expect.poll(() => page.evaluate(() => !!window.__game.game.dojo)).toBe(true); await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__game.goto('town'); }); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await page.evaluate(() => localStorage.getItem('ember-trial-roster'))).toBe(s0);
    await page.evaluate(() => window.__game.auto(true)); await fastFights(page); await page.waitForTimeout(1500); await page.evaluate(() => window.__game.auto(false));
    await title(); expect((await stored())! - t2).toBeLessThanOrEqual((Date.now() - c2) / 1000 - 3 + 1); // the two waits are not in it

    // hours, the first ending, and one from before
    await press(page, '#tCont', mobile); await page.evaluate(() => { window.__game.save.time = 3 * 3600 + 12 * 60 + 5; }); await line('你一共走了3 小时 12 分。', 'hours');
    await page.evaluate(() => { window.__game.save.timeEnd = 48 * 60; }); await line('头一回走到头，用了48 分。', 'end');
    await page.evaluate(() => { Object.assign(window.__game.save, { time: null, timeEnd: null }); }); await act('ovTown', 'book'); await expect(page.locator('#bkTime')).toBeHidden();
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
