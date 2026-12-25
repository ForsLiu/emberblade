import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, fastFights, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 26: 布鲁诺's grey statue in room 2 of 旧矿坑. The auto-fighter clears the room, then knocks the statue three
// times: it lights up (white-gold sparks, colour flowing back), says d2.bruno and walks out; back in 落星镇 the 强化
// button works. A second run with `story: false` walks past the statue: the room still opens, and the forge stays shut.

/** 新游戏 → opening lines → 落星镇 with 黑泥洼 cleared → 出发 → 旧矿坑; the auto-fighter on. */
async function toMine(page: Page, tap: boolean, story: boolean): Promise<void> {
  const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
  await openGame(page); await fastFights(page);
  await page.evaluate(() => window.__game.seed(26));
  await press('#ovTitle button[data-act="new"]');
  await press('#rsCards [data-new]');
  await press('#ovName button[data-act="nameOk"]');
  await press('#ovClass button[data-act="classOk"]');
  for (let n = 0; n < 3; n++) await press('#ovStory');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await expect(page.locator('#bForgePanel')).toBeDisabled();
  await expect(page.locator('#townNote')).toHaveText('铁匠铺还没开张，布鲁诺还在旧矿坑。');
  await page.evaluate(() => { window.__game.save.cleared = 1; window.__game.save.lv = 5; });
  await departTo(page, 1, tap);
  await page.evaluate((s) => window.__game.auto(true, { story: s }), story);
}

/** Waits for the result panel, then goes back to 落星镇 with the real button. */
async function finish(page: Page, tap: boolean): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 240_000, intervals: [500] }).toBe('result');
  await page.evaluate(() => window.__game.auto(false));
  if (tap) await page.tap('#rNext'); else await page.click('#rNext');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: the auto-fighter lights 布鲁诺 in 旧矿坑 room 2, and the forge opens`, async ({ browser }) => {
    test.setTimeout(300_000);
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await toMine(page, tap, true);
    // the statue is in room 2 at x 620, grey; at speed 1 again from the first frame of the room, so that no drawn frame skips the lighting or the bubble (BACKLOG 184)
    await page.waitForFunction(() => { const G = window.__game; if (G.state().room !== 1) return false; G.speed(1); return true; }, null, { timeout: 120_000, polling: 'raf' });
    const st0 = await page.evaluate(() => window.__game.ents.filter((e: any) => e.kind === 'prop').map((e: any) => ({ who: e.prop.who, x: e.x, state: e.state })));
    expect(st0).toEqual([{ who: 'bruno', x: 620, state: 'idle' }]);
    // lighting: freeze mid-way and look at it
    await page.waitForFunction(() => window.__game.ents.some((e: any) => e.kind === 'prop' && e.state === 'lit' && e.st > 0.25), null, { timeout: 120_000, polling: 'raf' });
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_props_light.png` });
    expect(await page.evaluate(() => window.__game.state().flags.rescued.bruno)).toBe(true);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    // standing up: the bubble, then he walks off to the left
    await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key ?? null), { timeout: 10_000, intervals: [100] }).toBe('d2.bruno');
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_props_bubble.png` });
    const b = await page.evaluate(() => window.__game.state().bubble);
    expect(b!.text).toBe('我就打了个盹！铁匠铺回去就开张。');
    expect(b!.fontCss).toBeGreaterThanOrEqual(12);
    expect(await page.evaluate(() => window.__game.stats().litWho)).toEqual(['bruno']);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await fastFights(page); // the rest of the dungeon
    await finish(page, tap);
    // 强化 is open: the note is gone and the panel opens
    await expect(page.locator('#townNote')).toHaveText('');
    await expect(page.locator('#bForgePanel')).toBeEnabled();
    if (tap) await page.tap('#bForgePanel'); else await page.click('#bForgePanel');
    await expect(page.locator('#ovForge')).toHaveClass(/show/);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('d: walking past 布鲁诺 (story off) still clears 旧矿坑, and the forge stays shut', async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await toMine(page, false, false);
  await page.waitForFunction(() => window.__game.state().room === 2, null, { timeout: 120_000 });
  expect(await page.evaluate(() => window.__game.state().flags.rescued.bruno)).toBeUndefined();
  await finish(page, false);
  expect(await page.evaluate(() => window.__game.stats().lit)).toBe(0);
  await expect(page.locator('#bForgePanel')).toBeDisabled();
  await expect(page.locator('#townNote')).toHaveText('铁匠铺还没开张，布鲁诺还在旧矿坑。');
  await page.screenshot({ path: `${SHOTS}/d_props_forge_shut.png` });
  // next visit: the statue is still there
  await departTo(page, 1);
  await page.evaluate(() => window.__game.room(1));
  expect(await page.evaluate(() => window.__game.ents.filter((e: any) => e.kind === 'prop' && e.state === 'idle').length)).toBe(1);
  // the grey statues before any hit (布鲁诺 here, 蒂莉 in 灰烬林 room 2): hero beside them, frozen
  for (const [dg, name] of [[1, 'bruno'], [2, 'tilly']] as const) {
    await page.evaluate((dg) => { const G = window.__game; G.game.frozen = false; G.save.cleared = Math.max(G.save.cleared, dg); G.save.lv = Math.max(G.save.lv, G.D.dungeons[dg].lv); G.goto('play', dg); G.room(1); }, dg);
    await page.waitForTimeout(100);
    const who = await page.evaluate(() => { const G = window.__game, s = G.ents.find((e: any) => e.kind === 'prop'); G.hero.x = s.x - 50; G.hero.y = s.y + 6; G.game.camX = Math.min(Math.max(0, s.x - 240), 1040 - 480); G.game.frozen = true; return s.prop.who; });
    expect(who).toBe(name);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}/d_props_statue_${name}.png` });
  }
  expect(errors).toEqual([]);
  await ctx.close();
});
