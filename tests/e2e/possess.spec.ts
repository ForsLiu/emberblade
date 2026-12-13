import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 91: 降灵 in the 修炼场 as 灵阵师, with the real keys (the touch buttons on a phone). With no circle out it does
// nothing; a real 冰魂阵, then 降灵 takes it in (the circle shrinks to a ball running into the hero's feet, the ghost face
// goes round them) and the ice buff is on (frost on the sword arm, the ghost-face icon with its seconds); a real attack
// on a skeleton puts a slow layer on it. Then 炎魂阵 → 炎 (flames on the blade; an attack burns), and a debug-laid
// 瘟魂阵 (its skill comes in BACKLOG 95) → 瘟 (bubbles; an attack poisons). The numbers are checked in
// tests/unit/possess.test.ts; the screenshots are for looking at.

const buff = (page: Page) => page.evaluate(() => window.__game.state().buffs.possess as { kind: string; left: number } | null);
const st = (page: Page) => page.evaluate(() => { const s = window.__game.state(); return { move: s.hero.move, circles: s.circles.length }; });
const foeFx = (page: Page) => page.evaluate(() => window.__game.state().monsters.filter((m: { kind: string }) => m.kind === 'skeleton').map((m: { fx: Record<string, number> }) => m.fx));
/** The hero 40 px left of the skeleton, facing it; the skeleton's ailments cleared. */
const close = (page: Page) => page.evaluate(() => {
  const G = window.__game, h = G.hero, m = G.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove);
  h.x = m.x - 40; h.y = m.y; h.face = 1; m.fx = {}; m.hp = m.maxHp;
});

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 降灵 takes the last circle in, three kinds of buff`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&learn=all&branch=rune'); // 炎魂阵 too
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20 }); G.dojo.set({ hero: { infMp: true, noCd: true } }); });
    await expect.poll(() => page.evaluate(() => window.__game.bar().includes('possess'))).toBe(true);
    await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); G.dojo.spawn('skeleton', { act: false }); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.some((m: { kind: string; state: string }) => m.kind === 'skeleton' && m.state !== 'spawn'))).toBe(true);
    await close(page);
    const atk = async () => { if (tap) await page.locator('#btns [data-a="atk"]').tap(); else await page.keyboard.press('KeyX'); };

    // no circle: nothing happens
    await pressSkill(page, 'possess', tap); await page.waitForTimeout(150);
    if (tap) await expect(page.locator('.b[data-k="possess"]')).toHaveClass(/nomp/); // dimmed while no circle is out (playtest 91)
    expect((await st(page)).move).toBeNull(); expect(await buff(page)).toBeNull();

    // 冰魂阵, then 降灵: the take, the ice buff, a slow layer from a real attack
    await page.evaluate(() => { const G = window.__game; G.hero.x -= 60; G.hero.face = 1; });
    await pressSkill(page, 'iceCircle', tap);
    await expect.poll(async () => (await st(page)).circles).toBe(1);
    await expect.poll(async () => (await st(page)).move).toBeNull();
    await page.evaluate(() => { const G = window.__game; G.hero.x += 70; });
    await pressSkill(page, 'possess', tap);
    await expect.poll(async () => (await st(page)).move, { intervals: [10] }).toBe('possess');
    await page.waitForTimeout(260);
    await page.screenshot({ path: `${SHOTS}/${name}_possess_take.png` });
    await expect.poll(async () => (await buff(page))?.kind).toBe('ice');
    expect((await st(page)).circles).toBe(0);
    await expect.poll(async () => (await st(page)).move).toBeNull();
    await close(page);
    await atk();
    await expect.poll(async () => (await foeFx(page))[0]?.slowN ?? 0).toBeGreaterThan(0);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${name}_possess_ice.png` });

    // 炎魂阵 → 炎: a new one replaces the old; an attack burns
    await page.evaluate(() => { const G = window.__game; G.hero.x -= 60; G.hero.face = 1; });
    await pressSkill(page, 'fireCircle', tap);
    await expect.poll(async () => (await st(page)).circles).toBe(1);
    await expect.poll(async () => (await st(page)).move).toBeNull();
    await pressSkill(page, 'possess', tap);
    await expect.poll(async () => (await buff(page))?.kind).toBe('fire');
    await expect.poll(async () => (await st(page)).move).toBeNull();
    await close(page);
    await atk();
    await expect.poll(async () => (await foeFx(page))[0]?.burn ?? 0).toBeGreaterThan(0);
    await page.waitForTimeout(60);
    await page.screenshot({ path: `${SHOTS}/${name}_possess_fire.png` });

    // a 瘟魂阵 laid by the debug interface → 瘟: an attack poisons
    await page.evaluate(() => window.__game.dojo.circle('plague'));
    await pressSkill(page, 'possess', tap);
    await expect.poll(async () => (await buff(page))?.kind).toBe('plague');
    await expect.poll(async () => (await st(page)).move).toBeNull();
    await close(page);
    await atk();
    await expect.poll(async () => (await foeFx(page))[0]?.poison ?? 0).toBeGreaterThan(0);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}_possess_plague.png` });
    expect((await buff(page))!.left).toBeGreaterThan(10);
    expect(await page.evaluate(() => window.__game.stats().branch.possess)).toEqual({ ice: 1, fire: 1, plague: 1 });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
