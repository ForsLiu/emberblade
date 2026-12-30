import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 271, on the desktop: the mouse resting on a status stays on it when the row shuffles; the arrow turns; a long box folds in two under the
// boss's HP bar (the 觉醒技 of the 魔法师's three and of the longest others); the marks of 元素师 on several bodies.
type E = any;
const tip = (page: Page) => page.locator('#skillTip');
const now = (page: Page): Promise<string | undefined> => page.evaluate(() => window.__game.tip.st?.id);
async function dojo(page: Page, cls: string, branch: string): Promise<void> {
  await page.setViewportSize(VIEWPORTS.desktop); await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(([c, b]) => { const G = window.__game; G.cls(c); G.dojo.set({ lv: 45, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch(b); const h = G.hero; h.x = 240; h.y = 224; h.face = 1; }, [cls, branch] as const);
}
const mark = async (page: Page, id: string): Promise<{ x: number; y: number }> => {
  await expect.poll(() => page.evaluate((k) => (window.__game.hudStates as E[]).some((s) => s.id === k), id)).toBe(true);
  return page.evaluate((k) => { const s = (window.__game.hudStates as E[]).find((q) => q.id === k); return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }, id);
};
async function press(page: Page, k: string): Promise<void> {
  await page.waitForFunction(() => window.__game.hero.state === 'idle'); const n = await page.evaluate(() => window.__game.hero.cast);
  await page.keyboard.press(await page.evaluate((s) => { const G = window.__game; if (!G.bar().includes(s)) G.save.bar[0] = s; return G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf(s)][0] as string; }, k));
  await page.waitForFunction((c) => { const h = window.__game.hero; return h.cast > c && h.state === 'idle'; }, n);
}

test('the mouse resting on a status: the row moves on under it, the box stays; the arrow is a question mark there', async ({ page }) => {
  const errors = collectErrors(page); await dojo(page, 'swordsman', 'saint'); await page.mouse.move(5, 600);
  for (const k of ['draw', 'slash', 'draw']) await press(page, k);
  const at = await mark(page, 'chain'); expect(await page.evaluate(() => document.querySelector('canvas')!.style.cursor)).toBe('');
  await page.mouse.move(at.x, at.y); await expect.poll(() => now(page)).toBe('chain'); expect(await page.evaluate(() => [...document.querySelectorAll('canvas')].some((c) => c.style.cursor === 'help'))).toBe(true);
  // 剑域 opens: its mark comes into this place once the 连斩心得 has run out
  await page.evaluate(() => { const G = window.__game; G.save.bar[0] = 'swordField'; }); await page.keyboard.press(await page.evaluate(() => window.__game.D.skillbar.keys[(window.__game.bar() as string[]).indexOf('swordField')][0] as string));
  await expect.poll(() => page.evaluate(() => (window.__game.statusesOn() as E[]).some((s) => s.id === 'awake')), { timeout: 8000 }).toBe(true); expect(await now(page)).toBe('chain');
  await expect.poll(() => page.evaluate(() => (window.__game.statusesOn() as E[]).some((s) => s.id === 'chain')), { timeout: 20_000 }).toBe(false); expect(await now(page)).toBeUndefined(); await expect(tip(page)).toBeHidden();
  const aw = await mark(page, 'awake'); await page.mouse.move(5, 600); await page.mouse.move(aw.x, aw.y); await expect.poll(() => now(page)).toBe('awake');
  // paused with the mouse on it, off and back over the panel: let go of, and the box is there again only for what is under the mouse
  await page.keyboard.press('Escape'); await expect(page.locator('#ovPause')).toHaveClass(/show/); await expect.poll(() => now(page)).toBeUndefined(); await page.mouse.move(640, 500); await page.mouse.move(aw.x, aw.y); await expect(tip(page)).toBeHidden(); expect(errors).toEqual([]);
});

for (const [cls, branch] of [['mage', 'element'], ['mage', 'summon'], ['mage', 'chrono'], ['swordsman', 'blood'], ['swordsman', 'saint'], ['swordsman', 'rune'], ['gunner', 'cannon'], ['gunner', 'clock'], ['gunner', 'pistol'], ['assassin', 'raven'], ['assassin', 'venom'], ['assassin', 'hunter'] /* 305d */] as const) {
  test(`${branch}: against a boss, the 觉醒 box lies under its HP bar, whole, no wider than half the picture`, async ({ page }) => {
    const errors = collectErrors(page); await dojo(page, cls, branch);
    await page.evaluate(() => { const G = window.__game; G.dojo.spawn('victor', { act: false }); });
    const sk = await page.evaluate((b) => { const G = window.__game; return (Object.entries(G.D.skills) as [string, E][]).find(([, s]) => s.school === b && s.awaken)?.[0] ?? null; }, branch); expect(sk).toBeTruthy();
    await press(page, sk!); const at = await mark(page, 'awake');
    await page.mouse.move(at.x, at.y); await expect.poll(() => now(page)).toBe('awake'); await page.waitForTimeout(100);
    const b = (await tip(page).boundingBox())!, bar = await page.evaluate(() => (window.__game.game.boss ? window.__game.bossBar : null)); expect(bar).toBeTruthy();
    expect(b.y).toBeGreaterThanOrEqual(bar.y + bar.h); expect(b.y + b.height).toBeLessThanOrEqual(720); expect(b.width).toBeLessThanOrEqual(await page.evaluate(() => document.querySelector('canvas')!.getBoundingClientRect().width / 2) + 1); expect(b.x + b.width).toBeLessThanOrEqual(1280);
    await page.screenshot({ path: `${SHOTS}/271-awake-${branch}.png` }); expect(errors).toEqual([]);
  });
}

test('the marks of 元素师: 灼烧 on a dark body and an orange one, 感电 beside 冰冻', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page); await dojo(page, 'mage', 'element');
  // 夜泥怪 and three more, the four marks one after the other along the row, then on 夜泥怪 alone
  await page.evaluate(() => { const G = window.__game; for (const k of ['slime', ...Object.keys(G.D.monsters).filter((q) => q !== 'slime')]) G.dojo.spawn(k, { act: false }); });
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const G = window.__game, sets = [['burn'], ['burn', 'shock'], ['freeze'], ['shock']]; let n = 0;
    (G.state().monsters as E[]).forEach((m, i) => { if (m.kind !== 'post') for (const f of sets[n++ % 4]) G.status(i, f, 9); });
  });
  await page.waitForTimeout(250); await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.waitForTimeout(80); await page.screenshot({ path: `${SHOTS}/271-marks.png` }); expect(errors).toEqual([]); await ctx.close();
});
