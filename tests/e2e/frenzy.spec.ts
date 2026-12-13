import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 90: 暴走 in the 修炼场 as 血刃, cast with the real key (the touch button on a phone): three skeletons standing
// around the hero are dragged in by the roar (the blood-red rings closing in), then for a while the hero has red eyes and
// blood-red steam, HP runs out every 0.5 s and the wolf's-maw icon with its seconds sits under the HP bar. The numbers are
// checked in tests/unit/frenzy.test.ts; the screenshots are for looking at.

const buff = (page: Page) => page.evaluate(() => window.__game.state().buffs.frenzy as { left: number; dmg: number } | null);
const foes = (page: Page): Promise<{ x: number; state: string }[]> => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove).map((m: { x: number; state: string }) => ({ x: m.x, state: m.state })));

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 暴走 drags the skeletons in, then the buff shows`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20 }); G.dojo.set({ hero: { infMp: true, noCd: true } }); });
    if (tap) await page.locator('#dkToggle').tap(); // the panel starts folded on a phone
    await page.selectOption('#dkBranch', 'blood');
    await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('blood');
    await expect.poll(() => page.evaluate(() => window.__game.bar().includes('frenzy'))).toBe(true); // the 整理 on a branch change puts it on the bar
    if (tap) await page.locator('#dkToggle').tap(); // fold it to play

    // three still skeletons, two in front and one behind, 60–110 px off
    await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: false }); });
    await expect.poll(async () => { const f = await foes(page); return f.length === 3 && f.every((m) => m.state !== 'spawn'); }).toBe(true);
    const x0 = await page.evaluate(() => {
      const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove);
      h.face = 1; h.hp = h.maxHp; fs.forEach((m: { x: number; y: number; vx: number }, i: number) => { m.x = h.x + [80, 110, -70][i]; m.y = h.y; m.vx = 0; });
      return fs.map((m: { x: number }) => m.x - h.x);
    });
    await pressSkill(page, 'frenzy', tap);
    await expect.poll(() => buff(page), { timeout: 3000, intervals: [20] }).not.toBeNull();
    await page.waitForTimeout(60);
    await page.screenshot({ path: `${SHOTS}/${name}_frenzy_roar.png` });
    // each one closer to the hero than before (at most 50 px)
    const x1: number[] = await page.evaluate(() => { const G = window.__game, h = G.hero; return G.ents.filter((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove).map((m: { x: number }) => m.x - h.x); });
    x1.forEach((d, i) => { expect(Math.abs(d), `foe ${i}`).toBeLessThan(Math.abs(x0[i])); });

    // during: red eyes, steam, the HP drain and the icon with its seconds
    const hp1 = await page.evaluate(() => window.__game.hero.hp);
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => window.__game.hero.hp)).toBeLessThan(hp1);
    const b = await buff(page); expect(b).not.toBeNull(); expect(b!.left).toBeGreaterThan(15);
    await page.screenshot({ path: `${SHOTS}/${name}_frenzy_on.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
