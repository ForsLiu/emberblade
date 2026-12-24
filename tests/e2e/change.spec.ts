import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, pickMaster, SHOTS, VIEWPORTS, pressSkill } from './helpers';

// BACKLOG 79: the test stage, with ?dev since BACKLOG 191 (without it: release191.spec.ts): 落星镇 shows 修炼场 and 转职. A save that cleared 灰烬林
// picks 血刃 in the 训练场 with the real buttons (the confirm now says the test-stage line); back in 落星镇 the 修炼场
// button is still there. The real 转职 button opens four cards; 换成灵阵师 changes at once and the note says what was
// learned; the real 修炼场 button goes in and a real Q (key, or the touch button) puts down a 冰魂阵. After a reload
// (继续) the hero is still 灵阵师; 换回没转职 goes back to the plain 剑士.

const press = (page: Page, sel: string, tap: boolean) => (tap ? page.tap(sel) : page.click(sel));

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 转职 any time in the test stage`, async ({ browser }) => {
    test.setTimeout(120_000);
    const tap = tag !== 'd';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: tap ? 3 : 1, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await openGame(page, '?dev');
    await page.evaluate(() => { localStorage.clear(); const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, started: true, branch: null, name: '阿星' }); G.goto('town'); }); // 拜师 needs 黄铜大厅 and Lv 20 (BACKLOG 89)
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect(page.locator('#ovTown button[data-act="dojo"]')).toBeVisible();
    await expect(page.locator('#ovTown button[data-act="dojo"]')).toHaveText('修炼场');
    await expect(page.locator('#bChange')).toBeVisible();
    await expect(page.locator('#bChange')).toHaveText('转职');
    await page.screenshot({ path: `${SHOTS}/${tag}_change_town.png` });

    // the 训练场 is still the story's first change of class
    await press(page, '#bTrain', tap);
    await pickMaster(page, 'blood', tap);
    await expect(page.locator('#bTrain')).toBeHidden();
    await expect(page.locator('#ovTown button[data-act="dojo"]')).toBeVisible();

    // 转职: four cards, the current one greyed out
    await press(page, '#bChange', tap);
    await expect(page.locator('#ovChange')).toHaveClass(/show/);
    await expect(page.locator('#chTitle')).toHaveText('转职');
    await expect(page.locator('#chLine')).toHaveText('测试阶段：随时可以换，不看等级和次数。');
    await expect(page.locator('#chCards .pcard')).toHaveCount(4);
    await expect(page.locator('#chCards button[data-change="blood"]')).toBeDisabled();
    await expect(page.locator('#chCards button[data-change="blood"]')).toHaveText('现在是这一派');
    await expect(page.locator('#chCards button[data-change="rune"]')).toHaveText('换成灵阵师');
    await expect(page.locator('#chCards button[data-change=""]')).toHaveText('换回没转职');
    await expect(page.locator('#ovChange button[data-act="town"]')).toBeInViewport();
    await page.screenshot({ path: `${SHOTS}/${tag}_change_panel.png` });
    if (!tap) {
      // BACKLOG 80: skill names on different cards show their info at one place beside the panel, top edges lined up
      const spots: string[] = [];
      for (const sel of ['#chCards [data-tip="possess@rune"]', '#chCards [data-tip="swap@saint"]']) { // the master's skill (BACKLOG 85; 换剑 since BACKLOG 92)
        await page.hover(sel);
        await expect.poll(() => page.evaluate(() => window.__game.tip.b)).toBe(sel.includes('rune') ? 'rune' : 'saint');
        const q = await page.evaluate(() => { const b = window.__game.tip.box, p = document.querySelector('#ovChange .panel')!.getBoundingClientRect(); return { b, top: p.top }; });
        expect(q.b.y).toBeCloseTo(Math.max(6, q.top), 0);
        spots.push(q.b.x + ',' + q.b.y);
      }
      expect(new Set(spots).size).toBe(1);
      await page.screenshot({ path: `${SHOTS}/${tag}_change_tip.png` });
      await page.mouse.move(2, 2);
      await expect(page.locator('#skillTip')).toBeHidden();
    }
    await press(page, '#chCards button[data-change="rune"]', tap);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('rune');
    await expect(page.locator('#townNote')).toHaveText("学会：降灵"); // BACKLOG 85: only what the master teaches (冰魂阵 is the level's); BACKLOG 91: 降灵
    await page.screenshot({ path: `${SHOTS}/${tag}_change_done.png` });

    // the 修炼场: 冰魂阵 on the bar (整理 after the change, BACKLOG 83)
    await press(page, '#ovTown button[data-act="dojo"]', tap);
    await expect.poll(() => page.evaluate(() => window.__game.state().dojo?.from)).toBe('town');
    await page.waitForTimeout(300);
    await pressSkill(page, 'iceCircle', tap);
    await expect.poll(() => page.evaluate(() => window.__game.state().circles.length), { timeout: 5_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_change_dojo_rune.png` });

    // a reload: still 灵阵师
    await openGame(page, '?dev');
    await press(page, '#tCont', tap);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await page.evaluate(() => window.__game.save.branch)).toBe('rune');

    // back to 没转职
    await press(page, '#bChange', tap);
    await press(page, '#chCards button[data-change=""]', tap);
    await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe(null);
    await expect(page.locator('#townNote')).not.toContainText('学会'); // 没转职 learns nothing: no line
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
