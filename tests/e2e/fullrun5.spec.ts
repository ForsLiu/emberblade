import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// The M5 run (SPEC M5 验收 e2e M5 刷图): from the 已通关 save fixture (tests/fixtures/ch2end.json: beat, Lv40, twelve lit,
// awakened, the Lv40 rares worn, chapter 2's five dungeons cleared on 普通 and none on 冒险; the branch set per screen),
// loaded the way a player would (the roster in storage, 继续 on the title); each M5 task adds the next leg with the real
// buttons. Legs so far:
// 1. 难度 (BACKLOG 127): 出发 → the select screen shows the 难度 tabs; on 冒险 星阶 can be picked, on 王者 it says
//    先用冒险打通。 → 冒险 星阶 (the auto-fighter; the HUD says 冒险) → the result's first sentence has （冒险） → back in
//    落星镇, 出发 → on 王者 星阶 can be picked now.
// 2. 史诗保底 (BACKLOG 129): `__game.pity({ king: 3 })` → the line under the tabs says 史诗保底：下一趟必出 → 王者 星阶 (the
//    auto-fighter, god mode so a fall cannot end the leg early) → the boss's first piece is a 史诗 of this branch,
//    stats().epics counts it as the 保底's, `pity.king` is back to 0 and the line says 还差 3 趟.
// 3. 掉落演出 (BACKLOG 130): in that 王者 run the 史诗 lands with its gold pillar and the game slowed (shot of that frame);
//    the result's 史诗 row has the gold frame and star.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const STAIRS = 8;

const st = (page: Page) => page.evaluate(() => window.__game.state());

