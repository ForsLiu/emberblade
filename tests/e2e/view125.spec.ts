import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 125 (SPEC M5 1d): 维克多's 处刑斩 wind-up starting with him more than half off the view: the camera moves over
// and he is wholly on screen, the hero 60 px or more inside (portrait and desktop); 玛格 let go by real hits interrupting
// it: the chain drops and she is on screen; entering the 镜湖 in portrait 奥娜 speaks from off the right edge (the bubble
// at that edge with her likeness); in landscape the joystick fades over a boss and comes back; 雷纳德's outstretched hand:
// the bubble is drawn over the damage numbers. Screenshots `{tag}_125_*`.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
const bubble = (page: Page) => page.evaluate(() => window.__game.state().bubble as null | { key: string; x: number; y: number; w: number; h: number; side: number });
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean;
    const check = () => { const e = G.game.boss; if (e && f(e, G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
const idle = (page: Page) => page.evaluate(() => { const b = window.__game.game.boss; Object.assign(b, { state: 'idle', st: 0, mv: '', cd: 99, phase: 1 }); });
const attack = async (page: Page, mobile: boolean) => { if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('x'); };
async function open(browser: import('@playwright/test').Browser, vp: { width: number; height: number }, mobile: boolean, save: unknown) {
  const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
  await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, save);
  await openGame(page);
  await press(page, '#tCont', mobile);
  return { ctx, page };
}
/** Waits until the camera has settled where it follows the hero: the game's own clock has run 1.2 s (not the wall clock — a slow
 *  CI frame rate runs fewer steps in the same time) and camX has then stayed within half a px for 0.3 s of game time. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => {
    const G = window.__game, t0 = G.game.time as number;
    let x = NaN, since = t0;
    const check = () => {
      const t = G.game.time as number, c = G.game.camX as number;
      if (Math.abs(c - x) >= 0.5) { x = c; since = t; }
      if (t - t0 >= 1.2 && t - since >= 0.3) done(); else requestAnimationFrame(check);
    };
    check();
  }));
}
/** What is on screen in world px: [left, right] (the camera as drawn, a portrait view's crop added), the hero's and an actor's x. */
const shown = (page: Page) => page.evaluate(() => {
  const G = window.__game, v = G.view, l = Math.round(G.game.camX) + v.x0;
  return { l, r: l + v.w, hero: G.hero.x as number };
});

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 处刑斩 off the edge brings 维克多 into view; 玛格 let go is on screen`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { ctx, page } = await open(browser, vp, mobile, { ...FIXTURE, cleared: 7, lv: 30, exp: 0 });
    const errors = collectErrors(page, `${tag} `);
    await departTo(page, 7, mobile);
    await page.evaluate(() => { window.__game.game.god = true; window.__game.room(3); });
    await freezeWhen(page, `e.state !== 'spawn'`);
    await idle(page); await unfreeze(page);
    // the hero at 300 facing right, the camera settled; he stands just past the right edge of what shows
    // (his entrance over: a portrait camera leans over to him while its words are up, BACKLOG 183b, tests/unit/ui183b.test.ts)
    await page.evaluate(() => { const G = window.__game, h = G.hero, b = G.game.boss; G.game.banner = null; h.x = 300; h.face = 1; h.y = b.y; b.x = 640; });
    await settle(page);
    const s0 = await shown(page);
    const w = await page.evaluate(() => (window.__game.game.boss.w as number) + 2 * (window.__game.D.view.camPad as number)); // his body and what is drawn past it
    await page.evaluate((x) => { const G = window.__game, b = G.game.boss, h = G.hero; h.x = 300; h.vx = 0; b.x = x; b.face = 1; Object.assign(b, { state: 'wind', st: 0, mv: 'execute', hitDone: false, jumped: false, mk: [], cdir: 1, brkCd: 0 }); }, s0.r + 2);
    // keep the hero where he is while the camera moves (no keys pressed: nothing moves him anyway)
    await freezeWhen(page, `e.state === 'wind' && e.mv === 'execute' && e.st > 1.4`);
    const s = await shown(page), b = await page.evaluate(() => window.__game.game.boss.x as number);
    expect(b - w / 2, 'his left side on screen').toBeGreaterThanOrEqual(s.l - 1);
    expect(b + w / 2, 'his right side on screen').toBeLessThanOrEqual(s.r + 1);
    expect(s.hero - s.l, 'the hero 60 px from the left edge').toBeGreaterThanOrEqual(59);
    expect(s.r - s.hero, 'the hero 60 px from the right edge').toBeGreaterThanOrEqual(59);
    expect(await page.evaluate(() => window.__game.state().camShift)).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${tag}_125_execute.png` });
    await unfreeze(page);
    await expect.poll(() => page.evaluate(() => window.__game.game.boss.state !== 'wind'), { timeout: 5000 }).toBe(true);
    await idle(page);

    // 玛格 on the 刑台 at 820, just off the view: real hits interrupt 处刑斩 and let her go; she is on screen after the push
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; b.x = 680; b.face = 1; h.x = 648; h.y = b.y; h.face = 1; });
    await settle(page);
    await page.evaluate(() => {
      const G = window.__game, hold = () => {
        const b = G.game.boss; if (!b || b.state === 'interrupted') return;
        if (b.state !== 'wind' || b.mv !== 'execute') Object.assign(b, { state: 'wind', st: 0.3, mv: 'execute', hitDone: false, jumped: false, mk: [], brkCd: 0 });
        else if (b.st > 1.6) b.st = 0.3;
        b.x = 680; G.hero.x = 648; G.hero.y = b.y;
        requestAnimationFrame(hold);
      };
      hold();
    });
    await expect.poll(async () => { await attack(page, mobile); await page.waitForTimeout(120); return page.evaluate(() => window.__game.game.boss.state); }, { timeout: 15_000, intervals: [50] }).toBe('interrupted');
    expect(await page.evaluate(() => !!window.__game.save.flags.rescued.mag)).toBe(true);
    await page.waitForTimeout(450); // the camera moves over in camIn (0.4 s)
    await page.evaluate(() => { window.__game.game.frozen = true; });
    const m = await page.evaluate(() => window.__game.ents.find((e: { prop?: { who?: string } }) => e.prop?.who === 'mag').x as number);
    const s2 = await shown(page);
    expect(m, '玛格 on screen').toBeGreaterThanOrEqual(s2.l); expect(m).toBeLessThanOrEqual(s2.r);
    expect(s2.hero - s2.l).toBeGreaterThanOrEqual(59); expect(s2.r - s2.hero).toBeGreaterThanOrEqual(59);
    await page.screenshot({ path: `${SHOTS}/${tag}_125_free.png` });
    await unfreeze(page);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('p: entering the 镜湖, 奥娜 speaks from off the right edge', async ({ browser }) => {
  test.setTimeout(120_000);
  const s = { ...FIXTURE, branch: 'blood', cleared: 8, lv: 35, exp: 0, flags: { ...FIXTURE.flags, rescued: { ...FIXTURE.flags.rescued, amy: true, mag: true, king: true } } };
  const { ctx, page } = await open(browser, VIEWPORTS.portrait, true, s);
  const errors = collectErrors(page, 'p ');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await press(page, '#bLake', true);
  await expect.poll(async () => (await bubble(page))?.key ?? null).toBe('lake.ona');
  await page.waitForTimeout(300);
  const b = (await bubble(page))!, ona = await page.evaluate(() => window.__game.state().lake.ona.x as number), sh = await shown(page);
  expect(ona, '奥娜 off the right of the view').toBeGreaterThan(sh.r);
  expect(b.side).toBe(1);
  const st = (await page.locator('#stage').boundingBox())!;
  expect(b.x + b.w).toBeGreaterThan(st.x + st.width - 40); // at the right edge, the likeness and arrow beside it
  await page.screenshot({ path: 'test-results/shots/p_125_lake.png' });
  expect(errors).toEqual([]);
  await ctx.close();
});

