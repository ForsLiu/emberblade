import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 208: 发条师 by real keys (and fingers, portrait): made one at 落星镇's 转职 (?dev), then in the 修炼场 two 炮台 set down, one
// rolled past and wound, 齐射 at the post. The row on the HUD, the target over its head and the key are looked at in the pictures.
type E = any;
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page) => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const machines = (page: Page): Promise<{ kind: string; x: number; left: number; life: number; loose: number }[]> => page.evaluate(() => window.__game.state().machines);
const branch = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__game.stats().branch);

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 发条师 sets two 炮台 down, rolls past them, calls 齐射`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap);
    if (!tap) { // 落星镇's 转职: the branches made so far and 没转职
      await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="gunner"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
      await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true);
      await openGame(page, '?dev'); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await go('#ovTown button[data-act="change"]');
      await expect(page.locator('#chCards [data-branch="clock"]')).toContainText('放出一群机械，跑着给它们上发条'); await page.screenshot({ path: `${SHOTS}/208_${tag}_change.png` });
      await go('#chCards [data-change="clock"]'); await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('clock');
    }
    await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
    await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch('clock'); }); if (!tap) await page.click('#dkToggle');
    await stand(page, 150); await shot(page, `h.state === 'idle'`, `208_${tag}_stand`);
    // no machine out: 齐射 does nothing
    await pressSkill(page, 'rally', tap); await page.waitForTimeout(80); expect((await branch(page)).rallies).toBe(0);
    for (const gap of [100, 86]) /* by the post: only there can they be wound (BACKLOG 245) */ { await stand(page, gap); await pressSkill(page, 'turret', tap); await expect.poll(() => page.evaluate(() => window.__game.hero.mkey)).toBe('turret'); await idle(page); }
    expect((await machines(page)).map((m) => m.kind)).toEqual(['turret', 'turret']);
    await pressSkill(page, 'rally', tap); await shot(page, `E.state().rallyAt && h.mkey === 'rally' && h.mt > 0.2`, `208_${tag}_rally`); expect((await branch(page)).rallies).toBe(1);
    await expect.poll(() => page.evaluate(() => window.__game.stats().moves.rally.dmg)).toBeGreaterThan(0); await idle(page);
    // the springs run down (the test waits for the last seconds of it), then a roll past both
    await expect.poll(async () => Math.max(...(await machines(page)).map((m) => m.left)), { timeout: 20000 }).toBeLessThan(2.9); await shot(page, `true`, `208_${tag}_low`);
    await stand(page, 100); await (tap ? page.locator('.b[data-a="roll"]').tap() : page.keyboard.press('KeyC')); await shot(page, `E.stats().branch.winds >= 1 && h.mkey === 'roll'`, `208_${tag}_wind`); await idle(page);
    const after = await machines(page); expect(after.some((m) => m.loose === 1 && Math.abs(m.life - 9.1) < 0.01 && m.left > 5)).toBe(true); await shot(page, `true`, `208_${tag}_wound`);
    if (!tap) { // seven out: six drawn and their number
      for (let n = 0; n < 6; n++) { await stand(page, 150 - n * 14); await pressSkill(page, 'turret', tap); await expect.poll(() => page.evaluate(() => window.__game.hero.mkey)).toBe('turret'); await idle(page); }
      expect((await machines(page)).length).toBeGreaterThanOrEqual(7); await shot(page, `true`, `208_${tag}_many`);
      await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="rally"] .tipName'); await expect(page.locator('#skillTip')).toContainText('第一下算重击，能打断首领。'); await page.screenshot({ path: `${SHOTS}/208_${tag}_skills.png` });
    }
    expect(errors).toEqual([]); await ctx.close();
  });
}
