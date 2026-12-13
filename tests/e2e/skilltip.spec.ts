import { test, expect } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 77: the skill info. Desktop: the mouse on a skill key of the skill bar shows it while the fight goes on, at a
// fixed place; moving away hides it. Touch (landscape and portrait): paused, a long press on a skill key shows it. In the 修炼场
// (dev mode, `?dev&dojo&branch=blood`).

test('d: the mouse on a skill key shows its info at one fixed place (top right), the fight goes on, moving away hides it', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&branch=blood');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now; BACKLOG 85: Lv3 teaches 裂骨斩
  await page.waitForFunction(() => !!window.__game.keyRects.cleave);
  const spots: string[] = [];
  for (const k of ['cleave', 'frenzy', 'rise']) { // 暴走 is 血刃's master skill since BACKLOG 90
    const r = await page.evaluate((key) => window.__game.keyRects[key], k);
    await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
    await expect.poll(() => page.evaluate(() => window.__game.tip.k)).toBe(k);
    const tip = page.locator('#skillTip');
    await expect(tip).toBeVisible();
    const info = await page.evaluate((key) => window.__game.skillInfo(key), k);
    await expect(tip.locator('b')).toHaveText(info.name);
    for (const l of info.lines) await expect(tip).toContainText(l.text);
    if (k === 'cleave') {
      // the HP cost in red, as on the key
      expect(await tip.locator('p.hp').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(255, 90, 90)');
      // the fight does not stop: the game clock runs while the box is up
      const t0 = await page.evaluate(() => window.__game.game.time);
      await expect.poll(() => page.evaluate(() => window.__game.game.time)).toBeGreaterThan(t0 + 0.2);
      expect(await page.evaluate(() => window.__game.game.mode)).toBe('play');
    }
    // BACKLOG 80: fixed at the top right of the game view, whichever key; not moved to keep off the hero
    const p = await page.evaluate(() => { const b = window.__game.tip.box, v = window.__game.view; return { x: b.x + b.w, y: b.y, right: v.left + v.w * v.css, top: v.topPx }; });
    expect(p.x).toBeCloseTo(p.right - 6, 0); expect(p.y).toBeCloseTo(p.top + 6, 0);
    spots.push(p.x + ',' + p.y);
    await page.screenshot({ path: `${SHOTS}/d_skilltip_${k}.png` });
  }
  expect(new Set(spots).size).toBe(1);
  await page.mouse.move(5, 5);
  await expect(page.locator('#skillTip')).toBeHidden();
  expect(await page.evaluate(() => window.__game.tip.k)).toBeNull();
  // the 修炼场 table: two skill rows, the box beside the panel at the same place
  await page.evaluate(() => window.__game.dojo.run({ seq: ['cleave', 'frenzy', 'rise'], seconds: 4, post: 'boss' }));
  const rows = page.locator('#dkMoves tbody tr[data-tip]');
  await expect.poll(() => rows.count()).toBeGreaterThanOrEqual(2);
  const at: string[] = [];
  for (const i of [0, 1]) {
    await rows.nth(i).hover();
    await expect.poll(() => page.evaluate(() => window.__game.tip.k)).toBe(await rows.nth(i).getAttribute('data-tip'));
    const q = await page.evaluate(() => { const b = window.__game.tip.box, d = document.getElementById('dojo')!.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.w, dl: d.left, dr: d.right, dt: d.top }; });
    expect(q.y).toBeCloseTo(Math.max(6, q.dt), 0); // top edges lined up (the open panel starts at the window's top: the gap)
    expect(q.x + q.w <= q.dl || q.x >= q.dr).toBe(true); // beside the panel, not over it
    at.push((q.x >= q.dr ? 'L' + q.x : 'R' + (q.x + q.w)) + ',' + q.y); // the edge that sits against the panel
    if (i) await page.screenshot({ path: `${SHOTS}/d_skilltip_table.png` });
  }
  expect(new Set(at).size).toBe(1);
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const [tag, vp] of [['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: paused, a long press on a skill key shows its info; resuming hides it; in the fight a press casts`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo&branch=blood');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => window.__game.dojo.set({ lv: 20 })); // BACKLOG 72: the 修炼场 checks skill levels now (level-taught and master skills need their level)
    const q = page.locator('.b[data-k="cleave"]');
    await expect(q).toBeVisible();
    if (tag === 'p') await page.tap('#bMenu'); // portrait folds the tools into 菜单
    await page.tap('#tools [data-act="pause"]');
    await expect(page.locator('#ovPause')).toHaveClass(/show/);
    await expect(q).toBeVisible();
    await expect(page.locator('#tipHint')).toHaveText('长按技能键，看技能信息。');
    await page.screenshot({ path: `${SHOTS}/${tag}_skilltip_paused.png` });
    // the skill keys over the pause panel never cover its buttons
    const over = await page.evaluate(() => {
      const keys = [...document.querySelectorAll<HTMLElement>('#btns .b[data-k]')].filter((b) => !b.hidden && getComputedStyle(b).display !== 'none').map((b) => b.getBoundingClientRect());
      const hint = document.getElementById('tipHint')!.getBoundingClientRect();
      const hit = (r: DOMRect, k: DOMRect) => r.left < k.right && k.left < r.right && r.top < k.bottom && k.top < r.bottom;
      if (keys.some((k) => hit(hint, k))) return ['tipHint'];
      return [...document.querySelectorAll<HTMLElement>('#ovPause button')].filter((b) => [...keys, hint].some((k) => { const r = b.getBoundingClientRect(); return r.left < k.right && k.left < r.right && r.top < k.bottom && k.top < r.bottom; })).map((b) => b.textContent);
    });
    expect(over).toEqual([]);
    // a long press: hold the touch on the key
    const box = (await q.boundingBox())!;
    const cdp = await ctx.newCDPSession(page), pt = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
    await expect.poll(() => page.evaluate(() => window.__game.tip.k), { timeout: 3000 }).toBe('cleave');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('#skillTip')).toBeVisible();
    await expect(page.locator('#skillTip b')).toHaveText('裂骨斩');
    expect(await page.evaluate(() => window.__game.hero.cds.cleave)).toBe(0); // paused: the press did not cast
    // BACKLOG 80: fixed at the top centre of the game view
    const c = await page.evaluate(() => { const b = window.__game.tip.box, v = window.__game.view; return { mid: b.x + b.w / 2, vmid: v.left + v.w * v.css / 2, y: b.y, top: v.topPx + v.top * v.css }; });
    expect(c.mid).toBeCloseTo(c.vmid, 0); expect(c.y).toBeCloseTo(c.top + 6, 0);
    await page.screenshot({ path: `${SHOTS}/${tag}_skilltip_pause.png` });
    // resume: the box goes, and a tap on the key casts as before
    await page.tap('#ovPause [data-act="resume"]');
    await expect(page.locator('#skillTip')).toBeHidden();
    await q.tap();
    await expect.poll(() => page.evaluate(() => window.__game.hero.cds.cleave)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.__game.tip.k)).toBeNull();
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
