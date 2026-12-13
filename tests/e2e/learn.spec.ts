import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 85 (SPEC M3.6 3.): a level teaches a skill — the skill card (学会：…, 按/点 … 试试), the hero never locked; the
// room cleared puts up a training post left of the door while the skill is untried; the real key (button) casts it on
// the post; a level reached by the first-clear EXP shows 学会：… under 这一趟升到了 Lv on the result panel. Desktop and
// landscape; the screenshots are looked at by hand.

const st = (page: Page) => page.evaluate(() => window.__game.state());

for (const { tag, vp, tap } of [{ tag: 'd', vp: VIEWPORTS.desktop, tap: false }, { tag: 'm_land', vp: VIEWPORTS.landscape, tap: true }] as const) {
  test(`${tag}: learning by level — the card, the post by the door, the result line`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await page.evaluate(() => window.__game.seed(85));
    await enterDungeon(page, 0, tap);

    // Lv2 → Lv3 by EXP: 裂骨斩, the card names its slot (the first empty one: D), nothing locks the hero
    await page.evaluate(() => { const G = window.__game; G.game.god = true; G.level(2); const s = G.state(); G.exp(s.need - s.exp); });
    const s1 = await st(page);
    expect(s1.lv).toBe(3); expect(s1.bar.slice(0, 3)).toEqual(['rise', 'arc', 'cleave']); expect(s1.fresh).toEqual(['cleave']);
    await expect.poll(async () => (await st(page)).card).toEqual(['学会：裂骨斩', tap ? '点 D 试试' : '按 D 试试']);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_learn_card.png` });
    expect((await page.evaluate(() => window.__game.stats())).maxLock).toBe(0);

    // the room cleared: a training post 70 px left of the door
    await page.evaluate(() => window.__game.wave(99));
    await expect.poll(async () => (await st(page)).dummy).not.toBeNull();
    const d = (await st(page)).dummy!;
    expect(d.x).toBe(1040 - 34 - 70);
    await page.evaluate((x) => { const G = window.__game; G.hero.x = x - 50; G.hero.y = G.state().dummy!.y; G.hero.face = 1; }, d.x);
    await page.waitForTimeout(1200); // the camera follows
    await page.screenshot({ path: `${SHOTS}/${tag}_learn_post.png` });
    // the real key (button) casts it on the post; it is no longer fresh
    if (tap) await page.tap('.b[data-k="cleave"]'); else await page.keyboard.press('KeyD');
    await expect.poll(async () => (await st(page)).fresh).toEqual([]);
    await expect.poll(() => page.evaluate(() => window.__game.stats().moves.cleave?.uses ?? 0)).toBeGreaterThan(0);

    // the first-clear EXP passes Lv6 at the result: 学会：冰魂阵 under 这一趟升到了 Lv …
    await page.evaluate(() => { const G = window.__game; G.level(5); const s = G.state(); G.exp(s.need - s.exp - 1); G.room(s.rooms - 1); G.wave(99); });
    await page.evaluate(() => { const G = window.__game; G.hero.x = 1040 - 40; });
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 15_000 });
    await expect(page.locator('#rLearn')).toHaveText('学会：冰魂阵');
    const lvLine = `这一趟升到了 Lv ${(await st(page)).lv}。`; // Lv6 or past it (the first-clear EXP is big)
    await expect(page.locator('#rRecap p', { hasText: lvLine })).toBeVisible();
    const order = await page.evaluate((t) => { const ps = [...document.querySelectorAll('#rRecap p')].map((p) => p.textContent); return ps.indexOf('学会：冰魂阵') - ps.indexOf(t); }, lvLine);
    expect(order).toBe(1);
    expect((await st(page)).card).toBeNull();
    await page.screenshot({ path: `${SHOTS}/${tag}_learn_result.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
