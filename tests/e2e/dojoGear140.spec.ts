import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 140 (SPEC M5 验收 修炼场): the 修炼场's real gear lists offer all 53 M5 pieces (the 神器 and the 史诗); 流星雨
// picked in the real weapon list, 挑天斩 by the real key: its sword rain gets a row of its own in the damage table; the
// save in localStorage is byte for byte what it was.

const SAVE_KEY = 'ember-trial-roster';
const stored = (page: Page): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);

test('d: the 修炼场 gear lists have the 53 M5 pieces; 流星雨 from the list gets its own damage row', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&seed=140');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  const before = await stored(page);
  await expect(page.locator('#dkBody')).toBeVisible();

  // the 53 pieces M5 added (from the first 神器 on, after M4's last index) are each in their slot's list (流星雨, which kept
  // its M4 index, is picked from the list below)
  const m5: { i: number; slot: string }[] = await page.evaluate(() => {
    const E = window.__game.D.equipment as { slot: string; tier: number; set?: string; cls?: string }[], from = E.findIndex((q) => q.tier === 3 && !!q.set);
    return E.flatMap((q, i) => (i >= from && i < 368 && q.tier >= 3 && q.cls !== 'gunner' ? [{ i, slot: q.slot }] : [])); // not M5.5's Lv45, Lv50 (BACKLOG 151), nor the 枪手's guns (212) and what came after them (221)
  });
  expect(m5).toHaveLength(53);
  for (const q of m5) await expect(page.locator(`#dkGear_${q.slot} option[value="${q.i}"]`), `piece ${q.i}`).toHaveCount(1);

  // 流星雨 through the real list; 挑天斩 by the real key with skeletons where the swords fall
  const rain = await page.evaluate(() => window.__game.D.equipment.findIndex((q: { name: string }) => q.name === '流星雨'));
  await page.evaluate(() => window.__game.dojo.set({ lv: 40 }));
  await page.selectOption('#dkGear_weapon', String(rain));
  await expect.poll(() => page.evaluate(() => { const s = window.__game.state(); return s.bag[s.worn.weapon]; })).toBe(rain);
  await page.evaluate(() => {
    const G = window.__game; G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } });
    G.bar(['rise', ...Array(13).fill(null)]);
    G.dojo.clearFoes(); for (let j = 0; j < 3; j++) G.dojo.spawn('skeleton', { act: false });
    const h = G.hero; h.x = 480; h.face = 1; h.state = 'idle'; h.vx = 0;
  });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; remove?: boolean; state: string }) => m.foe && !m.remove && m.state !== 'spawn').length)).toBe(3);
  await page.evaluate(() => {
    const G = window.__game, h = G.hero;
    G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove).forEach((m: { x: number; y: number; vx: number }, i: number) => { m.x = h.x + 40 + 50 * i; m.y = h.y; m.vx = 0; });
  });
  await pressSkill(page, 'rise', false);
  await expect.poll(() => page.evaluate(() => window.__game.stats().gear['流星雨']?.n ?? 0), { timeout: 5000 }).toBeGreaterThan(0);
  await expect(page.locator('#dkMoves tbody tr', { hasText: '流星雨' })).toHaveCount(1, { timeout: 3000 });
  await page.screenshot({ path: `${SHOTS}/d_140_dojo_rain.png` });

  await page.click('#dkLeave');
  await page.waitForFunction(() => !window.__game.game.dojo);
  expect(await stored(page)).toBe(before);
  expect(errors).toEqual([]);
  await ctx.close();
});
