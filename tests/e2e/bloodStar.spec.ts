import { test, expect, type Page } from '@playwright/test';
import { collectErrors, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 114: 血星 in the 修炼场 as 血刃 (Lv40, 学会全部技能), every skill pressed for real (its key on the desktop, its touch
// key on the phones). Four still skeletons stand in front. 血星 opens (the four-pointed star behind the hero, the blood star
// over the head, blood-red steam); 裂骨斩 drops a 血光 on the one being fought; after five of them the star holds over
// half the max HP, so the 解放 血星坠 drags them in, bursts and sends out two rings of blood. The game is frozen and stepped
// one frame at a time (the N key's stepper) so each screenshot catches its moment. The rules are in
// tests/sim/bloodStarrules.test.ts; the screenshots are for looking at.

const step = async (page: Page, n = 1): Promise<void> => {
  for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
};
const stepUntil = async (page: Page, what: string, fn: () => Promise<boolean>, max = 600): Promise<void> => {
  for (let n = 0; n < max; n++) { if (await fn()) return; await step(page); }
  throw new Error(`${what}: not within ${max} frames`);
};
const awake = (page: Page) => page.evaluate(() => window.__game.state().awake as { id: string; left: number; released: boolean; store: number } | null);
const counts = (page: Page) => page.evaluate(() => window.__game.stats().awake as { lights: number; rings: number; releases: number });
const heroMove = (page: Page) => page.evaluate(() => window.__game.hero.mkey as string | null);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 血星 — the star, a 血光, 血星坠's burst and rings`, async ({ browser }) => {
    const mobile = tag !== 'd';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: true, infMp: true } }); });
    if (mobile) await press(page, '#dkToggle', true); // the panel starts folded on a phone
    await page.selectOption('#dkBranch', 'blood');
    await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('blood');
    await expect.poll(() => page.evaluate(() => window.__game.bar().includes('bloodStar'))).toBe(true);
    if (mobile) await press(page, '#dkToggle', true); // fold it to play

    // four still skeletons in a row in front of the hero, the nearest in 裂骨斩's reach
    await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); for (let i = 0; i < 4; i++) G.dojo.spawn('skeleton', { act: false }); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; state: string }) => m.foe && m.state !== 'spawn').length)).toBe(4);
    await page.evaluate(() => {
      const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object }) => m.foe);
      h.x = 200; h.face = 1; h.hp = h.maxHp; h.vx = 0;
      fs.forEach((m: { x: number; y: number; vx: number; hp: number; maxHp: number }, i: number) => { m.x = h.x + [40, 90, 150, 210][i]; m.y = h.y; m.vx = 0; m.hp = m.maxHp = 1e7; });
      G.game.frozen = true;
    });

    // 血星 opens: pays 10 % into the star; the four-pointed star flashes behind the hero
    await pressSkill(page, 'bloodStar', mobile);
    await stepUntil(page, 'the open', async () => (await awake(page))?.id === 'bloodStar');
    await step(page, 9);
    await page.screenshot({ path: `${SHOTS}/${tag}_114_open.png` });
    await stepUntil(page, 'the open is over', async () => (await heroMove(page)) === null);
    expect((await awake(page))!.store).toBeGreaterThan(0);

    // 裂骨斩 five times: each pays 10 % and drops a 血光 on the skeleton being fought
    for (let i = 0; i < 5; i++) {
      const l0 = (await counts(page)).lights;
      await page.evaluate(() => { const h = window.__game.hero; h.face = 1; });
      await pressSkill(page, 'cleave', mobile);
      await stepUntil(page, `裂骨斩 ${i + 1}`, async () => (await counts(page)).lights > l0);
      if (i === 0) { await step(page, 2); await page.screenshot({ path: `${SHOTS}/${tag}_114_light.png` }); }
      await stepUntil(page, `裂骨斩 ${i + 1} over`, async () => (await heroMove(page)) === null);
    }
    const before = await awake(page), max: number = await page.evaluate(() => window.__game.hero.maxHp);
    expect(before!.store, 'over one share (half the max HP)').toBeGreaterThanOrEqual(max * 0.5);
    await step(page, 30);
    await page.screenshot({ path: `${SHOTS}/${tag}_114_star.png` }); // the star grown over the head, the steam
    // BACKLOG 123 (docs/ART.md 血星 M5): the share dots under the star (one per half max HP stored); past 6, six and "×{份数}"
    for (const n of [3, 8]) {
      expect(await page.evaluate((x) => { const G = window.__game; return G.awakeSet({ store: G.hero.maxHp * 0.5 * x + 1 }); }, n)).toBe(true);
      await step(page);
      await page.screenshot({ path: `${SHOTS}/${tag}_123_dots${n}.png` });
    }
    await page.evaluate((v) => window.__game.awakeSet({ store: v }), before!.store);

    // 血星坠: the drag, the burst, the rings
    const r0 = (await counts(page)).rings;
    await pressSkill(page, 'bloodStar', mobile);
    await stepUntil(page, 'the 解放', async () => (await awake(page))?.released === true);
    await step(page, 24);
    await page.screenshot({ path: `${SHOTS}/${tag}_114_pull.png` });
    await stepUntil(page, 'the burst', async () => (await counts(page)).rings > r0);
    expect((await counts(page)).rings - r0).toBe(1 + Math.floor(before!.store / (max * 0.5) + 1e-9));
    expect((await awake(page))!.store).toBe(0);
    await step(page, 3);
    await page.screenshot({ path: `${SHOTS}/${tag}_114_blast.png` });
    await step(page, 15);
    await page.screenshot({ path: `${SHOTS}/${tag}_114_wave.png` });
    // released: the key is dimmer than the other keys on every screen and shows no cost (playtest 114: landscape had it brighter)
    if (mobile) {
      const key = page.locator('.b[data-k="bloodStar"]');
      await expect(key).toHaveClass(/spent/);
      await expect(key).not.toHaveAttribute('data-hp', /.+/);
      const [mine, other] = await page.evaluate(() => {
        const op = (e: Element | null) => (e ? Number(getComputedStyle(e).opacity) : NaN);
        return [op(document.querySelector('.b[data-k="bloodStar"]')), op(document.querySelector('.b[data-k]:not([data-k="bloodStar"]):not(.on):not([hidden])'))];
      });
      expect(mine).toBeLessThan(other);
    }
    if (!mobile) { const c = await page.evaluate(() => window.__game.hudKeys.bloodStar); expect([c.mp, c.hp]).toEqual(['', '']); }
    await step(page, 60);
    const after = await awake(page);
    expect(after, 'the state runs on').not.toBeNull(); expect(after!.left).toBeGreaterThan(0);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
