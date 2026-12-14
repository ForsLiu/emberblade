import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 97 (Q62): on a landscape phone the skill keys sit over the right of the scene, and a dash to the room's right wall
// left the hero behind them. 拔刀术 (held on its real touch key) and 夺血 are cast toward the wall of the 修炼场: while the
// hero's body is behind the key cluster the keys fade further (`body.behind`); back in the middle of the room they do not.

/** The centre of the touch key for skill `k` (turning to its page first). */
async function touchKey(page: Page, k: string): Promise<{ x: number; y: number }> {
  if (!(await page.locator(`.b[data-k="${k}"]`).count())) await page.locator('#bFlip').tap();
  const b = (await page.locator(`.b[data-k="${k}"]`).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
const behind = (page: Page) => page.evaluate(() => document.body.classList.contains('behind'));
const keyOpacity = (page: Page) => page.evaluate(() => Number(getComputedStyle(document.querySelector('#btns .b:not([hidden])')!).opacity));
/** Puts the hero `back` px left of the room's right wall, facing it, and waits for the camera to settle. */
async function nearWall(page: Page, back: number): Promise<void> {
  await page.evaluate(() => { const h = window.__game.hero; h.x = 99999; h.face = 1; });
  await page.waitForFunction(() => window.__game.hero.x < 99999);
  await page.evaluate((b) => { const h = window.__game.hero; h.x -= b; h.face = 1; }, back);
  await page.waitForTimeout(1200);
}

test('l: a dash to the right wall fades the touch keys over the hero, and only then', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.landscape, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
  const errors = collectErrors(page, 'l ');
  await page.goto('./?dev&dojo');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => window.__game.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true, noCd: true } }));
  const cdp = await ctx.newCDPSession(page);

  // mid-room: the keys stay as they were
  await page.evaluate(() => { const h = window.__game.hero; h.x = 300; h.face = 1; });
  await page.waitForTimeout(1200);
  expect(await behind(page)).toBe(false);
  const normal = await keyOpacity(page);

  // 拔刀术 held for 0.9 s toward the wall: the dash ends against it, behind the keys
  await nearWall(page, 230);
  expect(await behind(page)).toBe(false); // 230 px from the wall the hero is still clear of them
  const A = { ...(await touchKey(page, 'draw')), id: 0 };
  // held until the charge is full in game time (a wall-clock hold charged less on a loaded runner, CI on #105), then let go
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A] });
  await page.waitForFunction(() => (window.__game.state().charge?.p ?? 0) >= 1);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => !window.__game.state().charge && window.__game.hero.mkey !== 'draw');
  await expect.poll(() => behind(page)).toBe(true);
  expect(await keyOpacity(page)).toBeLessThan(normal);
  await page.screenshot({ path: `${SHOTS}/l_behind_draw.png` });

  // 夺血 at the wall: still behind, the keys still faint
  const B = { ...(await touchKey(page, 'drain')), id: 0 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [B] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(800);
  expect(await behind(page)).toBe(true);
  await page.screenshot({ path: `${SHOTS}/l_behind_drain.png` });

  // walked back to the middle: as before
  await page.evaluate(() => { window.__game.hero.x = 300; });
  await page.waitForTimeout(1200);
  expect(await behind(page)).toBe(false);
  expect(await keyOpacity(page)).toBe(normal);
  await cdp.detach();
  expect(errors).toEqual([]);
  await ctx.close();
});
