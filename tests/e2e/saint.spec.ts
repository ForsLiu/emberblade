import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 48: 剑圣 in the 修炼场 (dev mode, `?dev&dojo&branch=saint`): the look holding 大剑 (white-and-azure coat, high
// ponytail, 弯刀 at the hip and 短剑 at the lower back), then 弯刀 in hand after 拔刀术 (大剑 on the back), three
// HUD swords after A → F → Q, and 裂空波 crossing the screen — all with real key presses / buttons. The numbers are
// checked in tests/unit/saint.test.ts; the screenshots are for looking at.

const st = (page: Page) => page.evaluate(() => { const s = window.__game.state(); return { branch: s.branch, move: s.hero.move, blade: s.blade, chain: s.chain }; });
const place = (page: Page, dx: number) => page.evaluate((d) => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x + d; h.y = p.y; h.face = 1; }, dx);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 剑圣 — 大剑, 拔刀术 into 弯刀, three stacks, 裂空波`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tag === 'p', isMobile: tag === 'p' }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo&branch=saint');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now (Q, W need Lv9)
    expect(await st(page)).toMatchObject({ branch: 'saint', blade: '大剑', chain: 0 });
    await page.evaluate(() => { window.__game.dojo.set({ hero: { infMp: true, noCd: true } }); });
    const key = (k: 'rise' | 'arc' | 'draw' | 'rift') => pressSkill(page, k, tag !== 'd'); // its slot on the bar (BACKLOG 83)
    const done = () => expect.poll(async () => (await st(page)).move).toBeNull();

    // 大剑 in hand, the other two worn
    await place(page, -70);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_saint_great.png` });

    // A → F → Q: three stacks, and 拔刀术 draws 弯刀 (through the post: it splits open behind the hero)
    await place(page, -60);
    for (const [i, k] of (['rise', 'arc'] as const).entries()) { await key(k); await expect.poll(async () => (await st(page)).chain).toBe(i + 1); await done(); }
    await place(page, -60);
    await key('draw');
    // mid-dash: the white-gold line; then the gash on the post
    await page.waitForFunction(() => { const h = window.__game.hero; return h.mkey === 'draw' && h.mt >= 0.1; });
    await page.screenshot({ path: `${SHOTS}/${tag}_saint_dash.png` });
    await expect.poll(async () => (await st(page)).chain).toBe(3);
    await done();
    expect((await st(page)).blade).toBe('弯刀');
    await expect.poll(() => page.evaluate(() => window.__game.dojo.stats().moves.draw?.hits ?? 0)).toBeGreaterThan(0);
    await page.evaluate(() => { const h = window.__game.hero; h.face = -1; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${tag}_saint_curved.png` });

    // 裂空波 crossing the screen, back to 大剑
    await place(page, -260);
    await key('rift');
    await page.waitForFunction(() => window.__game.projs.some((p: { look?: string; t: number }) => p.look === 'tall' && p.t > 0.16));
    await page.screenshot({ path: `${SHOTS}/${tag}_saint_wave.png` });
    await done();
    expect((await st(page)).blade).toBe('大剑');
    await expect.poll(() => page.evaluate(() => window.__game.dojo.stats().moves.rift?.hits ?? 0)).toBeGreaterThan(0);
    const b = await page.evaluate(() => window.__game.stats().branch);
    expect(b.switches).toBe(2); expect(b.maxChain).toBeGreaterThanOrEqual(3);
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
  await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now (Q, W need Lv9)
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
