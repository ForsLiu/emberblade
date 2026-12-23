import { test, expect, type Page } from '@playwright/test';
import { collectErrors, enterDungeon, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 21: phone layout — bigger portrait view, the boss bar clear of the system buttons, see-through landscape
// buttons, an arrow to a hidden boss, panels that fit without scrolling, dev tools only with ?dev.

type Rect = { x: number; y: number; w: number; h: number };
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Visible system buttons (#tools) as rects. */
function toolRects(page: Page): Promise<Rect[]> {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#tools button')]
    .filter((b) => getComputedStyle(b).display !== 'none')
    .map((b) => { const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
}

/** Boss room with the boss standing and the game frozen, so positions stay put. */
async function bossRoom(page: Page): Promise<void> {
  await page.evaluate(() => window.__game.room(2));
  await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return !!b && b.state !== 'spawn'; })).toBe(true);
  await page.evaluate(() => { const E = window.__game; E.game.god = true; E.game.frozen = true;
    // the arrow's light pulses with game time (render/hud.ts, sin(8 × atime)), which stands still from here: stop on a bright beat, not on whichever the machine was at
    const beat = Math.PI / 4; E.game.atime = (Math.ceil(E.game.atime / beat) + 0.25) * beat; });
}

/** Puts the boss at CSS point (px, py) (its body centre), hero far left; returns the arrow drawn next frame. */
async function bossAt(page: Page, px: number, py: number): Promise<{ x: number; y: number; dir: string } | null> {
  await page.evaluate(([px, py]) => {
    const E = window.__game, b = E.game.boss, h = E.hero, st = document.getElementById('stage')!.getBoundingClientRect();
    const k = 480 / st.width; // landscape: the whole 480 px buffer is shown
    b.x = E.game.camX + (px - st.left) * k; b.z = 0; b.y = (py - st.top) * k + b.h / 2;
    h.x = E.game.camX + 40;
  }, [px, py] as const);
  await page.waitForTimeout(120);
  return page.evaluate(() => window.__game.bossArrow);
}

/** Counts dark gold (#b08d57-ish) pixels in a CSS-px square around (x, y) of a screenshot. */
async function goldNear(page: Page, x: number, y: number, r = 14): Promise<number> {
  return page.evaluate(async ([x, y, r]) => {
    const cv = document.getElementById('cv') as HTMLCanvasElement, st = cv.getBoundingClientRect(), k = cv.width / st.width;
    const d = cv.getContext('2d')!.getImageData(Math.round((x - st.left - r) * k), Math.round((y - st.top - r) * k), Math.round(2 * r * k), Math.round(2 * r * k)).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 0xb0) < 24 && Math.abs(d[i + 1] - 0x8d) < 24 && Math.abs(d[i + 2] - 0x57) < 24) n++;
    return n;
  }, [x, y, r] as const);
}

test('port: big view, boss bar clear of 菜单, touch-only help', async ({ browser }) => {
  const vp = VIEWPORTS.portrait;
  const { ctx, page } = await newMobilePage(browser, vp);
  const errors = collectErrors(page, 'port ');
  await openGame(page);
  await expect(page.locator('#bTune')).toBeHidden();
  await expect(page.locator('#ovTitle button[data-act="edit"]')).toBeHidden();
  await enterDungeon(page, 0, true);
  const cv = await page.evaluate(() => document.getElementById('cv')!.getBoundingClientRect());
  expect(cv.height, 'portrait canvas takes at least 45% of the screen height').toBeGreaterThanOrEqual(vp.height * 0.45);
  expect(cv.width, 'portrait canvas spans the screen width').toBeGreaterThanOrEqual(vp.width - 1);

  await bossRoom(page);
  await page.waitForTimeout(100);
  const bossBar: Rect = await page.evaluate(() => window.__game.bossBar);
  expect(bossBar, 'boss bar drawn').toBeTruthy();
  expect(bossBar.y + bossBar.h, 'boss bar inside the canvas').toBeLessThanOrEqual(cv.bottom);
  const closed = await toolRects(page);
  expect(closed.length, 'portrait shows one 菜单 button').toBe(1);
  for (const r of closed) expect(overlap(r, bossBar), 'menu button clear of the boss bar').toBe(false);
  await page.screenshot({ path: `${SHOTS}/p_layout_boss.png` });
  await page.tap('#bMenu');
  const open = await toolRects(page);
  expect(open.length, 'opened menu: 菜单 + pause, sound, fullscreen').toBe(4);
  for (const r of open) expect(overlap(r, bossBar), 'opened menu clear of the boss bar').toBe(false);
  await page.screenshot({ path: `${SHOTS}/p_layout_menu.png` });
  await page.tap('#tools button[data-act="pause"]');
  await expect(page.locator('#ovPause')).toHaveClass(/show/);
  expect(await toolRects(page), 'menu folds after pausing').toHaveLength(1);
  await expect(page.locator('#ovPause button[data-act="edit"]')).toBeHidden();

  // touch help explains only touch
  await page.tap('#ovPause button[data-act="help"]');
  await expect(page.locator('#ovHelp')).toHaveClass(/show/);
  await expect(page.locator('#ovHelp .kb')).toBeHidden();
  await expect(page.locator('#ovHelp h3', { hasText: '触屏' })).toBeVisible();

  expect(errors).toEqual([]);
  await ctx.close();
});

