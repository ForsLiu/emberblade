import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 254: a 魔法师 made an 奇术师 at 落星镇's 转职 (?dev); then in the 修炼场, by real keys: a well and the cut into it, off to one side, and two seconds later his 旧我 do both
// again; 时停, blows into the book, the key again and it is settled. Pictures of him, of the 旧我 waiting and striking, of the held, the sum, the settling; the HUD's clock; the words.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 's', 'b', `return ${src}`) as (g: E, h: E, s: E, b: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state(), G.stats().branch)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/254_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** Waits frame by frame until `f` holds. */
const when = (page: Page, f: string): Promise<void> => page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('h', 's', `return ${src}`) as (h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { if (ok(window.__game.hero, window.__game.state())) done(); else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);

test('d: 转职 to 奇术师 in 落星镇 (?dev)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), go = (sel: string) => press(page, sel, false);
  await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="mage"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
  await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true); await openGame(page, '?dev'); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await go('#ovTown button[data-act="change"]');
  await expect(page.locator('#chCards .pcard')).toHaveCount(4); await expect(page.locator('#chCards')).toContainText('过去的你，两秒后再放一遍'); await expect(page.locator('#chCards')).toContainText('赛勒斯'); await page.screenshot({ path: `${SHOTS}/254_d_change.png` });
  await go('#chCards [data-change="chrono"]'); await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('chrono'); expect(errors).toEqual([]); await ctx.close();
});

test('d: a well and a cut done again by his 旧我, then 时停, a book and its settling', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '奇术师' });
  const mid = await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x, y: p.y }; for (let i = 0; i < 2; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + (i - 1) * 34; e.post.hy = e.y = at.y + [0, 8, -8][i]; }); return at; });
  const key = async (k: string): Promise<void> => { const code = await page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k); await page.keyboard.press(code); };
  const ready = (x: number, y: number): Promise<void> => page.evaluate(([X, Y]) => { const G = window.__game, h = G.hero; h.x = X; h.y = Y; h.face = 1; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }, [x, y]);
  await page.click('#dkToggle'); await idle(page); await ready(mid.x - 120, mid.y); await shot(page, `h.state === 'idle'`, 'idle');
  await key('gravity'); await shot(page, `h.mkey === 'gravity' && h.mt > 0.2`, 'well'); await when(page, `h.state === 'idle'`); await key('slit'); await when(page, `s.pasts.length === 2 && h.state === 'idle'`); // (the first is gone after 2 s: no polls that come seconds apart on a slow machine)
  await page.keyboard.down('ArrowDown'); await page.waitForTimeout(450); await page.keyboard.up('ArrowDown'); await shot(page, `s.pasts.length === 2 && s.pasts[0].left > 0.1`, 'wait');
  await shot(page, `s.pasts.some((q) => q.key === 'gravity' && q.left < -0.05)`, 'again'); await shot(page, `s.pasts.some((q) => q.key === 'slit' && q.left < -0.32)`, 'cut'); await expect.poll(() => page.evaluate(() => window.__game.stats().branch.echoes)).toBe(2);
  expect(await page.evaluate(() => (Object.values(window.__game.stats().moves as Record<string, { dmg: number; name: string }>)).find((q) => q.name === '旧我')!.dmg)).toBeGreaterThan(0);
  // 时停
  await idle(page); await page.waitForTimeout(500); await ready(mid.x - 70, mid.y); await key('halt'); await shot(page, `h.mkey === 'halt' && h.mt > 0.13`, 'halt'); await key('gust'); await shot(page, `s.books.some((q) => q.sum > 0 && q.stop > 0) && h.mt > 0.2`, 'held'); await idle(page);
  await page.keyboard.press('KeyX'); await shot(page, `s.books.length === 3 && s.books.filter((q) => q.sum > 0).length > 1 && h.state === 'idle'`, 'book');
  const at = await page.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, k: c.width / 480, v: c.height / 270 }; }), n = await page.evaluate(() => window.__game.stats().branch.settles);
  await page.evaluate(() => { window.__game.game.frozen = true; }); await page.mouse.move(at.x + 121 * at.k, at.y + 35.5 * at.v); await expect(page.locator('#skillTip')).toContainText('再按一次时停，马上结账。'); await page.screenshot({ path: `${SHOTS}/254_d_status.png` }); await page.mouse.move(at.x + 240 * at.k, at.y + 100 * at.v); await page.evaluate(() => { window.__game.game.frozen = false; });
  await key('halt'); await shot(page, `b.settles > ${n}`, 'settle'); expect(await page.evaluate(() => window.__game.state().books)).toEqual([]); await idle(page);
  // the others, on the run
  await ready(mid.x - 100, mid.y); await key('gust'); await idle(page); await shot(page, `s.pasts.some((q) => q.left < -0.06 && q.left > -0.3)`, 'gust'); await key('ray'); await expect.poll(() => page.evaluate(() => window.__game.hero.mkey)).toBeNull(); await page.keyboard.down('ArrowDown'); await page.waitForTimeout(200); await page.keyboard.up('ArrowDown'); await shot(page, `s.pasts.some((q) => q.key === 'ray' && q.left < -0.3)`, 'ray');
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(60); await page.keyboard.up('ArrowLeft'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(280); await shot(page, `h.state === 'run'`, 'run'); await page.keyboard.up('ArrowLeft'); await idle(page);
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="halt"] .tipName'); await expect(page.locator('#skillTip')).toContainText('记 3 秒，结账时多掉 75%。'); await page.screenshot({ path: `${SHOTS}/254_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});
