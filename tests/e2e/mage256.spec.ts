import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 256: each 通用防具套 whole on a 魔法师 in the 修炼场, its skill by real keys, pictures to look at (docs/ART.md 魔法师的): 巡夜者's star held overhead and
// its spot moved, 灰烬's light once round, 黄铜's three balls of fire, 晨曦's pillar; the words in the skill info. The numbers are tests/sim/mage256.test.ts's.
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

const key = (page: Page, k: string): Promise<string> => page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);

test('d: the four 通用防具套 on a 魔法师', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { const G = window.__game; G.cls('mage'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); await page.click('#dkToggle');
  const star = await key(page, 'starcall');
  await setUp(page, 'nightwatch', [[150, 0], [175, 14], [130, -12]]);
  await page.keyboard.down(star); await shot(page, `h.mkey === 'starcall' && G.state().hoard?.p > 0.15`, '256_d_hoard_small'); const x0 = await page.evaluate(() => window.__game.state().hoard.x as number);
  await page.keyboard.down('ArrowLeft'); await shot(page, `G.state().hoard?.p > 0.5`, '256_d_hoard_moved'); expect(await page.evaluate(() => window.__game.state().hoard.x as number)).toBeLessThan(x0 - 15); await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowRight'); await shot(page, `G.state().hoard?.p > 0.9`, '256_d_hoard_full'); await page.keyboard.up('ArrowRight');
  await shot(page, `G.projs.some((p) => p.k === 'star' && !p.down && p.t > 0.25)`, '256_d_hoard_fall'); await page.keyboard.up(star); await shot(page, `G.projs.some((p) => p.k === 'star' && p.down && p.t > p.T + 0.05)`, '256_d_hoard_down'); expect(await hurt(page)).toBe(true);
  // 引星's info with the five on says it all and stays on the screen (BACKLOG 258)
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await page.hover('#skList [data-row="starcall"] .tipName'); const tip = page.locator('#skillTip'); await expect(tip).toContainText('攒满了，自己砸下来。挨打、后跳、翻滚会断，魔力、冷却照算。');
  { const b = (await tip.boundingBox())!; expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(VIEWPORTS.desktop.height); } await page.screenshot({ path: `${SHOTS}/258_d_star_info.png` }); await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).not.toHaveClass(/show/);
  await setUp(page, 'ash', [[90, 10], [-100, -8], [10, 34]]);
  await page.keyboard.press(await key(page, 'ray')); for (const [n, t] of [['front', 0.2], ['near', 0.42], ['behind', 0.72], ['far', 1.02]] as const) await shot(page, `h.mkey === 'ray' && !h.move?.setFx && h.mt > ${t}`, `256_d_sweep_${n}`);
  await shot(page, `!!h.move?.setFx && h.mt > 0.08`, '256_d_sweep_pull'); await shot(page, `!!h.move?.setFx && h.mt > 0.17`, '256_d_sweep_end'); expect(await hurt(page)).toBe(true);
  await setUp(page, 'brass', [[0, 8], [84, -6], [168, 6]]);
  await page.keyboard.press(await key(page, 'blink')); await shot(page, `G.state().fires.length === 2`, '256_d_fires_1'); await shot(page, `G.state().fires.length === 1`, '256_d_fires_2'); await shot(page, `!G.state().fires.length`, '256_d_fires_3'); expect(await hurt(page)).toBe(true);
  await setUp(page, 'dawn', [[130, 0], [-50, 8]]);
  await page.keyboard.press(await key(page, 'gust')); await shot(page, `h.mkey === 'gust' && h.mt > 0.09`, '256_d_dawn_pull'); await shot(page, `h.mkey === 'gust' && h.mt > 0.2`, '256_d_dawn'); expect(await hurt(page)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  await page.hover('#skList [data-row="gust"] .tipName'); await expect(page.locator('#skillTip')).toContainText('「晨曦」5 件：气浪变成一道光柱。'); await page.screenshot({ path: `${SHOTS}/256_d_info.png` });
  expect(errors).toEqual([]); await ctx.close();
});
