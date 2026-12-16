import { test, expect, type Page } from '@playwright/test';
import { collectErrors, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 126 (docs/ART.md 合并的数字): in the 修炼场 (Lv40, 学会全部技能), skills pressed for real. As 剑圣 in 剑域, 旋刃's
// ticks each send a flying sword: the swords' numbers on one skeleton merge into one with "×{次数}". As 灵阵师 in 统领降临,
// 冰魂阵's 魂爆 and his 亡灵版本 of 旋刃 merge the same way. The game is frozen and stepped one frame at a time so each
// screenshot catches a merged number. The rules are in tests/unit/numMerge.test.ts; the screenshots are for looking at.

const step = async (page: Page, n = 1): Promise<void> => {
  for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
};
const stepUntil = async (page: Page, what: string, fn: () => Promise<boolean>, max = 600): Promise<void> => {
  for (let n = 0; n < max; n++) { if (await fn()) return; await step(page); }
  throw new Error(`${what}: not within ${max} frames`);
};
const awake = (page: Page) => page.evaluate(() => (window.__game.state().awake as { id: string } | null)?.id ?? null);
const heroMove = (page: Page) => page.evaluate(() => window.__game.hero.mkey as string | null);
/** The most hits merged into one number from source `src` now. */
const merged = (page: Page, src: string) => page.evaluate((s) => Math.max(0, ...window.__game.nums.filter((n: { src?: string }) => n.src === s).map((n: { n?: number }) => n.n ?? 1)), src);

async function setup(page: Page, branch: string, awakeKey: string, mobile: boolean): Promise<void> {
  await page.goto('./?dev&dojo');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, noCd: true, infMp: true } }); });
  if (mobile) await press(page, '#dkToggle', true);
  await page.selectOption('#dkBranch', branch);
  await expect.poll(() => page.evaluate(() => window.__game.save.branch)).toBe(branch);
  await expect.poll(() => page.evaluate((k) => window.__game.bar().includes(k) && window.__game.bar().includes('spin'), awakeKey)).toBe(true);
  if (mobile) await press(page, '#dkToggle', true);
  await page.evaluate(() => { const G = window.__game; G.dojo.clearFoes(); for (let i = 0; i < 3; i++) G.dojo.spawn('skeleton', { act: false }); });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: { foe?: object; state: string }) => m.foe && m.state !== 'spawn').length)).toBe(3);
  await page.evaluate(() => {
    const G = window.__game, h = G.hero, fs = G.ents.filter((m: { foe?: object }) => m.foe);
    h.x = 200; h.face = 1; h.hp = h.maxHp; h.vx = 0;
    fs.forEach((m: { x: number; y: number; vx: number; hp: number; maxHp: number }, i: number) => { m.x = h.x + [24, 60, 120][i]; m.y = h.y + [0, 8, -8][i]; m.vx = 0; m.hp = m.maxHp = 1e7; });
    G.game.frozen = true;
  });
  await pressSkill(page, awakeKey, mobile);
  await stepUntil(page, 'the open', async () => (await awake(page)) === awakeKey);
  await stepUntil(page, 'the open is over', async () => (await heroMove(page)) === null);
  await step(page, 10);
}

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 合并的数字 — 剑域's swords, the 统领's 魂爆 and 亡灵版本`, async ({ browser }) => {
    const mobile = tag !== 'd';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');

    // 剑圣, 剑域: 旋刃's swords
    await setup(page, 'saint', 'swordField', mobile);
    await pressSkill(page, 'spin', mobile);
    await stepUntil(page, 'merged sword numbers', async () => (await merged(page, 'field')) >= 3);
    await page.screenshot({ path: `${SHOTS}/${tag}_126_field.png` });
    await stepUntil(page, '旋刃 over', async () => (await heroMove(page)) === null);

    // 灵阵师, 统领降临: 冰魂阵's 魂爆, then his 亡灵版本 of 旋刃
    await setup(page, 'rune', 'commander', mobile);
    await pressSkill(page, 'iceCircle', mobile);
    await stepUntil(page, '冰魂阵 over', async () => (await heroMove(page)) === null);
    await pressSkill(page, 'spin', mobile);
    await stepUntil(page, 'merged 统领 numbers', async () => (await merged(page, 'lord')) >= 2);
    await step(page, 2);
    await page.screenshot({ path: `${SHOTS}/${tag}_126_lord.png` });

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
