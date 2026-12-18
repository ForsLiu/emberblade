import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 71: the forge's two pay buttons. Break two pieces with real clicks (or taps), pay one enhance in materials,
// then show the 这一级要…或更好的料。 note for a grade too low. The debug hook only lights 布鲁诺, gives pieces and sets the
// weapon's enhance level for the note.

const st = (page: Page) => page.evaluate(() => window.__game.state());
const onTop = (page: Page, sel: string) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && !!t && (t === e || e.contains(t)); });

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: break two pieces, pay an enhance with 精铁; a grade too low says what it needs`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await page.evaluate(() => {
      const G = window.__game; G.flags({ rescued: { bruno: true } }); G.level(5);
      G.give('巡夜者斗篷'); G.give('巡夜者斗篷'); G.goto('town');
    });
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press(page, '#bForgePanel', tap);
    await expect(page.locator('#ovForge')).toHaveClass(/show/);

    // nothing to pay with yet: 付 147 金币 and the 材料 button (铁屑 ×4, off); since BACKLOG 127 the price is × (1 + 0.05 × the
    // weapon's level): 守灯人的旧剑 is Lv1; BACKLOG 139 tuned `enhance.cost` 150 → 140, so 140 → 147 and 700 → 735
    // (精铁 ×13, 铁屑 ×19; the rest round the same as at 150)
    await expect(page.locator('#bForge')).toHaveText('付 147 金币');
    await expect(page.locator('#bForgeMat')).toHaveText('付 铁屑 ×4');
    await expect(page.locator('#bForgeMat')).toBeDisabled();
    await expect(page.locator('#fMatNote')).toHaveText('');

    // break both cloaks on the 分解 tab: 精铁 ×2 each
    await press(page, '#fTabSmash', tap);
    for (let k = 0; k < 2; k++) {
      const i = (await st(page)).bag.indexOf(await page.evaluate(() => window.__game.D.equipment.findIndex((e: { name: string }) => e.name === '巡夜者斗篷')));
      await press(page, `#smList button[data-smash="${i}"]`, tap);
    }
    expect((await st(page)).mats).toEqual([0, 4, 0, 0, 0]);

    // back on 强化: the 材料 button now starts on 精铁 ×3; pay with it
    await press(page, '#fTabForge', tap);
    await expect(page.locator('#bForgeMat')).toHaveText('付 精铁 ×3');
    await expect(page.locator('#bForgeMat')).toBeEnabled();
    await page.screenshot({ path: `${SHOTS}/${tag}_forge71_pay.png` });
    for (const sel of ['#bForge', '#bForgeMat', '#bMatNext', '#ovForge button[data-act="town"]']) expect(await onTop(page, sel), `${sel} on screen and on top`).toBe(true);
    const s0 = await st(page);
    await press(page, '#bForgeMat', tap);
    await expect(page.locator('#fMsg')).toHaveText(/强化成功/);
    const s1 = await st(page);
    expect(s1.mats).toEqual([0, 1, 0, 0, 0]);
    expect(s1.gold).toBe(s0.gold);
    expect(s1.wlv).toBe(1);

    // a +4 weapon: 铁屑 cannot pay; the arrow walks 精铁 → 星铁 → 星晶 → 星砂 → 铁屑
    await page.evaluate(() => { const G = window.__game; G.save.bag[G.save.worn.weapon].lv = 4; G.goto('town'); });
    await press(page, '#bForgePanel', tap);
    await expect(page.locator('#bForge')).toHaveText('付 735 金币');
    await expect(page.locator('#bForgeMat')).toHaveText('付 精铁 ×13');
    for (const want of ['付 星铁 ×8', '付 星晶 ×5', '付 星砂 ×3', '付 铁屑 ×19']) {
      await press(page, '#bMatNext', tap);
      await expect(page.locator('#bForgeMat')).toHaveText(want);
    }
    await expect(page.locator('#bForgeMat')).toBeDisabled();
    await expect(page.locator('#fMatNote')).toHaveText('这一级要精铁或更好的料。');
    await page.screenshot({ path: `${SHOTS}/${tag}_forge71_low.png` });
    expect(await onTop(page, '#fMatNote')).toBe(true);
    await press(page, '#bMatNext', tap);
    await expect(page.locator('#fMatNote')).toHaveText('');
    // holdings with icons on the 强化 tab too
    await expect(page.locator('#fMats .mat')).toHaveCount(5);
    await expect(page.locator('#fMats [data-mat="1"]')).toHaveText('精铁 ×1');
    await expect(page.locator('#bForgeMat canvas')).toHaveCount(1);

    // at +12 there is nothing to pay: the pay row is gone, the M2 line stays
    await page.evaluate(() => { const G = window.__game; G.save.bag[G.save.worn.weapon].lv = 12; G.goto('town'); });
    await press(page, '#bForgePanel', tap);
    await expect(page.locator('#fInfo')).toContainText('已经强化到上限');
    await expect(page.locator('#fPay')).toBeHidden();
    await expect(page.locator('#fMats')).toBeHidden();
    const shown = await page.locator('#fForgePane').innerText();
    expect(shown).not.toContain('×0'); expect(shown).not.toContain('付 0');
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
