import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 33: 发条矿场's boss room, a first clear. 莉拉 calls out from her cart (d4.help); 大工头 drawn from his card: at
// rest his boiler is dark gold, in 冲压's wind-up it flashes starlight white; interrupting it opens 芬恩's clamp and he
// hops out (d4.finn), the next one frees 莉拉 (d4.lyra); 矿车 draws its strip on the floor and an empty cart rolls along
// it; 喷汽 blows steam to both sides; beaten, 格林 is lit, climbs down from the cockpit (d4.grin) and walks out.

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
    const e = G.game.boss, cam = G.game.camX, sx = (e.x - cam - v.x0 - 60) * S, sy = top + (e.y - e.z - 100) * S;
    const d = cv.getContext('2d')!.getImageData(Math.max(0, Math.round(sx)), Math.max(0, Math.round(sy)), Math.round(120 * S), Math.round(100 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - r) < t && Math.abs(d[i + 1] - g) < t && Math.abs(d[i + 2] - b) < t) n++;
    return n;
  }, [...rgb, tol] as [number, number, number, number]);
}
/** Warning-red pixels in the floor band. */
function floorRed(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, v = window.__game.view, S = cv.width / v.w, top = Math.round(v.top * S);
    const d = cv.getContext('2d')!.getImageData(0, top + Math.round(186 * S), cv.width, Math.round(72 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
    return n;
  });
}
/** From the title to 发条矿场 with the first three dungeons cleared, through the real buttons. */
async function toMine(page: Page, tap = false): Promise<void> {
  await press(page, '#ovTitle button[data-act="new"]', tap);
  await press(page, '#rsCards [data-new]', tap);
  await press(page, '#ovName button[data-act="nameOk"]', tap);
  await press(page, '#ovClass button[data-act="classOk"]', tap);
  await expect(page.locator('#ovStory')).toHaveClass(/show/);
  for (let n = 0; n < 3; n++) await press(page, '#ovStory', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  // a master is picked by now (BACKLOG 49b: 发条矿场 waits for one)
  await page.evaluate(() => { window.__game.save.cleared = 3; window.__game.save.lv = 13; window.__game.save.branch = 'blood'; window.__game.save.flags.rescued.bruno = true; });
  await departTo(page, 3, tap);
}
/** Into the boss room with god mode; the boss has landed, the monsters are gone (the captives stay). */
async function bossRoom(page: Page): Promise<void> {
  await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
  await expect.poll(() => page.evaluate(() => { const G = window.__game, b = G.game.boss; return !!b && G.ents.includes(b) && /idle|walk/.test(b.state) && b.z === 0; }), { timeout: 15000 }).toBe(true);
  await page.evaluate(() => { const G = window.__game; G.game.wave = 99; G.projs.length = 0; for (const e of G.ents) if (e !== G.game.boss && e.kind !== 'prop') e.remove = true; });
}
/** Starts move `mv` (rage for 喷汽) with the hero `dx` px to the left and freezes once `at` s into the wind-up, on a flash frame. */
async function windUp(page: Page, mv: string, dx: number, at: number, bx = 360): Promise<void> {
  await page.evaluate(([m, d, x]) => {
    const G = window.__game, b = G.game.boss, h = G.hero;
    G.game.frozen = false; b.x = x; b.y = 222; b.face = -1; b.cdir = -1; b.cd = 99; b.brkCd = 0; b.phase = m === 'steam' ? 2 : 1; if (m === 'steam') b.hp = b.maxHp * 0.4;
    h.x = b.x - (d as number); h.y = b.y; G.game.camX = Math.max(0, (x as number) - 240); b.state = 'wind'; b.mv = m; b.st = 0; b.hitDone = false; b.jumped = false; b.mk = [];
  }, [mv, dx, bx]);
  await freezeWhen(page, `e.state === 'wind' && e.mv === '${mv}' && e.st > ${at} && Math.floor(G.game.atime * 12) % 2 === 0`);
  await page.waitForTimeout(150);
}
/** A heavy hit on the boss now (the frozen wind-up is interrupted), then unfreeze. */
const heavyHit = (page: Page) => page.evaluate(() => { const G = window.__game; G.hitTarget(G.hero, G.game.boss, { mult: 0.01, heavy: true }, G.hero.x); G.game.frozen = false; });
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
const bubbleKey = (page: Page) => page.evaluate(() => window.__game.state().bubble?.key ?? null);
const held = (page: Page) => page.evaluate(() => window.__game.ents.filter((e: any) => e.kind === 'prop' && e.prop.kind === 'captive' && e.state === 'idle').map((e: any) => e.prop.who));

test('d: 莉拉 calls from her cart; 冲压 flashes the boiler, interrupting it frees 芬恩 then 莉拉; the cart strip; steam; 格林 lit', async ({ browser }) => {
  test.setTimeout(180_000);
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await toMine(page);
  await bossRoom(page);
  expect(await page.evaluate(() => [window.__game.game.boss.bid, window.__game.D.bosses.foreman.card])).toEqual(['foreman', true]);
  expect(await bubbleKey(page), '莉拉 calls out as he arrives').toBe('d4.help');
  expect(await page.evaluate(() => window.__game.state().bubble.who)).toBe('lyra');
  expect(await page.evaluate(() => window.__game.ents.filter((e: any) => e.kind === 'prop').map((e: any) => [e.prop.who, e.x, e.state]))).toEqual([['finn', 120, 'idle'], ['lyra', 170, 'idle']]);
  // at rest: no starlight white on him; the two carts with the bards on the left
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; b.cd = 99; b.x = 360; b.y = 222; b.face = -1; G.hero.x = 260; G.hero.y = 222; G.game.camX = 60; G.game.frozen = true; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_foreman_idle.png` });
  expect(await pixelsNearBoss(page, [255, 246, 216], 12), 'no starlight white at rest').toBe(0);
  // each wind-up flashes the boiler starlight white
  for (const [mv, dx, at] of [['stamp', 80, 0.4], ['cart', 80, 0.4], ['steam', 80, 0.4]] as const) {
    await windUp(page, mv, dx, at);
    await page.screenshot({ path: `${SHOTS}/d_foreman_${mv}.png` });
    expect(await pixelsNearBoss(page, [255, 246, 216], 12), `${mv}: the boiler flashes starlight white`).toBeGreaterThan(20);
  }
  // 矿车: the strip on the floor during the wind-up (against the same frame of 冲压, which draws none), then the cart rolls along it
  await windUp(page, 'cart', 200, 0.4, 700);
  const strip = await floorRed(page);
  await page.evaluate(() => { window.__game.game.boss.mv = 'stamp'; });
  await page.waitForTimeout(150);
  expect(strip - (await floorRed(page)), '矿车: the strip on the floor').toBeGreaterThan(1500);
  await windUp(page, 'cart', 200, 0.4, 700);
  await unfreeze(page);
  await page.evaluate(() => new Promise<void>((done) => { const G = window.__game, f = () => { const p = G.projs.find((q: { k: string; x: number }) => q.k === 'cart'); if (p && p.x < 560) { G.game.frozen = true; done(); } else requestAnimationFrame(f); }; f(); }));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_foreman_cart_roll.png` });
  // 喷汽: steam clouds out to both sides
  await windUp(page, 'steam', 80, 0.4);
  await unfreeze(page);
  await freezeWhen(page, "e.state === 'act' && e.mv === 'steam' && e.st > 0.15");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_foreman_steam_blow.png` });
  expect(await pixelsNearBoss(page, [190, 192, 196], 30), 'steam').toBeGreaterThan(300);
  // interrupting 冲压 frees 芬恩 (he hops out, d4.finn), the next one 莉拉
  await page.evaluate(() => { const G = window.__game; G.projs.length = 0; G.game.talk.length = 0; G.game.boss.hp = G.game.boss.maxHp; });
  await windUp(page, 'stamp', 60, 0.4);
  await heavyHit(page);
  expect(await held(page)).toEqual(['lyra']);
  await freezeWhen(page, "G.ents.some((p) => p.kind === 'prop' && p.prop.who === 'finn' && p.z > 6)");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_foreman_free.png` });
  expect(await bubbleKey(page)).toBe('d4.finn');
  await windUp(page, 'stamp', 60, 0.4);
  await heavyHit(page);
  expect(await held(page)).toEqual([]);
  await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d4.lyra');
  expect(await page.evaluate(() => [window.__game.save.flags.rescued.finn, window.__game.save.flags.rescued.lyra])).toEqual([true, true]);
  // first clear: 格林 is lit and climbs down from the cockpit, says d4.grin; the machine stays
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.talk.length = 0; b.state = 'idle'; b.x = 360; b.y = 222; G.hero.x = 300; G.hero.y = 222; G.game.camX = 120; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await freezeWhen(page, "e.end === 'lit' && e.st > 0.4");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/d_foreman_lit.png` });
  expect(await page.evaluate(() => window.__game.save.flags.rescued.grin)).toBe(true);
  await unfreeze(page);
  await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d4.grin');
  expect(await page.evaluate(() => window.__game.state().bubble.who)).toBe('grin');
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: any) => e.kind === 'prop' && e.prop.kind === 'pilot')), { timeout: 20000 }).toBe(false);
  expect(await page.evaluate(() => [window.__game.ents.some((e: { kind: string }) => e.kind === 'boss'), window.__game.stats().litWho])).toEqual([true, ['finn', 'lyra', 'grin']]);
  await page.screenshot({ path: `${SHOTS}/d_foreman_after.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});

test('m_port: the boiler flashes in 冲压\'s wind-up and interrupting it frees 芬恩', async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  const errors = collectErrors(page, 'm_port ');
  await openGame(page);
  await toMine(page, true);
  await bossRoom(page);
  await windUp(page, 'stamp', 60, 0.4);
  await page.screenshot({ path: `${SHOTS}/p_foreman_stamp.png` });
  expect(await pixelsNearBoss(page, [255, 246, 216], 12)).toBeGreaterThan(5);
  await heavyHit(page);
  expect(await held(page)).toEqual(['lyra']);
  await freezeWhen(page, "G.ents.some((p) => p.kind === 'prop' && p.prop.who === 'finn' && p.z > 6)");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/p_foreman_free.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});
