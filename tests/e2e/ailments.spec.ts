import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 45: ailments drawn on a 修炼场 post (dev mode): each of the seven on its own (icon over the head, particles,
// the ice block, the chains), then all seven at once (only the 3 icons with the most time left show). They are not
// outlines: the colour check is tests/draw/colors.test.ts; the screenshots are for looking at.

const KINDS = ['slow', 'freeze', 'bind', 'bleed', 'burn', 'poison', 'break'] as const;
const fx = (page: Page): Promise<Record<string, number>[]> => page.evaluate(() => window.__game.state().monsters.map((m: { fx: Record<string, number> }) => m.fx));

test('d: seven ailments on a 修炼场 post', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  // a second, elite-size post so both sizes are seen
  await page.evaluate(() => { window.__game.dojo.post({ size: 'elite' }); });
  await expect.poll(() => page.evaluate(() => window.__game.state().monsters.length)).toBe(2);

  for (const k of KINDS) {
    expect(await page.evaluate((kind) => { const G = window.__game; return G.status(0, kind, 30) && G.status(1, kind, 30); }, k)).toBe(true);
    await expect.poll(async () => (await fx(page)).every((f) => typeof f[k] === 'number')).toBe(true);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}/d_ail_${k}.png` });
    await page.evaluate(() => window.__game.dojo.reset()); // 一键复位 clears them
    await expect.poll(async () => (await fx(page)).every((f) => Object.keys(f).length === 0)).toBe(true);
  }

  // all seven at once: freeze shortest, break longest; three icons over the head
  await page.evaluate((kinds) => { kinds.forEach((k, i) => window.__game.status(0, k, 10 + i)); }, [...KINDS]);
  expect(Object.keys((await fx(page))[0]).sort()).toEqual([...KINDS, 'slowN'].sort()); // slowN: the slow layer count (BACKLOG 86)
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOTS}/d_ail_all.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});

// BACKLOG 86: 冰魂阵 stacking slow layers on a 修炼场 post (the count at the icon's corner) up to 4, then frozen at 5; 炎魂阵
// burning it until the 6th tick breaks its armour (dark-gold shards, the cracked-shield icon). Laid with the real keys.
// The numbers are checked in tests/unit/ailments86.test.ts; the screenshots are for looking at.
test('d: 冰魂阵 layers and freeze, 炎魂阵 and break on a 修炼场 post', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&branch=rune');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { window.__game.dojo.set({ lv: 20 }); window.__game.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } }); });
  const mon0 = () => page.evaluate(() => window.__game.state().monsters[0] as { fx: Record<string, number> });
  const under = () => page.evaluate(() => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x - window.__game.D.circles.ahead; h.y = p.y; h.face = 1; });
  const away = () => page.evaluate(() => { const h = window.__game.hero, p = window.__game.ents[0]; h.x = p.x - 140; });

  await under(); await pressSkill(page, 'iceCircle', false);
  await expect.poll(() => page.evaluate(() => window.__game.state().circles.length)).toBe(1);
  await away();
  await expect.poll(async () => (await mon0()).fx.slowN ?? 0, { timeout: 5000, intervals: [20] }).toBe(4);
  await page.screenshot({ path: `${SHOTS}/d_ail_ice4.png` });
  await expect.poll(async () => (await mon0()).fx.freeze ?? 0, { timeout: 3000, intervals: [20] }).toBeGreaterThan(0);
  expect((await mon0()).fx.slowN).toBeUndefined();
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_ail_frozen.png` });

  await page.evaluate(() => window.__game.dojo.reset());
  await expect.poll(() => page.evaluate(() => window.__game.state().circles.length)).toBe(0);
  await under(); await pressSkill(page, 'fireCircle', false);
  await expect.poll(() => page.evaluate(() => window.__game.state().circles.length)).toBe(1);
  await away();
  await expect.poll(async () => (await mon0()).fx.burn ?? 0, { timeout: 3000 }).toBeGreaterThan(0);
  await page.screenshot({ path: `${SHOTS}/d_ail_fire.png` });
  await expect.poll(async () => (await mon0()).fx.break ?? 0, { timeout: 6000, intervals: [20] }).toBeGreaterThan(0);
  expect((await mon0()).fx.burnN).toBeUndefined(); // the count started over
  await page.waitForTimeout(60);
  await page.screenshot({ path: `${SHOTS}/d_ail_break.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});
