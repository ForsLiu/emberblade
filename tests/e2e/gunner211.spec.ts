import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 211: each 通用防具套 whole on a 枪手 in the 修炼场, its skill by a real key (desktop) or finger (landscape), pictures to look
// at (docs/ART.md 枪手的): 巡夜者's small 手雷, 灰烬's walk and ring, 黄铜's three balls and bursts, 晨曦's pillar; the words in the
// equipment info and the skill info. The numbers are tests/unit/gunner211.test.ts's.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('G', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** The whole set `id` on, skeletons standing at [dx, dy] from the hero. */
async function setUp(page: Page, id: string, at: [number, number][]): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(([s, n]) => { const G = window.__game, gear: Record<string, number> = {}; G.D.equipment.forEach((q: E, i: number) => { if (q.set === s) gear[q.slot] = i; }); G.dojo.set({ lv: 40, gear }); G.dojo.clearFoes(); for (let i = 0; i < (n as number); i++) G.dojo.spawn('skeleton', { act: false }); }, [id, at.length] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate((xs) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 380, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + xs[i][0], y: h.y + xs[i][1], vx: 0 })); }, at);
  expect((await page.evaluate(() => window.__game.state().sets))[id]).toEqual({ n: 5, on: 5 });
}
const hurt = (page: Page) => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe).every((m: E) => m.hp < m.maxHp));

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true]] as const) {
  test(`${tag}: the four 通用防具套 on a 枪手`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); if (!tap) await page.click('#dkToggle');
    await setUp(page, 'nightwatch', [[150, 0], [225, 0], [75, 0]]);
    await pressSkill(page, 'grenade', tap); await shot(page, `G.projs.filter((p) => p.small && p.t > 0.25).length === 3`, `211_${tag}_nightwatch`); await shot(page, `!G.projs.some((p) => p.small)`, `211_${tag}_nightwatch_blow`); expect(await hurt(page)).toBe(true);
    await setUp(page, 'ash', [[-45, 10], [70, -24], [60, 26]]);
    await pressSkill(page, 'fanfire', tap); await shot(page, `h.mkey === 'fanfire' && h.mt > 0.3`, `211_${tag}_ash_walk`); await shot(page, `h.mkey === 'fanfire' && !!h.move?.setFx && h.mt > 0.09`, `211_${tag}_ash_pull`); await shot(page, `h.mkey === 'fanfire' && !!h.move?.setFx && h.mt > 0.17`, `211_${tag}_ash_ring`); expect(await hurt(page)).toBe(true);
    await setUp(page, 'brass', [[150, -30], [165, 0], [150, 30]]);
    await pressSkill(page, 'scatter', tap); await shot(page, `G.projs.some((p) => p.look === 'ball' && p.x - h.x > 80)`, `211_${tag}_brass`); await shot(page, `!G.projs.some((p) => p.look === 'ball')`, `211_${tag}_brass_burst`); expect(await hurt(page)).toBe(true);
    await setUp(page, 'dawn', [[130, 0], [-50, 8]]);
    await pressSkill(page, 'kick', tap); await shot(page, `h.mkey === 'kick' && h.mt > 0.09`, `211_${tag}_dawn_pull`); await shot(page, `h.mkey === 'kick' && h.mt > 0.22`, `211_${tag}_dawn`); expect(await hurt(page)).toBe(true);
    if (!tap) {
      await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
      await page.hover('#skList [data-row="kick"] .tipName'); await expect(page.locator('#skillTip')).toContainText('「晨曦」5 件：上踢变成一道光柱。'); await page.screenshot({ path: `${SHOTS}/211_${tag}_info.png` });
    }
    expect(errors).toEqual([]); await ctx.close();
  });
}
