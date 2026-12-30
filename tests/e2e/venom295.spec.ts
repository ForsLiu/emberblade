import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 295: 毒牙's three of the second chapter in the 修炼场 by real keys: 酸液瓶 where they stand, 麻痹针 through the row, 撒沙, 撕裂 with all five on, 引爆; the words of the three.
const KEYS = { fang: 'KeyA', acid: 'KeyS', numbDart: 'KeyD', sand: 'KeyF', rend: 'KeyG', detonate: 'KeyH' } as const;
type E = any;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Presses `key` and freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string, key?: string): Promise<void> {
  const seen = page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 'l', `return ${src}`) as (g: E, h: E, l: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.ents.filter((e: E) => e.kind === 'skeleton'))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 8000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  if (key) await page.keyboard.press(key); await seen; await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/295_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const put = (page: Page, x: number, face: number): Promise<void> => page.evaluate(([a, f]) => { const h = window.__game.hero; h.x = a; h.y = 232; h.face = f; for (const k in h.cds) h.cds[k] = 0; }, [x, face]);

test('d: 酸液瓶, 麻痹针, 撕裂 and 引爆 by their keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 30, hero: { learnAll: true, infMp: true } }); G.branch('venom'); G.save.bar.splice(0, 14, 'fang', 'acid', 'numbDart', 'sand', 'rend', 'detonate', ...Array(8).fill(null)); G.game.god = true; });
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: false }); G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 470 + i * 34, y: 230 + i * 3, hp: 1e7, maxHp: 1e7 })); });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(3);
  await put(page, 350, 1);
  await shot(page, `h.mkey === 'acid' && h.mt > 0.25`, 'flask', KEYS.acid); await shot(page, `l.every((e) => e.fx && e.fx.burn)`, 'broken'); await idle(page); await shot(page, 'true', 'pool');
  await shot(page, `h.mkey === 'numbDart' && h.mt > 0.17`, 'dart', KEYS.numbDart); await shot(page, `l.some((e) => e.fx.numb && e.fx.numb.n > 0)`, 'twitch'); await idle(page);
  // all five on the first of them, then torn, then settled
  await page.evaluate(() => { const l = window.__game.ents.filter((e: E) => e.kind === 'skeleton'); l.forEach((e: E, i: number) => Object.assign(e, { x: 470 + i * 60, y: 230 + i * 3, vx: 0 })); }); await put(page, 440, 1);
  await page.keyboard.press(KEYS.acid); await expect.poll(() => page.evaluate(() => window.__game.hero.cds.acid > 0)).toBe(true); await idle(page); await put(page, 440, 1);
  await page.keyboard.press(KEYS.numbDart); await expect.poll(() => page.evaluate(() => window.__game.hero.cds.numbDart > 0)).toBe(true); await idle(page);
  await page.keyboard.press(KEYS.sand); await expect.poll(() => page.evaluate(() => window.__game.hero.cds.sand > 0)).toBe(true); await idle(page);
  await page.evaluate(() => { const G = window.__game, e = G.ents.find((q: E) => q.kind === 'skeleton'); G.hero.x = e.x - 30; G.hero.y = e.y; G.hero.face = 1; });
  await shot(page, `h.mkey === 'rend' && h.mt > 0.07`, 'rend0', KEYS.rend); for (const [i, t] of [0.13, 0.25, 0.6, 0.72].entries()) await shot(page, `h.mkey === 'rend' && h.mt > ${t}`, `rend${i + 1}`);
  await shot(page, `h.mkey !== 'rend' || h.mt > 0.95`, 'rend5'); await idle(page); const first = await page.evaluate(() => { const G = window.__game, i = G.ents.findIndex((q: E) => q.kind === 'skeleton'); return G.venom(i); }); expect(first.sorts).toHaveLength(5); expect(await page.evaluate(() => window.__game.stats().branch.fulls)).toBeGreaterThanOrEqual(1);
  await shot(page, `G.stats().branch.detonates > 0`, 'snap', KEYS.detonate); expect(await page.evaluate(() => window.__game.stats().moves.rend.dmg)).toBeGreaterThan(0); await idle(page);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  for (const [k, t] of [['acid', '酸水留 4 秒，踩着一直烧。'], ['numbDart', '麻痹：每 1.5 秒抽一下，手上的动作断掉。'], ['rend', '身上每有一种异常，多撕一刀。']]) { await page.hover(`#skList [data-row="${k}"] .tipName`); await expect(page.locator('#skillTip')).toContainText(t); await page.screenshot({ path: `${SHOTS}/295_d_tip_${k}.png` }); }
  expect(errors).toEqual([]); await ctx.close();
});
