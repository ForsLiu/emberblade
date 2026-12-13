import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 93: 剑圣's 拔刀术 and 剑气斩 with each of the four weapons, in the 修炼场 (`?dev&dojo&branch=saint`, Lv20, 学会全部技能).
// The weapon is put in hand with `__game.swap` (换剑 itself with real input: saint.spec.ts); 拔刀术 is held and let go and
// 剑气斩 pressed with the real keys. Screenshots: the cut (巨剑 wide, 双刀 crossing gashes, 太刀 the long line), 光剑's beam,
// each 剑气斩 in flight, and 光剑's 百分比掉血 with its small diamond. The numbers: tests/unit/blade.test.ts.

const slotOf = (page: Page, k: string) => page.evaluate((id) => { const G = window.__game, i = G.bar().indexOf(id); return G.D.skillbar.keys[i]?.[0] as string; }, k);
/** Two posts in the hero's row, `d` and `d` + 150 px ahead; the hero faces them. */
const lineUp = (page: Page, d = 150) => page.evaluate((d0) => {
  const G = window.__game; while (G.ents.filter((e: { kind: string }) => e.kind === 'post').length < 2) G.dojo.post();
  const [p, q] = G.ents.filter((e: { kind: string }) => e.kind === 'post'), h = G.hero; h.x = 200; h.y = p.y; h.face = 1; p.x = 200 + d0; q.x = 350 + d0; q.y = p.y;
}, d);
const waves = (page: Page) => page.evaluate(() => window.__game.projs.filter((p: { k: string }) => p.k === 'wave').map((p: { look?: string }) => p.look ?? ''));

test('d: 剑圣 — 拔刀术 and 剑气斩 with 巨剑, 太刀, 双刀 and 光剑; 光剑\'s 百分比掉血', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&branch=saint');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => window.__game.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true, noCd: true } }));
  const drawKey = await slotOf(page, 'draw'), slashKey = await slotOf(page, 'slash');
  expect(drawKey).toBeTruthy(); expect(slashKey).toBeTruthy();
  const looks: Record<string, string> = { great: 'wide', tachi: 'needle', dual: 'line', light: 'beam' };

  for (const id of ['great', 'tachi', 'dual', 'light'] as const) {
    await page.evaluate((w) => window.__game.swap(w), id);
    expect(await page.evaluate(() => window.__game.state().weapon)).toBe(id);
    await lineUp(page);
    // 拔刀术: hold half a second, let go
    await page.keyboard.down(drawKey);
    await expect.poll(() => page.evaluate(() => window.__game.state().charge?.p ?? 0)).toBeGreaterThan(0.5);
    await page.keyboard.up(drawKey);
    if (id === 'light') {
      await page.waitForFunction(() => window.__game.projs.some((p: { look?: string }) => p.look === 'beam'));
      await page.waitForTimeout(80);
    } else await page.waitForFunction(() => { const h = window.__game.hero; return h.mkey === 'draw' && h.mt >= 0.3; });
    await page.screenshot({ path: `${SHOTS}/d_blade_${id}_draw.png` });
    await expect.poll(() => page.evaluate(() => window.__game.hero.mkey)).toBeNull();
    // 剑气斩 (the posts farther off for a wave that is gone at the first one: it is seen in flight)
    await lineUp(page, id === 'great' || id === 'light' ? 150 : 400);
    await page.keyboard.press(slashKey);
    await expect.poll(() => waves(page)).toContain(looks[id]);
    if (id === 'dual') expect((await waves(page)).filter((l: string) => l === 'line').length).toBe(2);
    await page.waitForTimeout(id === 'great' ? 350 : 120);
    await page.screenshot({ path: `${SHOTS}/d_blade_${id}_slash.png` });
    await expect.poll(() => waves(page)).toEqual([]);
  }
  // 光剑 (still in hand): every 剑光 took 百分比掉血 (the small diamond next to the number)
  expect(await page.evaluate(() => window.__game.stats().ways.pct)).toBeGreaterThan(0);
  await lineUp(page);
  await page.keyboard.press(slashKey);
  await page.waitForFunction(() => window.__game.projs.some((p: { look?: string; x: number }) => p.look === 'beam' && p.x > 360));
  await page.waitForTimeout(60);
  await page.screenshot({ path: `${SHOTS}/d_blade_light_pct.png` });
  const b = await page.evaluate(() => window.__game.stats().branch);
  expect(b.draws.n).toBe(4);
  expect(errors).toEqual([]);
  await ctx.close();
});
