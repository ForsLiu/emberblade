import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, pickMaster, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 191 (SPEC M7 7., 验收·发布版的开关): what a player gets, without ?dev, on three screens. The 修炼场 is in 落星镇 and not on the
// title, its panel has three things (the posts, 一键复位, the damage numbers), going in and out leaves the stored save byte
// for byte; 转职 is once (the 训练场's confirm says so, no button in 落星镇); the dev keys do nothing and the help page does not
// name them. With ?dev: change.spec.ts, dojo.spec.ts, layout.spec.ts.
const roster = (page: Page) => page.evaluate(() => localStorage.getItem('ember-trial-roster'));

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: without ?dev — the 修炼场 with three things in it, 转职 once, no dev tools`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), at = () => page.evaluate(() => window.__game.state());
    const panel = async () => { if (mobile) await press(page, '#dkToggle', true); await expect(page.locator('#dkBody')).toBeVisible(); };
    // with the numbers the tuning panel stored back when the switch was on
    await openGame(page); await page.evaluate(() => { const D = JSON.parse(JSON.stringify(window.__game.D)); D.hero.test = true; localStorage.setItem('ember-trial-data', JSON.stringify(D)); });
    await openGame(page);
    await expect(page.locator('#tDojo')).toBeHidden();

    // the help page: not a word of the dev keys
    await press(page, '#ovTitle button[data-act="help"]', mobile); const help = await page.locator('#ovHelp').innerText();
    for (const w of ['调参', '判定框', '逐帧']) expect(help).not.toContain(w);
    await press(page, '#ovHelp button[data-act="back"]', mobile);

    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, started: true, finished: true, name: '阿星', gold: 50 }); G.addGold(1); G.goto('town'); });
    await expect(page.locator('#bDojo')).toBeVisible(); await expect(page.locator('#bChange')).toBeHidden();

    // 拜师 by the real buttons: once and for all (pickMaster reads the confirm)
    await press(page, '#bTrain', mobile); await pickMaster(page, 'rune', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/); await expect(page.locator('#bTrain')).toBeHidden(); await expect(page.locator('#bChange')).toBeHidden(); await expect(page.locator('#bDojo')).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/${tag}_191_town.png` });

    // the 修炼场: the hero as they are, the three things, each works
    const before = await roster(page), lv = (await at()).lv;
    await press(page, '#bDojo', mobile); await expect.poll(async () => (await at()).dojo?.from).toBe('town'); expect((await at()).lv).toBe(lv);
    await panel(); await page.screenshot({ path: `${SHOTS}/${tag}_191_dojo.png` });
    expect(await page.locator('#dkBody h4').evaluateAll((l) => l.filter((e) => (e as HTMLElement).offsetParent).map((e) => e.textContent))).toEqual(['木桩', '伤害统计']);
    const ids = await page.locator('#dkBody :is(button, input, select)[id]').evaluateAll((l) => l.filter((e) => (e as HTMLElement).offsetParent).map((e) => e.id));
    expect(ids).toEqual(['dkAdd', 'dkDel', 'dkClear', 'dkPostLv', 'dkSize', 'dkInf', 'dkHp', 'dkArmor', 'dkJuggle', 'dkHit', 'dkReset', 'dkZero']);
    const posts = async () => (await at()).dojo.posts.length, n = await posts();
    await press(page, '#dkAdd', mobile); await expect.poll(posts).toBe(n + 1); await press(page, '#dkDel', mobile); await expect.poll(posts).toBe(n);
    await page.evaluate(() => { const h = window.__game.hero; h.hp = 1; h.mp = 0; h.x = 500; }); await press(page, '#dkReset', mobile); await expect.poll(() => page.evaluate(() => { const h = window.__game.hero; return h.hp === h.maxHp && h.mp === h.maxMp && h.x < 400; })).toBe(true);
    await press(page, '#dkLeave', mobile); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await roster(page)).toBe(before);

    // the dev keys, in a dungeon
    if (!mobile) {
      await press(page, '#ovTown button[data-act="depart"]', mobile); await press(page, '#dgList button[data-dg="0"]', mobile); await expect.poll(async () => (await at()).mode).toBe('play');
      for (const k of ['Shift+KeyT', 'Shift+KeyH', 'KeyN']) await page.keyboard.press(k);
      await expect(page.locator('#tune')).toBeHidden(); expect(await page.evaluate(() => [window.__game.game.showBoxes, window.__game.game.frozen])).toEqual([false, false]);
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
