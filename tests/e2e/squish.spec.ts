import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 78 (docs/GROWTH.md 数字的大小): HP and attack × 0.2. Screenshots of the damage numbers and the boss bar at Lv1
// (黑泥洼) and Lv20 (黄铜大厅, wearing Lv20 稀有); the numbers in the data and on the bars are the squished ones.

/** Level `lv`, dungeons up to `cleared` open, every slot wearing the `glv` `tier` piece; then a run in dungeon `d`. */
async function setup(page: Page, lv: number, cleared: number, glv: number, tier: number, d: number): Promise<void> {
  await page.evaluate(([lv, cleared, glv, tier, d]) => {
    const G = window.__game; G.level(lv); G.save.cleared = cleared;
    for (const [i, e] of G.D.equipment.entries()) {
      if (e.lv !== glv || e.tier !== tier) continue;
      G.save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); (G.save.worn as Record<string, number>)[e.slot] = G.save.bag.length - 1;
    }
    G.seed(7); G.goto('play', d);
  }, [lv, cleared, glv, tier, d]);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
}

/** Lets the bot fight for `ms`, then (while numbers are still up) takes `name`. */
async function fightShot(page: Page, ms: number, name: string): Promise<void> {
  await page.evaluate(() => window.__game.auto(true, { guard: true }));
  await page.waitForTimeout(ms);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
  await page.evaluate(() => window.__game.auto(false));
}

test('d: Lv1 and Lv20 fights and boss bars after the squish', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await page.click('#ovTitle button[data-act="new"]');
  await page.click('#rsCards [data-new]');
  await page.click('#ovName button[data-act="nameOk"]');
  await page.click('#ovClass button[data-act="classOk"]');

  for (const [lv, cleared, glv, tier, d, tag] of [[1, 0, 1, 0, 0, 'lv1'], [20, 4, 20, 2, 4, 'lv20']] as const) {
    await setup(page, lv, cleared, glv, tier, d);
    const st = await page.evaluate(() => { const s = window.__game.state(); return { lv: s.lv, maxHp: s.hero!.maxHp }; });
    expect(st.lv).toBe(lv);
    expect(st.maxHp).toBeLessThan(1000); // GROWTH: about 320 at Lv1, about 800 at Lv20
    await fightShot(page, 2500, `d_squish_${tag}_fight`);
    await page.evaluate(() => window.__game.room(2));
    await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string }) => e.kind === 'boss'))).toBe(true);
    const boss = await page.evaluate(() => { const b = window.__game.ents.find((e: { kind: string }) => e.kind === 'boss')!; return { maxHp: b.maxHp, bid: (b as { bid: string }).bid }; });
    expect(boss.maxHp).toBe(await page.evaluate((bid) => window.__game.D.bosses[bid].hp, boss.bid));
    await fightShot(page, 4000, `d_squish_${tag}_boss`);
  }
  expect(errors).toEqual([]);
  await ctx.close();
});
