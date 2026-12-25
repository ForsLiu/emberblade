import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 226 (SPEC M8 验收·公会仓库): 公会仓库 on the three screens and by gamepad, from a real save with a second character of the other
// class: put in, still there after a reload, taken out by the other one; and two pages of one browser.
type E = any;
const KEY = 'ember-trial-roster', V19 = JSON.parse((JSON.parse(fs.readFileSync('tests/fixtures/saves/v19.json', 'utf8')) as { storage: Record<string, string> }).storage[KEY]) as E;
const EQ = JSON.parse(fs.readFileSync('data/equipment.json', 'utf8')) as { name: string; slot: string; lv: number; tier: number; cls?: string; branch?: string }[];
const GUN = EQ.findIndex((q) => q.cls === 'gunner' && q.lv === 40), TOP = EQ.findIndex((q) => q.slot === 'top' && q.lv === 40 && !q.branch), RING = EQ.findIndex((q) => q.slot === 'ring' && q.lv === 5);
const piece = (id: number, o = {}) => ({ id, lv: 0, fails: 0, new: false, lock: false, ...o });
/** The 枪手 of version 19 with three more pieces (one locked), and a young 剑士 beside. */
const ROSTER = (() => {
  const g = V19.slots[0], sw = { gold: 5, bag: [piece(0)], worn: { weapon: 0 }, name: '阿剑', cls: 'swordsman', branch: null, lv: 8, exp: 0, cleared: 2, started: true };
  return { ...V19, slots: [{ ...g, name: '小铳', bag: [...g.bag, piece(GUN, { lv: 4, fails: 2 }), piece(TOP), piece(RING, { lock: true })] }, sw, null, null, null, null], at: [2, 1, 0, 0, 0, 0], last: 0 };
})();
const N = ROSTER.slots[0].bag.length, [gunAt, topAt, ringAt] = [N - 3, N - 2, N - 1];
const stored = (page: Page): Promise<E> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY);
const start = async (page: Page): Promise<void> => { await page.goto('./'); await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [KEY, JSON.stringify(ROSTER)]); await openGame(page); };

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: in by one, out by the other`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }).then(async (c) => ({ ctx: c, page: await c.newPage() }));
    const errors = collectErrors(page, `${tag} `), go = (s: string) => press(page, s, tap), pic = (n: string) => page.screenshot({ path: `${SHOTS}/226_${tag}_${n}.png` });
    const whole = async (...sels: string[]) => { for (const s of sels) { const r = (await page.locator(s).boundingBox())!; expect(r.x, s).toBeGreaterThanOrEqual(0); expect(r.y, s).toBeGreaterThanOrEqual(0); expect(r.x + r.width, s).toBeLessThanOrEqual(vp.width); expect(r.y + r.height, s).toBeLessThanOrEqual(vp.height); } };
    await start(page); await go('#tCont'); await expect(page.locator('#bStash')).toHaveText('仓库'); await pic('town'); await go('#bStash');
    await expect(page.locator('#ovStash')).toHaveClass(/show/); await expect(page.locator('#stashTitle')).toHaveText('公会仓库'); await expect(page.locator('#stashLine')).toHaveText('放进来的，谁都能取。我记着账。'); await expect(page.locator('#stashNote')).toHaveText('穿着的、上锁的放不进去。');
    await whole('#stashTitle', '#stashNote', '#stashBag', '#stashFilter', '#ovStash [data-act="town"]');
    expect((await page.locator('#stashBag').boundingBox())!.height).toBeGreaterThan(tag === 'l' ? 90 : 200); // room for two rows and a bit at the least
    await expect(page.locator(`[data-put="${ringAt}"]`)).toBeDisabled(); await expect(page.locator(`[data-put="${ROSTER.slots[0].worn.weapon}"]`)).toBeDisabled(); await pic('put');
    // the higher index first: the ones under it keep their numbers
    await go(`[data-put="${topAt}"]`); await go(`[data-put="${gunAt}"]`); expect((await stored(page)).stash).toEqual([piece(TOP), piece(GUN, { lv: 4, fails: 2 })]); expect((await stored(page)).slots[0].bag).toHaveLength(N - 2);
    if (tag === 'p') { await expect(page.locator('#stashList')).toBeHidden(); await go('#stashTabTake'); await expect(page.locator('#stashBag')).toBeHidden(); }
    await expect(page.locator('#stashList [data-take]')).toHaveCount(2); await pic('in');
    await go('#ovStash [data-act="town"]'); await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // after a reload, the 剑士: the top comes out (too high to wear), the gun does not
    await openGame(page); await go('#tNew'); await go('#rsCards [data-slot="1"]'); await go('#bStash'); if (tag === 'p') await go('#stashTabTake');
    await expect(page.locator('#stashList')).toContainText('枪手用的，拿不起来。'); await expect(page.locator('[data-take="1"]')).toBeDisabled(); await expect(page.locator('#stashList .need')).toHaveText('需要 Lv 40'); await pic('take');
    await go('[data-take="0"]'); let r = await stored(page); expect(r.stash).toEqual([piece(GUN, { lv: 4, fails: 2 })]); expect(r.slots[1].bag.at(-1)).toEqual(piece(TOP)); expect(r.slots[0].bag).toHaveLength(N - 2);
    await page.selectOption('#stashFilter', 'top'); await expect(page.locator('#stashList')).toHaveText('还没有。'); await go('#ovStash [data-act="town"]');

    // both characters deleted: it stays
    await go('#ovTown button[data-act="title"]'); await go('#tNew');
    for (const i of [0, 1]) { await go(`[data-del="${i}"]`); await go('#cfYes'); }
    r = await stored(page); expect(r.slots.filter(Boolean)).toEqual([]); expect(r.stash).toEqual([piece(GUN, { lv: 4, fails: 2 })]);
    await expect(page.locator('#otherPage')).toBeHidden(); expect(errors).toEqual([]); await ctx.close();
  });

  test(`${tag}: two pages: the one left behind stores nothing more, and says so`, async ({ browser }) => {
    const { ctx, page: a } = tap ? await newMobilePage(browser, vp) : await browser.newContext({ viewport: vp }).then(async (c) => ({ ctx: c, page: await c.newPage() }));
    const errors = collectErrors(a, `${tag} `); await start(a); await press(a, '#tCont', tap); await expect(a.locator('#ovTown')).toHaveClass(/show/);
    const b = await ctx.newPage(); errors.push(...collectErrors(b, `${tag} b `)); await openGame(b); await press(b, '#tCont', tap); await press(b, '#bStash', tap); await press(b, `[data-put="${topAt}"]`, tap); await expect(b.locator('#otherPage')).toBeHidden();
    const theirs = await a.evaluate((k) => localStorage.getItem(k), KEY);
    await a.bringToFront(); await press(a, '#bStash', tap); await press(a, `[data-put="${gunAt}"]`, tap);
    await expect(a.locator('#otherPage')).toHaveText('别的页面刚存过档，这一页不再存。重新打开页面，接着玩。'); await expect(a.locator('#stashNote')).toContainText('别的页面刚存过档'); await expect(a.locator(`[data-put="${N - 1}"]`)).toHaveCount(1); await a.screenshot({ path: `${SHOTS}/226_${tag}_other.png` });
    await press(a, '#ovStash [data-act="town"]', tap); await press(a, '#ovTown button[data-act="title"]', tap); await expect(a.locator('#tNote')).toContainText('这一页不再存'); await a.screenshot({ path: `${SHOTS}/226_${tag}_otherTitle.png` });
    expect(await a.evaluate((k) => localStorage.getItem(k), KEY)).toBe(theirs);
    await openGame(a); await expect(a.locator('#tNote')).toBeHidden(); await press(a, '#tCont', tap); await press(a, '#bStash', tap); await press(a, `[data-put="${gunAt}"]`, tap); expect((await stored(a)).stash).toHaveLength(2); await expect(a.locator('#otherPage')).toBeHidden();
    expect(errors).toEqual([]); await ctx.close();
  });
}

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: said in a fight it stands under the bars, and goes by itself`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await browser.newContext({ viewport: vp }).then(async (c) => ({ ctx: c, page: await c.newPage() }));
    await start(page); await press(page, '#tCont', tap); await departTo(page, 0, tap); await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); }); await page.waitForTimeout(600);
    await page.evaluate((k) => { const r = JSON.parse(localStorage.getItem(k)!); r.rev++; localStorage.setItem(k, JSON.stringify(r)); window.__game.addGold(1); }, KEY); // (another page stored)
    await expect(page.locator('#otherPage')).toBeVisible(); await page.screenshot({ path: `${SHOTS}/226_${tag}_fight.png` });
    const r = (await page.locator('#otherPage').boundingBox())!; expect(r.y).toBeGreaterThanOrEqual(80); expect(r.y + r.height).toBeLessThan(vp.height * 0.4);
    await expect(page.locator('#otherPage')).toBeHidden({ timeout: 14_000 }); await ctx.close();
  });
}

