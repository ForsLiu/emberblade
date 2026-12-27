import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 48, 92: 剑圣 in the 修炼场 (dev mode, `?dev&dojo&branch=saint`): the look holding 巨剑 (white-and-azure coat, high
// ponytail, 太刀 at the hip and 短剑 at the lower back), two stacks after 挑天斩 → 弧光斩, then 换剑 with real presses: the
// four-way panel over the head with the darker picture and its indigo rim (time at 0.25), and the four weapons picked —
// on a keyboard with A, the down arrow, D and W, on a phone by tapping the cells — each one a 连斩心得 stack and its own
// 横斩; the screenshots show each weapon in hand. The numbers are checked in tests/unit/saint.test.ts and swap.test.ts.

const st = (page: Page) => page.evaluate(() => { const s = window.__game.state(); return { branch: s.branch, move: s.hero.move, weapon: s.weapon, open: s.swapOpen, chain: s.chain }; });
const place = (page: Page, dx: number) => page.evaluate((d) => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x + d; h.y = p.y; h.face = 1; }, dx);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 剑圣 — 巨剑, two stacks, 换剑 to each of the four weapons`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tag === 'p', isMobile: tag === 'p' }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo&branch=saint');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now
    expect(await st(page)).toMatchObject({ branch: 'saint', weapon: 'great', open: false, chain: 0 });
    await page.evaluate(() => { window.__game.dojo.set({ hero: { infMp: true } }); });
    const key = (k: 'rise' | 'arc' | 'swap') => pressSkill(page, k, tag !== 'd'); // its slot on the bar (BACKLOG 83)
    const done = () => expect.poll(async () => (await st(page)).move).toBeNull();

    // 巨剑 in hand, the other two worn
    await place(page, -70);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_saint_great.png` });

    // 挑天斩 → 弧光斩: two stacks
    for (const [i, k] of (['rise', 'arc'] as const).entries()) { await place(page, -60); await key(k); await expect.poll(async () => (await st(page)).chain).toBe(i + 1); await done(); }

    // 换剑: the panel, time slowed; each pick a weapon, a stack, and its own 横斩
    const picks: [string, string, string][] = [['tachi', 'KeyA', 'tachi'], ['dual', 'ArrowDown', 'dual'], ['light', 'KeyD', 'light'], ['great', 'KeyW', 'great']];
    for (const [n, [id, code, shot]] of picks.entries()) {
      await place(page, -90);
      await expect.poll(() => page.evaluate(() => window.__game.hero.cds.swap ?? 0)).toBe(0);
      await key('swap');
      await expect.poll(async () => (await st(page)).open).toBe(true);
      if (n === 0) {
        // time runs at a quarter: half a second of real time is about an eighth of game time
        const t0 = await page.evaluate(() => window.__game.game.atime); await page.waitForTimeout(500);
        const dt = (await page.evaluate(() => window.__game.game.atime)) - t0; expect(dt).toBeGreaterThan(0.05); expect(dt).toBeLessThan(0.25);
        await page.screenshot({ path: `${SHOTS}/${tag}_swap_panel.png` });
        // nothing picked, it shuts by itself after 1.2 s of real time, which a slow picture can use up: the pick is made on a panel just opened
        await expect.poll(async () => (await st(page)).open).toBe(false); expect((await st(page)).weapon).toBe('great');
        await key('swap'); await expect.poll(async () => (await st(page)).open).toBe(true);
      }
      if (tag === 'd') await page.keyboard.press(code); else await page.locator(`#swapPad [data-w="${id}"]`).tap();
      await expect.poll(async () => (await st(page)).weapon).toBe(id);
      expect((await st(page)).open).toBe(false);
      expect((await page.evaluate(() => window.__game.stats().branch)).swaps).toBe(n + 1); expect((await st(page)).chain).toBeGreaterThanOrEqual(1); // a stack (the count: unit tests)
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${SHOTS}/${tag}_saint_${shot}.png` });
      if (id !== 'great') {
        // its own 横斩 on the post (real attack key / button)
        await place(page, -40);
        if (tag === 'd') await page.keyboard.press('KeyX'); else await page.locator('.b[data-a="atk"]').tap();
        await expect.poll(async () => (await st(page)).move).toBe('atk1');
        await done();
      }
      await page.waitForTimeout(1100); // the 1 s cooldown
    }
    const b = await page.evaluate(() => window.__game.stats().branch);
    expect(b.swaps).toBe(4); expect(b.maxChain).toBeGreaterThanOrEqual(3);
    for (const id of ['tachi', 'dual', 'light']) expect(b.weapons[id]).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// BACKLOG 81: 连斩心得 has no cap. Alternating 挑天斩 and 弧光斩 (real keys) with no cooldown makes seven stacks: six HUD swords and ×7.
test('d: 剑圣 — seven 连斩心得 stacks show six swords and ×7', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&branch=saint');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now (level-taught and master skills need their level)
  await page.evaluate(() => { window.__game.dojo.set({ hero: { infMp: true, noCd: true } }); });
  for (let i = 0; i < 7; i++) {
    await place(page, -70);
    await pressSkill(page, i % 2 ? 'arc' : 'rise', false);
    await expect.poll(async () => (await st(page)).chain).toBe(i + 1);
    await expect.poll(async () => (await st(page)).move).toBeNull();
  }
  await page.screenshot({ path: `${SHOTS}/d_saint_seven.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});
