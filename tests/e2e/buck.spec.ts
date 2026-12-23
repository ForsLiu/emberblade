import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 29: “火桶”巴克 redrawn from his card with his own four moves. Screenshots of each wind-up (the hoop on his back
// keg flashes starlight white while it can be interrupted), the landing circles of 扔火桶 / 连环火桶 from the moment the
// kegs leave his hand, the yield and run-off on a first clear, and the star shade on a replay.

/** Freezes the game from inside the page on the first frame where `cond` holds for the boss. */
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean;
    const check = () => { const e = G.game.boss; if (e && f(e, G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}
/** Pixels of a colour close to (r, g, b) in a box around the boss (canvas px). */
function pixelsNearBoss(page: Page, rgb: [number, number, number], tol = 30): Promise<number> {
  return page.evaluate(([r, g, b, t]) => {
    const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, v = G.view, S = cv.width / v.w, top = Math.round(v.top * S);
    const e = G.game.boss, cam = G.game.camX, sx = (e.x - cam - v.x0 - 50) * S, sy = top + (e.y - e.z - 80) * S;
    const d = cv.getContext('2d')!.getImageData(Math.max(0, Math.round(sx)), Math.max(0, Math.round(sy)), Math.round(100 * S), Math.round(80 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - r) < t && Math.abs(d[i + 1] - g) < t && Math.abs(d[i + 2] - b) < t) n++;
    return n;
  }, [...rgb, tol] as [number, number, number, number]);
}
/** Warning-red pixels (#ff4040 over the dark floor) in the floor band. */
function redOnFloor(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, v = window.__game.view, S = cv.width / v.w, top = Math.round(v.top * S);
    const d = cv.getContext('2d')!.getImageData(0, top + Math.round(186 * S), cv.width, Math.round(72 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
    return n;
  });
}
/** From the title to 旧矿坑 with 黑泥洼 cleared (`cleared` dungeons in all), through the real buttons. */
async function toMine(page: Page, cleared: number, tap = false): Promise<void> {
  await press(page, '#ovTitle button[data-act="new"]', tap);
  await press(page, '#rsCards [data-new]', tap);
  await press(page, '#ovName button[data-act="nameOk"]', tap);
  await press(page, '#ovClass button[data-act="classOk"]', tap);
  await expect(page.locator('#ovStory')).toHaveClass(/show/);
  for (let n = 0; n < 3; n++) await press(page, '#ovStory', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.evaluate((c) => { window.__game.save.cleared = c; window.__game.save.lv = [1, 5, 9, 13, 17, 20][c]; }, cleared);
  await departTo(page, 1, tap);
}
/** Into the boss room with god mode; the boss has landed, the rest of the room is gone. */
async function bossRoom(page: Page): Promise<void> {
  await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
  await expect.poll(() => page.evaluate(() => { const G = window.__game, b = G.game.boss; return !!b && G.ents.includes(b) && /idle|walk/.test(b.state) && b.z === 0; }), { timeout: 15000 }).toBe(true);
  // the imps of this room's later waves stay away, so only 巴克 draws on the floor
  await page.evaluate(() => { const G = window.__game; G.game.wave = 99; G.projs.length = 0; for (const e of G.ents) if (e !== G.game.boss) e.remove = true; });
}
/** Starts move `mv` (rage for 连环火桶) with the hero `dx` px to the left and freezes once `at` s into the wind-up. */
async function windUp(page: Page, mv: string, dx: number, at: number): Promise<void> {
  await page.evaluate(([m, d]) => {
    const G = window.__game, b = G.game.boss, h = G.hero;
    G.game.frozen = false; b.x = 560; b.y = 222; b.face = -1; b.cd = 99; b.brkCd = 0; b.phase = m === 'kegs3' ? 2 : 1; if (m === 'kegs3') b.hp = b.maxHp * 0.4;
    h.x = b.x - (d as number); h.y = b.y; G.game.camX = 260; b.state = 'wind'; b.mv = m; b.st = 0; b.hitDone = false; b.jumped = false; b.mk = [];
  }, [mv, dx]);
  await freezeWhen(page, `e.state === 'wind' && e.mv === '${mv}' && e.st > ${at} && Math.floor(G.game.atime * 12) % 2 === 0`);
  await page.waitForTimeout(150);
}

test('d: 巴克\'s four wind-ups flash the keg hoop; the kegs\' circles show from release; he yields and runs off; a star shade on a replay', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await toMine(page, 1);
  await bossRoom(page);
  expect(await page.evaluate(() => [window.__game.game.boss.bid, window.__game.D.bosses.buck.card])).toEqual(['buck', true]);
  // at rest the hoop is dark gold, never starlight white; the red bandana shows
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; b.x = 560; b.y = 222; b.face = -1; G.hero.x = 400; G.hero.y = 222; G.game.camX = 260; G.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_buck_idle.png` });
  expect(await pixelsNearBoss(page, [255, 246, 216], 12), 'no starlight white at rest').toBe(0);
  expect(await pixelsNearBoss(page, [217, 43, 43], 20), 'the red bandana').toBeGreaterThan(20);
  const floor0 = await redOnFloor(page);

  for (const [mv, dx, at] of [['maul', 70, 0.4], ['keg', 120, 0.35], ['bigkeg', 90, 0.4], ['kegs3', 120, 0.35]] as const) {
    await windUp(page, mv, dx, at);
    await page.screenshot({ path: `${SHOTS}/d_buck_${mv}.png` });
    expect(await pixelsNearBoss(page, [255, 246, 216], 12), `${mv}: the keg hoop flashes starlight white`).toBeGreaterThan(20);
  }
  // 火桶落地: the shock ring's reach on the floor during the wind-up
  // (the same frozen frame with and without it: the move swapped for 抡槌, which draws nothing on the floor)
  await windUp(page, 'bigkeg', 90, 0.2);
  await page.evaluate(() => new Promise<void>((done) => { const G = window.__game; G.game.frozen = false; const f = () => { const b = G.game.boss; if (Math.floor(b.st * 10) % 2 === 0 && b.st > 0.25) { G.game.frozen = true; done(); } else requestAnimationFrame(f); }; f(); }));
  await page.waitForTimeout(150);
  const ring = await redOnFloor(page);
  await page.evaluate(() => { window.__game.game.boss.mv = 'maul'; });
  await page.waitForTimeout(150);
  expect(ring - (await redOnFloor(page)), '火桶落地: its reach on the floor').toBeGreaterThan(300);
  // 连环火桶: the three circles are drawn the moment the kegs leave his hand
  await windUp(page, 'kegs3', 200, 0.35);
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await page.evaluate(() => new Promise<void>((done) => { const G = window.__game, f = () => { if (G.projs.some((p: { k: string; t: number }) => p.k === 'bomb' && p.t > 0.25)) { G.game.frozen = true; done(); } else requestAnimationFrame(f); }; f(); }));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_buck_kegs3_air.png` });
  expect(await page.evaluate(() => window.__game.projs.filter((p: { k: string; keg?: boolean }) => p.k === 'bomb' && p.keg).length)).toBe(3);
  expect(await redOnFloor(page), '连环火桶: three circles on the floor').toBeGreaterThan(floor0 + 1200);

  // first clear: he yields, runs off right, then the star core
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; G.projs.length = 0; b.state = 'idle'; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key), { timeout: 5000 }).toBe('d2.yield');
  await freezeWhen(page, "e.end === 'yield' && e.st > 0.5");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_buck_yield.png` });
  const knelt = await page.evaluate(() => { const b = window.__game.game.boss; return { x: b.x, face: b.face }; });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key), { timeout: 8000 }).toBe('d2.flee');
  await freezeWhen(page, "e.end === 'flee' && e.st > 0.3");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_buck_flee.png` });
  // the hero walks freely while he runs off
  await page.evaluate(() => { window.__game.game.frozen = false; });
  const x0 = await page.evaluate(() => window.__game.hero.x);
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(300); await page.keyboard.up('ArrowLeft');
  expect(await page.evaluate(() => window.__game.hero.x)).toBeLessThan(x0);
  await page.evaluate(() => new Promise<void>((done) => { const G = window.__game, f = () => { if (G.game.absorb?.on && G.game.absorb.t > 0.15) { G.game.frozen = true; done(); } else requestAnimationFrame(f); }; f(); }));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_buck_core.png` });
  // his mallet still lies where he knelt (BACKLOG 183c): its wooden head on the floor there, not at a spot as far behind
  const wood = (x: number): Promise<number> => page.evaluate((wx) => { const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, v = G.view, S = cv.width / v.w, d = cv.getContext('2d')!.getImageData(Math.round((wx - G.game.camX - v.x0 - 12) * S), Math.round(v.top * S + (222 - 26) * S), Math.round(24 * S), Math.round(26 * S)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 85 && d[i] - d[i + 2] > 40) n++; return n / S / S; }, x);
  expect(await wood(knelt.x + knelt.face * 87)).toBeGreaterThan(100); expect(await wood(knelt.x - knelt.face * 87)).toBeLessThan(40);
  expect(await page.evaluate(() => window.__game.ents.some((e: { kind: string }) => e.kind === 'boss')), 'he is gone before the core flies').toBe(false);
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.state().card?.[0]), { timeout: 10000 }).toBe('学会：旋刃');

  // replay: a star shade
  await page.evaluate(() => { const G = window.__game; G.game.god = false; G.save.cleared = 2; G.save.lv = 9; G.goto('town'); });
  await departTo(page, 1);
  await bossRoom(page);
  expect(await page.evaluate(() => window.__game.game.boss.shade)).toBe(true);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; b.x = 560; b.y = 222; G.hero.x = 440; G.hero.y = 222; G.game.camX = 260; G.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_buck_shade.png` });
  expect(await pixelsNearBoss(page, [95, 208, 224], 40), 'the shade\'s cold cyan rim').toBeGreaterThan(30);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'idle'; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'shatter' && e.st > 0.15");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_buck_shatter.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string }) => e.kind === 'boss')), { timeout: 5000 }).toBe(false);
  expect(await page.evaluate(() => [window.__game.game.absorb, window.__game.state().bubble])).toEqual([null, null]);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('p: 巴克 in portrait: 抡槌 and the yield', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  const errors = collectErrors(page, 'p ');
  await openGame(page);
  await toMine(page, 1, true);
  await bossRoom(page);
  await windUp(page, 'maul', 70, 0.4);
  await page.screenshot({ path: `${SHOTS}/p_buck_maul.png` });
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'idle'; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'yield' && e.st > 0.5");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/p_buck_yield.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});
