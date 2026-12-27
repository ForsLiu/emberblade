import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 249: 引星, 扫光 (up the room while it shines), 引力井 and 空间切割 by the 魔法师 in the 修炼场, by real keys on real posts; their info.
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((s) => window.__game.stats().moves[s]?.dmg ?? 0, k);
/** The posts back home and whole, the hero `gap` px off the middle one, facing it, nothing on cooldown. */
const stand = (page: Page, x: number, y: number): Promise<void> => page.evaluate(([X, Y]) => { const E = window.__game, h = E.hero; h.x = X; h.y = Y; h.face = 1; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }, [x, y]);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'p', `return ${src}`) as (E: any, h: any, p: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, (k: string) => E.projs.find((q: any) => q.k === k))) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/249_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 引星, 扫光, 引力井, 空间切割 on a row of posts, by real keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '魔法师' });
  // three small posts about the first one's place, one of them off the row
  const mid = await page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'); return { x: p.x, y: p.y, bar: E.bar() as (string | null)[] }; });
  expect(mid.bar.slice(0, 7)).toEqual(['guard', 'gust', 'blink', 'starcall', 'ray', 'gravity', 'slit']); // F, G, H, Q
  await page.evaluate(({ x, y }) => { const E = window.__game; E.dojo.clearPosts(); for (const [dx, dy] of [[-50, -14], [0, 0], [55, 14]]) { E.dojo.addPost({ size: 'mob', juggle: true }); const e = E.ents.filter((q: any) => q.kind === 'post').at(-1); e.post.hx = e.x = x + dx; e.post.hy = e.y = y + dy; } }, mid);
  await page.click('#dkToggle'); await idle(page);
  await stand(page, mid.x - 140, mid.y); await page.keyboard.press('KeyF'); await shot(page, `p('star') && p('star').t > 0.36`, 'star'); await shot(page, `!p('star') && E.stats().moves.starcall.dmg > 0`, 'starhit'); await idle(page); await page.waitForTimeout(900);
  await stand(page, mid.x - 150, mid.y + 18); await page.keyboard.press('KeyG'); await shot(page, `h.mkey === 'ray' && h.mt > 0.3`, 'ray'); const y0 = await page.evaluate(() => window.__game.hero.y); await page.keyboard.down('ArrowUp'); await shot(page, `h.mkey === 'ray' && h.mt > 0.75`, 'raymove'); await page.keyboard.up('ArrowUp'); expect(await page.evaluate(() => window.__game.hero.y)).toBeLessThan(y0 - 10); await idle(page); expect(await dmg(page, 'ray')).toBeGreaterThan(0); await page.waitForTimeout(900);
  await stand(page, mid.x - 140, mid.y); await page.keyboard.press('KeyH'); await shot(page, `p('pit') && p('pit').t > 0.22`, 'pit'); await shot(page, `p('pit') && p('pit').t > 1.2`, 'heap'); await shot(page, `!p('pit')`, 'shut'); expect(await dmg(page, 'gravity')).toBeGreaterThan(0); await idle(page); await page.waitForTimeout(900);
  await stand(page, mid.x - 120, mid.y); await page.keyboard.press('KeyQ'); await shot(page, `p('slit') && p('slit').t > 0.15`, 'line'); await shot(page, `p('slit') && p('slit').split && p('slit').t > 0.36`, 'split'); expect(await dmg(page, 'slit')).toBeGreaterThan(0); await idle(page);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await expect(page.locator('#skList .skGroup')).toHaveText(['通用', '奇术师']);
  for (const [k, text] of [['starcall', '前面有敌人，就砸在人最多的地方。'], ['ray', '照着的时候，能用↑/↓挪。'], ['gravity', '精英只吸一半，首领吸不动。'], ['slit', '线上的敌人一起挨。']]) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(text); }
  await page.screenshot({ path: `${SHOTS}/249_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});
