import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 96: 剑圣's branch skills in the 修炼场 (学会全部技能 on, Lv 30), with the real keys (the touch buttons on a phone).
// 轮斩 on a skeleton: the game is frozen just after each of the four turns begins (巨剑 smash, 太刀 draw, 双刀 cuts, 光剑
// thrust) for a screenshot of each; four 连斩心得 stacks; the weapon in hand is the one before. 流光连斩 then walks forward
// as it cuts (→ held). The numbers are checked in tests/unit/saintBranch.test.ts.

const foe = (page: Page) => page.evaluate(() => { const m = window.__game.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove); return m ? { hp: m.hp, x: m.x } : null; });
/** The hero `dx` px left of the skeleton, facing it. */
const place = (page: Page, dx: number) => page.evaluate((d) => {
  const G = window.__game, h = G.hero, m = G.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove);
  h.x = m.x - d; h.y = m.y; h.face = 1;
}, dx);
/** Freezes the game as soon as the hero's 轮斩 reaches move time `t` (checked every frame in the page). */
const freezeAt = (page: Page, t: number) => page.evaluate((at) => new Promise<void>((done) => {
  const G = window.__game;
  const check = () => { const h = G.hero; if (h.mkey === 'wheel' && h.mt >= at) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
  check();
}), t);

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 轮斩 and 流光连斩 in the 修炼场`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo&learn=all&branch=saint');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 30 }); G.dojo.set({ hero: { infMp: true, noCd: true } }); });
    await expect.poll(() => page.evaluate(() => { const b = window.__game.bar(); return b.includes('wheel') && b.includes('flurry') && b.includes('rift'); })).toBe(true);
    await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); G.dojo.spawn('skeleton', { act: false }); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.some((m: { kind: string; state: string }) => m.kind === 'skeleton' && m.state !== 'spawn'))).toBe(true);
    await page.evaluate(() => { const m = window.__game.ents.find((e: { kind: string; remove?: boolean }) => e.kind === 'skeleton' && !e.remove); m.hp = m.maxHp = 100000; m.km = 0; m.lm = 0; });
    await page.evaluate(() => { for (const e of window.__game.ents) if (e.kind === 'post') e.x = 30; });
    await page.evaluate(() => window.__game.swap('tachi'));
    await expect.poll(() => page.evaluate(() => window.__game.state().weapon)).toBe('tachi');

    // 轮斩: a screenshot just after each turn begins
    await place(page, 36);
    const hp0 = (await foe(page))!.hp;
    const turns = await page.evaluate(() => window.__game.D.skills.wheel.turns.map((u: { weapon: string; t?: number; from?: number }) => [u.weapon, u.t ?? u.from]));
    let first = true;
    for (const [w, t] of turns as [string, number][]) {
      const frozen = freezeAt(page, t + 0.04);
      if (first) { await pressSkill(page, 'wheel', tap); first = false; }
      await frozen;
      await page.waitForTimeout(80); // a frame drawn while frozen
      await page.screenshot({ path: `${SHOTS}/${name}_wheel_${w}.png` });
      await page.evaluate(() => { window.__game.game.frozen = false; });
    }
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBeNull();
    expect((await foe(page))!.hp).toBeLessThan(hp0);
    expect(await page.evaluate(() => window.__game.state().weapon)).toBe('tachi');
    expect(await page.evaluate(() => window.__game.stats().branch.maxChain)).toBeGreaterThanOrEqual(4);

    // 流光连斩 walking forward
    await place(page, 60);
    const x0 = await page.evaluate(() => window.__game.hero.x);
    await pressSkill(page, 'flurry', tap);
    await page.keyboard.down('ArrowRight');
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.move), { intervals: [10] }).toBe('flurry');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/${name}_flurry.png` });
    await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBeNull();
    await page.keyboard.up('ArrowRight');
    expect(await page.evaluate(() => window.__game.hero.x)).toBeGreaterThan(x0 + 20);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
