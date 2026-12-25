import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, fastFights, newMobilePage, openGame, SHOTS, VIEWPORTS, wearFromBag } from './helpers';

// BACKLOG 09: 落星镇 has 装备 (nine slots, tap a bag entry, then 穿上 (BACKLOG 66)) and 强化 (the worn weapon; the level stays with it).

const press = (page: Page, sel: string, tap: boolean) => (tap ? page.tap(sel) : page.click(sel));
const st = (page: Page) => page.evaluate(() => window.__game.state());

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: wear a new weapon and armor in 落星镇, stats change; forge level stays with the weapon`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page); await fastFights(page); // only the auto-fighter's 黑泥洼 (BACKLOG 184)

    // Clear 黑泥洼 with the auto-fighter so the bag has real drops, then go back to 落星镇
    await enterDungeon(page, 0, tap);
    await page.evaluate(() => { const G = window.__game; G.D.growth.slots.weapon.patk = [80, 0]; /* 400 × 0.2, BACKLOG 78 */ G.auto(true); });
    await expect.poll(async () => (await st(page)).mode, { timeout: 120_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => { const G = window.__game; G.auto(false); G.D.growth.slots.weapon.patk = [10, 1.2]; }); // back to the data's (BACKLOG 78)
    await press(page, '#rNext', tap);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    // Lv5 and a bag with another weapon (巡夜者长剑, Lv5), a top (补丁皮甲) and a Lv10 top that does not fit yet (BACKLOG 63)
    const [wi, ai, hi] = await page.evaluate(() => { const G = window.__game; G.level(Math.max(5, G.state().lv)); return [G.give('巡夜者长剑'), G.give('补丁皮甲'), G.give('晨曦卫士胸甲')]; });

    const s0 = await st(page);
    await press(page, '#ovTown button[data-act="equip"]', tap);
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    await expect(page.locator('#eqSlots [data-slot]')).toHaveText([/武器.*守灯人的旧剑/, /上装.*空/, /下装.*空/, /头盔.*空/, /鞋子.*空/, /手套.*空/, /手镯.*空/, /项链.*空/, /戒指.*空/]);
    await expect(page.locator('#eqStats')).toContainText(`力量 ${s0.stats.str}`);
    await expect(page.locator('#eqBag button')).toHaveCount(s0.bag.length);
    await expect(page.locator('#eqBag button[data-bag="0"]')).toHaveClass(/worn/);
    // above the hero's level: greyed with 需要 Lv 10, and 穿上 is greyed too (BACKLOG 66)
    await expect(page.locator(`#eqBag button[data-bag="${hi}"]`)).toHaveClass(/low/);
    await expect(page.locator(`#eqBag button[data-bag="${hi}"]`)).toContainText('需要 Lv 10');
    await press(page, `#eqBag button[data-bag="${hi}"]`, tap);
    await expect(page.locator('#eqWear')).toBeDisabled();
    await expect(page.locator('#eqWear')).toHaveText('需要 Lv 10');

    // Wear the other weapon: physical attack changes on the panel and in the game — (10 + 1.2 × 5) × 高级 1.15 = 18.4 → 18
    const D = await page.evaluate(() => window.__game.D.equipment.map((e: any) => ({ name: e.name, slot: e.slot })));
    await wearFromBag(page, wi, tap);
    const s1 = await st(page);
    expect(s1.worn.weapon).toBe(wi);
    expect(s1.atk).toBeCloseTo(18, 6);
    expect(s1.atk).not.toBeCloseTo(s0.atk, 6);
    await expect(page.locator('#eqStats')).toContainText(`物理攻击 ${Math.round(s1.atk)}`);
    await expect(page.locator('#eqSlots [data-slot="weapon"]')).toContainText(D[s0.bag[wi]].name);
    await expect(page.locator(`#eqBag button[data-bag="${wi}"]`)).toHaveClass(/worn/);
    await expect(page.locator('#eqBag button[data-bag="0"]')).not.toHaveClass(/worn/);

    // A top adds HP (补丁皮甲: 6 + 2.4 × 1 = 8.4 → 8); take it off again
    const hp1 = s1.maxHp;
    await wearFromBag(page, ai, tap);
    expect((await st(page)).maxHp).toBe(hp1 + 8);
    await page.screenshot({ path: `${SHOTS}/${tag}_equip.png` });
    // tapping a worn slot shows that piece with 卸下 (BACKLOG 66)
    await press(page, '#eqSlots [data-slot="top"]', tap);
    await press(page, '#eqDetail button[data-unwear="top"]', tap);
    expect((await st(page)).maxHp).toBe(hp1);
    await wearFromBag(page, ai, tap);

    // Forge the new weapon once (first levels always succeed), then switch back: the old sword is still +0
    await page.evaluate(() => { window.__game.save.gold = 5000; window.__game.flags({ rescued: { bruno: true } }); }); // forge open (BACKLOG 26)
    const s15 = await st(page); // the panel reads the new stats
    for (const w of [`物理攻击 ${Math.round(s15.atk)}`, `生命上限 ${s15.maxHp}`, `暴击率 ${Math.round(s15.crit * 1000) / 10}%`]) await expect(page.locator('#eqStats')).toContainText(w);
    await press(page, '#ovEquip button[data-act="panelBack"]', tap);
    await expect(page.locator('#townMeta')).toHaveText(/^金币 \d+$/); // the stats are in the equipment panel only (BACKLOG 234)
    await press(page, '#ovTown button[data-act="forgePanel"]', tap);
    await expect(page.locator('#fInfo')).toContainText(`+0 ${D[s0.bag[wi]].name}`);
    await press(page, '#bForge', tap);
    await expect(page.locator('#fMsg')).toHaveText(/强化成功/);
    await expect(page.locator('#fInfo')).toContainText(`+1 ${D[s0.bag[wi]].name}`);
    if (tag !== 'd') await page.screenshot({ path: `${SHOTS}/${tag}_forge.png` });
    expect((await st(page)).lvs[wi]).toBe(1);
    await press(page, '#ovForge button[data-act="town"]', tap);
    await press(page, '#ovTown button[data-act="equip"]', tap);
    await wearFromBag(page, 0, tap);
    expect((await st(page)).wlv).toBe(0);
    await expect(page.locator(`#eqBag button[data-bag="${wi}"]`)).toContainText(`+1 ${D[s0.bag[wi]].name}`);
    await wearFromBag(page, wi, tap);
    const s2 = await st(page);
    expect(s2.wlv).toBe(1);

    // The next run uses the new gear: max HP from the armor
    await press(page, '#ovEquip button[data-act="panelBack"]', tap);
    await press(page, '#ovTown button[data-act="depart"]', tap);
    await press(page, '#dgList button[data-dg="0"]', tap);
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    expect((await st(page)).hero.maxHp).toBe(s2.maxHp);

    // Gear survives a reload
    await page.reload();
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    const s3 = await st(page);
    expect([s3.worn, s3.lvs, s3.atk]).toEqual([s2.worn, s2.lvs, s2.atk]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
