import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 247: the 魔法师 with no 师父 in the 修炼场 by real keys: three blows of 普攻 fill the 水晶, 气浪 then costs nothing; a 前滚翻 through
// the blow of a post that hits back fills it; 杖扫, 坠地, 闪现; the status, the skill info, the fixed keys and the help page in its words.
const lit = (page: Page): Promise<number> => page.evaluate(() => window.__game.crystal?.lit ?? -1);
const branch = (page: Page): Promise<{ crystals: number; grazes: number; freeCasts: number; shields: number }> => page.evaluate(() => window.__game.stats().branch);
const mp = (page: Page): Promise<number> => page.evaluate(() => window.__game.hero.mp);
/** Stands the hero `gap` px off the post, facing it, with nothing on cooldown. */
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; for (const k in h.cds) h.cds[k] = 0; }, gap);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (E: any, h: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/247_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 魔法师, three blows and a 气浪 for nothing, through a blow with a roll, the words', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '魔法师' }); await page.fill('#dkAdd_matk', '120'); await page.locator('#dkAdd_matk').press('Enter'); await page.locator('#dkAdd_matk').blur(); await page.click('#dkToggle');
  // three blows: a light each, then full; the next skill's cell says nothing is asked for it
  await stand(page, 70); await expect.poll(() => lit(page)).toBe(0); await page.keyboard.down('KeyX'); await shot(page, `h.mkey === 'atk1' && E.projs.length && h.mt > 0.12`, 'bolt'); await shot(page, `h.mkey === 'atk2' && h.mt > 0.15`, 'bolts');
  await shot(page, `h.mkey === 'atk3' && h.mt > 0.1 && h.mt < 0.2`, 'windup'); await shot(page, `E.projs.some((p) => p.big)`, 'big'); await page.keyboard.up('KeyX');
  await expect.poll(() => lit(page)).toBe(3); await idle(page); await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/247_d_full.png` });
  const at = await page.evaluate(() => window.__game.bar().indexOf('gust')); expect(at).toBe(0); // on A
  expect(await page.evaluate(() => window.__game.hudKeys.gust.mp)).toBe('0');
  await page.evaluate(() => { window.__game.hero.mp = 3; }); await stand(page, 14); const was = await mp(page);
  await page.keyboard.press('KeyA'); await shot(page, `h.mkey === 'gust' && h.mt > 0.13`, 'gust'); expect(await lit(page)).toBe(0); expect(await mp(page)).toBeGreaterThanOrEqual(was); expect((await branch(page)).freeCasts).toBe(1);
  // the post hits back: a roll through it as it lands, and the crystal is full from nothing
  await idle(page); await page.click('#dkToggle'); await page.locator('#dkHit').check(); await page.click('#dkToggle'); await page.evaluate(() => window.__game.lights(0));
  await expect.poll(async () => {
    await stand(page, 14); await page.evaluate(() => new Promise<void>((done) => { const look = (): void => { const e = window.__game.ents.find((q: any) => q.kind === 'post'); if (e.state === 'wind' && e.st > 0.52 && window.__game.hero.state === 'idle') done(); else requestAnimationFrame(look); }; look(); }));
    await page.keyboard.press('KeyC'); await page.waitForTimeout(400); return (await branch(page)).grazes;
  }, { timeout: 30_000 }).toBeGreaterThan(0);
  expect(await lit(page)).toBe(3); await page.screenshot({ path: `${SHOTS}/247_d_graze.png` });
  // full, it takes half of the next one, like glass
  await idle(page); await stand(page, 14); await shot(page, `E.stats().branch.shields > 0`, 'glass'); expect(await lit(page)).toBe(0);
  await page.click('#dkToggle'); await page.locator('#dkHit').uncheck(); await page.click('#dkToggle'); await idle(page);
  // the rest of what it does
  await stand(page, 40); await page.keyboard.press('Space'); await page.waitForTimeout(260); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'air' && h.slammed`, 'air'); await idle(page);
  await stand(page, 120); await page.evaluate(() => { window.__game.hero.mp = 200; }); await page.keyboard.press('KeyS'); await shot(page, `h.mkey === 'blink' && h.mt > 0.07`, 'blink'); await idle(page); await page.waitForTimeout(500);
  await stand(page, 150); await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(80); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'dash' && h.mt > 0.12`, 'dash'); await page.keyboard.up('ArrowRight'); await idle(page);
  // the words
  await page.evaluate(() => window.__game.lights(3)); await page.waitForTimeout(80); const box = await page.evaluate(() => window.__game.hudStates.find((s: any) => s.id === 'crystal')); expect(box).toBeTruthy(); await page.mouse.move(box.x + box.w / 2, box.y + box.h / 2);
  await expect(page.locator('#skillTip')).toContainText('亮满：下一个技能不花魔力，出手更快。'); await expect(page.locator('#skillTip')).toContainText('后跳、翻滚、闪现擦过一招，马上亮满。'); await page.screenshot({ path: `${SHOTS}/247_d_status.png` });
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  await expect(page.locator('#skFixed .ds')).toHaveText(['普攻会自己追人，打中三下，水晶亮满。', /^空中再按 .+ 是坠地。$/, '向前翻滚，滚的时候无敌。擦过一招，水晶亮满。', '起跳一瞬间无敌。擦过一招，水晶亮满。']);
  await page.hover('#skList [data-row="blink"] .tipName'); await expect(page.locator('#skillTip')).toContainText('穿过敌人和子弹，闪的时候无敌。'); await page.screenshot({ path: `${SHOTS}/247_d_skills.png` });
  await page.hover('#skList [data-row="gust"] .tipName'); await expect(page.locator('#skillTip')).toContainText('通用 · 法术 · 魔法'); await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyP'); await page.click('#ovPause [data-act="help"]'); const help = page.locator('#ovHelp');
  await expect(help).toContainText('用大飞弹、气浪或引星打中它就能打断'); await expect(help).toContainText('普攻会自己追人'); await expect(help).not.toContainText('斩'); await page.screenshot({ path: `${SHOTS}/247_d_help.png` });
  expect(errors).toEqual([]); await ctx.close();
});