test('l: the joystick fades over a boss and comes back', async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page } = await open(browser, VIEWPORTS.landscape, true, { ...FIXTURE, cleared: 7, lv: 30, exp: 0 });
  const errors = collectErrors(page, 'l ');
  await departTo(page, 7, true);
  await page.evaluate(() => { window.__game.game.god = true; window.__game.room(3); });
  await freezeWhen(page, `e.state !== 'spawn'`);
  await idle(page); await unfreeze(page);
  await page.evaluate(() => { const G = window.__game, h = G.hero; h.x = 400; h.face = 1; });
  await page.waitForTimeout(1000);
  // the boss stands under the joystick's circle (worked out every frame: the camera may still be settling), or 120 px right of the hero
  const put = (under: boolean) => page.evaluate((u) => { (window as unknown as { __under: boolean }).__under = u; }, under);
  await page.evaluate(() => {
    const G = window.__game, b = G.game.boss, w = window as unknown as { __under: boolean; __hold?: boolean };
    const keep = () => {
      const v = G.view, r = document.getElementById('joyBase')!.getBoundingClientRect();
      const x = (r.left + r.width / 2 - v.left) / v.css + v.x0 + G.game.camX, y = (r.top + r.height / 2 - v.topPx) / v.css - v.top;
      Object.assign(b, { state: 'idle', st: 0, mv: '', cd: 99, vx: 0, vy: 0, vz: 0, z: 0, x: w.__under ? x : G.hero.x + 120, y: w.__under ? Math.min(258, y + b.h / 2) : G.hero.y });
      if (w.__hold !== false) requestAnimationFrame(keep);
    };
    keep();
  });
  await put(true);
  await expect.poll(() => page.evaluate(() => window.__game.state().pad)).toBeCloseTo(0.3, 2);
  expect(await page.locator('#joyBase').evaluate((e) => getComputedStyle(e).opacity)).toBe('0.3');
  await page.screenshot({ path: 'test-results/shots/l_125_pad_faded.png' });
  await put(false);
  await expect.poll(() => page.evaluate(() => window.__game.state().pad), { timeout: 2000 }).toBe(1);
  await page.screenshot({ path: 'test-results/shots/l_125_pad_back.png' });
  await page.evaluate(() => { (window as unknown as { __hold?: boolean }).__hold = false; });
  expect(errors).toEqual([]);
  await ctx.close();
});

