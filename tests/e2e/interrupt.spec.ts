import { test, expect } from '@playwright/test';
import { collectErrors, enterDungeon, yellowUnderBossBar, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 16: the boss's weak spot lights up during wind-ups; a heavy hit then interrupts it with a "打断！" effect.
// There is no stagger bar any more.
for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: heavy hit interrupts a boss wind-up; no stagger bar`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await enterDungeon(page, 0, tap);
    await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state)).toMatch(/idle|walk/);

    // freeze with the boss in its swing wind-up: the weak spot is lit
    await page.evaluate(() => {
      const G = window.__game, b = G.game.boss, h = G.hero;
      h.x = b.x - 50; h.y = b.y; h.face = 1; b.face = -1;
      b.state = 'wind'; b.mv = 'swing'; b.st = 0; b.brkCd = 0; G.game.frozen = true;
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}/${tag}_boss_windup.png` });
    expect(await yellowUnderBossBar(page), 'no stagger bar under the boss HP bar').toBe(0);

    // a heavy hit (重劈's data) interrupts it
    const r = await page.evaluate(() => {
      const G = window.__game, b = G.game.boss;
      G.hitTarget(G.hero, b, G.D.moves.atk3.hits[0], G.hero.x);
      G.game.frozen = false;
      return { state: b.state, n: G.stats().bossInterrupts };
    });
    expect(r).toEqual({ state: 'interrupted', n: 1 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_boss_interrupt.png` });
    expect(await yellowUnderBossBar(page), 'still no stagger bar').toBe(0);

    // the next wind-up during the cooldown is not interrupted
    const again = await page.evaluate(() => {
      const G = window.__game, b = G.game.boss;
      b.state = 'wind'; b.mv = 'charge'; b.st = 0; G.hitTarget(G.hero, b, G.D.moves.atk3.hits[0], G.hero.x);
      return [b.state, G.stats().bossInterrupts];
    });
    expect(again).toEqual(['wind', 1]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
