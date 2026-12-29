import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 289: 猎人 in the 修炼场 by real keys: a trap laid, a post that walks home marked and shot full; it treads on the trap of itself, every arrow in it driven in; the bow in his hand, the red string, the antlers, the quiver, the words.
const KEYS = { sweep: 'KeyA', beartrap: 'KeyG', arrowRain: 'KeyH', brand: 'KeyQ' } as const;
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, gap);
const stuck = (page: Page): Promise<number> => page.evaluate(() => { const G = window.__game; return G.stuck(G.ents.findIndex((e: E) => e.kind === 'post')); });
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 'p', 'b', `return ${src}`) as (g: E, h: E, p: E, b: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.ents.find((e: E) => e.kind === 'post'), G.stats().branch)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/289_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 猎人, 长弓, 狩猎标记 and the trap by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true } }); G.branch('hunter'); G.dojo.set({ post: { juggle: true } }); G.save.bar.splice(0, 14, 'sweep', 'smoke', 'knifeFan', 'jabs', 'beartrap', 'arrowRain', 'brand', ...Array(7).fill(null)); });
  await stand(page, 150); await idle(page); await shot(page, 'true', 'stand');
  // marked, shot full, a 满弓
  await page.keyboard.press(KEYS.brand); await shot(page, `h.mkey === 'brand' && h.mt > 0.1`, 'brand1'); await shot(page, `h.mt > 0.17`, 'brand2'); await expect.poll(() => page.evaluate(() => window.__game.prey?.prey)).toBe(true); await idle(page);
  await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.05`, 'bow1'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.18`, 'full1'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.25`, 'full2'); await expect.poll(() => stuck(page)).toBeGreaterThanOrEqual(5); await page.keyboard.up('KeyX'); await idle(page); await shot(page, 'true', 'full');
  // a trap where it stands on its way home; knocked off its spot it walks back over it of itself
  await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.post.hx - 34; h.y = p.post.hy; h.face = 1; p.x = p.post.hx + 110; h.cds.beartrap = 0; }); await page.keyboard.press(KEYS.beartrap); await expect.poll(() => page.evaluate(() => window.__game.prey?.traps)).toBe(1); await idle(page);
  await page.evaluate(() => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'); G.hero.x -= 60; p.x = Math.max(p.x, p.post.hx + 60); }); await shot(page, `p.state === 'walk' && p.x - p.post.hx < 40`, 'walks'); const n = await stuck(page); expect(n).toBeGreaterThan(0);
  await shot(page, 'b.traps === 1', 'snap1'); await page.waitForTimeout(90); await shot(page, 'true', 'snap2'); expect(await stuck(page)).toBe(0); expect(await page.evaluate(() => window.__game.stats().branch.pinned)).toBe(n); await expect.poll(() => page.evaluate(() => window.__game.prey?.traps)).toBe(0);
  // close by: the blades of the bow; 箭雨; running, rolling, on the floor
  await stand(page, 24); await idle(page); await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.07`, 'near1'); await shot(page, `h.mkey === 'atk2' && h.mt > 0.09`, 'near2'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.18`, 'near3'); await page.keyboard.up('KeyX'); await idle(page);
  await stand(page, 120); await page.keyboard.press(KEYS.arrowRain); await shot(page, `h.mkey === 'arrowRain' && h.mt > 0.1`, 'rain'); await idle(page);
  await page.evaluate(() => { const h = window.__game.hero; h.x = 200; }); await page.waitForTimeout(400); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.up('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.down('ArrowRight'); await shot(page, `h.state === 'run' && Math.abs(h.vx) > 150`, 'run'); await page.keyboard.up('ArrowRight');
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); await expect(page.locator('#skFixed')).toContainText('近了用弓梢的刀，远了射箭。'); for (const t of ['猎物吃箭 +30%，踩陷阱 ×2。', '猎物倒下，冷却马上转好。']) { await page.hover('#skList [data-row="brand"] .tipName'); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/289_d_skills.png` }); expect(errors).toEqual([]); await ctx.close();
});