/** Loads the fixture (with this run's branch) as the only character, opens the game and goes on with 继续. */
async function fromFixture(page: Page, branch: string, tap: boolean): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...FIXTURE, branch });
  await openGame(page);
  await press(page, '#tCont', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

const stairs = (page: Page) => page.locator(`#dgList button[data-dg="${STAIRS}"]`);
const tab = (page: Page, d: string) => page.locator(`#dgTabs button[data-diff="${d}"]`);

// SPEC M5 验收: desktop 剑圣, landscape 血刃, portrait 灵阵师 (the other way round from M4)
for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'saint'], ['l', VIEWPORTS.landscape, true, 'blood'], ['p', VIEWPORTS.portrait, true, 'rune']] as const) {
  test(`${tag}: M5 from the 已通关 save — 难度 tabs, 冒险 星阶, 王者 opens (${branch})`, async ({ browser }) => {
    test.setTimeout(1_700_000); // two 星阶 runs (冒险, then 王者 for the 保底), each polled up to 780 s
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile);
    const s0 = await st(page);
    expect(s0.beat).toBe(true);
    expect(s0.diffOpen).toEqual(Array(10).fill('adventure'));

    // 1. the select screen: the 难度 row, 普通 picked; 冒险: 星阶 open; 王者: 星阶 says 先用冒险打通。
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    await expect(page.locator('#dgDiff')).toBeVisible();
    await expect(page.locator('#dgDiffT')).toHaveText('难度');
    await expect(page.locator('#dgTabs button')).toHaveText(['普通', '冒险', '王者']);
    await expect(tab(page, 'normal')).toHaveClass(/on/);
    await press(page, '#dgTabs button[data-diff="king"]', mobile);
    await expect(tab(page, 'king')).toHaveClass(/on/);
    await expect(stairs(page)).toBeDisabled();
    await expect(stairs(page)).toHaveAttribute('data-lock', '先用冒险打通。');
    await stairs(page).scrollIntoViewIfNeeded(); // the phones' list scrolls: show 星阶 in the shot
    await page.screenshot({ path: `${SHOTS}/${tag}_127_king_locked.png` });
    await press(page, '#dgTabs button[data-diff="adventure"]', mobile);
    await expect(tab(page, 'adventure')).toHaveClass(/on/);
    await expect(stairs(page)).toBeEnabled();
    await stairs(page).scrollIntoViewIfNeeded(); // the phones' list scrolls: show 星阶 in the shot
    await page.screenshot({ path: `${SHOTS}/${tag}_127_tabs.png` });
    expect(await page.evaluate(() => window.__game.save.diff.cur)).toBe('adventure'); // kept for next time

    // 2. 冒险 星阶 with the auto-fighter: the HUD says 冒险, the monsters are 2 levels up
    await press(page, `#dgList button[data-dg="${STAIRS}"]`, mobile);
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    expect((await st(page)).diff).toBe('adventure');
    await page.evaluate(() => window.__game.auto(true, { style: 'fast' }));
    await expect.poll(async () => (await st(page)).monsters.length, { timeout: 30_000 }).toBeGreaterThan(0);
    const mon = (await st(page)).monsters[0], base = await page.evaluate(() => window.__game.D.dungeons[8].lv);
    expect(mon.lv).toBeGreaterThanOrEqual(base + 2);
    await page.screenshot({ path: `${SHOTS}/${tag}_127_hud.png` });
    await expect.poll(async () => (await st(page)).mode, { timeout: 780_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => window.__game.auto(false));
    await expect(page.locator('#ovResult')).toHaveClass(/show/);
    await expect(page.locator('#rLine')).toContainText('星阶（冒险）');
    await page.screenshot({ path: `${SHOTS}/${tag}_127_result.png` });
    expect((await page.evaluate(() => window.__game.save.diff.won))[STAIRS]).toBe(1);

    // 3. back in 落星镇, 出发: on 王者 星阶 can be picked now (the tab is still 冒险 from last time)
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    await expect(tab(page, 'adventure')).toHaveClass(/on/);
    await press(page, '#dgTabs button[data-diff="king"]', mobile);
    await expect(stairs(page)).toBeEnabled();
    await expect(page.locator(`#dgList button[data-dg="${STAIRS + 1}"]`)).toHaveAttribute('data-lock', '先用冒险打通。');
    expect((await st(page)).diffOpen[STAIRS]).toBe('king');
    await stairs(page).scrollIntoViewIfNeeded(); // the phones' list scrolls: show 星阶 in the shot
    await page.screenshot({ path: `${SHOTS}/${tag}_127_king_open.png` });

    // 4. (leg 2, BACKLOG 129) 史诗保底: the count at 3 on 王者 → the line says the next run gives one → 王者 星阶 → a 史诗 from the boss
    await expect(page.locator('#dgPity')).toBeVisible();
    await page.evaluate(() => { window.__game.pity({ king: 3 }); window.__game.diff('king'); });
    await expect(page.locator('#dgPity')).toHaveText('史诗保底：下一趟必出');
    await page.locator('#dgPity').scrollIntoViewIfNeeded(); // the phones' list scrolls: show the line in the shot
    await page.screenshot({ path: `${SHOTS}/${tag}_129_pity_due.png` });
    const bag0 = (await page.evaluate(() => window.__game.save.bag.length));
    const slow0 = (await st(page)).slowmo.n; // slow-downs so far this page (an earlier run may have dropped a 史诗 by luck)
    await press(page, `#dgList button[data-dg="${STAIRS}"]`, mobile);
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    expect((await st(page)).diff).toBe('king');
    // leg 3 (BACKLOG 130): the frame the 史诗 lands in is held (the game frozen the step its slow-down starts) for the shot
    await page.evaluate(() => { window.__game.holdEpic(); });
    await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); });
    await expect.poll(async () => { const s = await st(page), fz = await page.evaluate(() => window.__game.game.frozen as boolean); return (s.slowmo.n > slow0 && fz) || s.mode !== 'play'; }, { timeout: 780_000, intervals: [500] }).toBe(true);
    const sm = await st(page);
    expect(sm.slowmo.n, 'a 史诗 landed and slowed the game, once').toBe(slow0 + 1);
    expect(sm.slowmo.scale).toBe(0.3);
    expect(sm.pillars.some((p: { tier: number }) => p.tier === 4), 'its gold pillar stands').toBe(true);
    await page.screenshot({ path: `${SHOTS}/${tag}_130_pillar.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await expect.poll(async () => (await st(page)).mode, { timeout: 780_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => { window.__game.auto(false); window.__game.game.god = false; });
    await expect(page.locator('#ovResult')).toHaveClass(/show/);
    const ep = await page.evaluate(() => window.__game.stats().epics);
    expect(ep.pity).toBe(1);
    expect(ep.drops).toBeGreaterThanOrEqual(1);
    expect((await st(page)).pity.king).toBe(0);
    const got = await page.evaluate((n) => { const G = window.__game; return G.save.bag.slice(n).map((b: { id: number }) => G.D.equipment[b.id] as { tier: number; branch?: string }).filter((q: { tier: number }) => q.tier === 4).map((q: { branch?: string }) => q.branch ?? ''); }, bag0);
    expect(got.length).toBeGreaterThanOrEqual(1);
    for (const b of got) expect(['', branch]).toContain(b); // a branch's own only for this branch
    await page.screenshot({ path: `${SHOTS}/${tag}_129_result.png` });
    // the result marks the 史诗 row (gold frame and star), 神器 rows in pink (BACKLOG 130)
    await expect(page.locator('#rLoot li.epic').first()).toBeVisible();
    expect(await page.locator('#rLoot li.epic').count()).toBe(got.length);
    await page.locator('#rLoot li.epic').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${tag}_130_result.png` });
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#dgPity')).toHaveText('史诗保底：还差 3 趟');

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
