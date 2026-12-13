import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 95: 灵阵师's branch skills in the 修炼场 (学会全部技能 on, Lv 30), with the real keys (the touch buttons on a phone).
// 瘟魂阵 in front of a skeleton: the poison-green sign, the skeleton poisoned (bubbles). 亡骑召唤: the see-through knight
// comes and strikes the skeleton the hero has hit (game.focus). 镇魂斩 then blows the circle up. The numbers are checked in
// tests/unit/runeBranch.test.ts; the screenshots are for looking at.

const st = (page: Page) => page.evaluate(() => { const G = window.__game, s = G.state(); return { move: s.hero.move, circles: s.circles, summons: s.summons }; });
const foe = (page: Page) => page.evaluate(() => {
  const m = window.__game.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove);
  return m ? { hp: m.hp, poison: !!m.fx?.poison } : null;
});
/** The hero `dx` px left of the skeleton, facing it. */
const place = (page: Page, dx: number) => page.evaluate((d) => {
  const G = window.__game, h = G.hero, m = G.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove);
  h.x = m.x - d; h.y = m.y; h.face = 1;
}, dx);

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 瘟魂阵, 亡骑召唤 and 镇魂斩 in the 修炼场`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&learn=all&branch=rune');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 30 }); G.dojo.set({ hero: { infMp: true, noCd: true } }); });
    await expect.poll(() => page.evaluate(() => { const b = window.__game.bar(); return b.includes('deathKnight') && b.includes('plagueCircle') && b.includes('requiem'); })).toBe(true);
    await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); G.dojo.spawn('skeleton', { act: false }); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.some((m: { kind: string; state: string }) => m.kind === 'skeleton' && m.state !== 'spawn'))).toBe(true);
    await page.evaluate(() => { const m = window.__game.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove); m.hp = m.maxHp = 100000; });
    await page.evaluate(() => { for (const e of window.__game.ents) if (e.kind === 'post') e.x = 30; });

    // 瘟魂阵 right under the skeleton (it lays 50 px in front): poisoned
    await place(page, 50);
    await pressSkill(page, 'plagueCircle', tap);
    await expect.poll(async () => (await st(page)).circles.map((c: { kind: string }) => c.kind)).toEqual(['plague']);
    await expect.poll(async () => (await foe(page))!.poison).toBe(true);
    await expect.poll(async () => (await st(page)).move).toBeNull();
    // 亡骑召唤: the knight comes; a plain attack makes the skeleton the hero's focus, and the knight strikes it
    await place(page, 90);
    await pressSkill(page, 'deathKnight', tap);
    await expect.poll(async () => (await st(page)).summons.length).toBe(1);
    await expect.poll(async () => (await st(page)).move).toBeNull();
    await place(page, 30);
    if (tap) await page.locator('.b[data-a="atk"]').tap(); else await page.keyboard.press('KeyX');
    await expect.poll(async () => (await st(page)).summons[0]?.target ?? -1).toBeGreaterThanOrEqual(0);
    await expect.poll(() => page.evaluate(() => window.__game.stats().moves.deathKnight?.dmg ?? 0), { timeout: 5000 }).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/${name}_knight_plague.png` });

    // 镇魂斩: the circle goes up in a pillar of light
    await place(page, 30);
    await pressSkill(page, 'requiem', tap);
    await expect.poll(async () => (await st(page)).circles.length, { intervals: [10] }).toBe(0);
    await page.waitForTimeout(80);
    await page.screenshot({ path: `${SHOTS}/${name}_requiem_plague.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
