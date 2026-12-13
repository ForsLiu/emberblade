import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 36: 新游戏 asks for a name (trimmed, six characters at most, 诺瓦 when empty); the result recap is 皮普's 3 to 5
// sentences from docs/STORY.md 结算模板, the name in the first; 再来 keeps the falls and the things forgotten.
const kill = (page: Page) => page.evaluate(() => {
  const E = window.__game;
  E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10);
});

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: name the hero, see it in the recap after a fall and 再来, and after a reload`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    await openGame(page);

    // the naming panel: title, 诺瓦 filled in, the small print, the button
    await press('#ovTitle button[data-act="new"]');
    await press('#rsCards [data-new]');
    await expect(page.locator('#ovName')).toHaveClass(/show/);
    await expect(page.locator('#nmTitle')).toHaveText('给自己起个名字');
    await expect(page.locator('#nmInput')).toHaveValue('诺瓦');
    await expect(page.locator('#nmHint')).toHaveText('最多六个字');
    await expect(page.locator('#nmOk')).toHaveText('就这个名字');
    // a phone keyboard takes the lower half: the box and the button stay in the upper half
    if (tap) await page.tap('#nmInput');
    for (const sel of ['#nmInput', '#nmOk']) {
      const b = (await page.locator(sel).boundingBox())!;
      expect(b.y + b.height, sel).toBeLessThan(vp.height * 0.5);
    }
    await page.screenshot({ path: `${SHOTS}/${tag}_name.png` });
    // spaces at either end go, past six characters is cut off; Enter in the box confirms like the button
    await page.fill('#nmInput', '  阿星闪闪亮亮啊 ');
    if (tap) await press('#nmOk'); else await page.press('#nmInput', 'Enter');
    await expect(page.locator('#ovClass')).toHaveClass(/show/);
    await press('#ovClass button[data-act="classOk"]');
    await expect(page.locator('#ovStory')).toHaveClass(/show/);
    expect(await page.evaluate(() => window.__game.state().name)).toBe('阿星闪闪亮亮');
    for (let n = 0; n < 3; n++) await press('#ovStory');

    // 黑泥洼: fall once in the boss room, 再来, then clear it
    await departTo(page, 0, tap);
    await page.evaluate(() => { const G = window.__game; G.room(99); });
    await page.waitForTimeout(300);
    await kill(page);
    await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
    const forgot = ((await page.locator('#oForgot').textContent()) ?? '').replace(/^这次你忘了：/, '').replace(/。$/, '');
    await press('#ovOver button[data-act="again"]');
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    // the boss is fought (a strong hero, auto-fight) so 老霍克 is lit
    await page.evaluate(() => { const G = window.__game; G.D.growth.slots.weapon.patk = [110, 0]; /* 550 × 0.2, BACKLOG 78 */ G.game.god = true; G.room(99); G.auto(true); });
    await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 90_000 }).toBe('result');
    await page.evaluate(() => window.__game.auto(false));
    await expect(page.locator('#ovResult')).toHaveClass(/show/);

    // the recap: first sentence with the name and this run's time, then the rest in order; the numbers are the stats
    const st = await page.evaluate(() => window.__game.stats());
    expect([st.falls, st.forgot]).toEqual([1, [forgot]]);
    const mmss = `${Math.floor(Math.floor(st.time) / 60)}:${String(Math.floor(st.time) % 60).padStart(2, '0')}`;
    await expect(page.locator('#rLine')).toHaveText(`阿星闪闪亮亮进入黑泥洼，${mmss}后归来。`);
    const more = await page.locator('#rRecap p:not(.learn)').allTextContents(); // 皮普's sentences only (the 学会：… line, BACKLOG 85, is panel text)
    expect(more.length).toBeGreaterThanOrEqual(2); expect(more.length).toBeLessThanOrEqual(4);
    expect(more[0]).toBe('点亮了老霍克。');
    expect(more).toContain(st.bossInterrupts > 0 ? `打断了老霍克${st.bossInterrupts}次。` : '一次也没打断。');
    expect(more).toContain(`陨落1次，忘了${forgot}。`);
    await expect(page.locator('#rSign')).toHaveText('——皮普 记');
    await expect(page.locator('#rStats')).toContainText('最高连击');
    await page.screenshot({ path: `${SHOTS}/${tag}_recap.png` });
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // the name is in the save: after a reload 继续 still uses it
    await page.reload();
    await expect(page.locator('#tCont')).toBeVisible();
    expect(await page.evaluate(() => [window.__game.state().name, window.__game.stored().name])).toEqual(['阿星闪闪亮亮', '阿星闪闪亮亮']);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
