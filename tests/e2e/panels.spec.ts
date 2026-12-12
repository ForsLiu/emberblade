import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, press, SHOTS, VIEWPORTS, wearFromBag } from './helpers';

// BACKLOG 82: in a dungeon, I (touch: 暂停 → 装备) opens the equipment panel with the game paused; wearing gloves there
// changes the stats at once and the fight goes on after closing. K (touch: 暂停 → 技能) opens the skill panel; the mouse on
// a skill name (touch: a long press) shows its info. 落星镇 has a 技能 button too.

/** Touch: the pause button (portrait folds the tools into 菜单). */
async function pause(page: Page, tag: string): Promise<void> {
  if (tag === 'p') await page.tap('#bMenu');
  await page.tap('#tools button[data-act="pause"]');
}
const g = (page: Page) => page.evaluate(() => { const G = window.__game; return { mode: G.game.mode, time: G.game.atime, scene: G.state().scene, stats: G.state().stats }; });

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: in a dungeon, I / K (or the pause menu) open 装备 and 技能 with the game paused; gloves worn there count at once`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await enterDungeon(page, 0, tap);
    const gloves = await page.evaluate(() => window.__game.give('粗布手套'));

    // 装备: I on the keyboard, 暂停 → 装备 on touch; the game stops meanwhile
    if (tap) {
      await pause(page, tag);
      await expect(page.locator('#ovPause')).toHaveClass(/show/);
      await page.screenshot({ path: `${SHOTS}/${tag}_panels_pause.png` });
      await press(page, '#ovPause button[data-act="equip"]', tap);
    } else await page.keyboard.press('i');
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    const s0 = await g(page);
    expect(s0.mode).toBe('pause');
    await page.waitForTimeout(300); // the clock must not move while the panel is open
    expect((await g(page)).time).toBe(s0.time);
    await wearFromBag(page, gloves, tap);
    const s1 = await g(page);
    expect(s1.stats).not.toEqual(s0.stats);
    await expect(page.locator('#eqStats')).toContainText(`物理防御 ${Math.round(s1.stats.pdef)}`);
    if (tap) await expect(page.locator('#eqClose')).toBeHidden();
    else {
      await expect(page.locator('#eqClose')).toHaveText('再按 I 或 Esc 关上。');
      await page.selectOption('#eqFilter', 'all'); // after using the filter, I still closes the panel
    }
    await page.screenshot({ path: `${SHOTS}/${tag}_panels_equip.png` });
    // close: I again (desktop) or 返回 → the pause menu → 继续 (touch); the fight goes on with the new stats
    if (tap) {
      await press(page, '#ovEquip button[data-act="panelBack"]', tap);
      await expect(page.locator('#ovPause')).toHaveClass(/show/);
      await press(page, '#ovPause button[data-act="resume"]', tap);
    } else await page.keyboard.press('i');
    await expect.poll(() => g(page).then((s) => s.mode)).toBe('play');
    expect((await g(page)).scene).toBeNull();
    expect((await g(page)).stats).toEqual(s1.stats);
    await expect.poll(() => g(page).then((s) => s.time)).toBeGreaterThan(s1.time + 0.2);

    // 技能: K, or 暂停 → 技能; the skills the hero has now and the four fixed-key moves
    if (tap) { await pause(page, tag); await press(page, '#ovPause button[data-act="skills"]', tap); }
    else await page.keyboard.press('k');
    await expect(page.locator('#ovSkills')).toHaveClass(/show/);
    expect((await g(page)).mode).toBe('pause');
    // the panel fits without scrolling: title and 返回 on screen (the lists scroll inside)
    for (const sel of ['#skTitle', '#ovSkills button[data-act="panelBack"]']) {
      const r = (await page.locator(sel).boundingBox())!;
      expect(r.y, `${sel} top`).toBeGreaterThanOrEqual(0);
      expect(r.y + r.height, `${sel} bottom`).toBeLessThanOrEqual(vp.height);
    }
    // desktop: a line beside 返回 says how to close it; touch has none
    if (tap) await expect(page.locator('#skClose')).toBeHidden();
    else await expect(page.locator('#skClose')).toHaveText('再按 K 或 Esc 关上。');
    const names = page.locator('#skList [data-tip]');
    await expect.poll(() => names.count()).toBeGreaterThanOrEqual(2);
    await expect(page.locator('#skFixed li')).toHaveCount(4);
    const k = (await names.first().getAttribute('data-tip'))!;
    if (tap) { // a long press on the name
      await names.first().dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true });
    } else await names.first().hover();
    await expect.poll(() => page.evaluate(() => window.__game.tip.k)).toBe(k);
    await expect(page.locator('#skillTip')).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/${tag}_panels_skills.png` });
    if (tap) {
      await names.first().dispatchEvent('pointerup', { pointerType: 'touch' });
      await press(page, '#ovSkills button[data-act="panelBack"]', tap);
      await expect(page.locator('#ovPause')).toHaveClass(/show/);
      await press(page, '#ovPause button[data-act="resume"]', tap);
    } else {
      await page.mouse.move(2, 2);
      await page.keyboard.press('Escape'); // Esc closes it too
    }
    await expect.poll(() => g(page).then((s) => s.mode)).toBe('play');
    await expect(page.locator('#skillTip')).toBeHidden();
    // K is not a jump any more: pressing it in the fight opens the panel, the hero stays on the ground
    if (!tap) {
      await page.keyboard.press('k');
      await expect(page.locator('#ovSkills')).toHaveClass(/show/);
      expect(await page.evaluate(() => window.__game.state().hero.z ?? 0)).toBe(0);
      await page.keyboard.press('k');
      await expect.poll(() => g(page).then((s) => s.mode)).toBe('play');
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('d: 落星镇 has 技能 next to 装备; I and K open the panels there and 返回 goes back to 落星镇', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await page.evaluate(() => window.__game.goto('town'));
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.click('#ovTown button[data-act="skills"]');
  await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  await page.screenshot({ path: `${SHOTS}/d_panels_town_skills.png` });
  await page.click('#ovSkills button[data-act="panelBack"]');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.keyboard.press('i');
  await expect(page.locator('#ovEquip')).toHaveClass(/show/);
  await page.keyboard.press('k'); // switches to the other panel
  await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  expect(await page.evaluate(() => window.__game.game.mode)).toBe('title');
  expect(errors).toEqual([]);
  await ctx.close();
});
