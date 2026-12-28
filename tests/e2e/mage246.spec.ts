import { test, expect } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 246: the 魔法师 with no 师父 picked in the 修炼场 (?dev) by the real list: empty hands, stands, walks, runs, jumps, rolls
// and blocks by real keys (普攻 and the two skills: mage247.spec.ts); its panel says 魔法攻击, 另加 takes it; the 剑士 gets his sword and his swing back.
test('d: 修炼场, 魔法师 · 没转职: it stands and walks, without an error', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  const st = (): Promise<string> => page.evaluate(() => window.__game.hero.state), pic = (n: string): Promise<Buffer> => page.screenshot({ path: `${SHOTS}/246_d_${n}.png` });
  await page.goto('./?dev&dojo&learn=all'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '魔法师' }); await expect(page.locator('#dkBranch')).toHaveValue(''); await expect(page.locator('#dkBranch option')).toHaveText(['没转职', '元素师', '召唤师', '奇术师'] /* BACKLOG 252 */);
  await page.fill('#dkAdd_matk', '120'); await page.locator('#dkAdd_matk').press('Enter'); await page.locator('#dkAdd_matk').blur();
  expect(await page.evaluate(() => [window.__game.state().atk, window.__game.state().stats.patk])).toEqual([131, 0]); // 11 of them the 法杖 in hand (BACKLOG 248)
  await page.click('#dkToggle');
  await expect.poll(st).toBe('idle'); await pic('stand');
  await page.keyboard.down('ArrowRight'); await expect.poll(st).toBe('walk'); await pic('walk'); await page.keyboard.up('ArrowRight'); await expect.poll(st).toBe('idle');
  await page.keyboard.press('Space'); await expect.poll(st).toBe('jump'); await pic('jump'); await expect.poll(st).toBe('idle');
  await page.keyboard.press('KeyC'); await expect.poll(st).toBe('move'); await pic('roll'); await expect.poll(st).toBe('idle');
  await page.keyboard.down('KeyA'); await expect.poll(st).toBe('guard'); await pic('guard'); await page.keyboard.up('KeyA'); await expect.poll(st).toBe('idle');
  await page.keyboard.press('KeyI'); await expect(page.locator('#ovEquip')).toHaveClass(/show/); await expect(page.locator('#eqStats')).toContainText('魔法攻击 131'); await pic('equip'); await page.keyboard.press('KeyI'); await expect(page.locator('#ovEquip')).not.toHaveClass(/show/);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  expect(await page.locator('#skList [data-row]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.row))).toEqual(['guard', 'gust', 'blink', 'starcall', 'ray', 'fireball', 'icicle', 'strike', 'iceWall', 'stormCloud', 'fireRain', 'cycle', 'salamander', 'iceWolf', 'trade', 'thunderbird', 'stoneGolem', 'chord', 'resonate', 'gravity', 'slit', 'halt', 'portal', 'turnBack', 'drift', 'corridor'] /* by 派别 */); await pic('skills'); await page.keyboard.press('KeyK');
  await page.click('#dkToggle'); await page.selectOption('#dkCls', { label: '剑士' }); await page.keyboard.press('KeyX');
  await expect.poll(() => page.evaluate(() => window.__game.stats().moves.atk1?.uses ?? 0)).toBeGreaterThan(0);
  expect(errors).toEqual([]); await ctx.close();
});
