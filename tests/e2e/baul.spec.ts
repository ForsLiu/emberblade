import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 34: 黄铜大厅's boss room, a first clear. 鲍尔 waits seated at the far end of the long table (d5.offer) and does
// nothing; the hero walks into the empty seat with real keys and stands there: 《招牌》 shows; its real button goes back to
// before sitting (entrance, HP / MP of entering, 鲍尔 seated again). Then a real attack wakes him (d5.again), his moves
// are drawn from his card (boiler flashes starlight white in a wind-up, 炮火覆盖 marks the floor with two gaps), and
// beaten he gives in on his throne (d5.yield), drives off right (d5.leave) and 托比 steps out (d5.toby, d5.feed).

const bubbleKey = (page: Page) => page.evaluate(() => window.__game.state().bubble?.key ?? null);
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean;
    const check = () => { const e = G.game.boss; if (e && f(e, G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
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
function floorRed(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, v = window.__game.view, S = cv.width / v.w, top = Math.round(v.top * S);
    const d = cv.getContext('2d')!.getImageData(0, top + Math.round(186 * S), cv.width, Math.round(72 * S)).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 90 && d[i] > d[i + 1] * 2.2 && d[i] > d[i + 2] * 2.2) n++;
    return n;
  });
}
/** Holds arrow keys until the hero stands within the seat (x within 6 px, depth within 3 px). */
async function walkIntoSeat(page: Page): Promise<void> {
  for (let i = 0; i < 200; i++) {
    const [dx, dy] = await page.evaluate(() => { const G = window.__game, s = G.ents.find((e: any) => e.prop?.kind === 'seat'); return [s.x - G.hero.x, s.y - G.hero.y]; });
    if (Math.abs(dx) <= 6 && Math.abs(dy) <= 3) return;
    const k = Math.abs(dx) > 6 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp');
    await page.keyboard.down(k); await page.waitForTimeout(Math.abs(dx) > 40 ? 120 : 30); await page.keyboard.up(k);
  }
  throw new Error('could not reach the seat');
}

