import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 327: each 通用防具套 whole on a 骑士 in the 修炼场, its move by real keys, pictures to look at (docs/ART.md 骑士的): 巡夜者's light in the crack twice, 灰烬's walk and the last blow, 黄铜's
// three kegs, 晨曦's pillar; the words in the skill info and under 冲锋. The numbers are tests/sim/shield327.test.ts's.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('G', 'h', 'fx', `return ${src}`) as (g: E, h: E, fx: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero, G.hero.move?.setFx)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/327_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** The whole set `id` on, skeletons standing at [dx, dy] from the hero. */
async function setUp(page: Page, id: string, at: [number, number][]): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(([s, n]) => { const G = window.__game, gear: Record<string, number> = {}; G.D.equipment.forEach((q: E, i: number) => { if (q.set === s) gear[q.slot] = i; }); G.dojo.set({ lv: 40, gear }); G.dojo.clearFoes(); for (let i = 0; i < (n as number); i++) G.dojo.spawn('skeleton', { act: false }); }, [id, at.length] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate((xs) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 300, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + xs[i][0], y: h.y + xs[i][1], vx: 0, hp: 1e6, maxHp: 1e6 })); }, at);
  expect((await page.evaluate(() => window.__game.state().sets))[id]).toEqual({ n: 5, on: 5 });
}
const hurt = (page: Page) => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe).every((m: E) => m.hp < m.maxHp));
const key = (page: Page, k: string): Promise<string> => page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);

test('d: the four 通用防具套 on a 骑士', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); }); await page.click('#dkToggle');
  const maul = await key(page, 'maul'); await setUp(page, 'nightwatch', [[90, 0], [170, 8], [240, -6]]);
  await page.keyboard.press(maul); await shot(page, `h.slammed && h.mt > 0.6`, 'crack'); await page.keyboard.press(maul); await shot(page, `fx?.i === 0 && h.mt > 0.1`, 'seam1a'); await shot(page, `fx?.i === 0 && h.mt > 0.2`, 'seam1b');
  await page.keyboard.press(maul); await shot(page, `fx?.i === 1 && h.mt > 0.04`, 'seam2up'); await shot(page, `fx?.i === 1 && h.mt > 0.14`, 'seam2a'); await shot(page, `fx?.i === 1 && h.mt > 0.25`, 'seam2b'); expect(await hurt(page)).toBe(true);
  await setUp(page, 'ash', [[50, 4], [20, -12], [90, 14]]); await page.keyboard.down('ArrowRight'); await page.keyboard.press(await key(page, 'swath')); await shot(page, `h.mkey === 'swath' && h.mt > 0.56`, 'swath'); await page.keyboard.up('ArrowRight');
  for (const [n, t] of [['pull', 0.1], ['down', 0.16], ['out', 0.22]] as const) await shot(page, `fx?.kind === 'finish' && h.mt > ${t}`, `finish_${n}`); expect(await hurt(page)).toBe(true);
  await setUp(page, 'brass', [[150, 2], [176, -6], [290, 4]]); await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await page.waitForFunction(() => window.__game.hero.state === 'run'); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'dash' && !fx && h.mt > 0.03`, 'kegs'); await page.keyboard.up('ArrowRight');
  for (const i of [0, 1, 2]) { await shot(page, `fx?.kind === 'keg' && fx.i === ${i} && h.mt > 0.02`, `keg${i}`); await shot(page, `fx?.kind === 'keg' && fx.i === ${i} && h.mt > 0.1`, `keg${i}b`); } await shot(page, `fx?.i === 2 && h.mt > 0.28`, 'keg_end'); expect(await hurt(page)).toBe(true);
  await setUp(page, 'dawn', [[100, 0], [-50, 8]]); await page.keyboard.press(await key(page, 'bash')); await shot(page, `h.mkey === 'bash' && h.mt > 0.09`, 'dawn_pull'); await shot(page, `h.mkey === 'bash' && h.mt > 0.18`, 'dawn'); expect(await hurt(page)).toBe(true);
  await setUp(page, 'brass', []); await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); const fixed = page.locator('#skFixed li').first(); await expect(fixed).toContainText('「黄铜」5 件：冲锋撞上敌人就炸'); await fixed.scrollIntoViewIfNeeded(); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/327_d_fixed.png` });
  await page.keyboard.press('KeyK'); await setUp(page, 'nightwatch', []); await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="maul"] .tipName'); await expect(page.locator('#skillTip')).toContainText('「巡夜者」5 件：砸下去以后，可以再按两次。'); await page.screenshot({ path: `${SHOTS}/327_d_info.png` });
  expect(errors).toEqual([]); await ctx.close();
});
