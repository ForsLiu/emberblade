import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 25: on the first clear of 黑泥洼, 老霍克 says d1.patrol in a speech bubble over his head when he enters the
// boss room. The bubble must be readable on every screen (font at least 12 CSS px, box inside the canvas) and drawn
// in 深靛 with the text on it.

/** Waits for the boss to land with his bubble up, freezes, and checks the bubble; `tag` names the screenshot. */
async function checkPatrol(page: Page, tag: string): Promise<void> {
  await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.z ?? 1), { timeout: 15000 }).toBe(0);
  await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key ?? null)).toBe('d1.patrol');
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/${tag}_bubble_patrol.png` });
  const r = await page.evaluate(() => {
    const G = window.__game, b = G.state().bubble!, cv = document.getElementById('cv') as HTMLCanvasElement, box = cv.getBoundingClientRect();
    // a pixel just inside the bubble's top-left corner, right of the speaker's 对话头像 (BACKLOG 182), in canvas pixels
    const k = cv.width / box.width, d = cv.getContext('2d')!.getImageData(Math.round((b.x + b.face - box.left + 3) * k), Math.round((b.y - box.top + 3) * k), 1, 1).data;
    return { b, box: { l: box.left, t: box.top, r: box.right, btm: box.bottom }, px: [d[0], d[1], d[2]], seen: G.state().flags.seen };
  });
  expect(r.b.who).toBe('hock');
  expect(r.b.text).toBe('……三更天。灯，查过了。');
  expect(r.b.fontCss).toBeGreaterThanOrEqual(12);
  expect(r.b.x).toBeGreaterThanOrEqual(r.box.l); expect(r.b.y).toBeGreaterThanOrEqual(r.box.t);
  expect(r.b.x + r.b.w).toBeLessThanOrEqual(r.box.r + 1); expect(r.b.y + r.b.h).toBeLessThanOrEqual(r.box.btm + 1);
  // 深靛 #232a4a
  expect(Math.abs(r.px[0] - 0x23) + Math.abs(r.px[1] - 0x2a) + Math.abs(r.px[2] - 0x4a)).toBeLessThan(12);
  expect(r.seen).toContain('d1.patrol');
}

test('d: 老霍克 says d1.patrol on the first clear, readable, and not again on a replay', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await enterDungeon(page, 0);
  await checkPatrol(page, 'd');
  // the bubble follows 老霍克: move him 60 px and step one frame
  const x0 = await page.evaluate(() => window.__game.state().bubble!.x);
  const css = await page.evaluate(() => window.__game.view.css);
  await page.evaluate(() => { const G = window.__game; G.game.boss.x -= 60; G.game.stepN = 1; });
  await expect.poll(() => page.evaluate(() => window.__game.game.stepN)).toBe(0);
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.__game.state().bubble!.x)).toBeCloseTo(x0 - 60 * css, -1);
  // the hero attacks while the bubble is up (real key)
  await page.evaluate(() => { window.__game.game.frozen = false; });
  const uses = () => page.evaluate(() => Object.values(window.__game.stats().moves as Record<string, { uses: number }>).reduce((a, m) => a + m.uses, 0));
  const u0 = await uses();
  await page.keyboard.press('KeyX');
  await expect.poll(uses).toBeGreaterThan(u0);
  expect(await page.evaluate(() => window.__game.state().bubble?.key)).toBe('d1.patrol');
  // a replay after the clear: the boss comes in silently
  await page.evaluate(() => { const G = window.__game; G.game.frozen = false; G.save.cleared = 1; G.save.lv = 5; G.goto('play', 0); G.game.god = true; G.room(2); });
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.z ?? 1), { timeout: 15000 }).toBe(0);
  expect(await page.evaluate(() => window.__game.state().bubble)).toBeNull();
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const [tag, vp] of [['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: the d1.patrol bubble is readable on a phone`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp);
    const errors = collectErrors(page, tag + ' ');
    await openGame(page);
    await enterDungeon(page, 0, true);
    await checkPatrol(page, tag);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
