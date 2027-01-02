import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { strip, tap, yard } from './strips';

// BACKLOG 334: 龙威 as 火花 is, by real keys: the ring and what flies into it, the shield in the floor and shoved, the twist, the two gusts, the stamp; the panel and the skill page; every action frame by frame (`334_might_<shape>.png`).
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => `${window.__game.hero.state} ${window.__game.hero.z}`)).toBe('idle 0');
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/334_d_${name}.png`, clip: { x: 0, y: 0, width: 1280, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const dragon = (page: Page): Promise<void> => page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('dragon'); G.dojo.set({ lv: 30, hero: { learnAll: true } }); });
const be = (page: Page, id: string): Promise<void> => page.evaluate((s) => { const G = window.__game, h = G.hero; G.shape(s as 'free'); h.mp = h.maxMp; for (const k of Object.keys(h.cds)) h.cds[k] = 0; }, id);

test('d: the five in a fight, by real keys', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.click('#dkToggle'); await dragon(page);
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) e.remove = true; for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: false }); });
  const put = (at: number[]): Promise<void> => page.evaluate((d) => { const G = window.__game; G.hero.x = 260; G.hero.face = 1; G.ents.filter((e: any) => e.kind === 'skeleton').forEach((m: any, i: number) => Object.assign(m, { x: 260 + d[i], y: G.hero.y + 6 * i - 6, z: 0, vx: 0, vz: 0, hp: 1e6, maxHp: 1e6, inv: 0, state: 'idle', fx: {} })); }, at);
  const might = await code(page, 'dragonMight'), shape = await code(page, 'shape'), hurt = (): Promise<number> => page.evaluate(() => window.__game.ents.reduce((a: number, m: any) => a + (m.maxHp - m.hp || 0), 0));
  for (const [id, at, pics] of [
    ['free', [40, -45, 130], [[`h.mkey === 'dragonMight' && h.mt > 0.13`, 'ring_up'], [`h.state === 'idle'`, 'ring']]],
    ['ward', [30, 42, 90], [[`h.state === 'guard' && h.st > 0.05`, 'planted'], [`h.state === 'guard' && h.st > 0.9`, 'wall']]],
    ['drill', [70, -70, 100], [[`h.mkey === 'dragonMight' && h.mt > 0.5`, 'twist'], [`h.mkey === 'dragonMight' && h.mt > 1.0`, 'drawn_in'], [`h.mkey === 'dragonMight' && h.mt > 1.24`, 'twist_end']]],
    ['wing', [50, -50, 110], [[`h.mkey === 'dragonMight' && h.mt > 0.27`, 'gust'], [`h.mkey === 'dragonMight' && h.mt > 0.5`, 'gust_2']]],
    ['mount', [60, -60, 100], [[`h.mkey === 'dragonMight' && h.mt > 0.33`, 'reared'], [`h.mkey === 'dragonMight' && h.mt > 0.47`, 'stamp']]],
  ] as const) {
    await idle(page); await be(page, id); await put([...at]); await page.waitForTimeout(200); const was = await hurt(); await page.keyboard.press(might); for (const [f, n] of pics) await shot(page, f, n);
    if (id === 'ward') { await page.keyboard.press(might); await shot(page, `h.mkey === 'dragonMight' && h.mt > 0.12`, 'shove'); } await idle(page); expect(await hurt(), id).toBeGreaterThan(was); if (id === 'free') await page.evaluate(() => window.__game.shape('drill'));
  }
  // what the panel and the page say
  await be(page, 'ward'); await page.keyboard.press(shape); await expect.poll(() => page.evaluate(() => !document.querySelector<HTMLElement>('#swapPad')!.hidden)).toBe(true); await page.keyboard.down('KeyD'); await page.waitForTimeout(200); await expect(page.locator('#skillTip')).toContainText('龙威：螺旋绞杀'); await page.screenshot({ path: `${SHOTS}/334_d_panel.png` }); await page.keyboard.up('KeyD'); await idle(page);
  await page.keyboard.press('KeyK'); const row = page.locator('#skList [data-row="dragonMight"]'); await expect(row).toBeVisible(); await row.scrollIntoViewIfNeeded(); await row.locator('.tipName').hover(); await expect(page.locator('#skillTip')).toContainText('飞来的东西，碰到就烧掉。'); await page.screenshot({ path: `${SHOTS}/334_d_page.png` }); await page.keyboard.press('Escape');
  // a boss behind all of it is seen
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents) e.remove = true; G.dojo.spawn('reynard', { act: false }); Object.assign(G.hero, { x: 260, face: 1 }); Object.assign(G.ents.find((e: any) => e.kind === 'boss'), { x: 300, y: G.hero.y - 6 }); });
  for (const [id, f] of [['free', `h.state === 'idle'`], ['ward', `h.state === 'guard' && h.st > 0.5`], ['drill', `h.mkey === 'dragonMight' && h.mt > 0.6`]] as const) { await idle(page); await be(page, id); await page.keyboard.press(might); await page.waitForTimeout(350); await shot(page, f, `boss_${id}`); await page.waitForTimeout(1500); }
  expect(errors).toEqual([]); await ctx.close();
});

test('d: each of them frame by frame', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await dragon(page); await page.evaluate(() => { for (const e of window.__game.ents) if (e.kind === 'post') e.x = 275; }); const k = await code(page, 'dragonMight');
  for (const [id, n, has] of [['free', 40, 'dragonMight'], ['ward', 150, 'guard'], ['drill', 90, 'dragonMight'], ['wing', 48, 'dragonMight'], ['mount', 60, 'dragonMight']] as const) { await idle(page); await be(page, id); await strip(page, 'might', { name: id, n, has: [has], keys: tap(k) }, 334); await page.waitForTimeout(300); }
  expect(errors).toEqual([]); await page.context().close();
});
