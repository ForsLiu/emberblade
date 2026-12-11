import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 09: 落星镇 has 装备 (three slots, click a bag entry to wear it) and 强化 (the worn weapon; the level stays with it).

const press = (page: Page, sel: string, tap: boolean) => (tap ? page.tap(sel) : page.click(sel));
const st = (page: Page) => page.evaluate(() => window.__game.state());

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: wear a new weapon and armor in 落星镇, stats change; forge level stays with the weapon`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);

    // Clear 黑泥洼 with the auto-fighter so the bag has real drops, then go back to 落星镇
    await enterDungeon(page, 0, tap);
    await page.evaluate(() => { const G = window.__game; G.D.hero.atk = 420; G.auto(true); });
    await expect.poll(async () => (await st(page)).mode, { timeout: 120_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => { const G = window.__game; G.auto(false); G.D.hero.atk = 60; });
    await press(page, '#rNext', tap);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    // Make sure the bag has another weapon and an armor to try on (drops are random; this only adds what is missing)
    await page.evaluate(() => {
      // (a second 守灯人的旧剑 can drop, so the other weapon must be a different piece)
      const G = window.__game, E = G.D.equipment;
      if (!G.save.bag.some((b: any) => b.id !== 0 && E[b.id].slot === 'weapon')) G.save.bag.push({ id: 1, lv: 0, fails: 0 });
      if (!G.save.bag.some((b: any) => E[b.id].slot === 'armor')) G.save.bag.push({ id: 4, lv: 0, fails: 0 });
    });

    const s0 = await st(page);
    await expect(page.locator('#townMeta')).toContainText(`攻击 ${Math.round(s0.atk)}`);
    await expect(page.locator('#townMeta')).toContainText(`生命 ${s0.maxHp}`);
    await press(page, '#ovTown button[data-act="equip"]', tap);
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    await expect(page.locator('#eqSlots [data-slot]')).toHaveText([/武器.*守灯人的旧剑/, /防具.*空/, /饰品.*空/]);
    await expect(page.locator('#eqBag button')).toHaveCount(s0.bag.length);
    await expect(page.locator('#eqBag button[data-bag="0"]')).toBeDisabled();

    // Wear the first other weapon: attack changes on the panel and in the game
    const D = await page.evaluate(() => window.__game.D.equipment.map((e: any) => ({ name: e.name, slot: e.slot, atk: e.atk || 0, hp: e.hp || 0 })));
    const wi = s0.bag.findIndex((id: number) => id !== 0 && D[id].slot === 'weapon');
    await press(page, `#eqBag button[data-bag="${wi}"]`, tap);
    const s1 = await st(page);
    expect(s1.worn.weapon).toBe(wi);
    expect(s1.atk).toBeCloseTo(60 * (1 + D[s0.bag[wi]].atk), 6);
    expect(s1.atk).not.toBeCloseTo(s0.atk, 6);
    await expect(page.locator('#eqStats')).toContainText(`攻击 ${Math.round(s1.atk)}`);
    await expect(page.locator('#eqSlots [data-slot="weapon"]')).toContainText(D[s0.bag[wi]].name);
    await expect(page.locator(`#eqBag button[data-bag="${wi}"]`)).toBeDisabled();
    await expect(page.locator('#eqBag button[data-bag="0"]')).toBeEnabled();

    // Armor adds HP; take it off again
    const ai = s0.bag.findIndex((id: number) => D[id].slot === 'armor');
    await press(page, `#eqBag button[data-bag="${ai}"]`, tap);
    expect((await st(page)).maxHp).toBe(s0.maxHp + D[s0.bag[ai]].hp);
    await page.screenshot({ path: `${SHOTS}/${tag}_equip.png` });
    await press(page, '#eqSlots button[data-unwear="armor"]', tap);
    expect((await st(page)).maxHp).toBe(s0.maxHp);
    await press(page, `#eqBag button[data-bag="${ai}"]`, tap);

    // Forge the new weapon once (first levels always succeed), then switch back: the old sword is still +0
    await page.evaluate(() => { window.__game.save.gold = 5000; window.__game.flags({ rescued: { bruno: true } }); }); // forge open (BACKLOG 26)
    await press(page, '#ovEquip button[data-act="town"]', tap);
    await press(page, '#ovTown button[data-act="forgePanel"]', tap);
    await expect(page.locator('#fInfo')).toContainText(`+0 ${D[s0.bag[wi]].name}`);
    await press(page, '#bForge', tap);
    await expect(page.locator('#fMsg')).toHaveText(/强化成功/);
    await expect(page.locator('#fInfo')).toContainText(`+1 ${D[s0.bag[wi]].name}`);
    if (tag !== 'd') await page.screenshot({ path: `${SHOTS}/${tag}_forge.png` });
    expect((await st(page)).lvs[wi]).toBe(1);
    await press(page, '#ovForge button[data-act="town"]', tap);
    await press(page, '#ovTown button[data-act="equip"]', tap);
    await press(page, '#eqBag button[data-bag="0"]', tap);
    expect((await st(page)).wlv).toBe(0);
    await expect(page.locator(`#eqBag button[data-bag="${wi}"]`)).toContainText(`+1 ${D[s0.bag[wi]].name}`);
    await press(page, `#eqBag button[data-bag="${wi}"]`, tap);
    const s2 = await st(page);
    expect(s2.wlv).toBe(1);

    // The next run uses the new gear: max HP from the armor
    await press(page, '#ovEquip button[data-act="town"]', tap);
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
