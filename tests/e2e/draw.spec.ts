import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 87: 拔刀术 held for real (a key on the desktop, a finger on the portrait touch key), 剑气斩 pressed into the sheath
// twice while it charges, then let go: the dash, the cut on the post and the two slashes flying after it. In the 修炼场 before
// 转职 (`?dev&dojo`, Lv20, 学会全部技能, no cooldown). The numbers are checked in tests/unit/draw.test.ts; the screenshots
// are for looking at (the charge's light, the notches on the sheath, the release and the slashes).

const charge = (page: Page) => page.evaluate(() => window.__game.state().charge as { t: number; p: number; stored: number } | null);
/** Key code and touch key of skill `k`'s slot on the bar. */
const slotOf = (page: Page, k: string) => page.evaluate((id) => { const G = window.__game, i = G.bar().indexOf(id); return { code: G.D.skillbar.keys[i]?.[0] as string, i }; }, k);
/** The centre of the touch key for skill `k` (turning to its page first). */
async function touchKey(page: Page, k: string): Promise<{ x: number; y: number }> {
  if (!(await page.locator(`.b[data-k="${k}"]`).count())) await page.locator('#bFlip').tap();
  const b = (await page.locator(`.b[data-k="${k}"]`).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 拔刀术 held, 剑气斩 pressed into the sheath twice, let go`, async ({ browser }) => {
    const mobile = tag === 'p';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => window.__game.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true, noCd: true } }));
    expect((await slotOf(page, 'draw')).i).toBeGreaterThanOrEqual(0); expect((await slotOf(page, 'slash')).i).toBeGreaterThanOrEqual(0);
    // a post 150 px ahead (a full charge dashes 200 px through it) and one 360 px ahead for the slashes that follow
    await page.evaluate(() => {
      const G = window.__game; G.dojo.post(); const [p, q] = G.ents.filter((e: { kind: string }) => e.kind === 'post'), h = G.hero;
      h.x = 200; h.y = p.y; h.face = 1; p.x = 350; q.x = 560; q.y = p.y;
    });

    const cdp = mobile ? await page.context().newCDPSession(page) : null;
    const A = mobile ? { ...(await touchKey(page, 'draw')), id: 0 } : null, B = mobile ? { ...(await touchKey(page, 'slash')), id: 1 } : null;
    const drawKey = (await slotOf(page, 'draw')).code, slashKey = (await slotOf(page, 'slash')).code;
    // hold 拔刀术
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A!] });
    else await page.keyboard.down(drawKey);
    await expect.poll(async () => (await charge(page))?.p ?? 0).toBeGreaterThan(0.3);
    await page.screenshot({ path: `${SHOTS}/${tag}_draw_charge.png` });
    // two 剑气斩 into the sheath (a second finger on its key while the first stays down)
    for (let n = 1; n <= 2; n++) {
      if (cdp) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A!, B!] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [B!] }); }
      else await page.keyboard.press(slashKey);
      await expect.poll(async () => (await charge(page))?.stored ?? 0).toBe(n);
    }
    expect((await charge(page))!.p).toBeLessThan(1); // still charging: not let go by the second finger
    await expect.poll(async () => (await charge(page))?.p ?? 0).toBe(1);
    await page.screenshot({ path: `${SHOTS}/${tag}_draw_full.png` });
    // let go: the dash, then the slashes follow the cut
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.keyboard.up(drawKey);
    await page.waitForFunction(() => { const h = window.__game.hero; return h.mkey === 'draw' && h.mt >= 0.08; });
    await page.screenshot({ path: `${SHOTS}/${tag}_draw_dash.png` });
    await page.waitForFunction(() => window.__game.projs.filter((p: { look?: string }) => p.look === 'line').length >= 1);
    await page.screenshot({ path: `${SHOTS}/${tag}_draw_slashes.png` });
    await expect.poll(() => page.evaluate(() => window.__game.dojo.stats().moves.draw?.hits ?? 0)).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => window.__game.dojo.stats().moves.slash?.hits ?? 0)).toBe(2);
    const b = await page.evaluate(() => window.__game.stats().branch);
    expect(b.stored).toBe(2); expect(b.draws.n).toBe(1); expect(b.draws.avg).toBeGreaterThan(1);
    await cdp?.detach();
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
