import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pickMaster, SHOTS, VIEWPORTS, walkTo, branchOnBar, pressSkill } from './helpers';

// BACKLOG 49: 训练场「三位师父」(上). A save that cleared 灰烬林 with no master yet: 落星镇 shows the 训练场 button and 玛格
// says town.masters; the real button goes in. Real arrow keys walk up to 乌尔夫, 莫甘 and 凯瑟琳 in turn: each speaks the
// first time, one real Q (key on desktop, touch button in portrait) hits their post and they say why they came; trying
// 乌尔夫 shows 血怒 at 45% HP. BACKLOG 49b: before going in, 发条矿场 is locked with 先去训练场。. Real arrow keys walk into
// the door: the 拜师 panel; 再试试 steps back with nothing saved; walking in again, the real buttons pick (desktop 血刃,
// portrait 剑圣) and confirm; after the change of outfit the door leads to 落星镇, where 训练场 is gone and 发条矿场 open.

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
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 3, lv: 13, started: true, branch: null }); G.goto('town'); });

    // 落星镇: the 训练场 button and 玛格's line
    await expect(page.locator('#bTrain')).toBeVisible();
    await expect(page.locator('#bTrain')).toHaveText('训练场');
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.masters');
    // 发条矿场 waits for a master (BACKLOG 49b)
    if (touch) await page.tap('#ovTown button[data-act="depart"]'); else await page.click('#ovTown button[data-act="depart"]');
    const mine = page.locator('#dgList button[data-dg="3"]');
    await expect(mine).toBeDisabled(); await expect(mine).toHaveAttribute('data-lock', '先去训练场。');
    await expect(page.locator('#dgList button[data-dg="2"]')).toBeEnabled();
    await page.screenshot({ path: `${SHOTS}/${tag}_train_minelock.png` });
    if (touch) await page.tap('#ovSelect button[data-act="town"]'); else await page.click('#ovSelect button[data-act="town"]');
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
      const id = (await branchOnBar(page))!; // the lent branch's first skill, on the bar while near (BACKLOG 83)
      await pressSkill(page, id, touch);
      await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBe(id);
      await page.waitForTimeout(220);
      await page.screenshot({ path: `${SHOTS}/${tag}_train_${who}.png` });
      await expect.poll(() => page.evaluate(() => window.__game.save.flags.seen)).toContain(`m3.${who}.why`);
      await page.waitForTimeout(400);
    }

    // into the door with real arrow keys: the 拜师 panel; 再试试 steps back, nothing picked, nothing tried left in the save
    await page.keyboard.down('ArrowRight');
    await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 20_000 });
    await page.keyboard.up('ArrowRight');
    await expect(page.locator('#pkTitle')).toHaveText('拜师');
    await expect(page.locator('#pkCards .pcard')).toHaveCount(3);
    if (!touch) {
      // the mouse on a skill name shows the same skill info as the skill bar (BACKLOG 77)
      await page.hover('#pkCards [data-tip="requiem@rune"]'); // BACKLOG 85: the cards list only what the master teaches
      await expect.poll(() => page.evaluate(() => window.__game.tip.k)).toBe('requiem');
      await expect(page.locator('#skillTip')).toContainText('来源：拜师时莫甘教');
      await page.screenshot({ path: `${SHOTS}/${tag}_pick_tip.png` });
      await page.mouse.move(2, 2);
      await expect(page.locator('#skillTip')).toBeHidden();
    }
    await expect(page.locator('#pkCards button[data-pick="blood"]')).toHaveText('拜乌尔夫为师');
    await expect(page.locator('#pkCards .pcard[data-branch="saint"]')).toContainText('学会：裂空波');
    if (touch) await page.tap('#pkBack'); else await page.click('#pkBack');
    await expect(page.locator('#ovPick')).not.toHaveClass(/show/);
    expect((await train(page)).picking).toBe(false);
    expect(await page.evaluate(() => window.__game.save.branch)).toBeNull();
    expect(await page.evaluate(() => window.__game.stored().branch ?? null)).toBeNull();
    // 再想想 goes back to the panel; then pick for real
    await page.keyboard.down('ArrowRight');
    await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 20_000 });
    await page.keyboard.up('ArrowRight');
    if (touch) await page.tap('#pkCards button[data-pick="rune"]'); else await page.click('#pkCards button[data-pick="rune"]');
    if (touch) await page.tap('#pkNo'); else await page.click('#pkNo');
    await expect(page.locator('#ovPick')).toHaveClass(/show/);
    if (touch) await page.tap('#pkBack'); else await page.click('#pkBack');
    const pick = touch ? 'saint' : 'blood';
    await pickMaster(page, pick, touch, `${tag}_train`);
    expect(await train(page)).toBeNull();
    expect(await page.evaluate(() => window.__game.stored().branch)).toBe(pick);
    await expect(page.locator('#bTrain')).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.d3');
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
