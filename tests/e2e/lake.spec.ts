import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';
import { lakeByHand } from './lakeHand';

// BACKLOG 113 (SPEC M4 9., 验收 “镜湖”): from a save just back from 审判庭地牢 (the 第一章结尾 fixture moved on: eight
// first clears, 玛格 back), 落星镇's 镜湖 button is greyed at Lv 34 with the level it needs; at Lv 35 its real button
// leads into the 镜湖, where the hero strikes 奥娜, catches her light with a 完美格挡 and awakens, all with real keys (touch
// keys on the phones; logic in tests/e2e/lakeHand.ts); walking out leads back to 落星镇, where the button is gone and
// 玛格 points to 星阶 (town.awake). Screenshots `{d,l,p}_113_*`: the greyed button, 奥娜 taking the blow, her light,
// the 完美格挡, the awakening scene, the HUD's 觉醒 icon. The rules are in tests/unit/lake.test.ts and awake.test.ts.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'rune'], ['l', VIEWPORTS.landscape, true, 'saint'], ['p', VIEWPORTS.portrait, true, 'blood']] as const) {
  test(`${tag}: 镜湖 — the button, 奥娜, a 完美格挡, the awakening (${branch})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const s = { ...FIXTURE, branch, cleared: 8, lv: 34, exp: 0, flags: { ...FIXTURE.flags, rescued: { ...FIXTURE.flags.rescued, amy: true, mag: true, king: true } } };
    await page.goto('./');
    await page.evaluate((v) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [v, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, s);
    await openGame(page);
    await press(page, '#tCont', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    // Lv 34: the button is there, greyed, with the level it needs; 玛格 says to go and train
    await expect(page.locator('#bLake')).toBeVisible(); await expect(page.locator('#bLake')).toBeDisabled();
    await expect(page.locator('#bLake')).toHaveAttribute('data-lock', '需要 Lv 35');
    await expect.poll(async () => (await page.evaluate(() => window.__game.state())).town?.guide.key).toBe('town.d8Lv');
    await page.screenshot({ path: `${SHOTS}/${tag}_113_town_lv.png` });
    // Lv 35: the real button leads in
    await page.evaluate(() => { window.__game.level(35); window.__game.goto('town'); });
    await expect.poll(async () => (await page.evaluate(() => window.__game.state())).town?.guide.key).toBe('town.d8');
    await expect(page.locator('#bLake')).toBeEnabled();
    await press(page, '#bLake', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.state().lake?.phase ?? null)).toBe('fight');
    await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key ?? null)).toBe('lake.ona');
    await lakeByHand(page, tag, mobile);
    // back in 落星镇: awake, the button gone, 玛格 points to 星阶
    const sv = await page.evaluate(() => window.__game.save);
    expect(sv.flags.awakened).toBe(true);
    expect(sv.flags.seen).toEqual(expect.arrayContaining(['lake.ona', 'lake.awake', 'lake.bye']));
    await expect(page.locator('#bLake')).toBeHidden();
    await expect.poll(async () => (await page.evaluate(() => window.__game.state())).town?.guide.key).toBe('town.awake');
    expect(await page.evaluate(() => window.__game.stats().maxLock)).toBeLessThanOrEqual(8);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
