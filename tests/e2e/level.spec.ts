import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 61 (SPEC M3.5 1.): the level next to the name and the EXP bar, the level-up ring and 升级, 需要 Lv on a locked
// dungeon, skill keys greyed with Lv below their level (keyboard HUD and touch buttons), Lv on the monster bar and on
// the 选择角色 card. Desktop and portrait; the screenshots are looked at by hand.

const st = (page: Page) => page.evaluate(() => window.__game.state());

for (const { tag, vp, tap } of [{ tag: 'd', vp: VIEWPORTS.desktop, tap: false }, { tag: 'm_port', vp: VIEWPORTS.portrait, tap: true }] as const) {
  test(`${tag}: levels — EXP bar, level up, 需要 Lv, greyed skill keys, Lv on bars and cards`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    await openGame(page);
    await page.evaluate(() => window.__game.seed(61));
    await enterDungeon(page, 0, tap);
    expect((await st(page)).lv).toBe(1);

    // a kill gives EXP; the bar shows it
    await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true); });
    await expect.poll(async () => (await st(page)).exp, { timeout: 30_000 }).toBeGreaterThan(0);
    await page.evaluate(() => window.__game.auto(false));
    await expect.poll(() => page.evaluate(() => window.__game.hudLv.exp)).toBeGreaterThan(0);
    const mon = (await st(page)).monsters[0];
    if (mon) expect(mon.lv).toBe(1);

    // fill the bar: the ring and 升级, HP and MP full, Lv 2 next to the name
    await page.evaluate(() => { const G = window.__game; G.hero.hp = 50; G.game.frozen = false; const s = G.state(); G.exp(s.need - s.exp + 30); });
    const up = await st(page);
    expect([up.lv, up.exp]).toEqual([2, 30]);
    expect(up.hero.hp).toBe(up.hero.maxHp);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/${tag}_lv_up.png` });
    expect((await page.evaluate(() => window.__game.stats())).lvUps).toBeGreaterThanOrEqual(1);

    // 旋刃 (Lv 5) learned but the hero is Lv 3: its key is greyed with Lv 5 and pressing it casts nothing
    await page.evaluate(() => { const G = window.__game; G.save.cleared = 2; G.level(3); G.bar('tidy'); G.goto('play', 0); G.game.god = true; });
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    if (tap) {
      const d = page.locator('.b[data-k="spin"]');
      await expect(d).toBeVisible();
      await expect(d).toHaveClass(/lvlock/);
      await expect(d).toHaveAttribute('data-lv', 'Lv 5');
      await d.tap();
    } else {
      await expect.poll(() => page.evaluate(() => window.__game.hudLv.keys)).toEqual(['spin']);
      await page.keyboard.press('KeyD'); // 整理 put 旋刃 on D (BACKLOG 83)
    }
    await page.waitForTimeout(150);
    expect((await page.evaluate(() => window.__game.stats())).moves.spin).toBeUndefined();
    await page.screenshot({ path: `${SHOTS}/${tag}_lv_keys.png` });

    // 需要 Lv 5 on 旧矿坑 at Lv 4; at Lv 5 it opens
    await page.evaluate(() => { const G = window.__game; G.save.cleared = 1; G.level(4); G.goto('town'); });
    await press('#ovTown button[data-act="depart"]');
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    const mine = page.locator('#dgList button[data-dg="1"]');
    await expect(mine).toBeDisabled();
    await expect(mine).toHaveAttribute('data-lock', '需要 Lv 5');
    await expect(page.locator('#dgList button.pri')).toHaveAttribute('data-dg', '0');
    await page.screenshot({ path: `${SHOTS}/${tag}_lv_need.png` });
    await page.evaluate(() => { window.__game.level(5); window.__game.exp(100); window.__game.goto('town'); });
    // 落星镇 shows the level and the EXP bar (playtest 61)
    await expect(page.locator('#townLv')).toHaveText('Lv 5');
    expect(await page.locator('#townLv').evaluate((e) => parseFloat((e as HTMLElement).style.getPropertyValue('--exp')))).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_lv_town.png` });
    await departTo(page, 1, tap);
    await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true); });
    await expect.poll(async () => (await st(page)).monsters.length, { timeout: 15_000 }).toBeGreaterThan(0);
    expect((await st(page)).monsters.every((m: { lv: number }) => m.lv === 5)).toBe(true);
    await expect.poll(() => page.evaluate(() => !!window.__game.bossBar), { timeout: 15_000 }).toBe(true);
    await page.evaluate(() => window.__game.auto(false));
    await page.screenshot({ path: `${SHOTS}/${tag}_lv_bar.png` });

    // the 选择角色 card: 剑士 · Lv 5
    await page.evaluate(() => window.__game.goto('title'));
    await press('#ovTitle button[data-act="new"]');
    await expect(page.locator('#rsCards')).toContainText('剑士 · Lv 5');
    await page.screenshot({ path: `${SHOTS}/${tag}_lv_card.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
