import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, fastFights, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 189 (SPEC M7 验收·存档): the saves the game really stored at the end of each milestone (tests/fixtures/saves/) open in
// the browser: 继续 leads to 落星镇. And the title's last line when the storage cannot be read, is a newer game's, or refuses.
const DIR = 'tests/fixtures/saves', FILES = ['M1', 'M2', 'M3', 'M3.5', 'M3.6', 'M4', 'M5', 'M5.5', 'M6', 'v1', 'v2', 'v3', 'v4', 'v19', 'v20', 'v22', 'v23', 'v37', 'v39', 'v40', 'v54', 'v57'];
const ROSTER = 'ember-trial-roster', get = (page: Page, k: string) => page.evaluate((x) => localStorage.getItem(x), k);
const put = async (page: Page, all: Record<string, string>) => { await page.goto('./'); await page.evaluate((a) => { localStorage.clear(); for (const k in a) localStorage.setItem(k, a[k]); }, all); };

test('the nine milestones\' saves: 继续 leads to 落星镇, the original text is kept', async ({ page }) => {
  const errors = collectErrors(page);
  for (const f of FILES) {
    const { storage } = JSON.parse(fs.readFileSync(`${DIR}/${f}.json`, 'utf8')) as { storage: Record<string, string> };
    await put(page, storage); await openGame(page);
    await expect(page.locator('#tNote'), f).toBeHidden();
    await page.click('#tCont'); await expect(page.locator('#ovTown'), f).toHaveClass(/show/);
    await page.evaluate(() => window.__game.addGold(1)); // something to store
    expect(JSON.parse((await get(page, ROSTER))!).v, f).toBe(75);
    // (4 → 19 were light steps, 19 → 20 is not: every one of them keeps its text, SPEC M8 5.; from 20 on they are light again: v20's, v22's, v23's, v37's, v39's, v40's, v54's and v57's own are not kept)
    if (f === 'v20' || f === 'v22' || f === 'v23' || f === 'v37' || f === 'v39' || f === 'v40' || f === 'v54' || f === 'v57') expect(await get(page, `${ROSTER}-${f}`), f).toBeNull(); else if (storage[ROSTER]) expect(await get(page, `${ROSTER}-v${JSON.parse(storage[ROSTER]).v ?? 0}`), f).toBe(storage[ROSTER]); else expect(await get(page, 'ember-trial-save'), f).toBe(storage['ember-trial-save']);
  }
  expect(errors).toEqual([]);
});

// SPEC M7 验收·总测试 (BACKLOG 199): and it plays on. (All the way to an ending: `npm run whole`.)
test('the M1 save goes on: a dungeon to its result, its spoils and exp kept through a reload', async ({ page }) => {
  const errors = collectErrors(page), { storage } = JSON.parse(fs.readFileSync(`${DIR}/M1.json`, 'utf8')) as { storage: Record<string, string> };
  await put(page, storage); await openGame(page); await fastFights(page); await page.evaluate(() => window.__game.seed(199)); await page.click('#tCont');
  const all = () => page.evaluate(() => { const s = window.__game.save; return { lv: s.lv as number, exp: s.exp as number, gold: s.gold as number, bag: s.bag.length as number, cleared: s.cleared as number }; }), was = await all();
  await departTo(page, 2); await page.evaluate(() => window.__game.auto(true, { style: 'fast' }));
  await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 200_000 }); await page.evaluate(() => window.__game.auto(false));
  const now = await all(); expect(now.gold).toBeGreaterThan(was.gold); expect(now.bag).toBeGreaterThan(was.bag); expect(now.lv * 1e6 + now.exp).toBeGreaterThan(was.lv * 1e6 + was.exp); expect(now.cleared).toBeGreaterThanOrEqual(was.cleared);
  await openGame(page); await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await all()).toEqual(now);
  expect(errors).toEqual([]);
});

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: the title says when the save cannot be read, is a newer game's, or cannot be stored`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page), line = page.locator('#tNote'), cont = page.locator('#tCont'), make = page.locator('#tNew');
    /** The line is there, whole on the screen, under everything else on the title. */
    const says = async (text: string, shot: string) => {
      await expect(line).toHaveText(text); await expect(line).toBeVisible();
      const r = (await line.boundingBox())!; expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(vp.width); expect(r.y + r.height).toBeLessThanOrEqual(vp.height);
      for (const o of await page.locator('#ovTitle .row, #ovTitle .note').all()) if (await o.isVisible()) { const q = (await o.boundingBox())!; expect(q.y + q.height).toBeLessThanOrEqual(r.y + 1); }
      await page.screenshot({ path: `${SHOTS}/${tag}_189_${shot}.png` });
    };

    // unreadable: kept, said once; a new game can start
    const bad = '{"slots":[{"name":"阿'; await put(page, { [ROSTER]: bad }); await openGame(page);
    await says('存档读不出来，原来的还留着。导出过存档的话，去「选择角色」里导入。', 'bad'); expect(await get(page, ROSTER + '-bad')).toBe(bad);
    await expect(cont).toBeHidden(); await expect(make).toBeEnabled();
    await press(page, '#tNew', mobile); await press(page, '#ovRoster button[data-act="title"]', mobile); await expect(line).toBeHidden();
    await openGame(page); await expect(line).toBeHidden(); expect(await get(page, ROSTER + '-bad')).toBe(bad);

    // a newer game's: both buttons greyed, no way in, not a byte written
    const newer = JSON.stringify({ v: 99, slots: [{ name: '后来的人', started: true }], last: 0 }); await put(page, { [ROSTER]: newer }); await openGame(page);
    await says('这份存档是新版本存的，先更新游戏。', 'newer');
    for (const b of [cont, make]) { await expect(b).toBeVisible(); await expect(b).toBeDisabled(); }
    if (!mobile) { await page.keyboard.press('Enter'); await page.keyboard.press('Space'); }
    await press(page, '#ovTitle button[data-act="settings"]', mobile); await page.evaluate(() => (document.querySelector('[data-act="mute"]') as HTMLElement).click()); await press(page, '#ovSettings button[data-act="back"]', mobile);
    await expect(page.locator('#ovTitle')).toHaveClass(/show/); expect(await get(page, ROSTER)).toBe(newer);

    // storage that refuses: said, and the game can still be played
    await page.evaluate(() => { localStorage.clear(); });
    await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('no', 'QuotaExceededError'); }; });
    await openGame(page); await says('这里存不了档，关掉就没了。', 'blocked');
    await press(page, '#tNew', mobile); await expect(page.locator('#ovRoster')).toHaveClass(/show/);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
