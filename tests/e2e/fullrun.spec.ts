import { test, expect, type Page } from '@playwright/test';
import { collectErrors, cutInvitation, departTo, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 14 — the M1 gate (SPEC “M1 验收·自动”) as one continuous run per screen:
// 新游戏 → 黑泥洼 → wear a dropped piece → 旧矿坑 (布鲁诺 lit) → forge once → reload, 继续 keeps everything →
// 灰烬林: fall once, 再来 starts from room 1 → clear it → 发条矿场 (BACKLOG 33) → 黄铜大厅 (BACKLOG 34) → 镇门「请帖」 (BACKLOG 37) → 第一章结尾 → credits → title; 0 console errors.
// Every fight is played by the auto-fighter with the shipped numbers (guard on: HP stays at 50% or more);
// every scene change, equip, forge, retry and the ending go through real buttons.
// (The data checks of the gate — schema, references, old names — are unit tests: data.test.ts and text.test.ts.)

const st = (page: Page) => page.evaluate(() => window.__game.state());
const snap = (page: Page) => page.evaluate(() => {
  const G = window.__game, s = G.state();
  return { cleared: G.save.cleared, gold: s.gold, bag: s.bag, lvs: s.lvs, worn: s.worn };
});

/**
 * Lets the auto-fighter play the current dungeon to the result panel (all rooms, boss included). `limit` ms: 黄铜大厅
 * (×3.1 HP, BACKLOG 34) takes the auto-fighter about 290 game seconds before 38 balances it, so it gets longer.
 */
async function autoClear(page: Page, limit = 240_000): Promise<void> {
  await page.evaluate(() => window.__game.auto(true));
  await expect.poll(async () => (await st(page)).mode, { timeout: limit, intervals: [500] }).toBe('result');
  await page.evaluate(() => window.__game.auto(false));
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
}

for (const [tag, vp, tap, seed] of [['d', VIEWPORTS.desktop, false, 101], ['m_land', VIEWPORTS.landscape, true, 202], ['m_port', VIEWPORTS.portrait, true, 303]] as const) {
  test(`${tag}: M1 gate — new game → five dungeons (equip, forge, reload, fall) → gate → chapter end → credits → title`, async ({ browser }) => {
    test.setTimeout(1_200_000);
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    await openGame(page);
    await page.evaluate((n) => window.__game.seed(n), seed);

    // 新游戏 → three opening lines → 落星镇
    await expect(page.locator('#tCont')).toBeHidden();
    await press('#ovTitle button[data-act="new"]');
    await press('#ovName button[data-act="nameOk"]');
    for (let n = 0; n < 3; n++) { await expect(page.locator('#ovStory')).toHaveClass(/show/); await press('#ovStory'); }
    await expect(page.locator('#townName')).toHaveText('落星镇');

    // 1) 黑泥洼: every room fought; the result lists what was picked up, and it is all in the bag
    await departTo(page, 0, tap);
    await autoClear(page);
    const loot1: number[] = (await st(page)).loot;
    expect(loot1.length, 'the boss always drops something').toBeGreaterThan(0);
    await expect(page.locator('#rLine')).toContainText('黑泥洼');
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect((await st(page)).bag.length).toBe(1 + loot1.length);

    // wear a dropped piece (bag 0 is the worn 守灯人的旧剑; a second copy of it can drop, so pick another piece)
    const s0 = await st(page);
    const pick = s0.bag.findIndex((id: number, i: number) => i > 0 && id !== 0);
    expect(pick, 'a dropped piece other than 守灯人的旧剑').toBeGreaterThan(0);
    await press('#ovTown button[data-act="equip"]');
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    await press(`#eqBag button[data-bag="${pick}"]`);
    const s1 = await st(page);
    expect(Object.values(s1.worn), 'the dropped piece is worn').toContain(pick);
    expect([s1.atk, s1.maxHp, s1.crit]).not.toEqual([s0.atk, s0.maxHp, s0.crit]);
    await page.screenshot({ path: `${SHOTS}/${tag}_gate_equip.png` });
    await press('#ovEquip button[data-act="town"]');

    // the forge is not open yet: 布鲁诺 is still a grey statue in 旧矿坑 (BACKLOG 26)
    await expect(page.locator('#bForgePanel')).toBeDisabled();
    await expect(page.locator('#townNote')).toHaveText('铁匠铺还没开张。');

    // 2) 旧矿坑 opened by the first clear; the auto-fighter lights 布鲁诺 in room 2
    await departTo(page, 1, tap);
    await autoClear(page);
    await expect(page.locator('#rLine')).toContainText('旧矿坑');
    expect((await st(page)).flags.rescued.bruno, '布鲁诺 lit in room 2').toBe(true);
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // the forge is open now: forge the worn weapon once (gold from the debug hook if the runs did not bring enough)
    await expect(page.locator('#townNote')).toHaveText('');
    await page.evaluate(() => window.__game.addGold(500));
    await press('#ovTown button[data-act="forgePanel"]');
    await expect(page.locator('#ovForge')).toHaveClass(/show/);
    await press('#bForge');
    await expect(page.locator('#fMsg')).toHaveText(/强化成功/);
    expect((await st(page)).lv).toBe(1);
    await press('#ovForge button[data-act="town"]');

    // reload mid-game: 继续 brings back unlocks, gold, bag, worn gear and forge levels
    const before = await snap(page);
    expect(before.cleared).toBe(2);
    const townText = await page.locator('#townMeta').textContent();
    await page.reload();
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await expect(page.locator('#tCont')).toBeVisible();
    await press('#tCont');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect(page.locator('#townMeta')).toHaveText(townText!);
    expect(await snap(page)).toEqual(before);

    // 3) 灰烬林: fall in room 1 → 陨落 → 再来 starts again from room 1 with full HP
    await page.evaluate((n) => window.__game.seed(n), seed + 1);
    await departTo(page, 2, tap);
    await page.evaluate(() => {
      const E = window.__game;
      E.hitTarget({ team: 1, atk: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10);
    });
    await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
    await expect(page.locator('#oTitle')).toHaveText('你陨落了。');
    await press('#ovOver button[data-act="again"]');
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    const again = await st(page);
    expect([again.dungeon, again.room, again.hero.hp]).toEqual([2, 0, again.hero.maxHp]);
    await autoClear(page);
    await expect(page.locator('#rLine')).toContainText('灰烬林');
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // 4) 发条矿场 (BACKLOG 33), opened by 灰烬林: cleared, 格林 lit
    await departTo(page, 3, tap);
    await autoClear(page);
    await expect(page.locator('#rLine')).toContainText('发条矿场');
    expect((await st(page)).flags.rescued.grin, '格林 lit').toBe(true);
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // 5) 黄铜大厅 (BACKLOG 34), opened by 发条矿场: 鲍尔 struck awake and beaten, 托比 stays
    await departTo(page, 4, tap);
    await autoClear(page, 480_000);
    await expect(page.locator('#rLine')).toContainText('黄铜大厅');
    expect((await st(page)).flags.rescued.toby, '托比 rescued').toBe(true);
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');

    // 镇门「请帖」 (BACKLOG 37): real keys walk to the pole, real attacks cut the letter → 第一章结尾 (two lines) → credits → title
    await cutInvitation(page);
    const lit = Object.keys((await st(page)).flags.rescued).length;
    for (let i = 0; i < 2; i++) {
      await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 40_000 });
      if (i === 0) await expect(page.locator('#sLine')).toHaveText(`那一夜，落星镇亮起了${lit}盏灯。`);
      if (i === 1) await expect(page.locator('#sLine')).toHaveText('第一章《落星边境》· 完');
      await press('#ovStory');
    }
    await expect(page.locator('#crTitle')).toHaveText('制作人员名单');
    await page.screenshot({ path: `${SHOTS}/${tag}_gate_credits.png` });
    await press('#ovCredits button[data-act="title"]');
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await expect(page.locator('#tLogo')).toHaveText('坠星');
    expect(await page.evaluate(() => window.__game.save.finished)).toBe(true);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
