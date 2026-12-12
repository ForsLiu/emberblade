import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, wearFromBag } from './helpers';

// BACKLOG 66: the equipment panel — nine slots with icons around the hero, the stats, and the bag with sorting, a filter,
// the 新 / 能穿 marks and locks. Everything here is real clicks (or taps); the debug hook only gives pieces and a level.

const st = (page: Page) => page.evaluate(() => window.__game.state());
/** Bag indices in the order the panel lists them. */
const listed = (page: Page) => page.locator('#eqBag button[data-bag]').evaluateAll((bs) => bs.map((b) => Number((b as HTMLElement).dataset.bag)));

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: wear gloves and boots, lock a piece, sort by grade, filter 能穿; the lock and the gear stay after a reload`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);

    // 选择角色 → 新建角色 → name → 剑士 → opening lines → 落星镇
    await press(page, '#ovTitle button[data-act="new"]', tap);
    await press(page, '#rsCards [data-new]', tap);
    await page.locator('#nmInput').fill('阿星');
    await press(page, '#ovName button[data-act="nameOk"]', tap);
    await press(page, '#ovClass button[data-act="classOk"]', tap);
    for (let n = 0; n < 3; n++) await press(page, '#ovStory', tap);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // Lv12 and a bag of pieces: two that fit in empty slots, a Lv15 one, and a few of other grades and slots
    const ix = await page.evaluate(() => {
      const G = window.__game; G.level(12);
      return Object.fromEntries(['粗布手套', '旧皮靴', '工头的油手套', '巡夜者长剑', '晨曦卫士胸甲', '星屑戒指', '巡夜者斗篷', '补丁皮裤', '旧毡帽', '麻绳手环', '玛格的灯笼坠'].map((n) => [n, G.give(n)]));
    });
    await press(page, '#ovTown button[data-act="equip"]', tap);
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);

    // the panel fits without scrolling: title and 返回 on screen
    for (const sel of ['#eqTitle', '#ovEquip button[data-act="panelBack"]']) {
      const r = (await page.locator(sel).boundingBox())!;
      expect(r.y, `${sel} top`).toBeGreaterThanOrEqual(0);
      expect(r.y + r.height, `${sel} bottom`).toBeLessThanOrEqual(vp.height);
    }
    // nine slots, each with an icon; the empty ones only the frame
    await expect(page.locator('#eqSlots [data-slot] canvas')).toHaveCount(9);
    // the given pieces are 新 this time; 能穿 on the ones that fit; the Lv15 gloves are dark with 需要 Lv 15
    await expect(page.locator('#eqBag .mk .new')).toHaveCount(11);
    await expect(page.locator(`#eqBag button[data-bag="${ix['粗布手套']}"] .mk .fit`)).toHaveCount(1);
    await expect(page.locator(`#eqBag button[data-bag="${ix['工头的油手套']}"]`)).toHaveClass(/low/);
    await expect(page.locator(`#eqBag button[data-bag="${ix['工头的油手套']}"]`)).toContainText('需要 Lv 15');
    await expect(page.locator(`#eqBag button[data-bag="${ix['工头的油手套']}"] .mk .fit`)).toHaveCount(0);

    // tap the gloves: they show what they give and the comparison (all more: the slot is empty), then 穿上
    const s0 = await st(page);
    await press(page, `#eqBag button[data-bag="${ix['粗布手套']}"]`, tap);
    await expect(page.locator('#eqDetail')).toBeVisible();
    await expect(page.locator('#eqDetail .cmp .up').first()).toBeVisible();
    await expect(page.locator('#eqDetail .cmp .down')).toHaveCount(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_equip66_compare.png` });
    await press(page, '#eqWear', tap);
    await expect(page.locator('#eqSlots [data-slot="gloves"]')).toContainText('粗布手套');
    await wearFromBag(page, ix['旧皮靴'], tap);
    await expect(page.locator('#eqSlots [data-slot="shoes"]')).toContainText('旧皮靴');
    const s1 = await st(page);
    expect(s1.worn.gloves).toBe(ix['粗布手套']);
    expect(s1.worn.shoes).toBe(ix['旧皮靴']);
    expect(s1.stats).not.toEqual(s0.stats);
    await expect(page.locator('#eqStats')).toContainText(`物理防御 ${Math.round(s1.stats.pdef)}`);

    // the Lv15 gloves: greyed 穿上 with 需要 Lv 15
    await press(page, `#eqBag button[data-bag="${ix['工头的油手套']}"]`, tap);
    await expect(page.locator('#eqWear')).toBeDisabled();
    await expect(page.locator('#eqWear')).toHaveText('需要 Lv 15');
    await page.screenshot({ path: `${SHOTS}/${tag}_equip66_low.png` });

    // lock 星屑戒指: the button says 解锁 and a small lock shows on its icon
    await press(page, `#eqBag button[data-bag="${ix['星屑戒指']}"]`, tap);
    await press(page, '#eqLock', tap);
    await expect(page.locator('#eqLock')).toHaveText('解锁');
    await expect(page.locator(`#eqBag button[data-bag="${ix['星屑戒指']}"] .gi[data-lock]`)).toHaveCount(1);

    // sort by 品级: grades go down the list
    await press(page, '#eqSort button[data-sort="tier"]', tap);
    await expect(page.locator('#eqSort button[data-sort="tier"]')).toHaveClass(/on/);
    const D = await page.evaluate(() => window.__game.D.equipment.map((e: { tier: number }) => e.tier));
    const tiers = (await listed(page)).map((i) => D[s1.bag[i]]);
    expect(tiers).toEqual([...tiers].sort((a, b) => b - a));
    await page.screenshot({ path: `${SHOTS}/${tag}_equip66.png` });

    // filter 能穿: only pieces that are not worn, fit the level and are no lower than the worn one of their slot
    await page.locator('#eqFilter').selectOption('fits');
    const fits = await listed(page);
    expect(fits).not.toContain(ix['工头的油手套']);
    expect(fits).not.toContain(ix['粗布手套']);
    expect(fits).toContain(ix['巡夜者长剑']);
    await page.screenshot({ path: `${SHOTS}/${tag}_equip66_fits.png` });
    if (tag === 'm_port') {
      // the result stats unfold under the main ones
      await press(page, '#eqStats [data-fold]', tap);
      await expect(page.locator('#eqStats .res')).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/${tag}_equip66_stats.png` });
    }

    // all nine slots filled (the icons of every slot), then a downgrade: the old sword against the worn 巡夜者长剑 shows less in 暗红
    await page.locator('#eqFilter').selectOption('all');
    for (const n of ['补丁皮裤', '旧毡帽', '麻绳手环', '玛格的灯笼坠', '星屑戒指', '巡夜者斗篷', '巡夜者长剑']) await wearFromBag(page, ix[n], tap);
    await expect(page.locator('#eqSlots [data-slot] .gi small')).toHaveCount(9);
    await page.locator('#eqSlots').screenshot({ path: `${SHOTS}/${tag}_equip66_slots.png` });
    await press(page, '#eqBag button[data-bag="0"]', tap);
    await expect(page.locator('#eqDetail .cmp .down').first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/${tag}_equip66_down.png` });

    // close and open again: nothing is 新 any more
    await press(page, '#ovEquip button[data-act="panelBack"]', tap);
    await press(page, '#ovTown button[data-act="equip"]', tap);
    await expect(page.locator('#eqBag .mk .new')).toHaveCount(0);

    // reload: the lock and the worn gloves and boots are still there
    await page.reload();
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await page.waitForFunction(() => !!window.__game);
    await press(page, '#tCont', tap);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const s2 = await page.evaluate(() => window.__game.save);
    expect(s2.worn.gloves).toBe(ix['粗布手套']);
    expect(s2.worn.shoes).toBe(ix['旧皮靴']);
    expect(s2.bag[ix['星屑戒指']].lock).toBe(true);
    expect(s2.bag.filter((b: { lock: boolean }) => b.lock)).toHaveLength(1);
    expect(s2.bag.every((b: { new: boolean }) => b.new === false)).toBe(true);

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
