import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 253: a 魔法师 made a 召唤师 at 落星镇's 转职 (?dev); then in the 修炼场, by real keys: two 火蜥蜴 called, half a turn round three posts with the line over them, a 替身
// that breaks off a post winding up. Pictures of the line at rest, sweeping, dark, drawn tight; the HUD's MP bar and little 精灵; the words.
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const branch = (page: Page): Promise<E> => page.evaluate(() => window.__game.stats().branch);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('E', 'h', 's', 'b', `return ${src}`) as (g: E, h: E, s: E, b: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state(), G.stats().branch)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/253_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 转职 to 召唤师 in 落星镇 (?dev)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), go = (sel: string) => press(page, sel, false);
  await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="mage"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
  await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true); await openGame(page, '?dev'); await go('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await go('#ovTown button[data-act="change"]');
  await expect(page.locator('#chCards .pcard')).toHaveCount(4); /* and 奇术师 (BACKLOG 254) */ await expect(page.locator('#chCards')).toContainText('和精灵拉起光线，从敌人堆里扫过去'); await expect(page.locator('#chCards')).toContainText('卢恩'); await page.screenshot({ path: `${SHOTS}/253_d_change.png` });
  await go('#chCards [data-change="summon"]'); await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('summon'); expect(errors).toEqual([]); await ctx.close();
});

test('d: two 火蜥蜴, round three posts with the line over them, then 替身 through one that winds up', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' }); await page.selectOption('#dkBranch', { label: '召唤师' });
  const mid = await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), at = { x: p.x, y: p.y }; for (let i = 0; i < 2; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((q: E) => q.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = at.x + (i - 1) * 34; e.post.hy = e.y = at.y + [0, 8, -8][i]; }); return at; });
  const key = async (k: string): Promise<void> => { const code = await page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k); await idle(page); await page.keyboard.press(code); };
  const ready = (x: number, y: number): Promise<void> => page.evaluate(([X, Y]) => { const G = window.__game, h = G.hero; h.x = X; h.y = Y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, [x, y]);
  await page.click('#dkToggle'); await idle(page); await ready(mid.x - 100, mid.y); await shot(page, `h.state === 'idle'`, 'idle');
  await key('salamander'); await shot(page, `h.mkey === 'salamander' && h.mt > 0.21`, 'call'); await idle(page); await ready(mid.x - 100, mid.y); await key('salamander'); await expect.poll(() => page.evaluate(() => window.__game.state().spirits.length)).toBe(2); await idle(page);
  expect(await page.evaluate(() => { const s = window.__game.state(); return [s.held, s.lines.length, s.lines[0].n, s.lines[0].half]; })).toEqual([0.3, 1, 2, 10]); expect(await page.evaluate(() => window.__game.state().hero.mpCap / window.__game.hero.maxMp)).toBeCloseTo(0.7, 2);
  // one 飞弹 and they are round the far side of the nearest; the line lies over it
  await page.keyboard.press('KeyX'); await shot(page, `b.lineHits >= 1 && s.lines[0].lit && s.spirits.every((q) => q.x > ${mid.x - 34})`, 'line'); await idle(page);
  // half a turn round them, running, a blow on the way
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(300); await page.keyboard.press('KeyX'); await page.keyboard.down('ArrowRight'); const n = (await branch(page)).sweepHits; await shot(page, `b.sweepHits > ${n}`, 'sweep'); await page.waitForTimeout(250); await page.keyboard.up('ArrowUp'); await page.keyboard.down('ArrowDown'); await page.waitForTimeout(350); await page.keyboard.up('ArrowRight'); await page.keyboard.up('ArrowDown');
  expect(await page.evaluate(() => Object.values((window.__game.stats().moves as Record<string, { dmg: number; name: string }>)).find((q) => q.name === '共鸣')!.dmg)).toBeGreaterThan(0); await idle(page);
  await shot(page, `s.lines.length && !s.lines[0].lit`, 'dark');
  // 替身 through a boss's post that winds up
  await page.evaluate(() => { const G = window.__game; G.ents.filter((q: E) => q.kind === 'post').forEach((q: E) => { q.remove = true; }); G.dojo.post({ size: 'boss' }); });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((q: E) => q.kind === 'post').length)).toBe(1); await ready(mid.x - 60, mid.y);
  await page.evaluate(([x, y]) => { const G = window.__game, p = G.ents.find((q: E) => q.kind === 'post'); p.post.hx = p.x = x; p.post.hy = p.y = y; p.post.act = true; }, [mid.x, mid.y]);
  await page.keyboard.press('KeyX'); await expect.poll(() => page.evaluate((x) => window.__game.state().spirits.every((q: E) => q.x > x), mid.x)).toBe(true); await idle(page);
  await page.evaluate(() => { const p = window.__game.ents.find((q: E) => q.kind === 'post'); p.state = 'wind'; p.st = 0; p.brkCd = 0; }); await key('trade'); await shot(page, `h.mkey === 'trade' && h.mt > 0.06`, 'trade0'); await shot(page, `b.trades === 1`, 'trade'); await idle(page); expect(await page.evaluate((x) => window.__game.hero.x > x, mid.x)).toBe(true);
  // the words
  for (let i = 0; i < 4; i++) { await ready(mid.x - 80, mid.y); await page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; }); await key(i % 2 ? 'salamander' : 'iceWolf'); await expect.poll(() => page.evaluate(() => window.__game.state().spirits.length)).toBe(3 + i); await idle(page); }
  await page.keyboard.press('KeyX'); await shot(page, `s.lines.length === 2 && s.lines.every((l) => l.lit) && b.lineHits > 0 && h.state === 'idle'`, 'six');
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(60); await page.keyboard.up('ArrowLeft'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(250); await shot(page, `true`, 'run'); await page.keyboard.up('ArrowLeft'); await idle(page);
  const at = await page.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left + 125 * c.width / 480, y: c.top + 35.5 * c.height / 270 }; });
  await page.mouse.move(at.x, at.y); await expect(page.locator('#skillTip')).toContainText('身边 6 只，占着 90% 的魔力。'); await page.screenshot({ path: `${SHOTS}/253_d_status.png` });
  await page.keyboard.press('KeyK'); await page.hover('#skList [data-row="trade"] .tipName'); await expect(page.locator('#skillTip')).toContainText('中间的线绷紧，算重击，能打断首领。'); await page.screenshot({ path: `${SHOTS}/253_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});
