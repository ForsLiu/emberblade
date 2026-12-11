import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 28: 老霍克 redrawn from his card with his own four moves. Screenshots of each wind-up (the chest lamp flashes
// starlight white while it can be interrupted), the 落雾 circles, the moment he is lit on a first clear and the star shade
// on a replay.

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
/** Into the boss room with god mode; the boss holds still, the hero stands `dx` px to its left. */
async function bossRoom(page: Page): Promise<void> {
  await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
  // the boss of this room has landed (not the one left over from an earlier run)
  await expect.poll(() => page.evaluate(() => { const G = window.__game, b = G.game.boss; return !!b && G.ents.includes(b) && /idle|walk/.test(b.state) && b.z === 0; }), { timeout: 15000 }).toBe(true);
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) if (e !== G.game.boss) e.remove = true; });
}
/** Starts move `mv` (rage for 落雾) with the hero `dx` px to the left and freezes once `at` s into the wind-up. */
async function windUp(page: Page, mv: string, dx: number, at: number): Promise<void> {
  await page.evaluate(([m, d]) => {
    const G = window.__game, b = G.game.boss, h = G.hero;
    G.game.frozen = false; b.x = 560; b.y = 222; b.face = -1; b.cd = 99; b.brkCd = 0; b.phase = m === 'fog' ? 2 : 1; if (m === 'fog') b.hp = b.maxHp * 0.4;
    h.x = b.x - (d as number); h.y = b.y; G.game.camX = 260; b.state = 'wind'; b.mv = m; b.st = 0; b.hitDone = false; b.jumped = false; b.mk = [];
  }, [mv, dx]);
  await freezeWhen(page, `e.state === 'wind' && e.mv === '${mv}' && e.st > ${at} && Math.floor(G.game.atime * 12) % 2 === 0`);
  await page.waitForTimeout(150);
}

test('d: 老霍克\'s four wind-ups light the lamp; 落雾 draws its circles; lit on a first clear; a star shade on a replay', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await enterDungeon(page, 0);
  await bossRoom(page);
  expect(await page.evaluate(() => [window.__game.game.boss.bid, window.__game.D.bosses.hawk.card])).toEqual(['hawk', true]);
  // at rest the lamp is dark gold, never starlight white
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; b.x = 560; b.y = 222; G.hero.x = 400; G.hero.y = 222; G.game.camX = 260; G.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_hawk_idle.png` });
  expect(await pixelsNearBoss(page, [255, 246, 216], 12), 'no starlight white at rest').toBe(0);
  const floor0 = await redOnFloor(page);
  // a few hits in: the grey has started to come off (the scarf is red again)
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.hp = b.maxHp * 0.6; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_hawk_hp60.png` });
  expect(await pixelsNearBoss(page, [232, 85, 31], 25), 'red scarf back at 60% HP').toBeGreaterThan(10);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.hp = b.maxHp; });

  for (const [mv, dx, at] of [['sweep', 70, 0.35], ['thrust', 80, 0.25], ['spin', 60, 0.45], ['fog', 150, 0.2]] as const) {
    await windUp(page, mv, dx, at);
    await page.screenshot({ path: `${SHOTS}/d_hawk_${mv}.png` });
    expect(await pixelsNearBoss(page, [255, 246, 216], 12), `${mv}: the lamp flashes starlight white`).toBeGreaterThan(20);
    if (mv === 'fog') expect(await redOnFloor(page), '落雾: three circles on the floor').toBeGreaterThan(floor0 + 600);
  }
  // the fog crawling to its spots
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await freezeWhen(page, "e.state === 'act' && e.mv === 'fog' && e.st > 0.6");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_hawk_fog_crawl.png` });

  // first clear: he kneels and is lit
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'idle'; b.mk = []; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'lit' && e.st > 0.25");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_hawk_lit.png` });
  expect(await page.evaluate(() => [window.__game.state().flags.rescued.hock, window.__game.stats().lit])).toEqual([true, 1]);
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key), { timeout: 5000 }).toBe('d1.reply');
  await page.screenshot({ path: `${SHOTS}/d_hawk_reply.png` });
  await page.evaluate(() => new Promise<void>((done) => { const G = window.__game, f = () => { if (G.game.absorb?.on && G.game.absorb.t > 0.15) { G.game.frozen = true; done(); } else requestAnimationFrame(f); }; f(); }));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_hawk_core.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.state().card), { timeout: 10000 }).not.toBeNull();
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.end), { timeout: 10000 }).toBe('leave');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/d_hawk_leave.png` });

  // replay: a star shade
  await page.evaluate(() => { const G = window.__game; G.game.god = false; G.save.cleared = 1; G.save.lv = 5; G.goto('town'); });
  await departTo(page, 0);
  await bossRoom(page);
  expect(await page.evaluate(() => window.__game.game.boss.shade)).toBe(true);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; b.x = 560; b.y = 222; G.hero.x = 440; G.hero.y = 222; G.game.camX = 260; G.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_hawk_shade.png` });
  expect(await pixelsNearBoss(page, [95, 208, 224], 40), 'the shade\'s cold cyan rim').toBeGreaterThan(30);
  await windUp(page, 'spin', 60, 0.45);
  await page.screenshot({ path: `${SHOTS}/d_hawk_shade_spin.png` });
  expect(await pixelsNearBoss(page, [255, 246, 216], 12), 'the shade\'s weak spot flashes as usual').toBeGreaterThan(20);
  // its wind-up has super armor: the red-yellow outline shows instead of the cyan rim (docs/PILLARS.md 状态提示)
  const armor = (await pixelsNearBoss(page, [255, 59, 47], 20)) + (await pixelsNearBoss(page, [255, 210, 63], 20));
  expect(armor, 'the shade\'s armor outline').toBeGreaterThan(60);
  expect(await pixelsNearBoss(page, [95, 208, 224], 20), 'no cyan rim over the armor outline').toBeLessThan(20);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'idle'; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'shatter' && e.st > 0.15");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_hawk_shatter.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: { kind: string }) => e.kind === 'boss')), { timeout: 5000 }).toBe(false);
  expect(await page.evaluate(() => [window.__game.stats().lit, window.__game.game.absorb, window.__game.state().bubble])).toEqual([0, null, null]);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('p: 老霍克 in portrait: a wind-up and the moment he is lit', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  const errors = collectErrors(page, 'p ');
  await openGame(page);
  await enterDungeon(page, 0, true);
  await bossRoom(page);
  await windUp(page, 'sweep', 70, 0.35);
  await page.screenshot({ path: `${SHOTS}/p_hawk_sweep.png` });
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.frozen = false; b.state = 'idle'; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'lit' && e.st > 0.25");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/p_hawk_lit.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});
