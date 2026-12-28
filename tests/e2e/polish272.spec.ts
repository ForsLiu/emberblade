import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 272, on the desktop: the share of the MP bar the 精灵 hold says what it is; the box of a status keeps its place when the boss falls; many
// hits of one moment make a block. The screenshots (`272-*`) are for looking at: a line under the status being read, 灼烧, the numbers.
type E = any;
const now = (page: Page): Promise<string | undefined> => page.evaluate(() => window.__game.tip.st?.id);
async function dojo(page: Page, cls: string, branch: string): Promise<void> {
  await page.setViewportSize(VIEWPORTS.desktop); await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(([c, b]) => { const G = window.__game; G.cls(c); G.dojo.set({ lv: 45, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch(b); const h = G.hero; h.x = 240; h.y = 224; h.face = 1; }, [cls, branch] as const);
}
async function press(page: Page, k: string): Promise<void> {
  await page.waitForFunction(() => window.__game.hero.state === 'idle'); const n = await page.evaluate(() => window.__game.hero.cast);
  await page.keyboard.press(await page.evaluate((s) => { const G = window.__game; if (!G.bar().includes(s)) G.save.bar[0] = s; return G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf(s)][0] as string; }, k));
  await page.waitForFunction((c) => { const h = window.__game.hero; return h.cast > c && h.state === 'idle'; }, n);
}
async function over(page: Page, id: string): Promise<void> {
  await expect.poll(() => page.evaluate((k) => (window.__game.hudStates as E[]).some((s) => s.id === k), id)).toBe(true);
  const at = await page.evaluate((k) => { const s = (window.__game.hudStates as E[]).find((q) => q.id === k); return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }, id);
  await page.mouse.move(at.x, at.y); await expect.poll(() => now(page)).toBe(id);
}

test('the MP the 精灵 hold: pointed at, it says how much; the HP bar over it does not', async ({ page }) => {
  const errors = collectErrors(page); await dojo(page, 'mage', 'summon'); await page.mouse.move(5, 600);
  await expect.poll(() => page.evaluate(() => (window.__game.hudStates as E[]).some((s) => s.id === 'held'))).toBe(false);
  await press(page, 'iceWolf'); await over(page, 'held'); await expect(page.locator('#skillTip')).toContainText('的魔力，这一截用不了。'); await page.waitForTimeout(80); await page.screenshot({ path: `${SHOTS}/272-held.png` });
  const hp = await page.evaluate(() => { const s = (window.__game.hudStates as E[]).find((q) => q.id === 'held'); return { x: s.x + s.w / 2, y: s.y - s.h * 2.5 }; }); await page.mouse.move(hp.x, hp.y); await expect.poll(() => now(page)).toBeUndefined(); expect(errors).toEqual([]);
});

test('the boss falls while a status is read: the box stays where it is until the mouse leaves', async ({ page }) => {
  const errors = collectErrors(page); await dojo(page, 'mage', 'element'); await page.evaluate(() => { window.__game.dojo.spawn('victor', { act: false }); });
  await press(page, 'cycle'); await over(page, 'awake'); await page.waitForTimeout(100); const top = (): Promise<number> => page.evaluate(() => document.getElementById('skillTip')!.getBoundingClientRect().top), was = await top();
  await page.screenshot({ path: `${SHOTS}/272-read.png` });
  await page.evaluate(() => { const G = window.__game; G.game.boss.remove = true; }); await expect.poll(() => page.evaluate(() => !window.__game.bossBar)).toBe(true); await page.waitForTimeout(100); expect(await now(page)).toBe('awake'); expect(await top()).toBe(was);
  await page.mouse.move(5, 600); await expect.poll(() => now(page)).toBeUndefined(); await over(page, 'awake'); await expect.poll(top).toBeLessThan(was); expect(errors).toEqual([]);
});

test('灼烧 on big and small, the icons; twelve hits of one moment', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page); await dojo(page, 'mage', 'element');
  await page.evaluate(() => { const G = window.__game; G.dojo.spawn('baul', { act: false }); for (const k of ['slime', 'skeleton', 'imp']) G.dojo.spawn(k, { act: false }); }); await page.waitForTimeout(900);
  await page.evaluate(() => {
    const G = window.__game; (G.state().monsters as E[]).forEach((m, i) => { G.status(i, 'burn', 9); if (i % 2) G.status(i, 'shock', 9); else if (m.kind !== 'boss') G.status(i, 'freeze', 9); });
    for (let i = 0; i < 12; i++) G.nums.push({ x: 300 + (i % 3) * 3, y: 224, z: 60, v: String(812 + i * 37), kind: 'dmg', t: 0.1, ref: {} });
  });
  await page.waitForTimeout(90); await page.evaluate(() => { window.__game.game.frozen = true; }); await page.waitForTimeout(80); await page.screenshot({ path: `${SHOTS}/272-burn.png` }); expect(errors).toEqual([]); await ctx.close();
});
