import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 49: 训练场「三位师父」(上). A save that cleared 灰烬林 with no master yet: 落星镇 shows the 训练场 button and 玛格
// says town.masters; the real button goes in. Real arrow keys walk up to 乌尔夫, 莫甘 and 凯瑟琳 in turn: each speaks the
// first time, one real Q (key on desktop, touch button in portrait) hits their post and they say why they came; trying
// 乌尔夫 shows 血怒 at 45% HP. Then real arrow keys walk into the door on the right, back to 落星镇, with no branch saved.

const MASTERS = [['ulf', 'blood'], ['morgan', 'rune'], ['katherine', 'saint']] as const;
const train = (page: Page) => page.evaluate(() => window.__game.state().train);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 训练场 — the button, three masters tried with real keys, out through the door`, async ({ browser }) => {
    const touch = tag === 'p';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./');
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await page.waitForFunction(() => !!window.__game);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 3, started: true, branch: null }); G.goto('town'); });

    // 落星镇: the 训练场 button and 玛格's line
    await expect(page.locator('#bTrain')).toBeVisible();
    await expect(page.locator('#bTrain')).toHaveText('训练场');
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.masters');
    if (touch) await page.tap('#bTrain'); else await page.click('#bTrain');
    await expect.poll(async () => !!(await train(page))).toBe(true);
    expect(await page.evaluate(() => window.__game.game.banner?.text)).toBe('训练场');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_train_yard.png` });

    for (const [who, branch] of MASTERS) {
      const t = await train(page), m = t.masters.find((x: { who: string }) => x.who === who), post = t.posts.find((p: { x: number }) => p.x > m.x);
      await walkTo(page, m.x + 10, post.y);
      await expect.poll(async () => (await train(page)).near).toBe(who);
      expect((await train(page)).branch).toBe(branch);
      await expect.poll(() => page.evaluate(() => window.__game.game.talk.map((b: { key: string }) => b.key))).toContain(`m3.${who}`);
      if (who === 'ulf') expect(await page.evaluate(() => window.__game.state().rage)).toBe(1);
      await page.evaluate(() => { window.__game.hero.face = 1; });
      if (touch) await page.locator('[data-a="Q"]').tap(); else await page.keyboard.press('KeyQ');
      await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBe('Q');
      await page.waitForTimeout(220);
      await page.screenshot({ path: `${SHOTS}/${tag}_train_${who}.png` });
      await expect.poll(() => page.evaluate(() => window.__game.save.flags.seen)).toContain(`m3.${who}.why`);
      await page.waitForTimeout(400);
    }

    // out through the door with real arrow keys: back to 落星镇, nothing picked, nothing tried left in the save
    await page.keyboard.down('ArrowRight');
    await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 });
    await page.keyboard.up('ArrowRight');
    expect(await train(page)).toBeNull();
    expect(await page.evaluate(() => window.__game.save.branch)).toBeNull();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ember-trial-save') ?? '{}').branch ?? null)).toBeNull();
    await expect(page.locator('#bTrain')).toBeVisible(); // still no master: the button stays until 49b's pick
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
