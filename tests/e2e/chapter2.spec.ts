import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 104 (SPEC M4 2.): after 第一章结尾 the dungeon list has two groups, each under its heading. 王道关 (needs a
// master) and 星阶 (needs 觉醒) are the real dungeons since BACKLOG 107 and 118 (until then the test stored edited data
// with copies of 黄铜大厅). Saves: 第一章结尾 without a master, with one, and later on.
const STAIRS = 8;

/** Puts the save at 第一章结尾 (`o` on top), goes to 落星镇 and opens 出发. */
async function select(page: Page, o: object, tap: boolean): Promise<void> {
  await page.evaluate((o) => { const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, started: true, finished: true, branch: 'blood' }, o); G.goto('town'); }, o);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await press(page, '#ovTown button[data-act="depart"]', tap);
  await expect(page.locator('#ovSelect')).toHaveClass(/show/);
}
const lockOf = (page: Page, i: number): Promise<string | null> => page.locator(`#dgList button[data-dg="${i}"]`).getAttribute('data-lock');

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 选地下城 in two groups after 第一章结尾; 王道关 and 星阶 locked with their notes`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    expect(await page.evaluate(() => window.__game.D.dungeons.map((d: { chapter: number }) => d.chapter))).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3]); // 观星台 (BACKLOG 119); 天洞 (BACKLOG 162), not listed below before 观星台 is beaten

    // before 第一章结尾 there is one list, no headings, no chapter 2
    await select(page, { cleared: 4, finished: false }, mobile); // (all five beaten without it, 出发 is the gate: BACKLOG 231)
    await expect(page.locator('#dgList .dgGroup')).toHaveCount(0);
    await expect(page.locator('#dgList button')).toHaveCount(5);
    await press(page, '#ovSelect button[data-act="town"]', mobile);

    // 第一章结尾, no master: two headings; 王道关 says 先去训练场拜师。 (not the level), 星阶 先打通审判庭地牢。 (BACKLOG 231)
    await select(page, { branch: null }, mobile);
    await expect(page.locator('#dgList .dgGroup')).toHaveText(['第一章《落星边境》', '第二章《冬至》']);
    await expect(page.locator('#dgList button')).toHaveCount(10);
    await expect(page.locator('#dgList button[data-dg="5"]')).toBeDisabled();
    expect(await lockOf(page, 5)).toBe('先去训练场拜师。');
    expect(await lockOf(page, STAIRS)).toBe('先打通审判庭地牢。');
    expect(await lockOf(page, STAIRS + 1)).toBe('先打通星阶。'); // 观星台 (BACKLOG 119)
    expect(await page.evaluate(() => window.__game.state().chapter)).toBe(2);
    await page.screenshot({ path: `${SHOTS}/${tag}_104_select_nomaster.png` });
    await press(page, '#ovSelect button[data-act="town"]', mobile);

    // with a master: 王道关 opens and is highlighted; after it, 星阶 says how to get to the 镜湖 even below its level
    await select(page, {}, mobile);
    await expect(page.locator('#dgList button[data-dg="5"]')).toBeEnabled();
    await expect(page.locator('#dgList button[data-dg="5"]')).toHaveClass(/pri/);
    await press(page, '#ovSelect button[data-act="town"]', mobile);
    // 星塔 beaten, 玛格 away: her first; she is back: the level, then the 镜湖 (BACKLOG 231)
    for (const [tagged, o, note] of [['mag', { cleared: STAIRS - 1, lv: 30 }, '先救出玛格（审判庭地牢）'], ['lv', { cleared: STAIRS, lv: 34 }, 'Lv35 以后去落星镇的「镜湖」'], ['now', { cleared: STAIRS, lv: 35 }, '先去落星镇的「镜湖」']] as const) {
      await page.evaluate((m) => { window.__game.save.flags.rescued = (m ? { mag: true } : {}) as Record<string, true>; }, tagged !== 'mag'); await select(page, o, mobile);
      expect(await lockOf(page, STAIRS)).toBe(note); await page.screenshot({ path: `${SHOTS}/${tag}_231_lock_${tagged}.png` }); await press(page, '#ovSelect button[data-act="town"]', mobile);
    }
    await select(page, { cleared: STAIRS, lv: 25 }, mobile);
    expect(await lockOf(page, STAIRS)).toBe('Lv35 以后去落星镇的「镜湖」');
    await page.screenshot({ path: `${SHOTS}/${tag}_104_select_lake.png` });
    // the taller list (two headings) stays clear of the corner buttons (pause, sound, full screen)
    const panel = (await page.locator('#ovSelect .panel').boundingBox())!;
    const tools = await page.locator('#tools button').evaluateAll((bs) => bs.filter((b) => (b as HTMLElement).offsetParent).map((b) => { const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
    for (const r of tools) expect(r.x < panel.x + panel.width && panel.x < r.x + r.w && r.y < panel.y + panel.height && panel.y < r.y + r.h, JSON.stringify(r)).toBe(false);
    // the headings sit above their group, all of it on screen or scrolled into the panel
    const box = await page.locator('#dgList .dgGroup').nth(1).boundingBox(), first2 = await page.locator('#dgList button[data-dg="5"]').boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(first2!.y + 1);

    // and into 王道关 by the real button
    await press(page, '#ovSelect button[data-act="town"]', mobile);
    await select(page, {}, mobile);
    await press(page, '#dgList button[data-dg="5"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    expect(await page.evaluate(() => window.__game.state().dungeon)).toBe(5);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
