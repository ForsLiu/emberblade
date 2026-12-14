import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// The chapter 2 run (BACKLOG 107 onward; the chapter 1 run stays in fullrun.spec.ts): from the 第一章结尾 save fixture
// (tests/fixtures/ch1end.json: five first clears, Lv20, eight lit, Lv20 rares worn, a master), loaded the way a player
// would (the roster in storage, 继续 on the title), each task adds the next leg with the real buttons. Legs so far:
// 1. 王道关 (BACKLOG 107): 出发 → 王道关; the auto-fighter clears it; at 雷纳德's outstretched hand the desktop and
//    portrait runs hold back, the landscape run strikes on; the first clear teaches this branch's Lv20 skill, he is
//    passed (d6.waited / d6.struck), the result's real button goes back to 落星镇 and 皮普 points to 星塔.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
const SKILL = { blood: 'bloodRush', rune: 'requiem', saint: 'rift' } as const;
const MAX_LOCK = 3;

const st = (page: Page) => page.evaluate(() => window.__game.state());

/** Loads the fixture (with this run's branch) as the only character, opens the game and goes on with 继续. */
async function fromFixture(page: Page, branch: keyof typeof SKILL, tap: boolean): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...FIXTURE, branch });
  await openGame(page);
  await press(page, '#tCont', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

/** Records every bubble line shown from now on (window.__lines). */
const recordLines = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __lines: string[] }; w.__lines = [];
  setInterval(() => { const k = window.__game.state().bubble?.key; if (k && w.__lines[w.__lines.length - 1] !== k) w.__lines.push(k); }, 50);
});
const lines = (page: Page) => page.evaluate(() => (window as unknown as { __lines: string[] }).__lines);

for (const [tag, vp, mobile, branch, strike] of [['d', VIEWPORTS.desktop, false, 'blood', false], ['l', VIEWPORTS.landscape, true, 'rune', true], ['p', VIEWPORTS.portrait, true, 'saint', false]] as const) {
  test(`${tag}: chapter 2 from the 第一章结尾 save — 王道关 (${branch}, ${strike ? 'strikes' : 'holds back at'} the hand)`, async ({ browser }) => {
    test.setTimeout(600_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.ch2');
    await recordLines(page);

    // 1. 王道关 by the real buttons; the auto-fighter plays it to the result
    await departTo(page, 5, mobile);
    expect((await st(page)).dungeon).toBe(5);
    await page.evaluate((s) => window.__game.auto(true, { style: 'fast', story: s }), !strike);
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state ?? null), { timeout: 240_000, intervals: [100] }).toBe('pause');
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_hand.png` });
    await expect.poll(async () => (await st(page)).mode, { timeout: 300_000, intervals: [500] }).toBe('result');
    await page.evaluate(() => window.__game.auto(false));
    await expect(page.locator('#ovResult')).toHaveClass(/show/);
    await page.screenshot({ path: `${SHOTS}/${tag}_full2_king_result.png` });

    const s = await page.evaluate(() => window.__game.stats()), save = await page.evaluate(() => window.__game.save);
    expect(save.cleared).toBe(6);
    expect(save.flags.reynard_waited).toBe(!strike);
    expect((s.learned as { k: string }[]).map((l) => l.k)).toContain(SKILL[branch]);
    expect(s.maxLock, `maxLock ${s.maxLock}`).toBeLessThanOrEqual(MAX_LOCK);
    const said = await lines(page);
    for (const k of ['d6.block', 'd6.reply', 'd6.hand', 'd6.lose', strike ? 'd6.struck' : 'd6.waited']) expect(said, k).toContain(k);
    expect(said).not.toContain(strike ? 'd6.waited' : 'd6.struck');

    await expect(page.locator('#rNext')).toHaveAttribute('data-act', 'town');
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect.poll(async () => (await st(page)).town?.guide.key).toBe('town.d6');
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
