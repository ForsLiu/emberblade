import { test, expect } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 201: in the 修炼场 `__game.cls` puts the 枪手 (not open yet) on the save copy: the panel's 职业
// and 职业和分支 follow, the skill page has nothing of the 剑士's, the plain moves still work; leaving brings the 剑士 back.
test('d: 修炼场, another class: its own branches and skills only', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo&learn=all&branch=blood'); // straight in, no title
  await expect(page.locator('#dojo')).toBeVisible();
  const opts = (id: string): Promise<string[]> => page.locator(`${id} option`).allTextContents();
  await expect.poll(() => opts('#dkCls')).toEqual(['剑士', '枪手', '魔法师', '刺客', '骑士']); // the ones with numbers to play by (BACKLOG 202)
  expect(await opts('#dkBranch')).toEqual(['没转职', '血刃', '灵阵师', '剑圣']);
  expect(await page.evaluate(() => window.__game.cls('gunner'))).toBe('gunner');
  expect([await opts('#dkCls'), await opts('#dkBranch')]).toEqual([['剑士', '枪手', '魔法师', '刺客', '骑士'], ['没转职', '重炮手', '发条师', '双枪客']]); // BACKLOG 207, 208, 209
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
  await page.selectOption('#dkCls', 'swordsman');
  expect([await opts('#dkCls'), (await opts('#dkBranch')).length]).toEqual([['剑士', '枪手', '魔法师', '刺客', '骑士'], 4]);
  await page.click('#dkLeave');
  expect(await page.evaluate(() => window.__game.save.cls)).toBe('swordsman');
  expect(errors).toEqual([]);
  await ctx.close();
});
