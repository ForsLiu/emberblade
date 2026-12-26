import { test, expect } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 201: in the 修炼场 `__game.cls` puts the 枪手 (not open yet) on the save copy: the panel's 职业
// and 职业和分支 follow, the skill page has nothing of the 剑士's, the plain moves still work; leaving brings the 剑士 back.
test('d: 修炼场, another class: its own branches and skills only', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all&branch=blood'); // straight in, no title
  await expect(page.locator('#dojo')).toBeVisible();
  const opts = (id: string): Promise<string[]> => page.locator(`${id} option`).allTextContents();
  await expect.poll(() => opts('#dkCls')).toEqual(['剑士', '枪手', '魔法师']); // the ones with numbers to play by (BACKLOG 202; the 魔法师's: 246)
  expect(await opts('#dkBranch')).toEqual(['没转职', '血刃', '灵阵师', '剑圣']);
  expect(await page.evaluate(() => window.__game.cls('gunner'))).toBe('gunner');
  expect([await opts('#dkCls'), await opts('#dkBranch')]).toEqual([['剑士', '枪手', '魔法师'], ['没转职', '重炮手', '发条师', '双枪客']]); // BACKLOG 207, 208, 209
  await expect(page.locator('#dkCls')).toHaveValue('gunner');
  await page.screenshot({ path: `${SHOTS}/201_dojo_gunner.png` });
  await page.keyboard.press('KeyK');
  await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  expect(await page.locator('#skList [data-row]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.row))).toEqual(['guard', 'kick', 'scatter', 'grenade', 'fanfire', 'bigShot', 'flamer', 'vent', 'gatling', 'mortar', 'starCannon', 'exosuit', 'windup', 'turret', 'rally', 'bees', 'ironGuard', 'overload', 'muster', 'spinKick', 'hover', 'ammo', 'gunDance', 'twinRun', 'deadeye', 'twinChamber']);
  expect(await page.locator('#skList .skGroup').allTextContents()).toEqual(['通用', '重炮手', '发条师', '双枪客']); // its basic skills come before the branches (BACKLOG 204, 205); 排热冲击 (207), 齐射 (208), 换弹 (209)
  await page.screenshot({ path: `${SHOTS}/201_skills_gunner.png` });
  await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyX');
  await expect.poll(() => page.evaluate(() => window.__game.stats().moves.atk1?.uses ?? 0)).toBeGreaterThan(0);
  // the 魔法师 (BACKLOG 246): no branch and no skill yet; stands, walks, strikes; the panel and the dojo's boxes have 魔法攻击
  await page.selectOption('#dkCls', 'mage');
  expect([await page.evaluate(() => window.__game.save.cls), await opts('#dkBranch')]).toEqual(['mage', ['没转职']]);
  await page.fill('#dkAdd_matk', '50'); await page.press('#dkAdd_matk', 'Enter'); await expect.poll(() => page.evaluate(() => { const s = window.__game.state(); return [s.atk, s.stats.matk]; })).toEqual([50, 50]);
  expect(await page.evaluate(() => { document.getElementById('dkAdd_matk')!.blur(); return window.__game.state().stats.matk; })).toBe(50); await page.keyboard.press('KeyI'); await expect(page.locator('#eqStats')).toContainText('魔法攻击 50'); await page.keyboard.press('KeyI'); await expect(page.locator('#ovEquip')).not.toHaveClass(/show/);
  const x0 = await page.evaluate(() => window.__game.hero.x); await page.keyboard.down('ArrowRight'); await expect.poll(() => page.evaluate(() => window.__game.hero.x)).toBeGreaterThan(x0 + 20); await page.keyboard.up('ArrowRight');
  const hits = await page.evaluate(() => window.__game.stats().moves.atk1?.uses ?? 0); await page.keyboard.press('KeyX'); await expect.poll(() => page.evaluate(() => window.__game.stats().moves.atk1?.uses ?? 0)).not.toBe(hits);
  await page.screenshot({ path: `${SHOTS}/246_dojo_mage.png` });
  await page.selectOption('#dkCls', 'swordsman');
  expect([await opts('#dkCls'), (await opts('#dkBranch')).length]).toEqual([['剑士', '枪手', '魔法师'], 4]);
  await page.click('#dkLeave');
  expect(await page.evaluate(() => window.__game.save.cls)).toBe('swordsman');
  expect(errors).toEqual([]);
  await ctx.close();
});
