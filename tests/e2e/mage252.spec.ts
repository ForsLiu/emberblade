import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 252: a 魔法师 made an 元素师 at 落星镇's 转职 (?dev); then in the 修炼场, by real keys: 冰锥 down a row, a 火球 sets the whole row off (连锁), 雷击 on
// what burns and on what is cold; the 飞弹 take each colour. Pictures of the marks, each reaction, the chain, the HUD's dots and the words.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const reacts = (page: Page): Promise<{ steam: number; shatter: number; overload: number }> => page.evaluate(() => window.__game.stats().branch.reacts);
const stand = (page: Page, x: number, y: number): Promise<void> => page.evaluate(([X, Y]) => { const G = window.__game, h = G.hero; h.x = X; h.y = Y; h.face = 1; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }, [x, y]);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 'r', 'p', `return ${src}`) as (g: E, h: E, r: E, p: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state().react, (k: string) => G.projs.find((q: E) => q.k === k))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/252_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 转职 to 元素师 in 落星镇 (?dev): one card and 没转职', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), go = (sel: string) => press(page, sel, false);
  await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="mage"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
  await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true); await openGame(page, '?dev'); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await go('#ovTown button[data-act="change"]');
  await expect(page.locator('#chCards .pcard')).toHaveCount(4); /* and 召唤师, 奇术师 (BACKLOG 253, 254) */ await expect(page.locator('#chCards')).toContainText('留下一种印，换一种法术引爆'); await expect(page.locator('#chCards')).toContainText('伊莎贝拉'); await page.screenshot({ path: `${SHOTS}/252_d_change.png` });
  await go('#chCards [data-change="element"]'); await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('element'); expect(errors).toEqual([]); await ctx.close();
});

test('d: a row iced by 冰锥, a 火球 on it: one after the other they go off; 雷击, 冻裂, 过载', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '元素师' });
  const mid = await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x - 40, y: p.y }; for (let i = 0; i < 4; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + i * 38; e.post.hy = e.y = at.y + [0, 6, -6, 5, -4][i]; }); return at; });
  const key = async (k: string): Promise<void> => { const code = await page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k); await idle(page); await page.keyboard.press(code); };
  const posts = (f: string): Promise<number> => page.evaluate((s) => window.__game.ents.filter((q: E) => q.kind === 'post' && q.fx?.[s]).length, f);
  await page.click('#dkToggle'); await idle(page); await stand(page, mid.x - 60, mid.y); await shot(page, `h.state === 'idle'`, 'idle');
  // ice down the row
  await key('icicle'); await expect.poll(() => posts('slow')).toBe(5); await expect.poll(() => page.evaluate(() => window.__game.state().react.dye)).toBe('ice'); expect(await reacts(page)).toEqual({ steam: 0, shatter: 0, overload: 0 }); await shot(page, `h.state === 'idle' && r.dye === 'ice'`, 'iced');
  // fire on it: the chain
  await key('fireball'); await shot(page, `r.pops.length >= 2 && r.hops > 0`, 'chain'); await shot(page, `r.clouds === 5 && r.pops.every((q) => q.t > 0.3)`, 'steam'); expect(await reacts(page)).toEqual({ steam: 5, shatter: 0, overload: 0 }); expect(await page.evaluate(() => window.__game.stats().branch.chains)).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__game.state().react.clouds)).toBe(0); await stand(page, mid.x - 60, mid.y); await expect.poll(() => page.evaluate(() => window.__game.ents.some((q: E) => q.fx?.burn))).toBe(false);
  // 飞弹 only mark; a 雷击 on what they lit
  await page.keyboard.press('KeyX'); await shot(page, `p('bolt') && p('bolt').t > 0.08 && p('bolt').mark === 'fire'`, 'bolt'); await expect.poll(() => posts('burn')).toBe(1); expect((await reacts(page)).overload).toBe(0); expect((await reacts(page)).steam).toBe(5);
  await key('strike'); await shot(page, `h.mkey === 'strike' && h.mt > 0.125`, 'strike'); await shot(page, `r.pops.some((q) => q.k === 'overload' && q.t > 0.07)`, 'overload'); await expect.poll(async () => (await reacts(page)).overload).toBeGreaterThan(0); await idle(page); await shot(page, `h.state === 'idle' && E.ents.some((q) => q.fx?.shock)`, 'shock');
  // ice on the thunder
  await stand(page, mid.x - 60, mid.y); await key('icicle'); await shot(page, `r.pops.some((q) => q.k === 'shatter' && q.t > 0.06)`, 'shatter'); expect((await reacts(page)).shatter).toBeGreaterThan(1);
  await page.mouse.move(0, 0); const at = await page.evaluate(() => { const G = window.__game, c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left + 125 * c.width / 480, y: c.top + 35.5 * c.height / 270, dye: G.state().react.dye }; }); expect(at.dye).toBe('ice');
  await page.mouse.move(at.x, at.y); await expect(page.locator('#skillTip')).toContainText('现在带的是减速。'); await page.screenshot({ path: `${SHOTS}/252_d_dye.png` });
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="strike"] .tipName'); await expect(page.locator('#skillTip')).toContainText('留下感电，能引爆灼烧和减速。'); await page.screenshot({ path: `${SHOTS}/252_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});
