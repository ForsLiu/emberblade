import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 319: a 骑士 by real keys: 破甲斩, 审讯锁链 on five of them and an elite, 龙息, 龙突 through a row of them; the skill page.
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'q', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.state().pressed)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/319_d_${name}.png`, clip: { x: 240, y: 250, width: 800, height: 450 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const code = (page: Page, k: string): Promise<string> => page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
/** `dx`: where the small ones stand, px before him; nothing cooling down. */
const row = (page: Page, dx: number[], act = false): Promise<void> => page.evaluate(([at, a]) => { const G = window.__game; G.dojo.clearFoes(); G.hero.x = 480; G.hero.face = 1; G.hero.hp = G.hero.maxHp; G.hero.mp = G.hero.maxMp; for (const k of Object.keys(G.hero.cds)) G.hero.cds[k] = 0; for (const d of at) { G.dojo.spawn('skeleton', { act: a }); const m = G.ents.filter((e: any) => e.kind === 'skeleton').at(-1); m.x = 480 + d; m.y = G.hero.y + (d % 3) * 4; m.hp = m.maxHp = 1e6; m.inv = 0; m.state = 'idle'; m.face = -1; } }, [dx, act] as const);
const hits = (page: Page, k: string): Promise<number> => page.evaluate((s) => window.__game.dojo.stats().moves[s]?.hits ?? 0, k);

test('d: 骑士: 破甲斩, 审讯锁链, 龙息, 龙突', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '骑士' }); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; });
  const [sunder, chains, breath, rush] = await Promise.all(['sunder', 'chains', 'dragonBreath', 'dragonRush'].map((k) => code(page, k)));
  await row(page, [44]); await page.keyboard.press(sunder); for (const [i, t] of [0.1, 0.15, 0.21, 0.27, 0.34, 0.45].entries()) await shot(page, `h.mkey === 'sunder' && h.mt > ${t}`, `sunder_${i + 1}`); await idle(page); expect(await hits(page, 'sunder')).toBe(1);
  await row(page, [70, 110, 145, 178]); await page.evaluate(() => { const G = window.__game, l = G.ents.filter((e: any) => e.kind === 'skeleton'); l.forEach((m: any, i: number) => { m.y = G.hero.y + [-26, 24, 2, -12][i]; }); });
  await page.keyboard.press(chains); for (const [i, t] of [0.09, 0.15, 0.185, 0.24, 0.31, 0.42].entries()) await shot(page, `h.mkey === 'chains' && h.mt > ${t}`, `chains_${i + 1}`); await idle(page); await shot(page, 'true', 'chains_7');
  expect(await hits(page, 'chains')).toBe(4); expect(await page.evaluate(() => window.__game.ents.filter((e: any) => e.kind === 'skeleton').every((m: any) => m.fx.bind && m.x - window.__game.hero.x < 100))).toBe(true);
  await row(page, [50, 90]); await page.keyboard.press(breath); for (const [i, t] of [0.1, 0.19, 0.3, 0.45, 0.56, 0.64].entries()) await shot(page, `h.mkey === 'dragonBreath' && h.mt > ${t}`, `breath_${i + 1}`); await idle(page); expect(await hits(page, 'dragonBreath')).toBeGreaterThanOrEqual(8);
  await row(page, [60, 100, 140]); await page.keyboard.press(rush); for (const [i, t] of [0.05, 0.12, 0.2, 0.3, 0.41, 0.45, 0.55].entries()) await shot(page, `h.mkey === 'dragonRush' && h.mt > ${t}`, `rush_${i + 1}`); await idle(page); expect(await hits(page, 'dragonRush')).toBeGreaterThanOrEqual(6); expect(await page.evaluate(() => window.__game.hero.x)).toBeGreaterThan(630);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); for (const n of ['破甲斩', '审讯锁链', '龙息', '龙突']) await expect(page.locator('#ovSkills')).toContainText(n); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/319_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});
