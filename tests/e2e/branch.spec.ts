import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 44, 83: the touch pad with ten skill buttons (the most chapter 1 has; two pages of 7 come in BACKLOG 84). A
// branch has six skills of its own in M3.6, two of them made by now, so the test stores edited game data (the same way
// 修改数据 does) that counts the other branches' four as 血刃's; then ?dev&dojo&learn=all&branch=blood lays all ten on the bar.
// They must not overlap each other, stay on screen and keep clear of the joystick, the menu buttons and the boss bar.

type Rect = { x: number; y: number; w: number; h: number };
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** The touch buttons are round: two overlap when their circles do. */
const circlesMeet = (a: Rect, b: Rect) => Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) < (a.w + b.w) / 2;
const DATA_KEY = 'ember-trial-data';

/** The other branches' four skills count as 血刃's (stored before the page loads), so 血刃 has ten. */
async function fakeBranchData(page: Page): Promise<void> {
  await page.evaluate((key) => {
    const out: Record<string, { school: string }> = {};
    for (const k of ['iceCircle', 'requiem', 'draw', 'rift']) out[k] = { school: 'blood' };
    // 雷纳德's star core teaches by branch (BACKLOG 107): with 镇魂斩 and 裂空波 made 血刃's, his table would not check out
    localStorage.setItem(key, JSON.stringify({ skills: out, bosses: { reynard: { skill: null } } }));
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
  test(`${tag}: two pages of skill buttons on the touch pad, clear of each other, the joystick, the menu and the boss bar`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp);
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    await fakeBranchData(page);
    await openDojo(page, '?dev&dojo&learn=all&branch=blood');
    await expect.poll(() => page.evaluate(() => window.__game.state().branch)).toBe('blood');
    // the first touch turns on touch mode
    await page.touchscreen.tap(vp.width * 0.25, vp.height * 0.3);
    await expect.poll(() => page.evaluate(() => document.body.classList.contains('touch'))).toBe(true);
    const TEN = ['rise', 'meteor', 'spin', 'arc', 'cleave', 'iceCircle', 'draw', 'bloodRush', 'requiem', 'rift'];
    // 整理 puts 夺血 in too since BACKLOG 88 (it has an effect now); take it off so the ten lay out in slots 0–9 as before
    // 暴走 too since BACKLOG 90 (血刃's master skill; 饮血突进 by 学会全部技能): taken off the same way
    // 鲜血链接 and 断头台 too since BACKLOG 94 (学会全部技能); 格挡 too since BACKLOG 112 (after the common four); 血星 since BACKLOG 113 (after 断头台)
    await expect.poll(() => page.evaluate(() => window.__game.state().bar.filter(Boolean))).toEqual([...TEN.slice(0, 4), 'guard', TEN[4], 'drain', ...TEN.slice(5, 7), 'frenzy', TEN[7], 'bloodLink', 'guillotine', 'bloodStar']); // the bar is full at 14: 镇魂斩 and 裂空波 stay in the skill page
    await page.evaluate((t) => { window.__game.bar([...t, null, null, null, null]); }, TEN);
    await expect.poll(() => page.evaluate(() => window.__game.state().bar.filter(Boolean))).toEqual(TEN);
    // a boss-size post in focus, so the boss bar is drawn; the game frozen so nothing moves
    await page.evaluate(() => { const E = window.__game; E.dojo.set({ post: { size: 'boss' } }); E.game.focus = E.ents.find((e: { kind: string }) => e.kind === 'post'); });
    await expect.poll(() => page.evaluate(() => !!window.__game.bossBar)).toBe(true);
    await page.evaluate(() => { window.__game.game.frozen = true; });

    // two pages of 7 (BACKLOG 84): page 1 is A S D F G H Ctrl, page 2 Q W E R T Y Alt; empty slots are not drawn
    const P1 = TEN.slice(0, 6), P2 = TEN.slice(6);
    const skills = await rects(page, '#btns .b[data-k]');
    expect(skills.map((b) => b.k)).toEqual(P1);
    // names: the first two characters of the skills; the small label is the slot's key
    expect(skills.slice(4).map((b) => b.text)).toEqual(['裂骨', '冰魂']);
    expect(await page.evaluate(() => [...document.querySelectorAll('#btns .b[data-k] small')].map((e) => e.textContent))).toEqual(['A', 'S', 'D', 'F', 'G', 'H']);
    const joy = (await page.evaluate(() => { const r = document.getElementById('joyBase')!.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
    const bar: Rect = await page.evaluate(() => window.__game.bossBar);
    const tools = await rects(page, '#tools button, #dkToggle');
    expect(tools.length, 'the menu and the 修炼场 buttons are there').toBeGreaterThan(0);
    const clear = async (): Promise<void> => {
      const all = await rects(page, '#btns .b');
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(circlesMeet(all[i], all[j]), `${all[i].k} and ${all[j].k} overlap`).toBe(false);
      for (const b of all) {
        expect(b.x, `${b.k} on screen`).toBeGreaterThanOrEqual(0); expect(b.y, `${b.k} on screen`).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w, `${b.k} on screen`).toBeLessThanOrEqual(vp.width); expect(b.y + b.h, `${b.k} on screen`).toBeLessThanOrEqual(vp.height);
        expect(overlap(b, joy), `${b.k} clear of the joystick`).toBe(false);
        expect(overlap(b, bar), `${b.k} clear of the boss bar`).toBe(false);
        for (const t of tools) expect(overlap(b, t), `${b.k} clear of ${t.k}`).toBe(false);
      }
    };
    // every one of the 7 places filled (the Ctrl slot too), so all of them are checked
    await page.evaluate(() => { const b = window.__game.bar(); b[12] = 'rift'; b[9] = null; window.__game.bar(b); });
    await expect.poll(() => rects(page, '#btns .b[data-k]').then((r) => r.length)).toBe(7);
    await clear();
    await page.screenshot({ path: `${SHOTS}/${tag}_branch_pad.png` });
    // 翻页: the second page
    await page.evaluate(() => { const b = window.__game.bar(); b[9] = 'rift'; b[12] = null; b[10] = 'spin'; b[11] = 'arc'; b[13] = 'rise'; b[0] = null; b[2] = null; b[3] = null; window.__game.bar(b); });
    await page.locator('#bFlip').tap();
    await expect.poll(() => rects(page, '#btns .b[data-k]').then((r) => r.map((b) => b.k))).toEqual([...P2, 'spin', 'arc', 'rise']);
    expect(await page.evaluate(() => [...document.querySelectorAll('#btns .b[data-k] small')].map((e) => e.textContent))).toEqual(['Q', 'W', 'E', 'R', 'T', 'Y', 'Alt']);
    await clear();
    await page.screenshot({ path: `${SHOTS}/${tag}_branch_pad2.png` });
    await page.locator('#bFlip').tap();
    await expect.poll(() => rects(page, '#btns .b[data-k]').then((r) => r.map((b) => b.k))).toEqual(['meteor', 'cleave', 'iceCircle']);

    // a real tap on 裂骨斩's button casts it
    await page.evaluate(() => { window.__game.game.frozen = false; });
    const q = (await rects(page, '#btns .b[data-k]')).find((b) => b.k === 'cleave')!;
    await page.touchscreen.tap(q.x + q.w / 2, q.y + q.h / 2);
    await expect.poll(() => page.evaluate(() => window.__game.stats().moves.cleave?.uses ?? 0)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('d: the HUD writes the branch next to the name; T casts what sits in its slot, Shift+T opens the tuning panel', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop);
  const errors = collectErrors(page, 'd ');
  await openGame(page);
  await openDojo(page, '?dev&dojo&learn=all&branch=saint');
  await expect.poll(() => page.evaluate(() => window.__game.state().skills)).toContain('rift');
  // BACKLOG 83: T is only a skill key (Q48's rule is gone): an empty T slot does nothing, 裂空波 put there casts
  // (学会全部技能 fills T since 格挡 came onto the bar, BACKLOG 112: empty it first)
  await page.evaluate(() => { const b = window.__game.bar(); b[10] = null; window.__game.bar(b); });
  await page.keyboard.press('KeyT'); await page.waitForTimeout(150);
  await expect(page.locator('#tune')).toBeHidden();
  expect(await page.evaluate(() => window.__game.hero.mkey)).toBeNull();
  await page.evaluate(() => { const b = window.__game.bar(); b[10] = 'rift'; b[b.indexOf('rift')] = null; window.__game.bar(b.map((k: string | null, i: number) => (i === 10 ? 'rift' : k))); });
  await page.keyboard.press('KeyT');
  await expect.poll(() => page.evaluate(() => window.__game.stats().moves.rift?.uses ?? 0)).toBeGreaterThan(0);
  await expect(page.locator('#tune')).toBeHidden();
  await page.keyboard.press('Shift+KeyT');
  await expect(page.locator('#tune')).toBeVisible();
  await page.keyboard.press('Shift+KeyT');
  await expect(page.locator('#tune')).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/d_branch_hud.png` });
  // 没转职 from the panel: no master's skills, only the basic ones the levels teach (BACKLOG 85); T still does not open the tuning panel
  await page.selectOption('#dkBranch', '');
  await expect.poll(() => page.evaluate(() => window.__game.state().skills)).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'iceCircle', 'draw', 'drain', 'fireCircle', 'slash', 'guard']); // 夺血, 炎魂阵, 剑气斩 have an effect since BACKLOG 86–88; 格挡 (BACKLOG 112)
  await page.keyboard.press('KeyT'); await page.waitForTimeout(150);
  await expect(page.locator('#tune')).toBeHidden();
  expect(errors).toEqual([]);
});
