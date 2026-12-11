import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, enterDungeon, openGame, SHOTS, VIEWPORTS } from './helpers';

/** Counts warning-red pixels (#ff4040 blended over the dark floor) in the floor band of the canvas. */
function redOnFloor(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, S = cv.width / 480, c = cv.getContext('2d')!;
    const d = c.getImageData(0, Math.round(186 * S), cv.width, Math.round(72 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
    return n;
  });
}
/** Freezes the game from inside the page on the first frame where `cond` holds for the first monster of `kind`. */
function freezeWhen(page: Page, kind: string, cond: string): Promise<void> {
  return page.evaluate(([k, c]) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', `return ${c}`) as (e: unknown) => boolean;
    const check = () => { const e = G.ents.find((m: { kind: string }) => m.kind === k); if (e && f(e)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), [kind, cond]);
}

// BACKLOG 19: the boss charge shows an aim line, the jump slam shows the shock ring's full reach, a thrown bomb marks its
// blast area on the ground the moment it leaves the hand.
test('d: charge aim line, shock-ring warning and bomb landing circle are drawn', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await enterDungeon(page, 0);
  // the charge and the jump slam are M1 moves: no boss has them since BACKLOG 30, so 灰烬林 gets the fixture boss that
  // keeps them (tests/fixtures/m1boss.json, 哈罗德's data before BACKLOG 30)
  const m1 = JSON.parse(fs.readFileSync('tests/fixtures/m1boss.json', 'utf8'));
  await page.evaluate((b) => { const G = window.__game; G.D.bosses.m1 = b; G.D.dungeons[2].boss = 'm1'; G.goto('town'); G.save.cleared = 2; G.save.lv = 9; }, m1);
  await departTo(page, 2);
  await page.evaluate(() => { const G = window.__game; G.game.god = true; G.room(G.D.dungeons[2].rooms.length - 1); });
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state)).toMatch(/idle|walk/);
  const baseline = await (async () => {
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; G.hero.x = b.x - 220; G.hero.y = b.y; G.game.frozen = true; });
    await page.waitForTimeout(150); return redOnFloor(page);
  })();

  // charge wind-up: a lane from the boss toward the hero
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'wind'; b.mv = 'charge'; b.st = 0; b.hitDone = false; b.brkCd = 99; });
  await freezeWhen(page, 'boss', "e.state === 'wind' && e.mv === 'charge' && e.st > 0.5");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_warn_charge.png` });
  expect(await redOnFloor(page), 'aim line on the floor').toBeGreaterThan(baseline + 500);

  // jump slam wind-up: the ring's reach
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'wind'; b.mv = 'stomp'; b.st = 0; b.jumped = false; b.vx = 0; G.hero.x = b.x - 120; });
  await freezeWhen(page, 'boss', "e.state === 'wind' && e.mv === 'stomp' && e.st > 0.3");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_warn_ring.png` });
  expect(await redOnFloor(page), 'shock-ring reach on the floor').toBeGreaterThan(baseline + 300);
  expect(errors).toEqual([]);

  // a thrown bomb in 旧矿坑
  await page.evaluate(() => { window.__game.game.frozen = false; window.__game.goto('town'); window.__game.save.cleared = 1; window.__game.save.lv = 5; });
  await departTo(page, 1);
  await page.evaluate(() => { window.__game.game.god = true; });
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string; state: string }) => e.kind === 'imp' && e.state !== 'spawn')), { timeout: 15000 }).toBe(true);
  await page.evaluate(() => {
    const G = window.__game, h = G.hero, imp = G.ents.find((e: { kind: string }) => e.kind === 'imp')!;
    for (const e of G.ents) if (e !== imp) e.remove = true;
    h.x = 200; h.y = 222; imp.x = 340; imp.y = 222; imp.state = 'idle'; imp.st = 0; imp.cd = 0;
  });
  await freezeWhen(page, 'imp', "e.state === 'throw' && e.hitDone && e.st > 0.6");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_warn_bomb.png` });
  expect(await redOnFloor(page), 'bomb landing circle').toBeGreaterThan(200);
  expect(errors).toEqual([]);
  await ctx.close();
});
