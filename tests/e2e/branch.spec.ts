import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 44: the touch pad with all ten skill keys. The branch skills have no effect data yet (BACKLOG 46–58), so the
// test stores edited game data (the same way 修改数据 does) where every branch skill borrows 弧光斩's move under its own
// name; then ?dev&dojo&learn=all&branch=blood shows A S D F and Q W E R T G. They must not overlap each other, stay on
// screen and keep clear of the joystick, the menu buttons and the boss bar.

type Rect = { x: number; y: number; w: number; h: number };
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** The touch buttons are round: two overlap when their circles do. */
const circlesMeet = (a: Rect, b: Rect) => Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) < (a.w + b.w) / 2;
const DATA_KEY = 'ember-trial-data';

/** Every branch skill gets an effect (弧光斩's move); stored before the page loads. */
async function fakeBranchData(page: Page): Promise<void> {
  await page.evaluate((key) => {
    const D = window.__game.D, out: Record<string, { skills: Record<string, unknown> }> = {};
    for (const b of Object.keys(D.branches)) {
      out[b] = { skills: {} };
      for (const k of ['Q', 'W', 'E', 'R', 'T', 'G']) out[b].skills[k] = { ...JSON.parse(JSON.stringify(D.skills.F)), name: D.branches[b].skills[k].name, armor: false, inv: null };
    }
    localStorage.setItem(key, JSON.stringify({ branches: out }));
  }, DATA_KEY);
}

/** Opens the 修炼场 straight from the address (no title screen) and waits for it. */
async function openDojo(page: Page, query: string): Promise<void> {
  await page.goto('./' + query);
  await page.waitForFunction(() => !!window.__game?.game.dojo);
}

const rects = (page: Page, sel: string): Promise<(Rect & { k: string; text: string })[]> => page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)]
  .filter((b) => !b.hidden && getComputedStyle(b).display !== 'none')
  .map((b) => { const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, k: b.dataset.k || b.dataset.a || b.id, text: b.querySelector('.t')?.firstChild?.nodeValue ?? '' }; }), sel);

for (const [tag, vp] of [['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: ten skill buttons on the touch pad, clear of each other, the joystick, the menu and the boss bar`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp);
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await fakeBranchData(page);
    await openDojo(page, '?dev&dojo&learn=all&branch=blood');
    await expect.poll(() => page.evaluate(() => window.__game.state().branch)).toBe('blood');
    // the first touch turns on touch mode
    await page.touchscreen.tap(vp.width * 0.25, vp.height * 0.3);
    await expect.poll(() => page.evaluate(() => document.body.classList.contains('touch'))).toBe(true);
    await expect.poll(() => page.evaluate(() => window.__game.state().skills)).toEqual(['A', 'S', 'D', 'F', 'Q', 'W', 'E', 'R', 'T', 'G']);
    // a boss-size post in focus, so the boss bar is drawn; the game frozen so nothing moves
    await page.evaluate(() => { const E = window.__game; E.dojo.set({ post: { size: 'boss' } }); E.game.focus = E.ents.find((e: { kind: string }) => e.kind === 'post'); });
    await expect.poll(() => page.evaluate(() => !!window.__game.bossBar)).toBe(true);
    await page.evaluate(() => { window.__game.game.frozen = true; });

    const skills = await rects(page, '#btns .b[data-k]');
    expect(skills.map((b) => b.k)).toEqual(['A', 'S', 'D', 'F', 'Q', 'W', 'E', 'R', 'T', 'G']);
    // names: the first two characters of the branch's skills
    expect(skills.slice(4).map((b) => b.text)).toEqual(['裂骨', '饮血', '狂吼', '血雾', '血誓', '断头']);
    const all = await rects(page, '#btns .b');
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(circlesMeet(all[i], all[j]), `${all[i].k} and ${all[j].k} overlap`).toBe(false);
    for (const b of all) {
      expect(b.x, `${b.k} on screen`).toBeGreaterThanOrEqual(0); expect(b.y, `${b.k} on screen`).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w, `${b.k} on screen`).toBeLessThanOrEqual(vp.width); expect(b.y + b.h, `${b.k} on screen`).toBeLessThanOrEqual(vp.height);
    }
    const joy = (await page.evaluate(() => { const r = document.getElementById('joyBase')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
    const bar: Rect = await page.evaluate(() => window.__game.bossBar);
    const tools = await rects(page, '#tools button, #dkToggle');
    expect(tools.length, 'the menu and the 修炼场 buttons are there').toBeGreaterThan(0);
    for (const b of all) {
      expect(overlap(b, joy), `${b.k} clear of the joystick`).toBe(false);
      expect(overlap(b, bar), `${b.k} clear of the boss bar`).toBe(false);
      for (const t of tools) expect(overlap(b, t), `${b.k} clear of ${t.k}`).toBe(false);
    }
    await page.screenshot({ path: `${SHOTS}/${tag}_branch_pad.png` });

    // a real tap on Q casts 裂骨斩's (borrowed) move
    await page.evaluate(() => { window.__game.game.frozen = false; });
    const q = skills.find((b) => b.k === 'Q')!;
    await page.touchscreen.tap(q.x + q.w / 2, q.y + q.h / 2);
    await expect.poll(() => page.evaluate(() => window.__game.stats().moves.Q?.uses ?? 0)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('d: the HUD writes the branch next to the name; T casts only when learned, else opens the tuning panel', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop);
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await fakeBranchData(page);
  await openDojo(page, '?dev&dojo&learn=all&branch=saint');
  await expect.poll(() => page.evaluate(() => window.__game.state().skills)).toContain('T');
  await page.keyboard.press('KeyT');
  await expect.poll(() => page.evaluate(() => window.__game.stats().moves.T?.uses ?? 0)).toBeGreaterThan(0);
  await expect(page.locator('#tune')).toBeHidden();
  await page.keyboard.press('Shift+KeyT');
  await expect(page.locator('#tune')).toBeVisible();
  await page.keyboard.press('Shift+KeyT');
  await expect(page.locator('#tune')).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/d_branch_hud.png` });
  // 没转职 from the panel: no branch keys, T opens the tuning panel again
  await page.selectOption('#dkBranch', '');
  await expect.poll(() => page.evaluate(() => window.__game.state().skills)).toEqual(['A', 'S', 'D', 'F']);
  await page.keyboard.press('KeyT');
  await expect(page.locator('#tune')).toBeVisible();
  expect(errors).toEqual([]);
});
