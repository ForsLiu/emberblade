import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 287: 影舞者 in the 修炼场 by real keys: an 影印 left, round the post, back on it with his face to its back; the half ring at its feet, the violet slash by the number, the mark and the arrow on the HUD, the words.
const KEYS = { slipBehind: 'KeyG', imprint: 'KeyH' } as const;
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 'p', 'b', `return ${src}`) as (g: E, h: E, p: E, b: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.ents.find((e: E) => e.kind === 'post'), G.stats().branch)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/287_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 影舞者, 影印 and 背刺 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true } }); G.branch('raven'); G.save.bar.splice(0, 14, 'sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'imprint', ...Array(8).fill(null)); });
  await stand(page, 40); await idle(page); await shot(page, 'true', 'stand');
  // left in front of it
  await page.keyboard.press(KEYS.imprint); await shot(page, `h.mkey === 'imprint' && h.mt > 0.09`, 'leave'); await idle(page); expect(await page.evaluate(() => window.__game.imprint)).toMatchObject({ of: 10 });
  // out at its back: the ring is lit, a blow from there has the slash
  await page.keyboard.press(KEYS.slipBehind); await idle(page); await page.waitForTimeout(150); await shot(page, 'true', 'behind'); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'atk1' && h.mt > 0.08 && b.backHits > 0`, 'stab');
  await idle(page); const x1 = await page.evaluate(() => window.__game.hero.x), x0 = await page.evaluate(() => window.__game.imprint.x); expect(x0).toBeLessThan(x1);
  // back on it: in between it stands with its back to him if it has turned round
  await page.evaluate(() => { window.__game.ents.find((e: E) => e.kind === 'post').face = 1; }); await page.keyboard.press(KEYS.imprint); await shot(page, `h.mkey === 'imprint' && h.mt > 0.04`, 'jump1'); await shot(page, `b.jumps === 1`, 'jump2'); await shot(page, `h.mkey === 'imprint' && h.mt > 0.15`, 'jump3'); await idle(page);
  const s = await page.evaluate(() => { const G = window.__game; return { x: G.hero.x, face: G.hero.face, at: G.imprint.x }; }); expect(Math.abs(s.x - x0)).toBeLessThan(2); expect(Math.abs(s.at - x1)).toBeLessThan(2); expect(s.face).toBe(1);
  const n = await page.evaluate(() => { const G = window.__game; G.ents.find((e: E) => e.kind === 'post').face = 1; /* (it has walked back to its place) */ return G.stats().branch.backHits; }); await page.keyboard.press('KeyX'); await expect.poll(() => page.evaluate(() => window.__game.stats().branch.backHits)).toBeGreaterThan(n);
  // far off: an arrow at the edge of the picture
  await page.evaluate(() => { const h = window.__game.hero; h.x = 1000; }); await expect.poll(() => page.evaluate(() => window.__game.imprint.arrow)).toBe('left'); await shot(page, 'true', 'far');
  await page.evaluate(() => { const h = window.__game.hero; h.x = 200; }); await page.waitForTimeout(700); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.up('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.down('ArrowRight'); await shot(page, `h.state === 'run' && Math.abs(h.vx) > 150`, 'run'); await page.keyboard.up('ArrowRight');
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  for (const t of ['离开的地方，又留一个新的。', '从背后打中，伤害 +55%，必定暴击。']) { await page.hover('#skList [data-row="imprint"] .tipName'); await expect(page.locator('#skillTip')).toContainText(t); }
  await page.screenshot({ path: `${SHOTS}/287_d_skills.png` }); expect(errors).toEqual([]); await ctx.close();
});
