import { test, expect, type Page } from '@playwright/test';
import { collectErrors, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 116: 剑域 in the 修炼场 as 剑圣 (Lv40, 学会全部技能), every skill pressed for real (its key on the desktop, its
// touch key on the phones; 换剑's panel picked with W A S D or a tap on its cell). Four still skeletons stand in front.
// 剑域 opens (a ring of small white-gold swords); a 横斩 with 巨剑 sends a 巨剑 sword; 换剑 to 太刀, 双刀 and 光剑 each sends
// four of the new weapon's; the 解放 万剑齐发 sends what the state sent, from a row of sword shadows at the top; a second
// state with a huge store shows the bundles. The game is frozen and stepped one frame at a time so each screenshot
// catches its moment. The rules are in tests/unit/swordField.test.ts; the screenshots are for looking at.

const step = async (page: Page, n = 1): Promise<void> => {
  for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
};
const stepUntil = async (page: Page, what: string, fn: () => Promise<boolean>, max = 600): Promise<void> => {
  for (let n = 0; n < max; n++) { if (await fn()) return; await step(page); }
  throw new Error(`${what}: not within ${max} frames`);
};
const awake = (page: Page) => page.evaluate(() => window.__game.state().awake as { id: string; left: number; released: boolean; store: number } | null);
const counts = (page: Page) => page.evaluate(() => window.__game.stats().awake as { swords: number; volley: number; releases: number; opens: number });
const heroMove = (page: Page) => page.evaluate(() => window.__game.hero.mkey as string | null);
const weapon = (page: Page) => page.evaluate(() => window.__game.state().weapon as string | null);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 剑域 — the ring, flying swords of four weapons, 万剑齐发 and its bundles`, async ({ browser }) => {
    const mobile = tag !== 'd';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: true, infMp: true } }); });
    if (mobile) await press(page, '#dkToggle', true);
    await page.selectOption('#dkBranch', 'saint');
    await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('saint');
    await expect.poll(() => page.evaluate(() => window.__game.bar().includes('swordField') && window.__game.bar().includes('swap'))).toBe(true);
    if (mobile) await press(page, '#dkToggle', true);

    await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); for (let i = 0; i < 4; i++) G.dojo.spawn('skeleton', { act: false }); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; state: string }) => m.foe && m.state !== 'spawn').length)).toBe(4);
    await page.evaluate(() => {
      const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object }) => m.foe);
      h.x = 200; h.face = 1; h.hp = h.maxHp; h.vx = 0;
      fs.forEach((m: { x: number; y: number; vx: number; hp: number; maxHp: number }, i: number) => { m.x = h.x + [26, 90, 150, 210][i]; m.y = h.y + [0, 8, -8, 0][i]; m.vx = 0; m.hp = m.maxHp = 1e7; });
      G.game.frozen = true;
    });
    expect(await weapon(page)).toBe('great');

    // the ring of small swords
    await pressSkill(page, 'swordField', mobile);
    await stepUntil(page, 'the open', async () => (await awake(page))?.id === 'swordField');
    await stepUntil(page, 'the open is over', async () => (await heroMove(page)) === null);
    await step(page, 10);
    await page.screenshot({ path: `${SHOTS}/${tag}_116_ring.png` });

    // 横斩 with 巨剑: a 巨剑 sword after the hit
    let c0 = await counts(page);
    await page.evaluate(() => { window.__game.hero.face = 1; });
    if (mobile) await page.locator('.b[data-a="atk"]').tap(); else await page.keyboard.press('KeyX');
    await stepUntil(page, 'a sword', async () => (await counts(page)).swords > c0.swords);
    await step(page, 4);
    await page.screenshot({ path: `${SHOTS}/${tag}_116_great.png` });
    await stepUntil(page, '横斩 over', async () => (await heroMove(page)) === null);
    await step(page, 20);

    // 换剑 to 太刀, 双刀, 光剑: four of the new weapon's each
    for (const w of ['tachi', 'dual', 'light'] as const) {
      c0 = await counts(page);
      await pressSkill(page, 'swap', mobile);
      await stepUntil(page, 'the panel', async () => page.evaluate(() => !!window.__game.state().swapOpen), 30);
      if (mobile) await page.locator(`#swapPad [data-w="${w}"]`).tap();
      else await page.keyboard.press(await page.evaluate((id) => window.__game.D.branches.saint.core.weapons[id].key as string, w));
      await stepUntil(page, `${w} in hand`, async () => (await weapon(page)) === w, 30);
      expect((await counts(page)).swords - c0.swords, `${w}: four swords`).toBe(4);
      await step(page, 5);
      await page.screenshot({ path: `${SHOTS}/${tag}_116_${w}.png` });
      await step(page, 20);
    }

    // 万剑齐发: as many as the state sent
    c0 = await counts(page);
    const store = (await awake(page))!.store; expect(store).toBeGreaterThanOrEqual(13);
    await pressSkill(page, 'swordField', mobile);
    await stepUntil(page, 'the 解放', async () => (await awake(page))?.released === true);
    await step(page, 40);
    await page.screenshot({ path: `${SHOTS}/${tag}_116_volley.png` });
    await step(page, 80);
    expect((await counts(page)).volley - c0.volley, 'as many as the store').toBe(store);
    const after = await awake(page);
    expect(after, 'the state runs on').not.toBeNull(); expect(after!.left).toBeGreaterThan(0);

    // a second state with a huge store: bundles
    await page.evaluate(() => window.__game.awakeSet({ left: 0.02 }));
    await stepUntil(page, 'the state over', async () => (await awake(page)) === null, 10);
    await pressSkill(page, 'swordField', mobile);
    await stepUntil(page, 'open again', async () => (await awake(page))?.id === 'swordField');
    await stepUntil(page, 'the open is over', async () => (await heroMove(page)) === null);
    await page.evaluate(() => window.__game.awakeSet({ store: 3000 }));
    c0 = await counts(page);
    await pressSkill(page, 'swordField', mobile);
    await stepUntil(page, 'the 解放', async () => (await awake(page))?.released === true);
    await step(page, 43); // off a white-flash frame (review 116)
    await page.screenshot({ path: `${SHOTS}/${tag}_116_bundle.png` });
    await step(page, 80);
    expect((await counts(page)).volley - c0.volley).toBe(3000);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