async function run(page: Page, tag: string, tap: boolean): Promise<string[]> {
  const errors = collectErrors(page);
  await openGame(page);
  await press(page, '#ovTitle button[data-act="new"]', tap);
  await press(page, '#rsCards [data-new]', tap);
  await press(page, '#ovName button[data-act="nameOk"]', tap);
  await press(page, '#ovClass button[data-act="classOk"]', tap);
  await expect(page.locator('#ovStory')).toHaveClass(/show/);
  for (let n = 0; n < 3; n++) await press(page, '#ovStory', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.evaluate(() => { window.__game.save.cleared = 4; window.__game.save.lv = 17; window.__game.save.flags.rescued.bruno = true; });
  await departTo(page, 4, tap);
  await page.evaluate(() => window.__game.room(2));
  // 鲍尔 seated at the far end of the table, offering the seat
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state ?? null), { timeout: 10000 }).toBe('seated');
  await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d5.offer');
  if (tag === 'p') {
    // portrait: the boss banner sits a quarter of the way down (BACKLOG 143); 鲍尔's bubble keeps clear of it (BACKLOG 54)
    const r = await page.evaluate(() => ({ banner: window.__game.bannerBox, bubble: window.__game.state().bubble }));
    expect(r.banner).not.toBeNull();
    expect(r.banner!.y >= r.bubble!.y + r.bubble!.h || r.banner!.y + r.banner!.h <= r.bubble!.y).toBe(true);
    await page.screenshot({ path: `${SHOTS}/p_baul_banner.png` });
  }
  const hp0 = await page.evaluate(() => { const G = window.__game, h = G.hero; h.hp = Math.round(h.maxHp * 0.6); return { hp: G.game.roomStart.hp, mp: G.game.roomStart.mp }; });
  await walkIntoSeat(page);
  // the ring in front of the chair fills while standing there (BACKLOG 54)
  await expect.poll(() => page.evaluate(() => { const G = window.__game, s = G.ents.find((e: any) => e.prop?.kind === 'seat'); return s.prop.t / G.D.props.sit; }), { timeout: 2000, intervals: [30] }).toBeGreaterThan(0.3);
  await page.screenshot({ path: `${SHOTS}/${tag}_baul_seat.png` });
  // a second in the seat: 《招牌》
  await expect(page.locator('#ovSign')).toHaveClass(/show/, { timeout: 4000 });
  await expect(page.locator('#sgTitle')).toHaveText('《招牌》');
  await expect(page.locator('#sgText')).toHaveText('你成了黄铜行会的招牌，星屑热永远不会结束。');
  await expect(page.locator('#sgBack')).toHaveText('回到落座之前');
  await page.screenshot({ path: `${SHOTS}/${tag}_baul_sign.png` });
  expect(await page.evaluate(() => window.__game.save.flags.sat_down)).toBe(true);
  await press(page, '#sgBack', tap);
  await expect(page.locator('#ovSign')).not.toHaveClass(/show/);
  expect(await page.evaluate(() => { const h = window.__game.hero; return { hp: h.hp, mp: h.mp, x: h.x }; })).toEqual({ ...hp0, x: 90 });
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state ?? null), { timeout: 10000 }).toBe('seated');
  // nothing in his weak spot is starlight white while he waits
  await page.evaluate(() => { window.__game.game.camX = 560; });
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(100);
  expect(await pixelsNearBoss(page, [255, 246, 216], 12), 'no starlight white at rest').toBe(0);
  await page.screenshot({ path: `${SHOTS}/${tag}_baul_idle.png` });
  await unfreeze(page);
  // a real attack wakes him: d5.again (he was sat with)
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.game.god = true; G.hero.x = b.x - 40; G.hero.y = b.y; G.hero.face = 1; });
  await page.keyboard.press('KeyX');
  await expect.poll(() => page.evaluate(() => window.__game.game.boss.state), { timeout: 3000 }).not.toBe('seated');
  await expect.poll(() => bubbleKey(page), { timeout: 3000 }).toBe('d5.again');

  // his moves: the boiler flashes in a wind-up; 炮火覆盖 marks the floor
  // the hero 48 px to his left facing right keeps the camera still with him in the middle (the screen edges are darker)
  for (const mv of ['volley', 'ram', 'barrage'] as const) {
    await page.evaluate((m) => {
      const G = window.__game, b = G.game.boss, h = G.hero; G.projs.length = 0;
      b.x = 600; b.y = 222; b.face = -1; b.cdir = -1; b.cd = 99; b.brkCd = 0; b.phase = m === 'barrage' ? 2 : 1;
      h.x = b.x - 48; h.y = b.y; h.face = 1; G.game.camX = b.x - 240; b.state = 'wind'; b.mv = m; b.st = 0; b.hitDone = false; b.mk = [];
    }, mv);
    await freezeWhen(page, `e.state === 'wind' && e.mv === '${mv}' && e.st > 0.35 && Math.floor(G.game.atime * 12) % 2 === 0`);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${tag}_baul_${mv}.png` });
    expect(await pixelsNearBoss(page, [255, 246, 216], 12), `${mv}: the boiler flashes starlight white`).toBeGreaterThan(0);
    if (mv !== 'volley') expect(await floorRed(page), `${mv}: its warning on the floor`).toBeGreaterThan(400);
    if (mv === 'barrage') {
      const spots = await page.evaluate(() => window.__game.game.boss.mk.length);
      expect(spots).toBeGreaterThan(10);
    }
    await unfreeze(page);
  }
  // beaten: d5.yield on the throne, drives off with d5.leave, 托比 steps out
  await page.evaluate(() => { const G = window.__game, b = G.game.boss; G.projs.length = 0; b.x = 600; b.y = 222; b.state = 'idle'; b.cd = 99; b.mk = []; G.hero.x = 540; G.hero.y = 222; G.game.camX = 360; b.hp = 1; G.hitTarget(G.hero, b, { mult: 1 }, G.hero.x); });
  await expect.poll(() => bubbleKey(page), { timeout: 3000 }).toBe('d5.yield');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${tag}_baul_yield.png` });
  expect(await page.evaluate(() => window.__game.save.flags.rescued.toby)).toBe(true);
  await expect.poll(() => bubbleKey(page), { timeout: 15000, intervals: [100] }).toBe('d5.leave');
  await page.screenshot({ path: `${SHOTS}/${tag}_baul_leave.png` });
  await expect.poll(() => bubbleKey(page), { timeout: 15000, intervals: [100] }).toBe('d5.toby');
  await page.screenshot({ path: `${SHOTS}/${tag}_baul_toby.png` });
  await expect.poll(() => bubbleKey(page), { timeout: 10000, intervals: [100] }).toBe('d5.feed');
  return errors;
}

test('desktop: 黄铜大厅 — sit, 《招牌》, back to before sitting, wake him, his moves, 托比', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize(VIEWPORTS.desktop);
  expect(await run(page, 'd', false)).toEqual([]);
});

test('portrait: 黄铜大厅 — the same through taps', async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait);
  expect(await run(page, 'p', true)).toEqual([]);
  await ctx.close();
});
