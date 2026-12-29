import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 285: the 刺客's 蛇吻, 撒沙, 捕兽夹, 箭雨 in the 修炼场 by real keys: poison in a post, one that cannot turn while he goes round it, a post led over a trap, arrows down on a pack; their words.
const KEYS = { fang: 'KeyD', beartrap: 'KeyF', sand: 'KeyG', arrowRain: 'KeyH' } as const;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Stands him `gap` px off the first post's edge, facing it, with nothing on cooldown. */
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'p', `return ${src}`) as (E: any, h: any, p: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.ents.find((e: any) => e.kind === 'post'))) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/285_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const post = (page: Page): Promise<{ x: number; face: number; hx: number; fx: string[]; hp: number; hero: number }> => page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'); return { x: p.x, face: p.face, hx: p.post.hx, fx: Object.keys(p.fx ?? {}), hp: p.hp, hero: E.hero.x }; });

test('d: 刺客, 蛇吻, 撒沙, 捕兽夹, 箭雨 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(() => { const E = window.__game; E.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true } }); E.save.bar.splice(0, 7, 'sweep', 'smoke', 'fang', 'beartrap', 'sand', 'arrowRain', null); });
  // 蛇吻: out over the floor, the poison in it
  await stand(page, 60); await idle(page); await page.keyboard.press(KEYS.fang); await shot(page, `h.mkey === 'fang' && h.mt > 0.03`, 'fang1'); await shot(page, `h.mkey === 'fang' && h.mt > 0.13`, 'fang2'); await shot(page, `h.mkey === 'fang' && h.mt > 0.22`, 'fang3'); expect((await post(page)).fx).toContain('poison'); await idle(page);
  // 撒沙: he goes round it, and it goes on facing where he was
  await page.evaluate(() => { window.__game.ents.find((e: any) => e.kind === 'post').face = -1; }); await stand(page, 40); await page.keyboard.press(KEYS.sand); await shot(page, `h.mkey === 'sand' && h.mt > 0.03`, 'sand1'); await shot(page, `h.mkey === 'sand' && h.mt > 0.12`, 'sand2'); expect((await post(page)).fx).toContain('blind'); await idle(page);
  await page.keyboard.press('KeyG'); await page.keyboard.down('ArrowRight'); await page.keyboard.press('KeyC'); await expect.poll(async () => { const p = await post(page); return p.hero > p.x; }).toBe(true); await page.keyboard.up('ArrowRight'); await idle(page); const b = await post(page); expect(b.face).toBe(-1); await page.waitForFunction(() => { const p = window.__game.ents.find((e: any) => e.kind === 'post'); return !p.stare?.left && !!p.fx?.blind; }); expect((await post(page)).face).toBe(-1); /* the stare of the roll over, the sand still in */ await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(30); await page.keyboard.up('ArrowLeft'); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.07`, 'sand3'); expect((await post(page)).face).toBe(-1); await idle(page);
  // 捕兽夹: laid, open; the post, set down farther off, walks home over it
  await expect.poll(async () => (await post(page)).fx).toEqual([]); await page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; h.x = p.post.hx + 40; h.y = p.post.hy; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }); await page.keyboard.press(KEYS.beartrap); await shot(page, `h.mkey === 'beartrap' && h.mt > 0.06`, 'trap1'); await shot(page, `h.mkey === 'beartrap' && h.mt > 0.2`, 'trap2'); await idle(page); await shot(page, `E.traps.length === 1 && E.traps[0].t > 0.3`, 'trap3');
  await page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'); E.hero.x = p.post.hx - 60; p.x = p.post.hx + 120; }); await shot(page, `!!E.traps[0]?.bit`, 'trap4'); const c = await post(page); expect(c.fx).toContain('bind'); expect(c.x - c.hx).toBeGreaterThan(40); await page.waitForTimeout(400); expect((await post(page)).x).toBeCloseTo(c.x, 0); await expect.poll(async () => { const p = await post(page); return Math.abs(p.x - p.hx) < 2 && p.fx.length === 0; }, { timeout: 15_000 }).toBe(true); expect(await page.evaluate(() => window.__game.traps.length)).toBe(0);
  // 箭雨: up, the spots on the floor, down
  await stand(page, 110); await page.keyboard.press(KEYS.arrowRain); await shot(page, `h.mkey === 'arrowRain' && h.mt > 0.1`, 'rain1'); await shot(page, `h.mkey === 'arrowRain' && h.mt > 0.2`, 'rain2'); await shot(page, `E.projs.some((q) => q.k === 'arrows' && q.n >= 5)`, 'rain3'); await expect.poll(() => page.evaluate(() => window.__game.belt.stuck)).toBeGreaterThan(3); await shot(page, `!E.projs.length`, 'rain4');
  // thirty at once
  await page.evaluate(() => { const E = window.__game, T = E.D.skills.beartrap.trap; for (let i = 0; i < 30; i++) E.traps.push({ S: T, x: 60 + (i % 10) * 90, y: 200 + Math.floor(i / 10) * 24, t: 1, big: 1, src: 'beartrap', cast: 0, bit: null }); }); await shot(page, 'true', 'thirty');
  // the words
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); for (const t of ['毒牙', '猎人']) await expect(page.locator('#skList')).toContainText(t);
  for (const [k, t] of [['fang', '中毒：每跳'], ['sand', '致盲：转不了身，背一直露着。'], ['beartrap', '首领夹不住，弱点亮着时能打断。'], ['arrowRain', '打中的，身上插一支箭。']] as const) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/285_d_skills.png` }); expect(errors).toEqual([]); await ctx.close();
});