test('d: 雷纳德\'s outstretched hand — the bubble is drawn over the damage numbers', async ({ browser }) => {
  test.setTimeout(120_000);
  const { ctx, page } = await open(browser, VIEWPORTS.desktop, false, FIXTURE);
  const errors = collectErrors(page, 'd ');
  await departTo(page, 5, false);
  await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });
  await freezeWhen(page, `e.state !== 'spawn'`);
  await idle(page); await unfreeze(page);
  await expect.poll(async () => (await bubble(page))?.key ?? null, { timeout: 8000 }).toBe(null);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; h.x = b.x - 60; b.hp = b.maxHp * 0.49; b.cd = 0; });
  await freezeWhen(page, `e.state === 'pause' && e.st > 0.6`);
  await expect.poll(async () => (await bubble(page))?.key ?? null).toBe('d6.hand');
  const bb = (await bubble(page))!, clip = { x: bb.x + 2, y: bb.y + 2, width: bb.w - 4, height: bb.h - 4 };
  await page.waitForTimeout(100);
  const before = await page.screenshot({ clip });
  // big numbers right where the bubble is (as hits on him would pop up), held still while frozen
  await page.evaluate((c) => {
    const G = window.__game, v = G.view, x = (c.x + c.w / 2 - v.left) / v.css + v.x0 + G.game.camX, yy = (c.y + c.h / 2 - v.topPx) / v.css;
    for (const dx of [-20, 0, 20]) G.nums.push({ x: x + dx, y: 240, z: 240 + v.top - 8 - yy, v: '88888', kind: 'crit', t: 0.1, ref: null });
  }, bb);
  await page.waitForTimeout(100);
  const after = await page.screenshot({ clip });
  await page.screenshot({ path: 'test-results/shots/d_125_hand_nums.png' });
  expect(after.equals(before), 'nothing drawn over the bubble').toBe(true);
  await unfreeze(page);
  expect(errors).toEqual([]);
  await ctx.close();
});
