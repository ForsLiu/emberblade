import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 202: the 枪手 in the 修炼场, by real keys (and fingers, portrait): six shots, the 弹巢 loading by itself, a
// 前滚翻 filling it, the 枪托 in a post's face; the help page and the skill page in the 枪手's words.
const left = (page: Page): Promise<number> => page.evaluate(() => window.__game.mag?.lit ?? -1);
const move = (page: Page): Promise<string> => page.evaluate(() => window.__game.hero.move?.name ?? '');
const reloads = (page: Page): Promise<{ reloads: number; rollLoads: number; butts: number }> => page.evaluate(() => window.__game.stats().branch);
/** Stands the hero `gap` px off the post, facing it. */
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (E: any, h: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 枪手, six shots, 装弹, a roll, the 枪托, the two skills, the words', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', 'gunner'); await expect(page.locator('#dkBranch')).toHaveValue(''); await page.click('#dkToggle');
  await stand(page, 120); await expect.poll(() => left(page)).toBe(6);
  await page.keyboard.down('KeyX');
  await shot(page, `h.mkey === 'atk1' && h.mt > 0.07`, '202_d_shot'); await shot(page, `h.mkey === 'atk3' && h.mt > 0.13`, '202_d_slug');
  await shot(page, `h.mkey === 'reload' && h.mt > 0.2`, '202_d_reload'); await page.keyboard.up('KeyX');
  await expect.poll(async () => (await reloads(page)).reloads).toBe(1); await expect.poll(() => left(page)).toBe(6);
  await page.keyboard.press('KeyX'); await expect.poll(() => left(page)).toBe(5);
  await page.keyboard.press('KeyC'); await expect.poll(async () => (await reloads(page)).rollLoads).toBe(1); await expect.poll(() => left(page)).toBe(6);
  await page.waitForTimeout(700); await stand(page, 12);
  await page.keyboard.down('KeyX'); await shot(page, `h.move?.name === '枪托' && h.mt > 0.17`, '202_d_butt'); await page.keyboard.up('KeyX');
  expect((await reloads(page)).butts).toBeGreaterThan(0);
  await page.waitForTimeout(900); await stand(page, 14); await page.keyboard.press('KeyA'); await shot(page, `h.mkey === 'kick' && h.mt > 0.12`, '202_d_kick');
  await page.waitForTimeout(700); await stand(page, 40); await page.keyboard.press('KeyS'); await shot(page, `h.mkey === 'scatter' && h.mt > 0.13`, '202_d_scatter');
  await page.waitForTimeout(700); await stand(page, 60); await page.keyboard.press('Space'); await page.waitForTimeout(120); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'air' && h.mt > 0.16`, '202_d_air');
  await page.waitForTimeout(700); await stand(page, 150); await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(80); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'dash' && h.mt > 0.12`, '202_d_slide'); await page.keyboard.up('ArrowRight');
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  await expect(page.locator('#skFixed .ds')).toHaveText(['普攻三连打掉三发，打空了会自己装弹。', /^空中再按 .+ 是跃射。$/, '向前翻滚，滚的时候无敌，弹巢装满。', '起跳一瞬间无敌，弹巢装满。']);
  await page.hover('#skList [data-row="scatter"] .tipName'); await expect(page.locator('#skillTip')).toContainText('通用 · 枪术 · 物理'); await expect(page.locator('#skillTip')).toContainText('贴脸打，伤害 ×1.4，算重击。');
  await page.screenshot({ path: `${SHOTS}/202_d_skills.png` }); await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyP'); await page.click('#ovPause [data-act="help"]'); const help = page.locator('#ovHelp');
  await expect(help).toContainText('用枪托、上踢或手雷打中它就能打断'); await expect(help).toContainText('普攻三连打掉三发'); await expect(help).not.toContainText('斩'); await expect(help).not.toContainText('劈');
  await page.screenshot({ path: `${SHOTS}/202_d_help.png` });
  await help.locator('[data-act="back"]').click(); await page.click('#ovPause [data-act="resume"]');
  await page.click('#dkToggle'); await page.selectOption('#dkCls', 'swordsman'); await page.keyboard.press('KeyP'); await page.click('#ovPause [data-act="help"]');
  await expect(help).toContainText('用重劈、挑天斩或坠星斩打中它就能打断'); await expect(help).toContainText('奔跑中按是冲刺斩');
  expect(await left(page)).toBe(-1); expect(errors).toEqual([]); await ctx.close();
});

test('p: 枪手 by touch: the attack button held till it is empty, the roll button, the 枪托', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait), errors = collectErrors(page, 'p ');
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero); await page.evaluate(() => window.__game.cls('gunner'));
  await expect.poll(() => left(page)).toBe(6); await stand(page, 110);
  const cdp = await ctx.newCDPSession(page), at = async (a: string): Promise<{ x: number; y: number }> => { const b = (await page.locator(`#btns [data-a="${a}"]`).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const down = async (a: string): Promise<void> => { const p = await at(a); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); }, up = (): Promise<unknown> => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await down('atk'); await shot(page, `h.mkey === 'atk2' && h.mt > 0.07`, '202_p_shot'); await shot(page, `h.mkey === 'reload' && h.mt > 0.2`, '202_p_reload'); await up();
  await expect.poll(async () => (await reloads(page)).reloads).toBe(1);
  await down('atk'); await up(); await expect.poll(() => left(page)).toBe(5); await down('roll'); await up(); await expect.poll(async () => (await reloads(page)).rollLoads).toBe(1);
  await page.waitForTimeout(700); await stand(page, 12); await down('atk'); await expect.poll(() => move(page)).toBe('枪托'); await up();
  await page.screenshot({ path: `${SHOTS}/202_p_butt.png` });
  expect(errors).toEqual([]); await ctx.close();
});
