import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, startBot, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 169 (SPEC M6 10.): after 终幕. The equipment panel says which level a 史诗 counts as and when its skill is not on the bar;
// 探底's floor 3 with your star shade: beaten it shatters, the lamp lights; floor 10's 旧矿灯 gives a 星砂 on top of the 星晶.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const E = JSON.parse(fs.readFileSync('data/equipment.json', 'utf8')) as { name: string; tier: number }[];
const at = (n: string) => ({ id: E.findIndex((q) => q.name === n), lv: 0, fails: 0, new: false, lock: false });
async function open(page: Page, o: object): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...FIXTURE, over: true, cleared: 11, endings: ['cut'], well: { ...FIXTURE.well, open: true }, ...o });
  await openGame(page);
}

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: the bag at Lv45 — 流星雨 counts as Lv45, 雷鸣 says 拔刀术 is not on the bar`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), n = FIXTURE.bag.length;
    await open(page, { branch: 'rune', lv: 45, exp: 0, bag: [...FIXTURE.bag, at('流星雨'), at('雷鸣')] });
    await press(page, '#tCont', mobile); await press(page, '#ovTown button[data-act="equip"]', mobile);
    const pick = async (i: number) => { await page.locator(`#eqBag [data-bag="${i}"]`).scrollIntoViewIfNeeded(); await press(page, `#eqBag [data-bag="${i}"]`, mobile); };
    await expect(page.locator(`#eqBag [data-bag="${n}"] .nm`)).toHaveText('【史诗】+0 流星雨 · Lv 20（照 Lv 45 算）');
    expect(await page.locator(`#eqBag [data-bag="${n}"] .nm`).evaluate((e) => e.scrollWidth <= e.clientWidth), 'whole, not cut to …').toBe(true);
    await pick(n); await expect(page.locator('#eqDetail .nm')).toHaveText('【史诗】+0 流星雨 · Lv 20（照 Lv 45 算）'); await expect(page.locator('#eqDetail')).not.toContainText('不在技能栏');
    await page.locator('#eqDetail').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${tag}_169_grown.png` });
    await page.evaluate(() => { const s = window.__game.save; s.bar = s.bar.map((k: string | null) => (k === 'draw' ? null : k)); });
    await pick(n + 1); await expect(page.locator('#eqDetail .gearFx')).toContainText('拔刀术：不在技能栏');
    await page.locator('#eqDetail').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${tag}_169_offbar.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]); await ctx.close();
  });
}

test('d: 探底 — your star shade on floor 3 shatters when beaten; floor 10\'s chest gives a 星砂 too', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await open(page, {}); await press(page, '#tCont', false);
  // the first seed whose floor 3 has it
  await page.evaluate(() => { const G = window.__game; for (let seed = 1; ; seed++) { G.well({ mode: 'abyss', seed, start: 3, short: true }); if (G.game.well.floor.rooms.at(-1).boss?.id === 'shadow') break; } G.game.god = true; });
  await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return !!b && b.bid === 'shadow' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
  expect(await page.evaluate(() => window.__game.state().shadow.lamps)).toBe(0);
  await page.screenshot({ path: `${SHOTS}/d_169_shade.png` });
  await page.evaluate(() => { window.__game.game.boss.hp = 1; }); await startBot(page);
  await expect.poll(() => page.evaluate(() => !!window.__game.game.boss?.dead), { timeout: 20_000 }).toBe(true);
  await page.evaluate(() => window.__game.auto(false)); await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/d_169_shatter.png` });
  await expect.poll(() => page.evaluate(() => window.__game.state().well?.lit), { timeout: 10_000 }).toBe(true);
  expect(await page.evaluate(() => [window.__game.state().choice ?? null, window.__game.save.endings, window.__game.save.well.best])).toEqual([null, ['cut'], Math.max(3, FIXTURE.well.best)]);

  await page.evaluate(() => { const G = window.__game; G.well({ mode: 'abyss', seed: 3, start: 10, short: true }); G.game.god = true; });
  const mats = await page.evaluate(() => [...window.__game.save.mats]);
  await startBot(page); // a monster fight, won by the auto-fighter with the monsters at their last breath
  // looked at every frame: between two looks a second apart the auto-fighter went on to the lamp and ended the floor (221)
  await page.waitForFunction(() => { const G = window.__game; for (const e of G.ents) if (e.team === 1 && !e.dead && !e.prop) e.hp = Math.min(e.hp, 1); const c = !!G.state().well?.chest; if (c) G.auto(false); return c; }, null, { timeout: 30_000 });
  const chest = await page.evaluate(() => window.__game.state().well.chest as { x: number; y: number });
  await walkTo(page, chest.x + 24, chest.y, 4);
  await page.keyboard.down('ArrowLeft'); await page.waitForFunction(() => window.__game.hero.face === -1); await page.keyboard.up('ArrowLeft'); // held till it turns: a tap is over before the game looks, and every blow went the other way (221)
  for (let i = 0; i < 6 && (await page.evaluate(() => window.__game.state().well.chest.state)) !== 'open'; i++) { await page.keyboard.press('KeyX'); await page.waitForTimeout(450); }
  await expect.poll(() => page.evaluate(() => window.__game.state().well.chest.state)).toBe('open'); await page.screenshot({ path: `${SHOTS}/d_169_chest.png` });
  expect(await page.evaluate((m) => window.__game.save.mats.map((n: number, g: number) => n - m[g]), mats)).toEqual([0, 0, 0, 2, 1]);
  expect(errors).toEqual([]); await ctx.close();
});
