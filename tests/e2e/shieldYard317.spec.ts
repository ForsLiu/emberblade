import { test, expect, type Page } from '@playwright/test';
import { collectErrors, departTo, fastFights, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 317: with ?dev a 骑士 can be made: the class card, the opening lines, 「戈德温的盾」 played by hand (the 转靶 struck, its sack met with the shield and given back, a 草人 run
// into the wall, the door), 落星镇, the forge and the panel telling the same number, 黑泥洼's first room. Without ?dev the card does nothing.
interface Yard { swing: number; turns: number; held: boolean; gave: boolean; walls: boolean; done: boolean; lamp: boolean; post: { x: number; y: number }; straw: { x: number; y: number; down: boolean }[] }
const yard = (page: Page): Promise<Yard | null> => page.evaluate(() => window.__game.state().yard?.shield ?? null);
const seen = (page: Page): Promise<string[]> => page.evaluate(() => (window.__game.save.flags.seen as string[]).filter((k) => k.startsWith('shield.')));
const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/317_d_${name}.png` });
/** Runs `f(yard.shield, hero)` every frame in the page until it is true; `freeze`: and stops the game there. */
const when = (page: Page, f: string, freeze = false): Promise<void> => page.evaluate(([src, stop]) => new Promise<void>((done) => { const ok = new Function('k', 'h', `return ${src}`) as (k: unknown, h: unknown) => boolean, look = (): void => { const E = window.__game; if (ok(E.state().yard.shield, E.hero)) { if (stop) E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), [f, freeze] as const);
/** The game held still at `f` for a picture. */
async function still(page: Page, f: string, name: string): Promise<void> { await when(page, f, true); await page.waitForTimeout(60); await shot(page, name); await page.evaluate(() => { window.__game.game.frozen = false; }); }
const code = (page: Page, k: string): Promise<string> => page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const LINES = ['start', 'lit', 'back', 'push', 'go', 'reply'].map((k) => `shield.${k}`);
async function make(page: Page): Promise<void> {
  await openGame(page, '?dev'); await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName button[data-act="nameOk"]');
  await expect(page.locator('#clsCards .shut')).toHaveCount(0); await page.click('#clsCards [data-cls="knight"]'); await expect(page.locator('#clsOk')).toHaveText('就选骑士');
}
async function begin(page: Page): Promise<void> { await page.click('#clsOk'); for (let n = 0; n < 3; n++) await page.click('#ovStory'); await expect.poll(async () => (await yard(page))?.turns).toBe(0); }

test('d: ?dev: the 骑士 from the class card through 戈德温\'s yard to 黑泥洼', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await make(page); const card = page.locator('#clsCards [data-cls="knight"]'); await expect(card).toContainText('近战，一剑一盾，皮厚，挡下来再还回去。'); await expect(card).toContainText('盾击'); await expect(card).not.toContainText('能拜师'); await shot(page, 'class');
  await begin(page); await page.waitForTimeout(400); await shot(page, 'yard'); expect(await page.evaluate(() => [window.__game.stored().started, window.__game.state().bubble?.key])).toEqual([true, 'shield.start']);
  const guard = await code(page, 'guard');
  // up to the 转靶 and a blow; the sack draws back, comes round onto the shield
  await page.keyboard.down('ArrowRight'); await when(page, 'k.post.x - h.x < 44'); await page.keyboard.up('ArrowRight'); await page.keyboard.press('KeyX'); await still(page, 'k.swing > 0.15', 'back'); await when(page, 'k.swing > 0.56'); await page.keyboard.down(guard); await still(page, 'k.turns === 1', 'met'); await page.keyboard.up(guard);
  expect(await page.evaluate(() => { const s = window.__game.stats(); return [s.branch.perfects + s.branch.blocks, s.dmgTaken, window.__game.state().gift.tier > 0]; })).toEqual([1, 0, true]); await expect.poll(() => seen(page)).toEqual(LINES.slice(0, 2)); await shot(page, 'lit');
  // three in a row: given back
  await page.keyboard.down('KeyX'); await when(page, 'k.gave'); await page.keyboard.up('KeyX'); await shot(page, 'gave'); await expect.poll(() => seen(page)).toEqual(LINES.slice(0, 4));
  // to the 草人, running: into the wall
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(40); await page.keyboard.down('ArrowRight'); await when(page, 'k.straw[0].x - h.x < 50'); expect(await page.evaluate(() => window.__game.hero.state)).toBe('run'); await page.keyboard.press('KeyX'); await still(page, `h.mkey === 'dash' && h.mt > 0.1`, 'ram'); await page.keyboard.up('ArrowRight'); await still(page, 'k.walls', 'wall');
  await expect.poll(() => seen(page)).toEqual(LINES); await expect.poll(async () => (await yard(page))?.lamp, { timeout: 15_000 }).toBe(true); await shot(page, 'lamp'); expect(await page.evaluate(() => window.__game.stats().maxLock)).toBe(0);
  // round the wall, the door
  await page.keyboard.down('ArrowDown'); await when(page, 'h.y > 226'); await page.keyboard.up('ArrowDown'); await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight'); await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.start');
  for (const b of ['#bTrain', '#bWell', '#bLake']) await expect(page.locator(b)).toBeHidden();
  await page.click('#ovTown button[data-act="equip"]'); await expect(page.locator('#ovEquip')).toContainText('戈德温的旧盾'); await expect(page.locator('#eqStats')).toContainText('物理攻击'); await shot(page, 'equip'); await page.click('#ovEquip button[data-act="panelBack"]');
  // the forge: the number it promises is the one the panel then shows (the first levels never fail)
  await page.evaluate(() => { const E = window.__game; E.save.flags.rescued.bruno = true; E.save.cleared = 1; E.addGold(5000); E.goto('town'); }); await page.click('#bForgePanel'); const gain = /物理攻击 (\d+) → (\d+)/.exec(await page.locator('#fGain').innerText())!; expect(Number(gain[2])).toBeGreaterThan(Number(gain[1]));
  await page.click('#bForge'); await expect.poll(async () => (await page.locator('#fGain').innerText()).includes(`物理攻击 ${gain[2]} →`)).toBe(true); await shot(page, 'forge'); await page.click('#ovForge button[data-act="town"]'); await page.click('#ovTown button[data-act="equip"]'); await expect(page.locator('#eqStats')).toContainText(`物理攻击 ${gain[2]}`); await page.click('#ovEquip button[data-act="panelBack"]');
  await departTo(page, 0, false); await fastFights(page); await page.evaluate(() => window.__game.auto(true, { style: 'fast' })); await expect.poll(() => page.evaluate(() => window.__game.game.room), { timeout: 60_000 }).toBe(1); await page.evaluate(() => window.__game.auto(false)); await shot(page, 'mud');
  // 继续, and without ?dev: straight to 落星镇, the 骑士 still, his lantern on the shield
  await openGame(page); await page.click('#tCont'); await expect(page.locator('#ovTown')).toHaveClass(/show/); expect(await page.evaluate(() => [window.__game.save.cls, window.__game.state().yard])).toEqual(['knight', null]);
  expect(errors).toEqual([]); await ctx.close();
});

test('d: straight to the door without a blow; every door says what is still missing; without ?dev the card does nothing', async ({ page }) => {
  const errors = collectErrors(page); await make(page); await begin(page);
  await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 20_000 }); await page.keyboard.up('ArrowRight'); expect(await seen(page)).toEqual(['shield.start']);
  await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, finished: true }); G.level(30); G.goto('town'); }); await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.done'); await expect(page.locator('#bTrain')).toBeHidden();
  await page.click('#ovTown button[data-act="depart"]'); const d6 = page.locator('#dgList button[data-dg="5"]'); await expect(d6).toBeDisabled(); await expect(d6).toHaveAttribute('data-lock', '后续版本'); await shot(page, 'later');
  await openGame(page); await page.click('#ovTitle button[data-act="new"]'); await page.click('#rsCards [data-new]'); await page.click('#ovName button[data-act="nameOk"]'); const card = page.locator('#clsCards [data-cls="knight"]'); await expect(card.locator('.lk')).toHaveText('后续版本');
  const ok = await page.locator('#clsOk').textContent(); await card.click({ force: true }); await expect(page.locator('#clsOk')).toHaveText(ok!); expect(ok).not.toContain('骑士'); await shot(page, 'shut'); expect(errors).toEqual([]);
});
