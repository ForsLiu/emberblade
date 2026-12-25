import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 204: the 枪手's 手雷, 快枪, 回旋踢射 and 滞空射击 in the 修炼场, by real keys (and fingers, portrait): a 手雷 thrown and
// shot at once; the 弹巢 emptied in one go and full again; the skill page with 双枪客's own group.
type E = any;
const stand = (page: Page, gap: number): Promise<void> => page.evaluate((d) => { const G = window.__game, p = G.ents.find((e: E) => e.kind === 'post'), h = G.hero; h.x = p.x - p.w / 2 - d; h.y = p.y; h.face = 1; }, gap);
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', `return ${src}`) as (g: E, h: E) => boolean, look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const idle = (page: Page) => expect.poll(() => page.evaluate(() => { const h = window.__game.hero; return h.state === 'idle' && h.z === 0; })).toBe(true);
const dmg = (page: Page, k: string): Promise<number> => page.evaluate((x) => window.__game.stats().moves[x]?.dmg ?? 0, k);
const nades = (page: Page): Promise<number> => page.evaluate(() => window.__game.projs.filter((p: E) => p.k === 'grenade').length);
/** The 枪手 put on in the 修炼场 (everything learned). */
const ready = (page: Page) => page.evaluate(() => { const G = window.__game; G.cls('gunner'); G.dojo.set({ lv: 20, hero: { learnAll: true, infMp: true, noCd: true } }); });

test('d: 手雷 thrown and shot, 快枪, 回旋踢射, 滞空射击 by keys; the skill page', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await ready(page); await page.click('#dkToggle');
  await stand(page, 150); await pressSkill(page, 'grenade', false);
  await shot(page, `E.projs.some((p) => p.k === 'grenade' && p.t > 0.2)`, '204_d_throw');
  await idle(page); expect(await nades(page)).toBe(1); await page.keyboard.press('KeyX');
  await shot(page, `!E.projs.some((p) => p.k === 'grenade')`, '204_d_blow'); expect(await dmg(page, 'grenade')).toBeGreaterThan(0);
  await idle(page); await stand(page, 90); await pressSkill(page, 'fanfire', false); await shot(page, `h.mkey === 'fanfire' && h.mt > 0.34`, '204_d_fan');
  await idle(page); expect(await dmg(page, 'fanfire')).toBeGreaterThan(0); expect(await page.evaluate(() => window.__game.mag?.lit)).toBe(6);
  await stand(page, 16); await pressSkill(page, 'spinKick', false); await shot(page, `h.mkey === 'spinKick' && h.mt > 0.12`, '204_d_kick'); await shot(page, `h.mkey === 'spinKick' && h.mt > 0.35`, '204_d_kickshots');
  await idle(page); expect(await dmg(page, 'spinKick')).toBeGreaterThan(0);
  await stand(page, 50); await pressSkill(page, 'hover', false); await shot(page, `h.mkey === 'hover' && h.mt > 0.5`, '204_d_hover');
  await idle(page); expect(await dmg(page, 'hover')).toBeGreaterThan(0);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toHaveClass(/show/); expect(await page.locator('#skList .skGroup').allTextContents()).toEqual(['通用', '重炮手', '发条师', '双枪客']);
  await page.hover('#skList [data-row="grenade"] .tipName'); await expect(page.locator('#skillTip')).toContainText('用枪打它，立刻炸，伤害 ×1.3。'); await page.screenshot({ path: `${SHOTS}/204_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});

test('p: 手雷 and 滞空射击 by touch', async ({ browser }) => {
  const { ctx, page } = await newMobilePage(browser, VIEWPORTS.portrait), errors = collectErrors(page, 'p ');
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero); await ready(page); await stand(page, 130);
  const cdp = await ctx.newCDPSession(page), tap = async (sel: string): Promise<void> => { const b = (await page.locator(sel).first().boundingBox())!; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); await page.waitForTimeout(50); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  await pressSkill(page, 'grenade', true); await expect.poll(() => nades(page)).toBe(1); await idle(page); await tap('#btns [data-a="atk"]');
  await shot(page, `!E.projs.some((p) => p.k === 'grenade')`, '204_p_blow'); expect(await dmg(page, 'grenade')).toBeGreaterThan(0);
  await idle(page); await stand(page, 50); await pressSkill(page, 'hover', true); await shot(page, `h.mkey === 'hover' && h.mt > 0.5`, '204_p_hover'); await idle(page); expect(await dmg(page, 'hover')).toBeGreaterThan(0);
  // 快枪 pressed with nothing in the 弹巢: its key lights up until the 装弹 is over (BACKLOG 213)
  await page.evaluate(() => { const G = window.__game; G.D.moves.gunner.reload.dur = 3; G.inp.held.atk = true; }); await expect.poll(() => page.evaluate(() => window.__game.hero.mkey)).toBe('reload'); await page.evaluate(() => { window.__game.inp.held.atk = false; });
  await tap('.b[data-k="fanfire"]'); const key = page.locator('.b[data-k="fanfire"]'); await expect(key).toHaveClass(/lit/); expect(await key.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(43, 50, 88)'); await page.screenshot({ path: `${SHOTS}/213_p_kept.png` });
  expect(errors).toEqual([]); await ctx.close();
});
