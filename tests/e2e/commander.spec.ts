import { test, expect, type Page } from '@playwright/test';
import { collectErrors, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 115: 统领降临 in the 修炼场 as 灵阵师 (Lv40, 学会全部技能), every skill pressed for real (its key on the desktop, its
// touch key on the phones). Four still skeletons stand in front. 统领降临 opens (亡骑统领沃伦 rises out of a circle behind
// the hero); 冰魂阵 sets off a 魂爆 (he raises his sword, the screen flashes); 挑天斩 gets his 亡灵版本 (a bigger ghost-blue
// swing); 亡骑召唤 brings three knights; the 解放 全军冲锋 rides three rows across. The game is frozen and stepped one frame at
// a time so each screenshot catches its moment. The rules are in tests/unit/commander.test.ts; the screenshots are for looking at.

const step = async (page: Page, n = 1): Promise<void> => {
  for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
};
const stepUntil = async (page: Page, what: string, fn: () => Promise<boolean>, max = 600): Promise<void> => {
  for (let n = 0; n < max; n++) { if (await fn()) return; await step(page); }
  throw new Error(`${what}: not within ${max} frames`);
};
const awake = (page: Page) => page.evaluate(() => window.__game.state().awake as { id: string; left: number; released: boolean; store: number } | null);
const counts = (page: Page) => page.evaluate(() => window.__game.stats().awake as { bursts: number; echoes: number; riders: number; releases: number });
const heroMove = (page: Page) => page.evaluate(() => window.__game.hero.mkey as string | null);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 统领降临 — he rises, a 魂爆, a 亡灵版本, three knights, 全军冲锋`, async ({ browser }) => {
    const mobile = tag !== 'd';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: true, infMp: true } }); });
    if (mobile) await press(page, '#dkToggle', true);
    await page.selectOption('#dkBranch', 'rune');
    await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe('rune');
    await expect.poll(() => page.evaluate(() => window.__game.bar().includes('commander'))).toBe(true);
    if (mobile) await press(page, '#dkToggle', true);

    await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); for (let i = 0; i < 4; i++) G.dojo.spawn('skeleton', { act: false }); });
    await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; state: string }) => m.foe && m.state !== 'spawn').length)).toBe(4);
    await page.evaluate(() => {
      const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object }) => m.foe);
      h.x = 200; h.face = 1; h.hp = h.maxHp; h.vx = 0;
      fs.forEach((m: { x: number; y: number; vx: number; hp: number; maxHp: number }, i: number) => { m.x = h.x + [30, 90, 150, 210][i]; m.y = h.y + [0, 8, -8, 0][i]; m.vx = 0; m.hp = m.maxHp = 1e7; });
      G.game.frozen = true;
    });

    // he rises out of the circle behind the hero
    await pressSkill(page, 'commander', mobile);
    await stepUntil(page, 'the open', async () => (await awake(page))?.id === 'commander');
    await step(page, 20);
    await page.screenshot({ path: `${SHOTS}/${tag}_115_rise.png` });
    await stepUntil(page, 'the open is over', async () => (await heroMove(page)) === null);
    await step(page, 20);

    // 冰魂阵: the 魂爆
    let c0 = await counts(page);
    await pressSkill(page, 'iceCircle', mobile);
    await stepUntil(page, '魂爆', async () => (await counts(page)).bursts > c0.bursts);
    await step(page, 3);
    await page.screenshot({ path: `${SHOTS}/${tag}_115_burst.png` });
    await stepUntil(page, '冰魂阵 over', async () => (await heroMove(page)) === null);

    // 挑天斩: his 亡灵版本
    c0 = await counts(page);
    await page.evaluate(() => { window.__game.hero.face = 1; });
    await pressSkill(page, 'rise', mobile);
    await stepUntil(page, '亡灵版本', async () => (await counts(page)).echoes > c0.echoes);
    await step(page, 3);
    await page.screenshot({ path: `${SHOTS}/${tag}_115_echo.png` });
    await stepUntil(page, '挑天斩 over', async () => (await heroMove(page)) === null);

    // 亡骑召唤: three knights
    await pressSkill(page, 'deathKnight', mobile);
    await stepUntil(page, 'the knights', async () => (await page.evaluate(() => window.__game.state().summons.length)) === 3);
    await step(page, 30);
    await page.screenshot({ path: `${SHOTS}/${tag}_115_knights.png` });
    await stepUntil(page, '亡骑召唤 over', async () => (await heroMove(page)) === null);

    // 全军冲锋
    c0 = await counts(page);
    await page.evaluate(() => { window.__game.hero.face = 1; });
    await pressSkill(page, 'commander', mobile);
    await stepUntil(page, 'the 解放', async () => (await awake(page))?.released === true);
    await stepUntil(page, 'the riders strike', async () => (await counts(page)).riders > c0.riders);
    await step(page, 4);
    await page.screenshot({ path: `${SHOTS}/${tag}_115_charge.png` });
    // mid-charge: a skeleton thrown into the air (playtest 115)
    await stepUntil(page, 'one thrown', async () => page.evaluate(() => window.__game.ents.some((m: { foe?: object; z: number }) => m.foe && m.z > 20)), 90);
    await page.screenshot({ path: `${SHOTS}/${tag}_115_throw.png` });
    await step(page, 90);
    expect((await counts(page)).riders - c0.riders, 'each skeleton on a row at least once').toBeGreaterThanOrEqual(4);
    const after = await awake(page);
    expect(after, 'the state runs on').not.toBeNull(); expect(after!.left).toBeGreaterThan(0);
    await page.evaluate(() => { window.__game.game.frozen = false; });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
