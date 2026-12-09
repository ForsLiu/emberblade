import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 19: long-range and wide attacks show their exact hit area on the ground during the wind-up — the boss's charge
// aim line and shock-ring reach, and the bomb imp's landing circle as soon as the bomb leaves its hand.

/** Counts warning-red pixels (#ff4040 blended over the floor) in the canvas. */
function redPixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 120 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
    return n;
  });
}
/** Lets the game run until `cond` holds for the boss (checked every frame in the page), then freezes it. */
function freezeBossWhen(page: Page, cond: 'chargeAim' | 'stompCrouch'): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game;
    const check = () => {
      const b = G.game.boss;
      const ok = c === 'chargeAim' ? b.state === 'chargeW' && b.st > 0.55 : b.state === 'stompW' && b.st > 0.35 && !b.jumped;
      if (ok) { G.game.frozen = true; done(); } else requestAnimationFrame(check);
    };
    check();
  }), cond);
}

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: boss charge aim line and shock-ring warning`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await enterDungeon(page, 0, tap);
    await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state)).toMatch(/idle|walk/);
    const before = await (async () => { await page.evaluate(() => { window.__game.game.frozen = true; }); await page.waitForTimeout(150); const n = await redPixels(page); await page.evaluate(() => { window.__game.game.frozen = false; }); return n; })();

    // charge: the hero far to the boss's left; the aim line runs along the floor toward them
    await page.evaluate(() => {
      const G = window.__game, b = G.game.boss, h = G.hero;
      b.x = 700; b.y = 222; h.x = 480; h.y = 222; h.face = 1;
      b.state = 'chargeW'; b.st = 0; b.hitDone = false; b.jumped = false; b.brkCd = 0;
    });
    await freezeBossWhen(page, 'chargeAim');
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_warn_charge.png` });
    const lane = await page.evaluate(() => window.__game.warnings());
    expect(lane.map((w: { kind: string }) => w.kind)).toEqual(['lane']);
    expect(lane[0].x1 - lane[0].x0, 'the line covers the whole charge').toBeGreaterThan(200);
    expect(await redPixels(page), 'the aim line is drawn').toBeGreaterThan(before + 500);

    // stomp: crouching before the jump, the ring's full reach is on the floor
    await page.evaluate(() => {
      const G = window.__game, b = G.game.boss, h = G.hero;
      b.x = 520; b.y = 222; h.x = 440; h.y = 222; b.vx = 0; b.kb = 0; b.z = 0;
      b.state = 'stompW'; b.st = 0; b.hitDone = false; b.jumped = false; G.game.frozen = false;
    });
    await freezeBossWhen(page, 'stompCrouch');
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_warn_ring.png` });
    const ring = await page.evaluate(() => window.__game.warnings());
    expect(ring.map((w: { kind: string }) => w.kind)).toEqual(['ring']);
    expect(ring[0].rx).toBe(209);
    expect(await redPixels(page), 'the ring reach is drawn').toBeGreaterThan(before + 500);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('d: thrown bomb shows its exact landing circle from the moment it leaves the hand', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await page.click('#ovTitle button[data-act="new"]');
  for (let n = 0; n < 3; n++) await page.click('#ovStory');
  await page.evaluate(() => { window.__game.save.cleared = 1; });
  await departTo(page, 1); // 旧矿坑 has bomb imps
  await page.evaluate(() => { window.__game.game.god = true; });
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string; state: string }) => e.kind === 'imp' && e.state !== 'spawn')), { timeout: 15000 }).toBe(true);
  await page.evaluate(() => {
    const G = window.__game, h = G.hero, imp = G.ents.find((e: { kind: string }) => e.kind === 'imp')!;
    for (const e of G.ents) if (e !== imp) e.remove = true;
    h.x = 380; h.y = 222; h.face = 1; imp.x = 240; imp.y = 222; imp.state = 'idle'; imp.st = 0; imp.cd = 0;
  });
  // freeze right after the throw: the bomb is still high in the air, its circle already on the floor
  await page.evaluate(() => new Promise<void>((done) => {
    const G = window.__game;
    const check = () => { if (G.warnings().some((w: { kind: string; k: number }) => w.kind === 'blast' && w.k > 0.15)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_warn_bomb.png` });
  const w = await page.evaluate(() => window.__game.warnings().find((x: { kind: string }) => x.kind === 'blast'));
  expect([w.rx, w.ry]).toEqual([30, 14]);
  expect(Math.abs(w.x - 380), 'aimed at the hero').toBeLessThanOrEqual(10);
  expect(errors).toEqual([]);
  await ctx.close();
});
