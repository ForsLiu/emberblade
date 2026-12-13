import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 46: 血刃 in the 修炼场 (dev mode, `?dev&dojo&branch=blood`): the look (red bandage, torn cloak, jagged
// greatsword), 血怒 at 20 % HP (blood-red rim, red mist, red eyes), and 裂骨斩 / 饮血突进 on a post with real key presses.
// The numbers are checked in tests/unit/blood.test.ts; the screenshots are for looking at.

const hp = (page: Page, f: number) => page.evaluate((k) => { const h = window.__game.hero; h.hp = Math.round(h.maxHp * k); }, f);
const st = (page: Page) => page.evaluate(() => { const s = window.__game.state(); return { rage: s.rage, branch: s.branch, move: s.hero.move, hp: s.hero.hp, maxHp: s.hero.maxHp }; });

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 血刃 — rage at 20 % HP, 裂骨斩 and 饮血突进 on a post`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tag === 'p', isMobile: tag === 'p' }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo&branch=blood');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now (level-taught and master skills need their level)
    expect((await st(page)).branch).toBe('blood');
    await page.evaluate(() => { window.__game.dojo.set({ hero: { infMp: true, learnAll: true } }); }); // 饮血突进 is a chapter-2 skill since BACKLOG 90: 学会全部技能

    // full HP: the 血刃 look, no rage
    await page.waitForTimeout(200);
    expect((await st(page)).rage).toBe(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_blood_look.png` });

    // 20 % HP: 血怒 tier 2 (vignette, mist, red eyes)
    await hp(page, 0.2);
    await expect.poll(async () => (await st(page)).rage).toBe(2);
    await page.waitForTimeout(700); // let the mist build up
    await page.screenshot({ path: `${SHOTS}/${tag}_blood_rage.png` });

    // walk up to the post, then 裂骨斩 with its real key on the bar (desktop) or button (portrait)
    await page.evaluate(() => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x - 40; h.y = p.y; h.face = 1; });
    const dmg0 = await page.evaluate(() => window.__game.dojo.stats().total);
    await pressSkill(page, 'cleave', tag !== 'd'); // its slot on the bar (BACKLOG 83)
    await expect.poll(async () => (await st(page)).move).toBe('cleave');
    await page.waitForTimeout(260);
    await page.screenshot({ path: `${SHOTS}/${tag}_blood_cleave.png` });
    await expect.poll(() => page.evaluate(() => window.__game.dojo.stats().moves.cleave?.hits ?? 0)).toBeGreaterThan(0);

    // 饮血突进 through the post: the blood-red afterimage
    await page.waitForTimeout(500);
    await page.evaluate(() => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x - 60; h.y = p.y; h.face = 1; });
    const s0 = await st(page);
    await pressSkill(page, 'bloodRush', tag !== 'd');
    await expect.poll(async () => (await st(page)).move).toBe('bloodRush');
    await page.waitForTimeout(90);
    await page.screenshot({ path: `${SHOTS}/${tag}_blood_dash.png` });
    // the dash hit the post and healed (3 % plus 饮血)
    await expect.poll(async () => (await st(page)).hp).toBeGreaterThan(s0.hp);
    expect(await page.evaluate(() => window.__game.dojo.stats().total)).toBeGreaterThan(dmg0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
