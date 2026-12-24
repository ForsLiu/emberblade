import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 206: the 枪手's own looks on every screen: the class card (a picture of the hero, not a silhouette), 选择角色 with a
// 剑士 and a 枪手 side by side, the 装备 panel, the HUD's face; standing, running, a 格挡, the 枪托, a roll, the shells.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** How many pixels of a colour (r, g, b) a canvas has. */
const count = (page: Page, sel: string, rgb: number[]): Promise<number> => page.locator(sel).evaluate((c, [r, g, b]) => { const v = c as HTMLCanvasElement, d = v.getContext('2d')!.getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] === r && d[i + 1] === g && d[i + 2] === b) n++; return n; }, rgb);
const HIDE = [107, 74, 47], VIOLET = [61, 48, 89];

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: the 枪手 on the cards, in the panels and in the yard`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap);
    /** A new character of class `id`, as far as its first scene. */
    const make = async (id: string): Promise<void> => { await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go(`#clsCards [data-cls="${id}"]`); };
    await make('swordsman'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
    await make('gunner'); await page.screenshot({ path: `${SHOTS}/206_${tag}_class.png` });
    expect(await count(page, '#clsCards [data-cls="gunner"] canvas', HIDE)).toBeGreaterThan(60); expect(await count(page, '#clsCards [data-cls="swordsman"] canvas', VIOLET)).toBeGreaterThan(30); expect(await count(page, '#clsCards [data-cls="swordsman"] canvas', [148, 105, 63])).toBe(0);
    await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory'); await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/206_${tag}_yard.png` });
    await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await expect(page.locator('#rsCards [data-slot]')).toHaveCount(2); await page.screenshot({ path: `${SHOTS}/206_${tag}_roster.png` });
    expect(await count(page, '#rsCards [data-slot="1"] canvas', HIDE)).toBeGreaterThan(60); expect(await count(page, '#rsCards [data-slot="0"] canvas', VIOLET)).toBeGreaterThan(30);
    await openGame(page, '?dev'); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await go('#ovTown button[data-act="equip"]'); expect(await count(page, '#ovEquip canvas.eqHero', HIDE)).toBeGreaterThan(60); await page.screenshot({ path: `${SHOTS}/206_${tag}_equip.png` });

    await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero); await page.evaluate(() => { window.__game.cls('gunner'); }); if (!tap) await page.click('#dkToggle');
    const place = (gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
    await place(150); await shot(page, `h.state === 'idle'`, `206_${tag}_idle`);
    await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await shot(page, `h.state === 'run' && Math.abs(h.vx) > 150 && h.x > E.ents.find((e) => e.kind === 'post').x - 60`, `206_${tag}_run`); await page.keyboard.press('KeyC'); await shot(page, `h.mkey === 'roll' && h.mt > 0.12`, `206_${tag}_roll`); await page.keyboard.up('ArrowRight');
    await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await place(12); await page.keyboard.down('KeyX'); await shot(page, `h.move?.name === '枪托' && h.mt > 0.17`, `206_${tag}_butt`);
    await place(150); await shot(page, `h.mkey === 'atk1' && h.mt > 0.062`, `206_${tag}_shot`); await shot(page, `h.mkey === 'reload' && h.mt > 0.2`, `206_${tag}_shells`); await page.keyboard.up('KeyX');
    expect(errors).toEqual([]); await ctx.close();
  });
}