test('by gamepad: in, across to the other list, out, and back', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const pad = { id: 'made up', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), timestamp: 0 };
    (window as any).__pad = pad; navigator.getGamepads = () => [pad as any];
  });
  await start(page); await page.click('#tCont'); await page.click('#bStash');
  const tap = async (b: number) => { for (const v of [true, false]) { await page.evaluate(([i, p]) => Object.assign((window as any).__pad.buttons[i as number], { pressed: p, value: p ? 1 : 0 }), [b, v] as const); await page.waitForTimeout(80); } };
  const at = () => page.evaluate(() => { const f = document.querySelector<HTMLElement>('.padfocus'); return f ? (f.dataset.put !== undefined ? 'put' : f.dataset.take !== undefined ? 'take' : f.id || f.dataset.sort || f.dataset.act) : null; });
  await tap(13); expect(await at()).toBe('put'); await tap(0); await expect.poll(async () => (await stored(page)).stash.length).toBe(1); expect(await at()).toBe('put');
  await tap(0); await expect.poll(async () => (await stored(page)).stash.length).toBe(2);
  for (let i = 0; i < 6 && (await at()) !== 'take'; i++) await tap(15);
  expect(await at()).toBe('take'); await page.screenshot({ path: `${SHOTS}/226_pad.png` }); await tap(0); await expect.poll(async () => (await stored(page)).stash.length).toBe(1); expect(await at()).toBe('take');
  await tap(1); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(errors).toEqual([]);
});
