import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 315: the 骑士 with no 师父 in the 修炼场 by real keys: 直劈, 反削, 盾砸; 冲锋 pushes a post into the shut door; 坠盾; the fixed keys and the help page in his words.
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
const post = `E.ents.find((e) => e.kind === 'post')`;
/** Stands him at `x` (or `gap` px off the post), facing right. */
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (E: any, h: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero)) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/315_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

test('d: 骑士, three blows, a post pushed into the wall, down on the shield, the words', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '骑士' }); await expect(page.locator('#dkBranch option:checked')).toHaveText('没转职'); await page.fill('#dkAdd_patk', '120'); await page.locator('#dkAdd_patk').press('Enter'); await page.locator('#dkAdd_patk').blur(); await page.click('#dkToggle');
  await stand(page, 14); await idle(page); await shot(page, 'true', 'idle');
  await page.keyboard.down('KeyX'); for (const [k, t] of [['atk1', 0.06], ['atk1', 0.11], ['atk2', 0.06], ['atk2', 0.12], ['atk3', 0.1], ['atk3', 0.2]] as const) await shot(page, `h.mkey === '${k}' && h.mt >= ${t}`, `${k}_${t}`); await page.keyboard.up('KeyX'); await idle(page);
  expect(await page.evaluate(() => { const m = window.__game.stats().moves; return ['atk1', 'atk2', 'atk3'].map((k) => [m[k].name, m[k].dmg > 0]); })).toEqual([['直劈', true], ['反削', true], ['盾砸', true]]);
  // one that can be moved, near the right end of the room
  await page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'), h = E.hero; E.game.doorOpen = false; p.post.juggle = true; p.km = p.lm = 1; h.x = 800; h.y = p.y; h.face = 1; p.x = p.post.hx = 850; p.state = 'idle'; });
  const wall = await page.evaluate(() => { const E = window.__game; E.hero.x = 1e6; return new Promise<number>((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done(E.hero.x))))); });
  await page.evaluate((w) => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'); p.x = p.post.hx = w - 20; E.hero.x = w - 62; E.hero.face = 1; }, wall);
  await expect.poll(() => page.evaluate(() => { const E = window.__game, was = (window as any).camWas; (window as any).camWas = E.game.camX; return Math.abs(E.game.camX - (was ?? 1e9)) < 0.5; }), { intervals: [200] }).toBe(true); // the view has come after him
  await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(50); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'dash' && ${post}.state === 'hurt'`, 'push'); await shot(page, `E.stats().branch.walls > 0`, 'wall'); await page.keyboard.up('ArrowRight'); await idle(page);
  expect(await page.evaluate(() => window.__game.stats().branch.walls)).toBe(1);
  await page.evaluate(() => { const E = window.__game, p = E.ents.find((e: any) => e.kind === 'post'); p.x = p.post.hx = 500; }); await stand(page, 20); await page.keyboard.press('Space'); await page.waitForTimeout(220); await page.keyboard.press('KeyX'); await shot(page, `h.mkey === 'air' && h.z > 4`, 'down'); await shot(page, `h.mkey === 'air' && h.slammed`, 'land'); await idle(page);
  // 你的影子 put down beside him is drawn (the playtest: it stopped the game)
  await page.evaluate(() => window.__game.dojo.spawn('shadow', { act: false })); await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/315_d_shadow.png` }); expect(errors).toEqual([]); await page.evaluate(() => window.__game.dojo.clearFoes());
  // the words
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/);
  await expect(page.locator('#skFixed .ds')).toHaveText([/^普攻三连，第三下是盾砸，存着的礼一起还。跑动中按 .+ 是冲锋，推着小怪一起走。$/, /^空中再按 .+ 是坠盾。$/, '向前翻滚，滚的时候无敌。', '起跳一瞬间无敌，和前滚翻共用冷却。']); await page.screenshot({ path: `${SHOTS}/315_d_skills.png` }); await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyP'); await page.click('#ovPause [data-act="help"]'); const help = page.locator('#ovHelp');
  await expect(help).toContainText('用盾砸、盾击或重锤打中它就能打断'); await expect(help).toContainText('坠盾'); /* (盾击 in place of 挑天斩 there: with BACKLOG 316) */ await page.screenshot({ path: `${SHOTS}/315_d_help.png` });
  expect(errors).toEqual([]); await ctx.close();
});
