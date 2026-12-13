import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 47: 灵阵师 in the 修炼场 (dev mode, `?dev&dojo&branch=rune`): the look (grey long coat, rune-lit left arm with a
// chain, wisps), three 冰魂阵 circles on the ground (rune rings, ice signs, ghost faces; three HUD rings) laid
// with real key presses / buttons, and 镇魂斩 blowing them all up (pillars of light). The numbers are checked in
// tests/unit/rune.test.ts; the screenshots are for looking at.

const st = (page: Page) => page.evaluate(() => { const s = window.__game.state(); return { branch: s.branch, move: s.hero.move, circles: s.circles.length }; });
const place = (page: Page, dx: number) => page.evaluate((d) => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x + d; h.y = p.y; h.face = 1; }, dx);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 灵阵师 — three 冰魂阵 and a 镇魂斩 on a post`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tag === 'p', isMobile: tag === 'p' }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo&learn=all&branch=rune'); // 镇魂斩 by 学会全部技能 since BACKLOG 91 (王道关's, 修炼场 only)
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now (level-taught and master skills need their level)
    expect((await st(page)).branch).toBe('rune');
    await page.evaluate(() => { window.__game.dojo.set({ hero: { infMp: true, noCd: true } }); });
    const key = (k: 'iceCircle' | 'requiem') => pressSkill(page, k, tag !== 'd'); // its slot on the bar (BACKLOG 83)

    // three 冰魂阵 with its real key / button on the bar: one on the post, one either side of it
    for (const [i, dx] of [-50, -110, 10].entries()) {
      await place(page, dx);
      await key('iceCircle');
      await expect.poll(async () => (await st(page)).circles).toBe(i + 1);
      await expect.poll(async () => (await st(page)).move).toBeNull();
    }
    await place(page, -150);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_rune_circles.png` });
    const dmg0 = await page.evaluate(() => window.__game.dojo.stats().total);

    // 镇魂斩: every circle blows up at once (pillars of light), then none is left
    await place(page, -40);
    await key('requiem');
    await expect.poll(async () => (await st(page)).circles).toBe(0);
    await page.waitForTimeout(60);
    await page.screenshot({ path: `${SHOTS}/${tag}_rune_detonate.png` });
    await expect.poll(() => page.evaluate(() => window.__game.dojo.stats().moves.requiem?.hits ?? 0)).toBeGreaterThan(1);
    expect(await page.evaluate(() => window.__game.dojo.stats().total)).toBeGreaterThan(dmg0);
    expect(await page.evaluate(() => window.__game.stats().branch.detonated)).toBe(1);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// BACKLOG 81: no cap on circles. In the 修炼场 with no cooldown, eight 冰魂阵 in a row (real Q) all stay on the ground (the
// HUD shows six rings and ×8), then a 镇魂斩 blows all eight up at once.
test('d: 灵阵师 — eight 冰魂阵 with no cooldown all stay, then one 镇魂斩', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all&branch=rune'); // 镇魂斩 by 学会全部技能 since BACKLOG 91 (王道关's, 修炼场 only)
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now (level-taught and master skills need their level)
  await page.evaluate(() => { window.__game.dojo.set({ hero: { infMp: true, noCd: true } }); });
  for (let i = 0; i < 8; i++) {
    await place(page, -260 + i * 40);
    await pressSkill(page, 'iceCircle', false);
    await expect.poll(async () => (await st(page)).circles).toBe(i + 1);
    await expect.poll(async () => (await st(page)).move).toBeNull();
  }
  expect((await st(page)).circles).toBe(8);
  await place(page, -320);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/d_rune_eight.png` });
  await place(page, -40);
  await pressSkill(page, 'requiem', false);
  await expect.poll(async () => (await st(page)).circles).toBe(0);
  await page.waitForTimeout(60);
  await page.screenshot({ path: `${SHOTS}/d_rune_eight_detonate.png` });
  expect(await page.evaluate(() => window.__game.stats().branch.detonated)).toBe(1);
  expect(errors).toEqual([]);
  await ctx.close();
});
