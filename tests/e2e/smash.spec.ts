import { test, expect } from '@playwright/test';
import { collectErrors, departTo, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 18: a bomb imp next to the hero does not back away; it raises a bomb, slams it down in front of itself, and the
// blast radius shows on the ground until it goes off.
test('d: bomb imp slams a bomb at its feet instead of backing away', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  // 新游戏 → opening lines → 落星镇; 旧矿坑 (it has imps) is open, as if 黑泥洼 was cleared
  await page.click('#ovTitle button[data-act="new"]');
  await page.click('#rsCards [data-new]');
  await page.click('#ovName button[data-act="nameOk"]');
  await page.click('#ovClass button[data-act="classOk"]');
  for (let n = 0; n < 3; n++) await page.click('#ovStory');
  await page.evaluate(() => { window.__game.save.cleared = 1; window.__game.save.lv = 5; });
  await departTo(page, 1);
  await page.evaluate(() => { window.__game.game.god = true; });
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string; state: string }) => e.kind === 'imp' && e.state !== 'spawn')), { timeout: 15000 }).toBe(true);

  // leave one imp, 40 px in front of the hero, ready to act
  const x0 = await page.evaluate(() => {
    const G = window.__game, h = G.hero, imp = G.ents.find((e: { kind: string }) => e.kind === 'imp')!;
    for (const e of G.ents) if (e !== imp) e.remove = true;
    h.x = 300; h.y = 222; h.face = 1; imp.x = 340; imp.y = 222; imp.state = 'idle'; imp.st = 0; imp.cd = 0;
    return imp.x;
  });
  // freeze from inside the page, frame by frame, so the shots land mid wind-up and right after the slam
  const freezeWhen = (cond: 'windup' | 'slammed') => page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game;
    const check = () => { const e = G.ents[0]; if (e && e.state === 'smash' && (c === 'windup' ? e.st > 0.25 && !e.hitDone : e.hitDone)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
  await freezeWhen('windup');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_imp_smash_windup.png` });
  expect(await page.evaluate(() => window.__game.ents[0].hitDone), 'no bomb on the ground during the wind-up').toBe(false);

  await page.evaluate(() => { window.__game.game.frozen = false; });
  await freezeWhen('slammed');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_imp_smash_marker.png` });
  expect(await page.evaluate(() => window.__game.ents[0].x), 'the imp stayed where it was').toBe(x0);
  expect(errors).toEqual([]);
  await ctx.close();
});
