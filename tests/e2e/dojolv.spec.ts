import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 72 (SPEC M3.5 14.): in the 修炼场 panel, set the hero's level and change stats with the real boxes (等级 20,
// 力量 改成 300, 攻击速度 另加 50%), hit the post; the hero's stats follow, the panel's four ways and the direct-hit terms
// show what __game.dojo.stats() has; 清掉改动 takes the changes back; leaving leaves localStorage byte for byte as it was.

const SAVE_KEY = 'ember-trial-roster';
const stored = (page: Page): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
const hero = (page: Page) => page.evaluate(() => window.__game.state().stats as Record<string, number>);

/** Types `v` into number box `sel` and commits it with Enter (the box's change event). */
async function typeIn(page: Page, sel: string, v: string): Promise<void> {
  const box = page.locator(sel);
  await box.scrollIntoViewIfNeeded();
  await box.fill(v); await box.press('Enter');
}

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 修炼场 设等级, 改属性 and the damage split by way and term`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./?dev');
    await page.waitForFunction(() => !!window.__game);
    await page.evaluate(() => { const E = window.__game; localStorage.clear(); Object.assign(E.save, { started: true, gold: 321, name: '阿星' }); E.addGold(0); E.goto('town'); });
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const before = await stored(page);
    expect(before).toContain('阿星');
    await press(page, '#ovTown button[data-act="dojo"]', mobile);
    await page.waitForFunction(() => !!window.__game.state().dojo);
    await page.evaluate(() => window.__game.seed(7));
    if (mobile) await press(page, '#dkToggle', true);

    // the words (STORY M3.5 修炼场)
    await expect(page.locator('#dojo label', { has: page.locator('#dkHeroLv') })).toContainText('等级');
    await expect(page.locator('#dkClearAttrs')).toHaveText('清掉改动');
    await expect(page.locator('#dojo .dsub')).toHaveText(['改成', '另加', '平均值']);
    await expect(page.locator('#dkWays tbody td:first-child')).toHaveText(['直接伤害', '持续掉血', '百分比掉血', '代价和转嫁']);

    const base = await hero(page);
    await typeIn(page, '#dkHeroLv', '20');
    await expect.poll(() => page.evaluate(() => window.__game.state().lv)).toBe(20);
    await typeIn(page, '#dkSet_str', '300');
    await typeIn(page, '#dkAdd_aspd', '50');
    const s = await hero(page);
    expect(s.str).toBe(300); expect(s.aspd).toBeCloseTo(base.aspd + 0.5, 9); expect(s.hp).toBeGreaterThan(base.hp);
    expect(await page.evaluate(() => window.__game.state().dojo)).toMatchObject({ lv: 20, set: { str: 300 }, attrs: { aspd: 0.5 } });
    // the boxes show what is set; the post follows the hero's level
    await expect(page.locator('#dkHeroLv')).toHaveValue('20');
    await expect(page.locator('#dkSet_str')).toHaveValue('300');
    await expect(page.locator('#dkAdd_aspd')).toHaveValue('50');
    expect((await page.evaluate(() => window.__game.state().dojo.posts))[0].lv).toBe(20);
    if (mobile) await press(page, '#dkToggle', true); // fold it to play

    // real hits on the post
    const p = (await page.evaluate(() => window.__game.state().dojo.posts))[0];
    await walkTo(page, p.x - 24, p.y, 6);
    for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(120); }
    await expect.poll(() => page.evaluate(() => window.__game.dojo.stats().direct.hits)).toBeGreaterThan(0);
    if (mobile) await press(page, '#dkToggle', true);

    // the panel shows __game.dojo.stats(): the four ways (total, share) and each term's average, the crits
    await expect.poll(async () => {
      const st = await page.evaluate(() => window.__game.dojo.stats());
      const shown = await page.evaluate(() => {
        const t = (id: string) => document.getElementById(id)!.textContent;
        return { ways: ['direct', 'dot', 'pct', 'other'].map((w) => [t('dkW_' + w), t('dkWs_' + w)]), terms: ['mult', 'atk', 'main', 'crit', 'up', 'def'].map((k) => t('dkT_' + k)), crits: t('dkT_crits') };
      });
      const want = {
        ways: (['direct', 'dot', 'pct', 'other'] as const).map((w) => [String(Math.round(st.ways[w].dmg)), Math.round(st.ways[w].share * 100) + '%']),
        terms: (['mult', 'atk', 'main', 'crit', 'up', 'def'] as const).map((k) => (k === 'atk' ? st.direct.avg[k].toFixed(1) : st.direct.avg[k].toFixed(3))),
        crits: String(st.direct.crits),
      };
      return JSON.stringify(shown) === JSON.stringify(want) && st.ways.direct.dmg === st.total;
    }).toBe(true);
    const st = await page.evaluate(() => window.__game.dojo.stats());
    // 主属性加成 is 1 + 300 ÷ mainDiv: the 改成 reached the formula
    const div = await page.evaluate(() => window.__game.D.growth.dmg.mainDiv);
    expect(st.direct.avg.main).toBeCloseTo(1 + 300 / div, 9);
    expect(st.direct.avg.atk).toBe(s.patk);
    await page.locator('#dkTerms').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${tag}_dojo72_stats.png` });
    await page.locator('#dkHeroLv').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${tag}_dojo72_hero.png` });

    // 清掉改动: the stats are back to class and gear at Lv20
    await press(page, '#dkClearAttrs', mobile);
    await expect(page.locator('#dkSet_str')).toHaveValue('');
    await expect(page.locator('#dkAdd_aspd')).toHaveValue('');
    const after = await page.evaluate(() => window.__game.state().dojo);
    expect(after.lv).toBe(20); expect(after.set).toEqual({}); expect(after.attrs).toEqual({});
    expect((await hero(page)).str).not.toBe(300);

    // 离开: the save is what it was
    await press(page, '#dkLeave', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await stored(page)).toBe(before);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
