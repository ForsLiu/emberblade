import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 75: C (or the touch 翻滚 button) rolls forward through a monster, invincible on the way (white outline).

/** One monster left in the room, held in place 34 px ahead of the hero; god mode so nothing else matters. */
async function setUp(page: Page): Promise<number> {
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { team: number; dead?: boolean }) => e.team === 1 && !e.dead)), { timeout: 15000 }).toBe(true);
  return page.evaluate(() => {
    const G = window.__game, h = G.hero, m = G.ents.find((e: { team: number; dead?: boolean }) => e.team === 1 && !e.dead);
    for (const e of G.ents) if (e.team === 1 && e !== m) e.remove = true;
    G.game.god = true; h.x = 300; h.y = 222; h.face = 1; h.vx = 0; h.state = 'idle'; h.backCd = 0;
    m.x = 334; m.y = 222; m.vx = 0; m.stun = 99; m.state = 'hurt'; m.st = 0;
    return m.x;
  });
}
async function rollThrough(page: Page, tap: boolean, shot: string): Promise<void> {
  const mx = await setUp(page);
  // freeze on the first frame a third of the way into the roll, for the screenshot
  const frozen = page.evaluate(() => new Promise<void>((done) => {
    const G = window.__game, check = () => { const h = G.hero; if (h.mkey === 'roll' && h.mt > 0.1) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }));
  if (tap) await page.tap('.b[data-a="roll"]'); else await page.keyboard.press('KeyC');
  await frozen;
  expect(await page.evaluate(() => { const h = window.__game.hero; return [h.mkey, h.z, h.inv > 0]; })).toEqual(['roll', 0, true]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/${shot}.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).not.toBe('move');
  expect(await page.evaluate(() => window.__game.hero.x)).toBeGreaterThan(mx + 10);
}

test('d: C rolls through a monster', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop);
  const errors = collectErrors(page);
  await openGame(page);
  await enterDungeon(page);
  await rollThrough(page, false, 'd_roll');
  // the three branches' looks (cloak, wisps, coat) tucked into the ball
  for (const b of ['blood', 'rune', 'saint']) {
    await page.evaluate((br) => { window.__game.save.branch = br; }, b);
    await rollThrough(page, false, `d_roll_${b}`);
  }
  expect(errors).toEqual([]);
});

for (const [tag, vp] of [['m_land', VIEWPORTS.landscape], ['m_port', VIEWPORTS.portrait]] as const) {
  test(`${tag}: the 翻滚 button rolls through a monster`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp);
    const errors = collectErrors(page);
    await openGame(page);
    await enterDungeon(page, 0, true);
    await expect(page.locator('.b[data-a="roll"]')).toBeVisible();
    await expect(page.locator('.b[data-a="jump"] small')).toHaveText('空格');
    await rollThrough(page, true, `${tag}_roll`);
    await page.screenshot({ path: `${SHOTS}/${tag}_roll_btns.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
