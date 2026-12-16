import { test, expect } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, wearFromBag } from './helpers';

// BACKLOG 128 (SPEC M5 3.): 神器 and 史诗 through the real panels. The debug hook gives the pieces, the level and the branch;
// wearing, the 穿不上 note, 蒂莉's and 布鲁诺's lines and the 神器 confirm are real taps. Screenshots: the equipment panel with
// a whole set and a 史诗 (the set block, the 史诗's effect, the 剑圣专属 words, the icons' marks), the 穿不上 note, the 糖摊's
// first line, the forge's first line and the 神器 confirm.
const SET = ['巡夜者的油布大衣', '巡夜者的绑腿', '巡夜者的风帽', '巡夜者的夜行靴', '巡夜者的提灯手套'];
const MORE = ['千刃', '饮血者', '剑术院的护额', '白冠的剑戒', '灰烬鳞甲'];

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 神器 and 史诗 in the equipment panel, the 糖摊 and the forge`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await page.evaluate(() => window.__game.goto('town'));
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const ix: Record<string, number> = await page.evaluate((names) => {
      const G = window.__game; G.flags({ rescued: { tilly: true, bruno: true } }); G.level(40); G.branch('saint');
      const out = Object.fromEntries(names.map((n) => [n, G.give(n)])); G.goto('town'); return out;
    }, [...SET, ...MORE]);
    for (const n of [...SET, ...MORE]) expect(ix[n], n).toBeGreaterThanOrEqual(0);

    // the equipment panel: wear the five 巡夜者 pieces and 千刃 with real taps
    await press(page, '#ovTown button[data-act="equip"]', tap);
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    for (const n of [...SET, '千刃']) await wearFromBag(page, ix[n], tap);
    const s = await page.evaluate(() => window.__game.state());
    expect(s.sets).toEqual({ nightwatch: { n: 5, on: 5 } });
    // the set block: 套装：巡夜者（5/5）, all three counts lit
    await press(page, `#eqBag button[data-bag="${ix['巡夜者的风帽']}"]`, tap);
    const fx = page.locator('#eqDetail .gearFx');
    await expect(fx.locator('div')).toHaveText(['套装：巡夜者（5/5）', '2 件：坠星斩冷却 -25%。', '3 件：坠星斩的冲击波射程 +50%。', '5 件：坠星斩落地后，可以再按两次。每按一次，追加一圈冲击环。']);
    await expect(fx.locator('div.dim')).toHaveCount(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_128_set.png` });
    // the 史诗: its effect after a star, 剑圣专属 after the grade
    await press(page, `#eqBag button[data-bag="${ix['千刃']}"]`, tap);
    await expect(page.locator('#eqDetail .gearFx')).toHaveText('特效：所有剑光都分成三道。');
    await expect(page.locator('#eqDetail .nm small.only')).toHaveText('剑圣专属');
    await page.screenshot({ path: `${SHOTS}/${tag}_128_epic.png` });
    // another branch's 史诗: 穿上 says 血刃专属，穿不上。 and nothing is worn
    await press(page, `#eqBag button[data-bag="${ix['饮血者']}"]`, tap);
    await press(page, '#eqWear', tap);
    await expect(page.locator('#eqDetail .note')).toHaveText('血刃专属，穿不上。');
    expect((await page.evaluate(() => window.__game.state())).worn.weapon).toBe(ix['千刃']);
    // one piece of an accessory set: 套装：白冠（0/3）, nothing lit
    await press(page, `#eqBag button[data-bag="${ix['白冠的剑戒']}"]`, tap);
    await expect(page.locator('#eqDetail .gearFx div').first()).toHaveText('套装：白冠（0/3）');
    await expect(page.locator('#eqDetail .gearFx div.on')).toHaveCount(1); // the head line only
    await page.screenshot({ path: `${SHOTS}/${tag}_128_cannot.png` });
    await press(page, '#ovEquip button[data-act="panelBack"]', tap);

    // 蒂莉: a whole armor set worn, her first line says so; the bulk-sale note names 神器
    await press(page, '#bShop', tap);
    await expect(page.locator('#ovShop')).toHaveClass(/show/);
    await expect(page.locator('#shLine')).toHaveText('这一身是一套吧？叮叮当当的，真好看。');
    await expect(page.locator('#shNoEpic')).toHaveText('神器和史诗不会被一键卖掉。');
    await page.screenshot({ path: `${SHOTS}/${tag}_128_shop.png` });
    await press(page, '#ovShop button[data-act="town"]', tap);

    // 布鲁诺: a 史诗 in hand, his first line on the 强化 tab; 分解: the note, and a 神器 asks first
    await press(page, '#bForgePanel', tap);
    await expect(page.locator('#ovForge')).toHaveClass(/show/);
    await expect(page.locator('#fLine')).toHaveText('史诗啊。这一锤我得先洗个手。');
    await page.screenshot({ path: `${SHOTS}/${tag}_128_forge.png` });
    await press(page, '#fTabSmash', tap);
    await expect(page.locator('#smNoEpic')).toHaveText('神器和史诗不会被一键拆掉。');
    await page.locator('#smTools select[data-f="tier"]').selectOption('-1');
    await press(page, `#smList button[data-smash="${ix['灰烬鳞甲']}"]`, tap);
    await expect(page.locator('#smAskT')).toHaveText('这是神器。真拆？');
    await page.screenshot({ path: `${SHOTS}/${tag}_128_smash_ask.png` });
    await press(page, '#smNo', tap);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
