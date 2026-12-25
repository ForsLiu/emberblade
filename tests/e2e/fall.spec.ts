import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 11: the hero falls → 陨落 panel (你陨落了。 + one forgotten small thing) → 再来 restarts the same dungeon
// from room 1, or 回落星镇; equipment picked up before the fall stays in the bag.
const things: string[] = JSON.parse(fs.readFileSync('data/text.json', 'utf8')).forgotten;
/** One deadly blow, on the first frame it can land: the hero may be invincible just then (a back step, getting up) and it would miss (BACKLOG 184). */
const kill = (page: Page) => page.waitForFunction(() => {
  const E = window.__game;
  return E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10) as boolean;
}, undefined, { polling: 'raf', timeout: 5_000 });

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: fall, keep the loot, 再来 starts the same dungeon from room 1, then 回落星镇`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    await openGame(page);

    // 新游戏 → opening lines → 落星镇; 旧矿坑 is open (as if 黑泥洼 was cleared)
    await press('#ovTitle button[data-act="new"]');
    await press('#rsCards [data-new]');
    await press('#ovName button[data-act="nameOk"]');
    await press('#ovClass button[data-act="classOk"]');
    for (let n = 0; n < 3; n++) await press('#ovStory');
    await page.evaluate(() => { window.__game.save.cleared = 1; window.__game.save.lv = 5; });
    await departTo(page, 1, tap);

    // fight in room 1 until a piece of equipment is picked up, then go to room 2 and fall there
    await page.evaluate(() => { const G = window.__game; G.D.growth.slots.weapon.patk = [80, 0]; /* 400 × 0.2, BACKLOG 78 */ G.D.drops.equip.normal.mob.chance = 1; G.auto(true); });
    await expect.poll(() => page.evaluate(() => window.__game.state().loot.length), { timeout: 60_000, intervals: [300] }).toBeGreaterThan(0);
    await page.evaluate(() => { const G = window.__game; G.auto(false); G.room(1); });
    await expect.poll(() => page.evaluate(() => window.__game.state().room)).toBe(1);
    const bag: number[] = await page.evaluate(() => window.__game.state().bag);
    expect(bag.length).toBeGreaterThan(1);
    await page.waitForTimeout(400);
    await kill(page);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode), { timeout: 6_000 }).toBe('over');
    await expect(page.locator('#ovOver')).toHaveClass(/show/);
    await expect(page.locator('#oTitle')).toHaveText('你陨落了。');
    const line1 = (await page.locator('#oForgot').textContent()) ?? '';
    expect(line1).toMatch(/^这次你忘了：.+。$/);
    expect(things).toContain(line1.slice('这次你忘了：'.length, -1));
    await expect(page.locator('#ovOver button[data-act="again"]')).toHaveText('再来');
    await expect(page.locator('#ovOver button[data-act="town"]')).toHaveText('回落星镇');
    await page.screenshot({ path: `${SHOTS}/${tag}_fall.png` });

    // 再来: same dungeon, room 1, full HP, bag kept (also in storage)
    await press('#ovOver button[data-act="again"]');
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    const s = await page.evaluate(() => { const st = window.__game.state(); return { dungeon: st.dungeon, room: st.room, hp: st.hero.hp, maxHp: st.hero.maxHp, bag: st.bag, loot: st.loot }; });
    expect(s).toMatchObject({ dungeon: 1, room: 0, bag, loot: [] });
    expect(s.hp).toBe(s.maxHp);
    const stored = await page.evaluate(() => window.__game.stored().bag.map((b: { id: number }) => b.id));
    expect(stored).toEqual(bag);
    await page.screenshot({ path: `${SHOTS}/${tag}_fall_again.png` });

    // fall again: a different small thing; 回落星镇 goes to town
    await page.waitForTimeout(400);
    await kill(page);
    await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
    const line2 = await page.locator('#oForgot').textContent();
    expect(line2).not.toBe(line1);
    await press('#ovOver button[data-act="town"]');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect(page.locator('#townMeta')).toHaveText(/^金币 \d+$/); // only the gold (BACKLOG 234)
    expect(await page.evaluate(() => window.__game.save.bag.map((b: { id: number }) => b.id))).toEqual(bag);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
