import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 35: 皮普的本子 in 落星镇 (people lit and things forgotten, in order, 还没有。 when empty) and the 落星镇
// ambience (one layer per person lit, only while the town is on screen, nothing when muted).

/** Kills the hero; the 陨落 panel comes up and its forgotten line is returned. */
async function fall(page: Page): Promise<string> {
  await page.evaluate(() => { const E = window.__game; E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10); });
  await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
  return (await page.locator('#oForgot').textContent()) ?? '';
}
async function openBook(page: Page, tap: boolean): Promise<void> {
  await press(page, '#ovTown button[data-act="book"]', tap);
  await expect(page.locator('#ovBook')).toHaveClass(/show/);
}
const items = (page: Page, id: string): Promise<string[]> => page.locator(`#${id} li`).allTextContents();

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 皮普的本子 empty, then with falls and people lit; 落星镇 sound layers`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await page.evaluate(() => localStorage.clear());
    await enterDungeon(page, 0, mobile);
    // nobody lit yet: nothing plays in the dungeon either way
    expect(await page.evaluate(() => window.__game.state().townSound.playing)).toBe(false);
    await page.evaluate(() => window.__game.goto('town'));
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // empty notebook
    await expect(page.locator('#ovTown button[data-act="book"]')).toHaveText('皮普的本子');
    await openBook(page, mobile);
    await expect(page.locator('#bkTitle')).toHaveText('皮普的本子');
    await expect(page.locator('#bkLine')).toHaveText('你忘了的，我都替你记着。');
    await expect(page.locator('#bkLitT')).toHaveText('点亮的人');
    await expect(page.locator('#bkForgotT')).toHaveText('你忘了的');
    expect(await items(page, 'bkLit')).toEqual(['还没有。']);
    expect(await items(page, 'bkForgot')).toEqual(['还没有。']);
    // the panel and its 返回 fit on screen
    const box = await page.locator('#ovBook button[data-act="town"]').boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
    await page.screenshot({ path: `${SHOTS}/${tag}_book_empty.png` });
    await press(page, '#ovBook button[data-act="town"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // two falls through the real buttons, and two people lit (in that order)
    const shown: string[] = [];
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await press(page, '#dgList button[data-dg="0"]', mobile);
    shown.push(await fall(page));
    await press(page, '#ovOver button[data-act="again"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    shown.push(await fall(page));
    await press(page, '#ovOver button[data-act="town"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await page.evaluate(() => { window.__game.flags({ rescued: { bruno: true } }); window.__game.flags({ rescued: { hock: true } }); });
    await openBook(page, mobile);
    const s = await page.evaluate(() => window.__game.state());
    expect(await items(page, 'bkLit')).toEqual(['布鲁诺', '老霍克']);
    expect(s.forgotLog).toHaveLength(2);
    const forgot = await items(page, 'bkForgot');
    expect(forgot).toEqual(s.book.forgot);
    // each entry is the thing the 陨落 panel named
    forgot.forEach((t, i) => expect(shown[i]).toContain(t));
    await page.screenshot({ path: `${SHOTS}/${tag}_book_falls.png` });

    // 落星镇 sound: two layers while the town is on screen; stops in a dungeon and when muted
    expect(s.townSound.layers).toEqual([1, 2]);
    await expect.poll(() => page.evaluate(() => window.__game.state().townSound.playing)).toBe(true);
    await expect.poll(() => page.evaluate(() => window.__game.state().townSound.notes)).toBeGreaterThan(0);
    await press(page, '#ovBook button[data-act="town"]', mobile);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.state().townSound.playing)).toBe(true);
    await press(page, '#dgList button[data-dg="0"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.state().townSound.playing)).toBe(false);
    const n = await page.evaluate(() => window.__game.state().townSound.notes);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__game.state().townSound.notes)).toBe(n);
    await page.evaluate(() => window.__game.goto('town'));
    await expect.poll(() => page.evaluate(() => window.__game.state().townSound.playing)).toBe(true);
    await page.keyboard.press('KeyM');
    await expect.poll(() => page.evaluate(() => window.__game.state().townSound.playing)).toBe(false);
    const m = await page.evaluate(() => window.__game.state().townSound.notes);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__game.state().townSound.notes)).toBe(m);
    await page.keyboard.press('KeyM');

    // a new character has an empty notebook (BACKLOG 60: 选择角色 → 新建角色)
    await page.evaluate(() => window.__game.goto('title'));
    await press(page, '#ovTitle button[data-act="new"]', mobile);
    await press(page, '#rsCards [data-new]', mobile);
    await press(page, '#ovName button[data-act="nameOk"]', mobile);
    await press(page, '#ovClass button[data-act="classOk"]', mobile);
    expect(await page.evaluate(() => window.__game.state().forgotLog)).toEqual([]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
