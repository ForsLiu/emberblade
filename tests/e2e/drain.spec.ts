import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 88: 夺血 in the 修炼场, cast with the real key (the touch button on a phone): a small monster is lifted and the
// blood threads run to the hero; a boss is not lifted but is drained all the same; afterwards the strength buff's icon
// and its seconds sit under the HP bar. The numbers are checked in tests/unit/drain.test.ts; the screenshots are for looking at.

const st = (page: Page) => page.evaluate(() => window.__game.state() as { hero: { hp: number; maxHp: number; move: string | null }; buffs: { drainStr: { left: number; str: number } | null } });
/** The foe put down in the 修炼场 (not a post): whether 夺血 lifts it and its HP. */
const foe = (page: Page) => page.evaluate(() => { const e = window.__game.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove); return e ? { kind: e.kind === 'boss' ? e.bid : e.kind, held: e.held ?? 0, hp: e.hp, x: e.x, y: e.y, state: e.state as string } : null; });

for (const [name, vp, tap] of [['d', VIEWPORTS.desktop, false], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${name}: 夺血 lifts a monster, drains a boss, then the strength buff shows`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tap, isMobile: tap }), page = await ctx.newPage();
    const errors = collectErrors(page, name + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 20 }); G.dojo.set({ hero: { infMp: true, noCd: true, learnAll: true } }); });
    expect(await page.evaluate(() => window.__game.bar().includes('drain'))).toBe(true);

    for (const [kind, lifted] of [['skeleton', true], ['hawk', false]] as const) {
      // a still foe right in front of the hero, at half HP so the heal shows
      await page.evaluate((k) => { const G = window.__game; G.dojo.clearFoes(); G.hero.face = 1; G.dojo.spawn(k, { act: false }); }, kind);
      await expect.poll(async () => { const f = await foe(page); return f?.kind === kind && f.state !== 'spawn'; }).toBe(true); // the new one, done fading in (invincible until then)
      await page.evaluate(() => { const G = window.__game, e = G.ents.find((m: { foe?: object; remove?: boolean }) => m.foe && !m.remove), h = G.hero; h.x = e.x - (e.w / 2 + 14); h.y = e.y; h.face = 1; h.hp = Math.round(h.maxHp * 0.5); });
      const hp0 = (await st(page)).hero.hp, foeHp = (await foe(page))!.hp;
      await pressSkill(page, 'drain', tap);
      if (lifted) await expect.poll(async () => (await foe(page))!.held, { timeout: 3000, intervals: [20] }).toBeGreaterThan(0);
      // the second mouthful: threads flare, the hero has healed
      await expect.poll(async () => (await st(page)).hero.hp, { timeout: 3000, intervals: [20] }).toBeGreaterThan(hp0 + (await st(page)).hero.maxHp * 0.05);
      expect((await foe(page))!.held).toBe(lifted ? 10 : 0);
      await page.screenshot({ path: `${SHOTS}/${name}_drain_${kind}.png` });
      await expect.poll(async () => (await st(page)).hero.move, { timeout: 3000 }).not.toBe('drain');
      expect((await foe(page))!.hp).toBeLessThan(foeHp);
      expect((await foe(page))!.held).toBe(0);
    }
    const b = (await st(page)).buffs.drainStr;
    expect(b).not.toBeNull(); expect(b!.left).toBeGreaterThan(10);
    await page.screenshot({ path: `${SHOTS}/${name}_drain_buff.png` });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
