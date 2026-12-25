import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 207: 重炮手 by real keys (and fingers, landscape): made one at 落星镇's 转职 (?dev), then in the 修炼场 fired hot until the
// 重火器 lock, a press on one of them does nothing, 排热冲击 frees them. The heat bar and the vents are looked at in the pictures.
type E = any;
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page) => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const heat = (page: Page): Promise<{ v: number; max: number; lock: number }> => page.evaluate(() => window.__game.state().heat);

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true]] as const) {
  test(`${tag}: 重炮手 fires until it locks, 排热冲击 frees it`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap);
    if (!tap) { // 落星镇's 转职: the branches made so far and 没转职
      await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="gunner"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
      await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true);
      await openGame(page, '?dev'); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await go('#ovTown button[data-act="change"]');
      await expect(page.locator('#chCards .pcard')).toHaveCount(4); await page.screenshot({ path: `${SHOTS}/207_${tag}_change.png` });
      await go('#chCards [data-change="cannon"]'); await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('cannon'); await page.screenshot({ path: `${SHOTS}/207_${tag}_town.png` });
    }
    await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
    await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch('cannon'); }); if (!tap) await page.click('#dkToggle');
    await stand(page, 70); expect(await heat(page)).toEqual({ v: 0, max: 100, lock: 0, red: 0 }); await shot(page, `h.state === 'idle'`, `207_${tag}_cold`);
    await pressSkill(page, 'bigShot', tap); await shot(page, `h.mkey === 'bigShot' && h.mt > 0.225`, `207_${tag}_cannon`); await idle(page); expect((await heat(page)).v).toBeGreaterThan(10);
    for (let n = 0; n < 9 && !(await heat(page)).lock; n++) { await stand(page, 70); await pressSkill(page, n % 2 ? 'bigShot' : 'flamer', tap); if (n === 0) await shot(page, `h.mkey === 'flamer' && h.mt > 0.6`, `207_${tag}_flame`); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('move'); await idle(page); }
    await shot(page, `E.state().heat.lock > 0`, `207_${tag}_locked`); expect(await page.evaluate(() => window.__game.stats().branch.overheats)).toBe(1);
    const uses = (k: string) => page.evaluate((x) => window.__game.stats().moves[x]?.uses ?? 0, k), n0 = await uses('bigShot');
    await pressSkill(page, 'bigShot', tap); await page.waitForTimeout(80); expect(await uses('bigShot')).toBe(n0);
    // (the lock lasts three seconds of play: held, however slow the machine is)
    await page.evaluate(() => { const G = window.__game; G.D.branches.cannon.core.heat.lock = 60; G.heat(99); }); await stand(page, 70);
    for (let n = 0; n < 4 && !(await heat(page)).lock; n++) { await pressSkill(page, 'bigShot', tap); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('move'); await idle(page); }
    expect((await heat(page)).lock).toBeGreaterThan(0); await stand(page, 30); await pressSkill(page, 'vent', tap); await shot(page, `h.mkey === 'vent' && h.mt > 0.2`, `207_${tag}_ventHalf`); await idle(page); expect(await heat(page)).toEqual({ v: 0, max: 100, lock: 0, red: 0 });
    await page.evaluate(() => { window.__game.heat(96); }); await shot(page, `h.state === 'idle'`, `207_${tag}_hot`); await pressSkill(page, 'vent', tap); await shot(page, `h.mkey === 'vent' && h.mt > 0.22`, `207_${tag}_vent`); await idle(page);
    expect(await page.evaluate(() => window.__game.stats().moves.vent.dmg)).toBeGreaterThan(0); expect(await page.evaluate(() => window.__game.stats().branch.vents)).toBe(2);
    if (!tap) { await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="vent"] .tipName'); await expect(page.locator('#skillTip')).toContainText('热量越高，圈越大，越疼。'); await page.screenshot({ path: `${SHOTS}/207_${tag}_skills.png` }); }
    expect(errors).toEqual([]); await ctx.close();
  });
}
