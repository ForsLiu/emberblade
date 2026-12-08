import { test, expect } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 07: a dungeon has three rooms; clearing one opens the door on the right, walking in enters the next room,
// HP and MP carry over, and only the boss room's door leads to the result.
for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: rooms, doors and HP carried between rooms`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await enterDungeon(page, 0, tap);
    expect(await page.evaluate(() => { const s = window.__game.state(); return [s.room, s.rooms]; })).toEqual([0, 3]);

    // clear room 1: the door opens and the hint points to the next room
    await page.evaluate(() => { const G = window.__game; G.wave(99); G.hero.hp = 77; G.hero.mp = 5; });
    await expect.poll(() => page.evaluate(() => window.__game.state().doorOpen)).toBe(true);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_room1_door.png` });

    // walk into the door: room 2, same HP, the hero starts on the left
    await page.evaluate(() => { window.__game.hero.x = 1040 - 50; });
    await expect.poll(() => page.evaluate(() => window.__game.state().room)).toBe(1);
    const s = await page.evaluate(() => window.__game.state());
    expect([s.mode, s.doorOpen, s.hero.hp, s.hero.x < 120]).toEqual(['play', false, 77, true]);
    expect(s.hero.mp).toBeGreaterThanOrEqual(5);
    expect(s.hero.mp).toBeLessThan(s.hero.maxMp);
    await expect.poll(() => page.evaluate(() => window.__game.state().monsters.length)).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_room2.png` });

    // room 2's door leads to the boss room, whose door leads to the result
    await page.evaluate(() => { const G = window.__game; G.wave(99); G.hero.x = 1040 - 50; });
    await expect.poll(() => page.evaluate(() => window.__game.state().room)).toBe(2);
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.kind)).toBe('boss');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS}/${tag}_room3_boss.png` });
    await page.evaluate(() => { const G = window.__game; G.wave(99); G.hero.x = 1040 - 50; });
    await expect(page.locator('#ovResult')).toHaveClass(/show/);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
