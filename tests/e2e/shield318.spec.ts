import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 318: a 骑士 by real keys: 重锤 with what is on the shield in it, its crack; 横扫; 审判之锤 held, let go, knocked out of his hands; 复苏 beat by beat, and broken off; the skill page.
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'q', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.state().pressed)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/318_d_${name}.png`, clip: { x: 240, y: 250, width: 800, height: 450 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const code = (page: Page, k: string): Promise<string> => page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
/** `dx`: where the small ones stand, px before him; nothing cooling down. */
const row = (page: Page, dx: number[], act = false): Promise<void> => page.evaluate(([at, a]) => { const G = window.__game; G.dojo.clearFoes(); G.hero.x = 480; G.hero.face = 1; G.hero.hp = G.hero.maxHp; G.hero.mp = G.hero.maxMp; for (const k of Object.keys(G.hero.cds)) G.hero.cds[k] = 0; for (const d of at) { G.dojo.spawn('skeleton', { act: a }); const m = G.ents.filter((e: any) => e.kind === 'skeleton').at(-1); m.x = 480 + d; m.y = G.hero.y + (d % 3) * 4; m.hp = m.maxHp = 1e6; m.inv = 0; m.state = 'idle'; m.face = -1; } }, [dx, act] as const);
const hits = (page: Page, k: string): Promise<number> => page.evaluate((s) => window.__game.dojo.stats().moves[s]?.hits ?? 0, k);

test('d: 骑士: 重锤, 横扫, 审判之锤, 复苏', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '骑士' }); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; });
  const [maul, swath, hammer, revive] = await Promise.all(['maul', 'swath', 'lightHammer', 'revive'].map((k) => code(page, k)));
  await row(page, [-36, 30, 110, 165]); await page.keyboard.press(maul); await shot(page, `h.mkey === 'maul' && h.mt > 0.04`, 'maul_1'); await shot(page, `h.mkey === 'maul' && h.mt > 0.3`, 'maul_2'); await shot(page, `h.slammed && h.mkey === 'maul'`, 'maul_3'); await shot(page, `h.mkey === 'maul' && h.mt > 0.6`, 'maul_4'); await shot(page, `h.mkey === 'maul' && h.mt > 0.8`, 'maul_5'); await idle(page);
  expect(await hits(page, 'maul')).toBeGreaterThanOrEqual(4);
  await row(page, [-34, 40, 62]); await page.keyboard.press(swath); for (const [i, t] of [0.12, 0.25, 0.42, 0.57, 0.74, 0.93, 1.02, 1.16].entries()) await shot(page, `h.mkey === 'swath' && h.mt > ${t}`, `swath_${i + 1}`); await idle(page); expect(await hits(page, 'swath')).toBeGreaterThanOrEqual(6);
  await row(page, [100, 130]); await page.keyboard.down(hammer); for (const t of [0.15, 0.5, 1.05]) await shot(page, `q && q.t > ${t}`, `hammer_${t}`); await page.keyboard.up(hammer); await shot(page, `E.state().falls > 0 && h.mt > 0.07`, 'hammer_fall'); await shot(page, `E.state().falls === 0`, 'hammer_down'); await idle(page); expect(await hits(page, 'lightHammer')).toBe(2);
  // knocked out of his hands
  await row(page, [34], true); await page.evaluate(() => new Promise<void>((done) => { const look = (): void => { if (window.__game.ents.some((e: any) => e.kind === 'skeleton' && e.state === 'wind')) done(); else requestAnimationFrame(look); }; look(); })); await page.keyboard.down(hammer); await shot(page, `h.state === 'hurt' && E.state().falls > 0`, 'hammer_struck'); await page.keyboard.up(hammer); await idle(page);
  await row(page, []); await page.evaluate(() => { const h = window.__game.hero; h.hp = h.maxHp * 0.4; }); await page.keyboard.down(revive); await shot(page, `q && q.t > 0.2`, 'revive_1'); await shot(page, `q && q.n === 2 && q.sinceBeat > 0.08`, 'revive_2'); await idle(page); await page.keyboard.up(revive);
  const up = await page.evaluate(() => { const h = window.__game.hero; return h.hp / h.maxHp; }); expect(up).toBeGreaterThan(0.52); expect(up).toBeLessThan(0.56);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); for (const n of ['重锤', '横扫', '光锤', '复苏']) await expect(page.locator('#ovSkills')).toContainText(n === '光锤' ? '审判之锤' : n); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/318_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});
