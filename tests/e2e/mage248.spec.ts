import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, fastFights, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 248: a 魔法师 can be made (by everybody since BACKLOG 258): the class card, the opening lines, 「温蒂的课」 played by hand (the bubbles, a 气浪 for nothing,
// a vial that blackens the face, one rolled through, the door), 落星镇, 黑泥洼's first room. Every test here plays without ?dev.
const wand = (page: Page) => page.evaluate(() => (window.__game.state().yard as { wand: { left: number; phase: string; thrown: number; vial: { at: string; t: number } | null; soot: number } } | null)?.wand ?? null);
const seen = (page: Page): Promise<string[]> => page.evaluate(() => (window.__game.save.flags.seen as string[]).filter((k) => k.startsWith('wand.')));
const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/248_d_${name}.png` });
/** Runs `f(yard.wand, hero)` every frame in the page until it is true. */
const when = (page: Page, f: string): Promise<void> => page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('w', 'h', `return ${src}`) as (w: unknown, h: unknown) => boolean, look = (): void => { if (ok(window.__game.state().yard.wand, window.__game.hero)) done(); else requestAnimationFrame(look); }; look(); }), f);
async function make(page: Page): Promise<void> {
  await openGame(page); await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName button[data-act="nameOk"]');
  await expect(page.locator('#clsCards .shut')).toHaveCount(0) /* (the 骑士's opens with ?dev: BACKLOG 317) */; await page.click('#clsCards [data-cls="mage"]'); await expect(page.locator('#clsOk')).toHaveText('就选魔法师');
}

test('d: the 魔法师 from the class card through 温蒂\'s lesson to 黑泥洼', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await make(page); const card = page.locator('#clsCards [data-cls="mage"]'); await expect(card).toContainText('远程，法杖，靠魔力和法术组合。'); await expect(card).toContainText('气浪、闪现'); await expect(card).toContainText('能拜师：元素师、召唤师、奇术师'); /* the 训练场: BACKLOG 255 */ await shot(page, 'class');
  await page.click('#clsOk'); for (let n = 0; n < 3; n++) await page.click('#ovStory');
  await expect.poll(async () => (await wand(page))?.left).toBe(3); await page.waitForTimeout(400); await shot(page, 'yard'); expect(await page.evaluate(() => [window.__game.stored().started, window.__game.state().bubble?.key])).toEqual([true, 'wand.start']);
  await page.keyboard.down('KeyX'); await when(page, 'w.left < 3'); await shot(page, 'pop'); await when(page, 'w.left === 0'); await page.keyboard.up('KeyX');
  await expect.poll(() => page.evaluate(() => window.__game.crystal?.lit)).toBe(3); await expect.poll(() => seen(page)).toEqual(['wand.start', 'wand.full']); /* said a step after the crystal fills */ await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await shot(page, 'full');
  const mp = await page.evaluate(() => window.__game.hero.mp); await page.keyboard.press('KeyA'); await expect.poll(() => page.evaluate(() => window.__game.crystal?.lit)).toBe(0); expect(await page.evaluate(() => window.__game.hero.mp)).toBeGreaterThanOrEqual(mp);
  await expect.poll(async () => (await wand(page))!.phase, { timeout: 10_000 }).toBe('vials'); await when(page, `w.vial && w.vial.at === 'hand' && w.vial.t > 0.25`); await shot(page, 'hand');
  await when(page, `w.vial && w.vial.at === 'fly' && w.vial.t > 0.45`); await shot(page, 'fly'); await when(page, 'w.soot > 0.9'); await shot(page, 'soot'); expect(await page.evaluate(() => window.__game.hero.hp === window.__game.hero.maxHp)).toBe(true);
  // through the smoke: a roll as it comes down (again if a slow machine was late)
  await expect.poll(async () => { if ((await wand(page))!.phase === 'done') return true; await when(page, `w.phase === 'done' || (w.vial && w.vial.at === 'fly' && w.vial.t > 0.9)`); await page.keyboard.press('KeyC'); await page.waitForTimeout(250); return (await seen(page)).includes('wand.good'); }, { timeout: 30_000, intervals: [50] }).toBe(true);
  await shot(page, 'good'); expect(await page.evaluate(() => window.__game.crystal?.lit)).toBe(3); await expect.poll(() => seen(page)).toEqual(['wand.start', 'wand.full', 'wand.dodge', 'wand.good', 'wand.go', 'wand.reply']);
  expect(await page.evaluate(() => window.__game.stats().maxLock)).toBe(0);
  await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight'); await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.start');
  for (const b of ['#bTrain', '#bWell', '#bLake']) await expect(page.locator(b)).toBeHidden();
  await page.click('#ovTown button[data-act="equip"]'); await expect(page.locator('#ovEquip')).toContainText('温蒂的旧法杖'); await expect(page.locator('#eqStats')).toContainText('魔法攻击'); await shot(page, 'equip'); await page.click('#ovEquip button[data-act="panelBack"]');
  await departTo(page, 0, false); await fastFights(page); await page.evaluate(() => window.__game.auto(true, { style: 'fast' })); await expect.poll(() => page.evaluate(() => window.__game.game.room), { timeout: 60_000 }).toBe(1); await page.evaluate(() => window.__game.auto(false)); await shot(page, 'mud');
  // 继续: straight to 落星镇, the 魔法师 still
  await openGame(page); await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await page.evaluate(() => [window.__game.save.cls, window.__game.state().yard])).toEqual(['mage', null]);
  expect(errors).toEqual([]); await ctx.close();
});

test('d: straight to the door without a shot; every door says what is still missing', async ({ page }) => {
  const errors = collectErrors(page); await make(page); await page.click('#clsOk'); for (let n = 0; n < 3; n++) await page.click('#ovStory'); await expect.poll(async () => (await wand(page))?.left).toBe(3);
  await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight'); expect(await seen(page)).toEqual(['wand.start']);
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, finished: true }); G.level(30); G.goto('town'); }); await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.pick'); await expect(page.locator('#bTrain')).toBeVisible(); // the 训练场 is open (BACKLOG 255)
  // 转职 is a button of ?dev's
  await openGame(page, '?dev'); await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); await page.click('#bChange'); await expect(page.locator('#chCards .pcard')).toHaveCount(4); /* 元素师, 召唤师, 奇术师 (BACKLOG 252, 253, 254) */ await expect(page.locator('#chCards')).toContainText('不拜师，只用魔法师自己的技能，没有被动。'); await page.click('#ovChange button[data-act="town"]');
  await page.click('#ovTown button[data-act="depart"]'); const d6 = page.locator('#dgList button[data-dg="5"]'); await expect(d6).toBeDisabled(); await expect(d6).toHaveAttribute('data-lock', '先去训练场拜师'); // chapter two is open (BACKLOG 261)
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 8 }); G.branch('element'); G.goto('town'); }); await page.click('#ovTown button[data-act="depart"]'); await expect(page.locator('#dgList button[data-dg="5"]')).toBeEnabled(); await expect(page.locator('#dgList button[data-dg="8"]')).toHaveAttribute('data-lock', '先救出玛格（审判庭地牢）'); await shot(page, 'later'); // the 镜湖 is open (BACKLOG 270): the lock says what to do, as for the other classes
  expect(errors).toEqual([]);
});
