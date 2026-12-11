import { test, expect } from '@playwright/test';
import { collectErrors, enterDungeon, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 20: the night slime, skeleton and bomb imp redrawn to docs/ART.md, and the forge panel's pity counter.
test('d: redrawn monsters and the forge panel with the pity counter', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await enterDungeon(page, 0);
  // one of each of the three redrawn kinds (灰烬林's waves have wolves since BACKLOG 31, so its first wave is set here); line them up and freeze
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.save.cleared = 2; G.save.lv = 9; G.D.dungeons[2].rooms[0][0] = [['slime', 1], ['skeleton', 1], ['imp', 1]]; G.goto('play', 2); });
  await expect.poll(() => page.evaluate(() => {
    const ks = new Set(window.__game.ents.filter((e: { state: string }) => e.state !== 'spawn').map((e: { kind: string }) => e.kind));
    return ks.has('slime') && ks.has('skeleton') && ks.has('imp');
  }), { timeout: 15000 }).toBe(true);
  await page.evaluate(() => {
    const G = window.__game, picked: Record<string, boolean> = {};
    G.hero.x = 140; G.hero.y = 222;
    let x = 220;
    for (const e of G.ents) {
      if (picked[e.kind]) { e.remove = true; continue; }
      picked[e.kind] = true; Object.assign(e, { x, y: 222, z: 0, vx: 0, vz: 0, state: 'idle', st: 0, cd: 99, face: -1 }); x += 60;
    }
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_monsters_m2.png`, clip: { x: 280, y: 380, width: 720, height: 280 } });
  expect(await page.evaluate(() => window.__game.ents.filter((e: { remove?: boolean }) => !e.remove).map((e: { kind: string }) => e.kind).sort())).toEqual(['imp', 'skeleton', 'slime']);

  // forge panel: the counter shows after failures, a failure keeps the level and says Bruno's line
  await page.evaluate(() => {
    const G = window.__game; G.game.frozen = false; G.flags({ rescued: { bruno: true } }); G.goto('town'); // forge open (BACKLOG 26)
    const b = G.save.bag[G.save.worn.weapon]; b.lv = 11; b.fails = 3; G.save.gold = 1e6;
  });
  await page.click('#ovTown button[data-act="forgePanel"]');
  await expect(page.locator('#fInfo')).toContainText('成功率 50%（炉子记着 3 次）');
  // force the first hit to fail: the level stays, the count goes up, Bruno's line shows
  const saved = await page.evaluate(() => { const E = window.__game.D.enhance, o = { r: E.rates[11], p: E.pity }; E.rates[11] = 0; E.pity = 0; return o; });
  await page.click('#bForge');
  expect(await page.evaluate(() => window.__game.save.bag[window.__game.save.worn.weapon])).toMatchObject({ lv: 11, fails: 4 });
  await expect(page.locator('#fMsg')).toHaveText('这一锤不算！炉子给你记着数呢。');
  await expect(page.locator('#fInfo')).toContainText('（炉子记着 4 次）');
  await page.evaluate((o) => { const E = window.__game.D.enhance; E.rates[11] = o.r; E.pity = o.p; }, saved);
  // reopening the panel shows the real rate: 0.2 + 4 × 0.1
  await page.click('#ovForge button[data-act="town"]');
  await page.click('#ovTown button[data-act="forgePanel"]');
  await expect(page.locator('#fInfo')).toContainText('成功率 60%（炉子记着 4 次）');
  await page.screenshot({ path: `${SHOTS}/d_forge_pity.png` });
  // then keep hitting until it lands: the count resets on success, a failure never lowers the level
  for (let i = 0; i < 6; i++) {
    const before = await page.evaluate(() => window.__game.save.bag[window.__game.save.worn.weapon]);
    if (before.lv >= 12) break;
    await page.click('#bForge');
    const after = await page.evaluate(() => window.__game.save.bag[window.__game.save.worn.weapon]);
    expect(after.lv).toBeGreaterThanOrEqual(before.lv);
    if (after.lv === before.lv) {
      await expect(page.locator('#fMsg')).toHaveText('这一锤不算！炉子给你记着数呢。');
      await expect(page.locator('#fInfo')).toContainText(`（炉子记着 ${after.fails} 次）`);
    } else expect(after.fails).toBe(0);
  }
  expect(await page.evaluate(() => window.__game.save.bag[window.__game.save.worn.weapon])).toMatchObject({ lv: 12, fails: 0 });
  expect(errors).toEqual([]);
  await ctx.close();
});
