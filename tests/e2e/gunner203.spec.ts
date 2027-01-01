import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, fastFights, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 203: with ?dev a 枪手 can be made: the class card, the opening lines, 「玛格教开枪」 played by hand (the bottles, the
// post, the 枪托, the door), 落星镇, 黑泥洼's first room. Without ?dev the card does nothing (class.spec.ts); a 枪手 already made plays on.
const yard = (page: Page) => page.evaluate(() => window.__game.state().yard as { bottles: number; post: { x: number; y: number } | null } | null);
const seen = (page: Page): Promise<string[]> => page.evaluate(() => (window.__game.save.flags.seen as string[]).filter((k) => k.startsWith('gun.')));
const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/${name}.png` });

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: ?dev: the 枪手 from the class card through 玛格's yard to 黑泥洼`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap);
    /** Holds 普攻, by key or finger, until `f`. */
    const cdp = await ctx.newCDPSession(page), hold = async (f: () => Promise<boolean>): Promise<void> => {
      const b = tap ? (await page.locator('#btns [data-a="atk"]').boundingBox())! : null;
      if (b) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); else await page.keyboard.down('KeyX');
      try { await expect.poll(f, { timeout: 15_000, intervals: [50] }).toBe(true); } finally { if (b) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.keyboard.up('KeyX'); }
    };
    await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]');
    await expect(page.locator('#clsCards .shut .lk')).toHaveCount(0); await go('#clsCards [data-cls="gunner"]'); await expect(page.locator('#clsOk')).toHaveText('就选枪手'); // (the 刺客's and the 骑士's open with ?dev: BACKLOG 283, 317)
    await shot(page, `203_${tag}_class`); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');

    await expect.poll(async () => (await yard(page))?.bottles).toBe(3); await page.waitForTimeout(400); await shot(page, `203_${tag}_yard`);
    expect(await page.evaluate(() => [window.__game.stored().started, window.__game.state().bubble?.key])).toEqual([true, 'gun.start']);
    await hold(async () => (await yard(page))!.bottles < 3); await shot(page, `203_${tag}_glass`);
    await hold(async () => (await yard(page))!.bottles === 0); await expect.poll(async () => !!(await yard(page))!.post).toBe(true); // it stands up a step after the last bottle, later still through a hit-stop
    const post = (await yard(page))!.post!; await walkTo(page, post.x + 28, post.y); // facing it: a press shorter than a frame does nothing
    await page.keyboard.down('ArrowLeft'); await expect.poll(() => page.evaluate(() => window.__game.hero.face), { intervals: [20] }).toBe(-1); await page.keyboard.up('ArrowLeft');
    await hold(async () => (await seen(page)).includes('gun.reply')); await shot(page, `203_${tag}_butt`);
    expect(await page.evaluate(() => window.__game.stats().maxLock)).toBe(0);
    await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight');
    expect(await yard(page)).toBeNull(); await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.start');
    await expect(page.locator('#bTrain')).toBeHidden(); await expect(page.locator('#bWell')).toBeHidden(); await expect(page.locator('#bLake')).toBeHidden();
    await go('#ovTown button[data-act="equip"]'); await expect(page.locator('#ovEquip')).toContainText('玛格的旧枪'); await shot(page, `203_${tag}_equip`); await go('#ovEquip button[data-act="panelBack"]');

    await departTo(page, 0, tap); await fastFights(page); await page.evaluate(() => window.__game.auto(true, { style: 'fast' }));
    await expect.poll(() => page.evaluate(() => window.__game.game.room), { timeout: 60_000 }).toBe(1); await page.evaluate(() => window.__game.auto(false)); await shot(page, `203_${tag}_mud`);
    // 继续, and without ?dev: straight to 落星镇, the 枪手 still
    await openGame(page); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await page.evaluate(() => [window.__game.save.cls, window.__game.state().yard])).toEqual(['gunner', null]);
    expect(errors).toEqual([]); await ctx.close();
  });
}

test('d: straight to the door without a shot; 落星镇 from the pause menu; 王道关 asks for a master first', async ({ page }) => {
  const errors = collectErrors(page), make = async (): Promise<void> => {
    await openGame(page, '?dev'); await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName button[data-act="nameOk"]');
    await page.keyboard.press('ArrowRight'); await expect(page.locator('#clsOk')).toHaveText('就选枪手'); await page.keyboard.press('Enter'); for (let n = 0; n < 3; n++) await page.click('#ovStory');
    await expect.poll(async () => (await yard(page))?.bottles).toBe(3);
  };
  await make(); await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight'); expect(await seen(page)).toEqual(['gun.start']);
  await make(); await page.keyboard.press('KeyP'); await page.click('#ovPause [data-act="restart"]'); await expect.poll(async () => (await yard(page))?.bottles).toBe(3);
  await page.keyboard.press('KeyP'); await page.click('#ovPause [data-act="title"]'); await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await yard(page)).toBeNull();
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, finished: true }); G.level(30); G.goto('town'); });
  await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.pick');
  await page.click('#bChange'); await expect(page.locator('#chCards .pcard')).toHaveCount(4); await expect(page.locator('#chCards .pcard').nth(1)).toHaveAttribute('data-branch', 'cannon'); /* 重炮手 (BACKLOG 207), 发条师 (208), 双枪客 (209) */ await expect(page.locator('#chCards')).toContainText('不拜师，只用枪手自己的技能，没有被动。'); await expect(page.locator('#chCards')).not.toContainText('剑士');
  await page.click('#ovChange button[data-act="town"]'); await page.click('#ovTown button[data-act="depart"]'); const d6 = page.locator('#dgList button[data-dg="5"]'); await expect(d6).toBeDisabled(); await expect(d6).toHaveAttribute('data-lock', '先去训练场拜师'); // open to the 枪手 too since BACKLOG 216
  await d6.click({ force: true }); await expect(page.locator('#ovSelect')).toHaveClass(/show/); await shot(page, '203_d_later');
  expect(errors).toEqual([]);
});
