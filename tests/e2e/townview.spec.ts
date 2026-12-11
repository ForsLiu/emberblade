import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 27: 落星镇 is a drawn town (docs/ART.md 落星镇（M2 画法）). The menu sits on the right (portrait: under the
// picture) and leaves the town clear; the people lit so far stand in their places; the window lights follow how many
// are lit; 玛格 or 皮普 says the newest guide line. Screenshots with 0 and 8 people lit, on desktop and portrait.

const EIGHT = ['hock', 'bruno', 'tilly', 'harold', 'grin', 'finn', 'lyra', 'toby'];

/** Opens 落星镇 through the real 继续 button with `cleared` dungeons done and `lit` people lit. */
async function town(page: Page, cleared: number, lit: string[]): Promise<void> {
  await page.evaluate(([c, ids]) => {
    const G = window.__game; G.save.started = true; G.save.cleared = c; G.save.lv = [1, 5, 9, 13, 17, 20][c]; G.save.flags.rescued = {};
    G.flags({ rescued: Object.fromEntries((ids as string[]).map((id) => [id, true])) });
    G.goto('title');
  }, [cleared, lit] as const);
  await page.click('#ovTitle button[data-act="cont"]');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await expect.poll(() => page.evaluate(() => window.__game.state().town?.people.length ?? 0)).toBe(2 + lit.length);
}

/** Checks the picture: who is drawn, window tier, the guide bubble over its speaker inside the canvas, the panel beside or under the picture. */
async function check(page: Page, tag: string, n: number, key: string, portrait: boolean): Promise<void> {
  const r = await page.evaluate(() => {
    const G = window.__game, s = G.state(), cv = document.getElementById('cv')!.getBoundingClientRect(), p = document.querySelector('#ovTown .panel')!.getBoundingClientRect();
    return { town: s.town!, bubble: s.bubble, backdrop: s.backdrop, cv: { l: cv.left, t: cv.top, r: cv.right, b: cv.bottom }, panel: { l: p.left, t: p.top, b: p.bottom }, streetY: G.D.town.y };
  });
  expect(r.backdrop).toBe('town');
  expect(r.town.lit).toBe(n);
  // the whole 480-wide picture is on screen (portrait scales it to fit), so everyone lit can be seen
  expect(r.town.fit).toBe(true);
  expect(r.town.people.map((p: { id: string }) => p.id).sort()).toEqual(['mag', 'pip', ...EIGHT.slice(0, n)].sort());
  expect(r.town.tier).toBe(n >= 4 ? 1 : 0);
  expect(r.town.windows.lit / r.town.windows.total).toBeCloseTo(n >= 4 ? 0.75 : 0.4, 1);
  expect(r.bubble?.key).toBe(key);
  const b = r.bubble!;
  expect(b.fontCss).toBeGreaterThanOrEqual(12);
  expect(b.x).toBeGreaterThanOrEqual(r.cv.l - 1); expect(b.x + b.w).toBeLessThanOrEqual(r.cv.r + 1);
  expect(b.y).toBeGreaterThanOrEqual(r.cv.t - 1); expect(b.y + b.h).toBeLessThanOrEqual(r.cv.b + 1);
  // the panel leaves the left half of the picture clear (portrait: it starts under the picture)
  if (portrait) expect(r.panel.t).toBeGreaterThanOrEqual(r.cv.b);
  else expect(r.panel.l).toBeGreaterThanOrEqual((r.cv.l + r.cv.r) / 2 - 1);
  // the panel's lower edge stays above the heads on the street (the tallest, 玛格 with her pole, reaches 56 px above the
  // street line; the picture fills the canvas height beside the panel; BACKLOG 54, M2 report problem 3)
  if (!portrait) expect(r.panel.b).toBeLessThanOrEqual(r.cv.t + ((r.streetY - 56) / 270) * (r.cv.b - r.cv.t));
  // and the guide bubble is not under the panel
  if (!portrait) expect(b.x + b.w).toBeLessThanOrEqual(r.panel.l);
  await page.screenshot({ path: `${SHOTS}/${tag}_townview_${n}.png` });
}

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 落星镇 picture with 0 and 8 people lit, guide line, panel beside the picture`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await town(page, 0, []);
    await check(page, tag, 0, 'town.start', tag === 'p');
    await town(page, 3, EIGHT);
    await check(page, tag, 8, 'town.masters', tag === 'p'); // no master yet: 玛格 sends the hero to the 训练场 (BACKLOG 49)
    // 老霍克 walks up and down the street
    const x0 = await page.evaluate(() => window.__game.state().town!.people.find((p: { id: string }) => p.id === 'hock')!.x);
    await expect.poll(() => page.evaluate(() => window.__game.state().town!.people.find((p: { id: string }) => p.id === 'hock')!.x), { timeout: 5000 }).not.toBe(x0);
    // 旧矿坑 cleared without lighting 布鲁诺: 玛格 says he is still standing there
    await town(page, 2, ['hock']);
    expect(await page.evaluate(() => window.__game.state().bubble?.key)).toBe('town.d2NoBruno');
    // the bigger panels sit on the picture too, without the guide bubble
    await page.click('#ovTown button[data-act="depart"]');
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    // (the bubble info is from the last frame drawn: poll until a frame with the select panel up)
    await expect.poll(() => page.evaluate(() => [window.__game.state().backdrop, window.__game.state().bubble])).toEqual(['town', null]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