test('land: see-through buttons, arrow to a hidden boss, panels fit', async ({ browser }) => {
  const vp = VIEWPORTS.landscape;
  const { ctx, page } = await newMobilePage(browser, vp);
  const errors = collectErrors(page, 'land ');
  await openGame(page);
  await enterDungeon(page, 0, true);
  await bossRoom(page);

  const op = await page.evaluate(() => [...document.querySelectorAll('.b')].map((b) => Number(getComputedStyle(b).opacity)));
  expect(Math.max(...op), 'idle touch buttons are see-through').toBeLessThanOrEqual(0.4);
  const bossBar: Rect = await page.evaluate(() => window.__game.bossBar);
  const tools = await toolRects(page);
  expect(tools.length, 'landscape: pause, sound, fullscreen (no 菜单, no tuning without ?dev)').toBe(3);
  for (const r of tools) expect(overlap(r, bossBar), 'system buttons clear of the boss bar').toBe(false);

  // boss body behind the button cluster -> arrow above the buttons pointing down
  const btns = await page.evaluate(() => { const r = document.getElementById('btns')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  expect(btns.w, 'buttons about 15% smaller (236 px → ~200 px)').toBeLessThan(236 * 0.9);
  let a = await bossAt(page, btns.x + btns.w * 0.5, btns.y + btns.h * 0.45);
  expect(a?.dir, 'arrow shows when the boss is behind the buttons').toBe('d');
  const st = await page.evaluate(() => document.getElementById('stage')!.getBoundingClientRect());
  const k = st.width / 480;
  expect(await goldNear(page, st.left + a!.x * k, st.top + a!.y * k), 'dark gold arrow drawn').toBeGreaterThan(10);
  await page.screenshot({ path: `${SHOTS}/l_layout_arrow.png` });

  // boss off the right edge -> arrow on the right edge
  a = await bossAt(page, st.right + 120, st.top + st.height * 0.7);
  expect(a?.dir, 'arrow shows when the boss is off screen').toBe('r');
  expect(await goldNear(page, st.left + a!.x * k, st.top + a!.y * k), 'dark gold edge arrow drawn').toBeGreaterThan(10);
  // boss in plain view -> no arrow
  a = await bossAt(page, st.left + st.width * 0.5, st.top + st.height * 0.7);
  expect(a, 'no arrow when the boss is in view').toBeNull();

  // a pressed button comes back to full opacity
  await page.evaluate(() => { window.__game.game.frozen = false; });
  const atk = page.locator('.b[data-a="atk"]'), box = (await atk.boundingBox())!;
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await expect.poll(() => atk.evaluate((b) => Number(getComputedStyle(b).opacity))).toBe(1);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.screenshot({ path: `${SHOTS}/l_layout_boss.png` });

  // result panel and help: the main button is on screen without scrolling (playtest: 回落星镇 was below the screen)
  const fits = (ov: string, btn: string) => page.evaluate(([ov, btn]) => {
    const p = document.querySelector(ov + ' .panel') as HTMLElement, h = p.querySelector('h2')!.getBoundingClientRect(), b = p.querySelector(btn)!.getBoundingClientRect();
    return { scroll: p.scrollHeight - p.clientHeight, hTop: h.top, bBottom: b.bottom };
  }, [ov, btn] as const);
  await page.evaluate(() => { const E = window.__game; E.game.boss.hp = 1; E.auto(true); });
  await expect.poll(() => page.evaluate(() => window.__game.state().scene), { timeout: 60_000 }).toBe('ovResult');
  for (const [ov, btn] of [['#ovResult', '#rNext'], ['#ovHelp', 'button[data-act="back"]']] as const) {
    if (ov === '#ovHelp') { await page.evaluate(() => window.__game.goto('town')); await page.tap('#ovTown button[data-act="help"]'); await expect(page.locator(ov)).toHaveClass(/show/); }
    const m = await fits(ov, btn);
    expect(m.scroll, `${ov}: panel needs no scrolling`).toBeLessThanOrEqual(1);
    expect(m.hTop, `${ov}: title on screen`).toBeGreaterThanOrEqual(0);
    expect(m.bBottom, `${ov}: main button on screen`).toBeLessThanOrEqual(vp.height);
    await page.screenshot({ path: `${SHOTS}/l_layout_${ov.slice(3).toLowerCase()}.png` });
  }
  await page.tap('#ovHelp button[data-act="back"]');

  // equipment and forge panels: title and 返回 visible without scrolling, even with a full bag
  await page.evaluate(() => {
    const E = window.__game, ids = Object.keys(E.D.equipment);
    for (let i = 0; i < 14; i++) E.save.bag.push({ id: ids[i % ids.length], lv: 0, fails: 0 });
    E.auto(false); E.flags({ rescued: { bruno: true } }); E.goto('town'); // forge open (BACKLOG 26)
  });
  for (const [btn, ov] of [['equip', '#ovEquip'], ['forgePanel', '#ovForge']] as const) {
    await page.tap(`#ovTown button[data-act="${btn}"]`);
    await expect(page.locator(ov)).toHaveClass(/show/);
    const m = await page.evaluate((ov) => {
      const p = document.querySelector(ov + ' .panel') as HTMLElement, h = p.querySelector('h2')!.getBoundingClientRect(), back = p.querySelector('.row:last-child button:is([data-act="town"],[data-act="panelBack"])')!.getBoundingClientRect();
      return { scroll: p.scrollHeight - p.clientHeight, hTop: h.top, backBottom: back.bottom };
    }, ov);
    expect(m.scroll, `${ov}: panel needs no scrolling`).toBeLessThanOrEqual(1);
    expect(m.hTop, `${ov}: title on screen`).toBeGreaterThanOrEqual(0);
    expect(m.backBottom, `${ov}: 返回 on screen`).toBeLessThanOrEqual(vp.height);
    await page.screenshot({ path: `${SHOTS}/l_layout_${btn}.png` });
    await page.tap(`${ov} button:is([data-act="town"],[data-act="panelBack"])`); // the equipment panel goes back where it was opened (BACKLOG 82)
  }

  expect(errors).toEqual([]);
  await ctx.close();
});

test('desktop: dev tools only with ?dev', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop);
  const errors = collectErrors(page);
  await openGame(page);
  await expect(page.locator('#bTune')).toBeHidden();
  await expect(page.locator('#ovTitle button[data-act="edit"]')).toBeHidden();
  await expect(page.locator('#ovHelp .kb')).toBeAttached();
  await page.keyboard.press('Shift+KeyT');
  await expect(page.locator('#tune'), 'not without ?dev (BACKLOG 191)').toBeHidden();
  await openGame(page, '?dev');
  await page.keyboard.press('Shift+KeyT'); await expect(page.locator('#tune'), 'Shift+T opens the tuning panel (BACKLOG 83)').toBeVisible(); await page.keyboard.press('Shift+KeyT');
  await expect(page.locator('#bTune')).toBeVisible();
  await expect(page.locator('#ovTitle button[data-act="edit"]')).toBeVisible();
  expect(errors).toEqual([]);
});
