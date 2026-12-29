import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 291: each 通用防具套 whole on a 刺客 in the 修炼场, its skill by real keys, pictures to look at (docs/ART.md 刺客的): 巡夜者's knives in the floor and called
// back, 灰烬's round, 黄铜's three balls, 晨曦's pillar; the words in the skill info. The numbers are tests/sim/knife291.test.ts's.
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

test('d: the four 通用防具套 on a 刺客', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { const G = window.__game; G.cls('assassin'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); await page.click('#dkToggle');
  const fan = await key(page, 'knifeFan');
  await setUp(page, 'nightwatch', [[90, 0], [165, 16], [130, -14]]);
  await page.keyboard.press(fan); await shot(page, `h.mkey === 'knifeFan' && h.mt > 0.27`, '291_d_fan'); await shot(page, `G.state().planted === 8 && h.state === 'idle'`, '291_d_planted');
  await page.keyboard.press(fan); await shot(page, `h.move?.setFx?.kind === 'call' && h.mt > 0.07`, '291_d_call'); await shot(page, `G.state().homing >= 6`, '291_d_homing1'); await shot(page, `h.move?.setFx?.kind === 'call' && h.mt > 0.3`, '291_d_homing2'); await expect.poll(() => page.evaluate(() => window.__game.state().planted)).toBe(0); expect(await hurt(page)).toBe(true);
  await setUp(page, 'ash', [[44, 4], [-70, -8], [90, 18]]);
  await page.keyboard.press(await key(page, 'jabs')); for (const [n, t] of [['front', 0.2], ['near', 0.34], ['behind', 0.5], ['far', 0.7]] as const) await shot(page, `h.mkey === 'jabs' && !h.move?.setFx && h.mt > ${t}`, `291_d_round_${n}`);
  await shot(page, `h.move?.setFx?.kind === 'finish' && h.mt > 0.08`, '291_d_finish_pull'); await shot(page, `h.move?.setFx?.kind === 'finish' && h.mt > 0.16`, '291_d_finish'); await shot(page, `h.move?.setFx?.kind === 'finish' && h.mt > 0.22`, '291_d_finish_out'); expect(await hurt(page)).toBe(true);
  await setUp(page, 'brass', [[20, 8], [84, -6], [168, 6]]);
  await page.keyboard.press(await key(page, 'smoke')); await shot(page, `G.state().smokes === 1 && G.state().balls === 2`, '291_d_balls_1'); await shot(page, `G.state().smokes === 2`, '291_d_balls_2'); await shot(page, `G.state().smokes === 3`, '291_d_balls_3'); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/291_d_smoke.png` }); expect(await hurt(page)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__game.state().smokes)).toBe(0); await setUp(page, 'dawn', [[130, 0], [-50, 8]]);
  await page.keyboard.press(await key(page, 'sweep')); await shot(page, `h.mkey === 'sweep' && h.mt > 0.09`, '291_d_dawn_pull'); await shot(page, `h.mkey === 'sweep' && h.mt > 0.2`, '291_d_dawn'); expect(await hurt(page)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  await page.hover('#skList [data-row="sweep"] .tipName'); await expect(page.locator('#skillTip')).toContainText('「晨曦」5 件：扫腿变成一道光柱。'); await page.screenshot({ path: `${SHOTS}/291_d_info.png` });
  expect(errors).toEqual([]); await ctx.close();
});
