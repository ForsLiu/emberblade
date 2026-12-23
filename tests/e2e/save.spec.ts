import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, fastFights, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 12 and 60: the game saves itself, one save per character. Two characters (one 血刃, one 灵阵师) each clear a
// dungeon and wear what dropped; switching between them on 选择角色 brings back each one's own progress and gear; after a
// reload 继续 goes to the last one played; deleting one asks first and leaves the other as it was.
const snap = (page: Page) => page.evaluate(() => { const s = window.__game.state(); return { name: window.__game.save.name, branch: window.__game.save.branch, cleared: window.__game.save.cleared, gold: s.gold, bag: s.bag, lvs: s.lvs, worn: s.worn }; });

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: two characters keep their own progress; 继续 goes to the last one; deleting one keeps the other`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    const card = (i: number) => page.locator(`#rsCards [data-slot="${i}"]`);

    /** 选择角色 → 新建角色 (first empty card) → name → 剑士 → opening lines → 落星镇 → branch `b` → clear 黑泥洼, wear a drop. */
    async function makeCharacter(name: string, b: 'blood' | 'rune'): Promise<Awaited<ReturnType<typeof snap>>> {
      await press('#ovTitle button[data-act="new"]');
      await expect(page.locator('#ovRoster')).toHaveClass(/show/);
      await press('#rsCards [data-new]');
      await page.locator('#nmInput').fill(name);
      await press('#ovName button[data-act="nameOk"]');
      await press('#ovClass button[data-act="classOk"]');
      await expect(page.locator('#ovStory')).toHaveClass(/show/);
      for (let n = 0; n < 3; n++) await press('#ovStory');
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      await page.evaluate((x) => window.__game.branch(x), b); // the real 拜师 needs three dungeons: fullrun and train.spec cover it
      await departTo(page, 0, tap);
      const atk0 = await page.evaluate(() => window.__game.D.growth.slots.weapon.patk);
      await page.evaluate(() => { const G = window.__game; G.D.growth.slots.weapon.patk = [80, 0]; /* 400 × 0.2, BACKLOG 78 */ G.auto(true); });
      await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 120_000, intervals: [500] }).toBe('result');
      await page.evaluate((a) => { window.__game.auto(false); window.__game.D.growth.slots.weapon.patk = a; }, atk0);
      await press('#rNext');
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      await press('#ovTown button[data-act="equip"]');
      // a piece the level allows that is not worn yet (BACKLOG 66: tap it, then 穿上)
      await press('#eqBag button[data-bag]:not(.worn):not(.low)');
      await press('#eqWear');
      await press('#ovEquip button[data-act="panelBack"]');
      const s = await snap(page);
      expect(s).toMatchObject({ name, branch: b, cleared: 1 });
      expect(s.worn).not.toEqual({ weapon: 0, armor: -1, trinket: -1 });
      return s;
    }

    await openGame(page); await fastFights(page); // only the two dungeons cleared by the auto-fighter (BACKLOG 184)
    // no character yet: no 继续; 选择角色 shows six 新建角色 cards
    await expect(page.locator('#tCont')).toBeHidden();
    await expect(page.locator('#ovTitle button[data-act="new"]')).toHaveText('选择角色');
    await press('#ovTitle button[data-act="new"]');
    await expect(page.locator('#rsTitle')).toHaveText('选择角色');
    await expect(page.locator('#rsCards [data-new]')).toHaveCount(6);
    await expect(page.locator('#rsCards [data-new]').first()).toHaveText('新建角色');
    await press('#ovRoster button[data-act="title"]');

    const a = await makeCharacter('阿甲', 'blood');
    await press('#ovTown button[data-act="title"]');
    const b = await makeCharacter('阿乙', 'rune');

    // reload: 继续 goes to the last one played (阿乙)
    await page.reload();
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await expect(page.locator('#tCont')).toHaveText('继续');
    await expect(page.locator('#tCont')).toHaveClass(/pri/);
    await press('#tCont');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await snap(page)).toEqual(b);

    // 选择角色: two cards with name, class and branch, progress, last played; four empty ones
    await press('#ovTown button[data-act="title"]');
    await press('#ovTitle button[data-act="new"]');
    await expect(card(0)).toContainText('阿甲');
    await expect(card(0)).toContainText('剑士 · 血刃');
    await expect(card(0)).toContainText('第一章 · 打通 1/5 座');
    await expect(card(0)).toContainText(/上次：\d\d-\d\d \d\d:\d\d/);
    await expect(card(1)).toContainText('阿乙');
    await expect(card(1)).toContainText('剑士 · 灵阵师');
    await expect(page.locator('#rsCards [data-new]')).toHaveCount(4);
    await page.screenshot({ path: `${SHOTS}/${tag}_roster.png` });
    // 阿甲's card: back to 阿甲's own progress and gear; the other one is untouched
    await press('#rsCards [data-slot="0"] b');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await snap(page)).toEqual(a);
    await page.evaluate(() => window.__game.addGold(100));
    await page.reload();
    await press('#tCont');
    expect(await snap(page)).toEqual({ ...a, gold: a.gold + 100 });

    // 删除 阿乙: the confirm names them; 留着 keeps them, 删除 removes only them
    await press('#ovTown button[data-act="title"]');
    await press('#ovTitle button[data-act="new"]');
    await press('#rsCards [data-del="1"]');
    await expect(page.locator('#ovConfirm')).toHaveClass(/show/);
    await expect(page.locator('#cfText')).toHaveText('删除阿乙？删了就找不回来。');
    await expect(page.locator('#cfYes')).toHaveText('删除');
    await expect(page.locator('#cfNo')).toHaveText('留着');
    await page.screenshot({ path: `${SHOTS}/${tag}_roster_delete.png` });
    await press('#cfNo');
    await expect(page.locator('#ovRoster')).toHaveClass(/show/);
    await expect(card(1)).toContainText('阿乙');
    await press('#rsCards [data-del="1"]');
    await press('#cfYes');
    await expect(page.locator('#ovRoster')).toHaveClass(/show/);
    await expect(card(1)).toHaveCount(0);
    await expect(page.locator('#rsCards [data-new="1"]')).toHaveText('新建角色');
    await expect(card(0)).toContainText('阿甲');
    await page.reload();
    await press('#tCont');
    expect(await snap(page)).toEqual({ ...a, gold: a.gold + 100 });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('an old single save becomes character 1, and 继续 plays it', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('ember-trial-save', JSON.stringify({ gold: 321, bag: [{ id: 0, lv: 2, fails: 0 }], worn: { weapon: 0, armor: -1, trinket: -1 }, cleared: 2, best: 'B', mute: false, forgot: [], forgotLog: [],
      started: true, finished: false, name: '老星', cls: 'swordsman', branch: null, flags: { rescued: { hock: true, bruno: true }, cage_broken: false, sat_down: false, invitation: null, seen: [] } }));
  });
  await openGame(page);
  await expect(page.locator('#tCont')).toBeVisible();
  await page.click('#ovTitle button[data-act="new"]');
  await expect(page.locator('#rsCards [data-slot="0"]')).toContainText('老星');
  await expect(page.locator('#rsCards [data-slot="0"]')).toContainText('第一章 · 打通 2/5 座');
  await page.click('#ovRoster button[data-act="title"]');
  await page.click('#tCont');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  expect(await page.evaluate(() => [window.__game.save.name, window.__game.save.gold, window.__game.save.cleared, window.__game.slot()])).toEqual(['老星', 321, 2, 0]);
  expect(errors).toEqual([]);
});
