// BACKLOG 265b: the 枪手's and the 魔法师's pictures come in files of their own. The title does not wait for them; its buttons
// do, however late they come, and then nothing is missing.
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, openGame, SHOTS } from './helpers';

/** Points drawn in each canvas under `sel`. */
const inked = (page: Page, sel: string): Promise<number[]> => page.$$eval(`${sel} canvas`, (all) => all.map((c) => { const cv = c as HTMLCanvasElement, d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }));

test('the title is up without the classes\' files; 新游戏 waits for them, one failing twice, then every card is drawn', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  let open = (): void => {}, mageTries = 0; const held = new Promise<void>((r) => { open = r; });
  await page.route(/kit_gunner/, async (r) => { await held; await r.continue(); });
  await page.route(/kit_mage/, (r) => (++mageTries < 3 ? r.abort() : r.continue()));
  await page.goto('./'); await expect(page.locator('#ovTitle')).toHaveClass(/show/); await expect(page.locator('#loading')).toHaveCount(0);
  await page.click('[data-act="settings"]'); await expect(page.locator('#ovSettings')).toHaveClass(/show/); await page.click('#ovSettings [data-act="back"]'); // what draws no hero does not wait
  await page.click('#tNew'); await expect(page.locator('#loading')).toHaveText('正在点灯……'); await page.screenshot({ path: `${SHOTS}/d_265b_wait.png` });
  await page.keyboard.press('Enter'); await expect.poll(() => mageTries, { timeout: 10_000 }).toBeGreaterThanOrEqual(3);
  await expect(page.locator('#ovTitle')).toHaveClass(/show/); await expect(page.locator('#loading')).toHaveCount(1); // the other one still out
  open(); await expect(page.locator('#ovRoster')).toHaveClass(/show/); await expect(page.locator('#loading')).toHaveCount(0);
  await page.click('#rsCards [data-new="0"]'); await page.click('#nmOk'); await expect(page.locator('#ovClass')).toHaveClass(/show/);
  const ink = await inked(page, '#clsCards'); expect(ink.length).toBeGreaterThanOrEqual(3); for (const n of ink.slice(0, 3)) expect(n).toBeGreaterThan(300);
  await page.screenshot({ path: `${SHOTS}/d_265b_cards.png` });
  expect(errors).toEqual([]);
});

test('no network once the title is up: another class\'s character is played all the same, every branch on the guild\'s cards', async ({ page, context }) => {
  const errors = collectErrors(page); await openGame(page); await context.setOffline(true);
  await page.evaluate(() => { const G = window.__game; G.goto('town'); });
  for (const [cls, branch] of [['swordsman', null], ['gunner', null], ['gunner', 'cannon'], ['gunner', 'clock'], ['gunner', 'pistol'], ['mage', null], ['mage', 'element'], ['mage', 'summon'], ['mage', 'chrono']] as const) {
    await page.evaluate(([c, b]) => { const G = window.__game; G.save.cls = c; G.save.branch = b; G.goto('play', 0); }, [cls, branch] as const);
    await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/d_265b_${cls}_${branch ?? 'none'}.png` });
  }
  expect(errors).toEqual([]);
});
