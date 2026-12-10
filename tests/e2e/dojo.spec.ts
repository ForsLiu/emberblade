import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 41: 修炼场 (dev mode only). Without ?dev there is no 修炼场 button on the title or in 落星镇 and ?dojo does
// nothing; with ?dev the button is in both. Inside: change the weapon, enhance to +12, hit the post, leave — the save
// in localStorage is byte for byte what it was. Screens: the three post sizes, a 霸体 post's outline, the boss-size
// post's weak spot lit during its wind-up.

const SAVE_KEY = 'ember-trial-save';
const stored = (page: Page): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
const dojo = (page: Page) => page.evaluate(() => window.__game.state().dojo);

/** A started game with some gold and the second weapon in the bag, saved; then 落星镇. */
async function seedSave(page: Page): Promise<void> {
  await page.evaluate(() => {
    const E = window.__game; localStorage.clear();
    Object.assign(E.save, { started: true, gold: 777, name: '阿星' });
    E.addGold(0); // writes the save
    E.goto('town');
  });
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

/** Shows the hero walking up to `x` and hitting with the attack key a few times (real inputs). */
async function hitPost(page: Page): Promise<void> {
  const p = (await dojo(page)).posts[0];
  await walkTo(page, p.x - 24, p.y, 6);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(140); }
  await expect.poll(() => page.evaluate(() => window.__game.game.stats.maxCombo)).toBeGreaterThan(0);
}

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 修炼场 only with ?dev; posts, switches, gear on a copy of the save`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);

    // without ?dev: no button anywhere, ?dojo does nothing
    await openGame(page);
    await expect(page.locator('#ovTitle button[data-act="dojo"]')).toBeHidden();
    await seedSave(page);
    await expect(page.locator('#ovTown button[data-act="dojo"]')).toBeHidden();
    await openGame(page, '?dojo');
    await page.waitForTimeout(300);
    expect(await dojo(page)).toBeNull();
    await expect(page.locator('#dojo')).toBeHidden();

    // with ?dev: on the title and in 落星镇
    await openGame(page, '?dev');
    await expect(page.locator('#ovTitle button[data-act="dojo"]')).toHaveText('修炼场');
    await expect(page.locator('#ovTitle button[data-act="dojo"]')).toBeVisible();
    await page.evaluate(() => window.__game.goto('town'));
    await expect(page.locator('#ovTown button[data-act="dojo"]')).toBeVisible();
    const before = await stored(page);
    expect(before).toContain('阿星');
    await press(page, '#ovTown button[data-act="dojo"]', mobile);
    await expect.poll(() => dojo(page).then((d) => d?.from)).toBe('town');
    await expect(page.locator('#dojo')).toBeVisible();
    expect((await dojo(page)).posts).toMatchObject([{ size: 'mob', hp: null }]);

    // the panel: folded on touch, open on desktop
    if (mobile) { await expect(page.locator('#dkBody')).toBeHidden(); await press(page, '#dkToggle', true); }
    await expect(page.locator('#dkBody')).toBeVisible();
    await expect(page.locator('#dkLeave')).toHaveText('离开');
    await expect(page.locator('#dkReset')).toHaveText('一键复位');

    // another weapon, enhanced to +12, on the copy
    const weapon = await page.evaluate(() => window.__game.D.equipment.findIndex((q: { slot: string }, i: number) => i > 0 && q.slot === 'weapon'));
    await page.selectOption('#dkGear_weapon', String(weapon));
    await page.selectOption('#dkLv', '12');
    await expect.poll(() => page.evaluate(() => window.__game.state().lv)).toBe(12);
    expect(await page.evaluate(() => { const s = window.__game.state(); return s.bag[s.worn.weapon]; })).toBe(weapon);
    if (mobile) await press(page, '#dkToggle', true); // fold it to play

    await hitPost(page);
    expect(await stored(page)).toBe(before); // nothing written meanwhile

    // the three sizes side by side, one with 霸体
    if (mobile) await press(page, '#dkToggle', true);
    await press(page, '#dkAdd', mobile); await page.selectOption('#dkSize', 'elite');
    await press(page, '#dkAdd', mobile); await page.selectOption('#dkSize', 'boss');
    await press(page, '#dkReset', mobile);
    expect((await dojo(page)).posts.map((p: { size: string }) => p.size)).toEqual(['mob', 'elite', 'boss']);
    await press(page, '#dkPosts button[data-post="2"]', mobile);
    await press(page, '#dkArmor', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.state().monsters.map((m: { status: string | null }) => m.status))).toEqual([null, 'armor', null]);
    if (mobile) await press(page, '#dkToggle', true);
    await page.evaluate(() => { window.__game.hero.x = 160; window.__game.game.camX = 100; });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_dojo_posts.png` });

    // the boss-size post hits back: its iron knot lights up during the wind-up
    await page.evaluate(() => { const E = window.__game; E.dojo.set({ sel: 3, post: { hitBack: true }, hero: { inv: true } }); const p = E.state().dojo.posts[2]; E.hero.x = p.x - 55; E.hero.y = p.y; });
    // frozen late in the wind-up (arm pulled back) on a frame where the knot's flash is on
    await page.waitForFunction(() => { const E = window.__game, p = E.state().dojo.posts[2], e = E.ents.find((m: { post?: { id: number } }) => m.post?.id === 3);
      if (p.state === 'wind' && e.st > 0.45 && Math.floor(E.game.atime * 12) % 2 === 0) { E.game.frozen = true; return true; } return false; }, null, { polling: 'raf' });
    await page.screenshot({ path: `${SHOTS}/${tag}_dojo_boss_wind.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });

    // 离开: back in 落星镇 with the save as it was
    if (mobile) await press(page, '#dkToggle', true);
    await press(page, '#dkLeave', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await dojo(page)).toBeNull();
    await expect(page.locator('#dojo')).toBeHidden();
    expect(await stored(page)).toBe(before);
    expect(await page.evaluate(() => window.__game.state().lv)).toBe(0);

    // in again, change the gear, then 暂停 → 返回标题: the 修炼场 ends and the save is put back too (review 41)
    await page.evaluate(() => window.__game.goto('town'));
    await press(page, '#ovTown button[data-act="dojo"]', mobile);
    await expect.poll(() => dojo(page).then((d) => !!d)).toBe(true);
    await page.evaluate(() => window.__game.dojo.set({ lv: 12 }));
    await page.keyboard.press('Escape');
    await expect(page.locator('#ovPause')).toHaveClass(/show/);
    await press(page, '#ovPause button[data-act="title"]', mobile);
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    expect(await dojo(page)).toBeNull();
    expect(await page.evaluate(() => window.__game.state().lv)).toBe(0);
    await expect(page.locator('#dojo')).toBeHidden();
    expect(await stored(page)).toBe(before);

    // ?dev&dojo goes straight in from the title; 离开 goes back to the title
    await page.goto('./?dev&dojo&learn=all');
    await page.waitForFunction(() => !!window.__game);
    await expect(page.locator('#ovTitle')).not.toHaveClass(/show/);
    await expect.poll(() => dojo(page).then((d) => d?.from)).toBe('title');
    expect(await page.evaluate(() => window.__game.state().skills)).toEqual(['A', 'S', 'D', 'F']);
    if (mobile) await press(page, '#dkToggle', true);
    await press(page, '#dkLeave', mobile);
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    expect(await stored(page)).toBe(before);

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
