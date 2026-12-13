import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 76: 血刃's 裂骨斩 shows the HP it takes in red on its key (not MP 0), and the cooldown's last second counts
// down in tenths. In the 修炼场 (dev mode, `?dev&dojo&branch=blood`).

/** Freezes the game on the first frame 裂骨斩's cooldown is below `t` s. */
function freezeAtCd(page: Page, t: number): Promise<void> {
  return page.evaluate((lim) => new Promise<void>((done) => {
    const G = window.__game, check = () => { const c = G.hero.cds.cleave; if (c > 0 && c < lim) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), t);
}

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 裂骨斩's key shows its HP cost in red and the last second of cooldown in tenths`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tag === 'p', isMobile: tag === 'p' }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo&branch=blood');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now (level-taught and master skills need their level)
    const cost = await page.evaluate(() => { const h = window.__game.hero; return Math.round(h.maxHp * window.__game.D.skills.cleave.hp); });
    expect(cost).toBeGreaterThan(0);
    if (tag === 'd') {
      await expect.poll(() => page.evaluate(() => window.__game.hudKeys.cleave)).toEqual({ mp: '', hp: String(cost), hpCol: '#ff5a5a', cd: '' });
      await pressSkill(page, 'cleave', false); // its slot on the bar (BACKLOG 83)
    } else {
      const q = page.locator('.b[data-k="cleave"]');
      await expect(q).toHaveAttribute('data-hp', String(cost));
      expect(await q.evaluate((b) => getComputedStyle(b, '::before').color)).toBe('rgb(255, 90, 90)');
      await q.tap();
    }
    await expect.poll(() => page.evaluate(() => window.__game.hero.cds.cleave)).toBeGreaterThan(1);
    await freezeAtCd(page, 0.75);
    const cd = await page.evaluate(() => window.__game.hero.cds.cleave);
    const want = (Math.max(1, Math.floor(cd * 10 + 1e-9)) / 10).toFixed(1);
    if (tag === 'd') await expect.poll(() => page.evaluate(() => window.__game.hudKeys.cleave)).toEqual({ mp: '', hp: String(cost), hpCol: '#ff5a5a', cd: want });
    else await expect(page.locator('.b[data-k="cleave"] .n')).toHaveText(want);
    await page.screenshot({ path: `${SHOTS}/${tag}_skillkey_hp_cd.png` });
    if (tag === 'p') {
      // outside the 修炼场 and below 裂骨斩's level the key shows Lv only, no HP cost on top of it (review 76); since
      // BACKLOG 85 Lv3 teaches it, so its `lv` is raised to 9 here to have it learned and still too high
      await page.evaluate(() => { const G = window.__game; G.game.frozen = false; G.game.dojo = null; G.D.skills.cleave.lv = 9; G.level(5); });
      const q = page.locator('.b[data-k="cleave"]');
      await expect(q).toHaveClass(/lvlock/);
      await expect(q).not.toHaveAttribute('data-hp', /.*/);
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
